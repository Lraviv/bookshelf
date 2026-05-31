from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlmodel import Session, select, func
import secrets

from slowapi import Limiter
from slowapi.util import get_remote_address

from app.db.database import get_session
from app.models import User, UserCreate, UserRead, Token, UserUpdate
from app.core.security import get_password_hash, verify_password, create_access_token, get_current_user

limiter = Limiter(key_func=get_remote_address)
router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/register", response_model=UserRead, status_code=201)
@limiter.limit("5/minute")
def register(request: Request, user_data: UserCreate, session: Session = Depends(get_session)):
    existing_username = session.exec(select(User).where(func.lower(User.username) == user_data.username.lower())).first()
    if existing_username:
        raise HTTPException(status_code=400, detail="Username already registered")
        
    existing_email = session.exec(select(User).where(User.email == user_data.email)).first()
    if existing_email:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    token = secrets.token_urlsafe(32)
    user = User(
        username=user_data.username,
        email=user_data.email,
        first_name=user_data.first_name,
        last_name=user_data.last_name,
        hashed_password=get_password_hash(user_data.password),
        phone=user_data.phone,
        country_code=user_data.country_code,
        gender=user_data.gender,
        image_url=user_data.image_url,
        is_verified=False,
        verification_token=token
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    
    from app.services.email import send_verification_email
    
    import os
    frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")
    verify_link = f"{frontend_url}/verify-email?token={token}"
    send_verification_email(user.email, verify_link)
    
    return user

@router.get("/verify-email")
def verify_email(token: str, session: Session = Depends(get_session)):
    user = session.exec(select(User).where(User.verification_token == token)).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired verification token")
        
    user.is_verified = True
    user.verification_token = None
    session.add(user)
    session.commit()
    return {"message": "Email verified successfully"}

@router.post("/token", response_model=Token)
@limiter.limit("5/minute")
def login_for_access_token(request: Request, form_data: OAuth2PasswordRequestForm = Depends(), session: Session = Depends(get_session)):
    user = session.exec(select(User).where(func.lower(User.username) == form_data.username.lower())).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account not verified. Please check your email for the verification link.",
        )
        
    access_token = create_access_token(data={"sub": user.username})
    return {"access_token": access_token, "token_type": "bearer"}

@router.get("/me", response_model=UserRead)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user

@router.patch("/me", response_model=UserRead)
def update_me(data: UserUpdate, current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    update_data = data.model_dump(exclude_unset=True)
    
    if "email" in update_data and update_data["email"] != current_user.email:
        existing = session.exec(select(User).where(User.email == update_data["email"])).first()
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")

    for key, value in update_data.items():
        setattr(current_user, key, value)
        
    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    return current_user

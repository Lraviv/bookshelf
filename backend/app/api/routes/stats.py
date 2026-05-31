from fastapi import APIRouter, Depends
from sqlmodel import Session

from app.db.database import get_session
from app.models import StatsRead, User
from app.core.security import get_current_user
from app import crud

router = APIRouter(prefix="/stats", tags=["stats"])

@router.get("", response_model=StatsRead)
def get_stats(current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    return crud.get_stats(session, current_user.id)

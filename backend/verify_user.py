from sqlmodel import Session, select
from database import engine
from models import User

with Session(engine) as session:
    user = session.exec(select(User).where(User.username == "lihi")).first()
    if user:
        user.is_verified = True
        session.add(user)
        session.commit()
        print(f"User {user.username} verified.")
    else:
        print("User 'lihi' not found.")

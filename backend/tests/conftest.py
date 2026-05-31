import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, create_engine, Session

from app.main import app
from app.db.database import get_session

from sqlmodel.pool import StaticPool
from app.core.security import get_current_user
from app.models import User

# Use in-memory SQLite for testing
DATABASE_URL = "sqlite://"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

def override_get_session():
    with Session(engine) as session:
        yield session

def override_get_current_user():
    return User(id=1, username="testuser", hashed_password="hashed")

app.dependency_overrides[get_session] = override_get_session
app.dependency_overrides[get_current_user] = override_get_current_user

@pytest.fixture(scope="module")
def client():
    # Setup: Create tables
    SQLModel.metadata.create_all(engine)
    
    with TestClient(app) as c:
        yield c
        
    # Teardown: Drop tables
    SQLModel.metadata.drop_all(engine)

@pytest.fixture(scope="function", autouse=True)
def clear_db():
    """Clear database tables before each test to ensure isolation"""
    SQLModel.metadata.drop_all(engine)
    SQLModel.metadata.create_all(engine)

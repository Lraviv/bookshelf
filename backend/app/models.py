from datetime import datetime
from typing import Optional
from sqlmodel import Field, SQLModel, Relationship
from pydantic import field_validator, EmailStr
import json
import re


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(unique=True, index=True)
    email: str = Field(unique=True, index=True)
    first_name: str
    last_name: str
    hashed_password: str
    phone: Optional[str] = None
    country_code: Optional[str] = None
    gender: Optional[str] = None
    image_url: Optional[str] = None
    is_verified: bool = Field(default=False)
    verification_token: Optional[str] = None

class BookListLink(SQLModel, table=True):
    book_id: Optional[int] = Field(default=None, foreign_key="book.id", primary_key=True)
    list_id: Optional[int] = Field(default=None, foreign_key="readinglist.id", primary_key=True)

class Book(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    title: str = Field(index=True)
    author: str
    source_site: str  # website where it was read
    source_url: Optional[str] = None
    rating: Optional[float] = Field(default=None, ge=0, le=5)
    description: Optional[str] = None
    cover_url: Optional[str] = None
    tags: str = Field(default="[]")  # JSON array stored as string
    is_favourite: bool = Field(default=False)
    status: str = Field(default="read")  # read | reading | want_to_read
    date_read: Optional[datetime] = None
    date_added: datetime = Field(default_factory=datetime.utcnow)
    notes: Optional[str] = None
    page_count: Optional[int] = None
    language: Optional[str] = None

    lists: list["ReadingList"] = Relationship(back_populates="books", link_model=BookListLink)


class ReadingList(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    name: str = Field(index=True)
    description: Optional[str] = None
    color: str = Field(default="#6366f1")
    icon: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

    books: list[Book] = Relationship(back_populates="lists", link_model=BookListLink)


# --- Pydantic schemas for API I/O ---

class UserCreate(SQLModel):
    username: str
    email: EmailStr
    first_name: str
    last_name: str
    password: str
    phone: Optional[str] = None
    country_code: Optional[str] = None
    gender: Optional[str] = None
    image_url: Optional[str] = None

    @field_validator('first_name', 'last_name')
    @classmethod
    def validate_name(cls, v: str) -> str:
        if len(v.strip()) < 2:
            raise ValueError('Name must be at least 2 characters long')
        return v.strip()

    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            if not re.match(r'^\d{7,15}$', v):
                raise ValueError('Phone number must contain between 7 and 15 digits')
        return v

    @field_validator('password')
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError('Password must be at least 8 characters long')
        if not re.search(r'[A-Z]', v):
            raise ValueError('Password must contain at least one uppercase letter')
        if not re.search(r'[a-z]', v):
            raise ValueError('Password must contain at least one lowercase letter')
        if not re.search(r'[0-9]', v):
            raise ValueError('Password must contain at least one number')
        return v

class UserUpdate(SQLModel):
    email: Optional[EmailStr] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone: Optional[str] = None
    country_code: Optional[str] = None
    gender: Optional[str] = None
    image_url: Optional[str] = None

    @field_validator('first_name', 'last_name')
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            if len(v.strip()) < 2:
                raise ValueError('Name must be at least 2 characters long')
            return v.strip()
        return v

    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            if not re.match(r'^\d{7,15}$', v):
                raise ValueError('Phone number must contain between 7 and 15 digits')
        return v

class UserRead(SQLModel):
    id: int
    username: str
    email: str
    first_name: str
    last_name: str
    phone: Optional[str]
    country_code: Optional[str]
    gender: Optional[str]
    image_url: Optional[str]
    is_verified: bool

class Token(SQLModel):
    access_token: str
    token_type: str


class BookCreate(SQLModel):
    title: str
    author: str
    source_site: str
    source_url: Optional[str] = None
    rating: Optional[float] = None
    description: Optional[str] = None
    cover_url: Optional[str] = None
    tags: list[str] = []
    is_favourite: bool = False
    status: str = "read"
    date_read: Optional[datetime] = None
    notes: Optional[str] = None
    page_count: Optional[int] = None
    language: Optional[str] = None


class BookUpdate(SQLModel):
    title: Optional[str] = None
    author: Optional[str] = None
    source_site: Optional[str] = None
    source_url: Optional[str] = None
    rating: Optional[float] = None
    description: Optional[str] = None
    cover_url: Optional[str] = None
    tags: Optional[list[str]] = None
    is_favourite: Optional[bool] = None
    status: Optional[str] = None
    date_read: Optional[datetime] = None
    notes: Optional[str] = None
    page_count: Optional[int] = None
    language: Optional[str] = None


class BookRead(SQLModel):
    id: int
    user_id: int
    title: str
    author: str
    source_site: str
    source_url: Optional[str]
    rating: Optional[float]
    description: Optional[str]
    cover_url: Optional[str]
    tags: list[str]
    is_favourite: bool
    status: str
    date_read: Optional[datetime]
    date_added: datetime
    notes: Optional[str]
    page_count: Optional[int]
    language: Optional[str]
    list_ids: list[int] = []


class ReadingListCreate(SQLModel):
    name: str
    description: Optional[str] = None
    color: str = "#6366f1"
    icon: Optional[str] = None


class ReadingListUpdate(SQLModel):
    name: Optional[str] = None
    description: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None


class ReadingListRead(SQLModel):
    id: int
    user_id: int
    name: str
    description: Optional[str]
    color: str
    icon: Optional[str]
    created_at: datetime
    book_count: int = 0


class StatsRead(SQLModel):
    total_books: int
    books_read: int
    books_reading: int
    books_want_to_read: int
    favourites: int
    avg_rating: Optional[float]
    top_sources: list[dict]
    top_tags: list[dict]
    books_by_month: list[dict]

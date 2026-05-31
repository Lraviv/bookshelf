from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session
from typing import Optional

from app.db.database import get_session
from app.models import BookCreate, BookUpdate, BookRead, User
from app.core.security import get_current_user
from app import crud

router = APIRouter(prefix="/books", tags=["books"])

@router.post("", response_model=BookRead, status_code=201)
def create_book(data: BookCreate, current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    return crud.create_book(session, current_user.id, data)

@router.get("", response_model=dict)
def list_books(
    search: Optional[str] = None,
    status: Optional[str] = None,
    favourite: Optional[bool] = None,
    tag: Optional[str] = None,
    source: Optional[str] = None,
    list_id: Optional[int] = None,
    sort_by: str = Query(default="date_added", enum=["date_added", "date_read", "title", "author", "rating"]),
    sort_dir: str = Query(default="desc", enum=["asc", "desc"]),
    skip: int = 0,
    limit: int = Query(default=100, le=500),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    books, total = crud.list_books(
        session,
        current_user.id,
        search=search, status=status, favourite=favourite,
        tag=tag, source=source, list_id=list_id,
        sort_by=sort_by, sort_dir=sort_dir,
        skip=skip, limit=limit,
    )
    return {"items": books, "total": total, "skip": skip, "limit": limit}

@router.get("/{book_id}", response_model=BookRead)
def get_book(book_id: int, current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    book = crud.get_book(session, current_user.id, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    return book

@router.patch("/{book_id}", response_model=BookRead)
def update_book(book_id: int, data: BookUpdate, current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    book = crud.update_book(session, current_user.id, book_id, data)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    return book

@router.delete("/{book_id}", status_code=204)
def delete_book(book_id: int, current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    if not crud.delete_book(session, current_user.id, book_id):
        raise HTTPException(status_code=404, detail="Book not found")

@router.post("/{book_id}/favourite", response_model=BookRead)
def toggle_favourite(book_id: int, current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    book = crud.toggle_favourite(session, current_user.id, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    return book

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from app.db.database import get_session
from app.models import ReadingListCreate, ReadingListUpdate, ReadingListRead, User
from app.core.security import get_current_user
from app import crud

router = APIRouter(prefix="/lists", tags=["lists"])

@router.post("", response_model=ReadingListRead, status_code=201)
def create_list(data: ReadingListCreate, current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    return crud.create_list(session, current_user.id, data)

@router.get("", response_model=list[ReadingListRead])
def get_lists(current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    return crud.get_all_lists(session, current_user.id)

@router.patch("/{list_id}", response_model=ReadingListRead)
def update_list(list_id: int, data: ReadingListUpdate, current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    lst = crud.update_list(session, current_user.id, list_id, data)
    if not lst:
        raise HTTPException(status_code=404, detail="List not found")
    return lst

@router.delete("/{list_id}", status_code=204)
def delete_list(list_id: int, current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    if not crud.delete_list(session, current_user.id, list_id):
        raise HTTPException(status_code=404, detail="List not found")

@router.post("/{list_id}/books/{book_id}", status_code=204)
def add_book_to_list(list_id: int, book_id: int, current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    if not crud.add_book_to_list(session, current_user.id, book_id, list_id):
        raise HTTPException(status_code=400, detail="Cannot add book to list")

@router.delete("/{list_id}/books/{book_id}", status_code=204)
def remove_book_from_list(list_id: int, book_id: int, current_user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    if not crud.remove_book_from_list(session, current_user.id, book_id, list_id):
        raise HTTPException(status_code=400, detail="Cannot remove book from list")

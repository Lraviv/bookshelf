import json
from typing import Optional
from sqlmodel import Session, select, func, col
from app.models import Book, ReadingList, BookListLink, BookCreate, BookUpdate, BookRead, ReadingListRead
from datetime import datetime


# ── helpers ──────────────────────────────────────────────────────────────────

def _tags_to_str(tags: list[str]) -> str:
    return json.dumps(tags)


def _str_to_tags(s: str) -> list[str]:
    try:
        return json.loads(s)
    except Exception:
        return []


def _book_to_read(book: Book, session: Session) -> BookRead:
    list_links = session.exec(
        select(BookListLink).where(BookListLink.book_id == book.id)
    ).all()
    return BookRead(
        **{k: v for k, v in book.model_dump().items() if k != "tags"},
        tags=_str_to_tags(book.tags),
        list_ids=[ll.list_id for ll in list_links],
    )


# ── books ─────────────────────────────────────────────────────────────────────

def create_book(session: Session, user_id: int, data: BookCreate) -> BookRead:
    book = Book(
        **{k: v for k, v in data.model_dump().items() if k != "tags"},
        tags=_tags_to_str(data.tags),
        user_id=user_id
    )
    session.add(book)
    session.commit()
    session.refresh(book)
    return _book_to_read(book, session)


def get_book(session: Session, user_id: int, book_id: int) -> Optional[BookRead]:
    book = session.get(Book, book_id)
    if not book or book.user_id != user_id:
        return None
    return _book_to_read(book, session)


def list_books(
    session: Session,
    user_id: int,
    *,
    search: Optional[str] = None,
    status: Optional[str] = None,
    favourite: Optional[bool] = None,
    tag: Optional[str] = None,
    source: Optional[str] = None,
    list_id: Optional[int] = None,
    sort_by: str = "date_added",
    sort_dir: str = "desc",
    skip: int = 0,
    limit: int = 100,
) -> tuple[list[BookRead], int]:
    query = select(Book).where(Book.user_id == user_id)

    if list_id is not None:
        link_subq = select(BookListLink.book_id).where(BookListLink.list_id == list_id)
        query = query.where(col(Book.id).in_(link_subq))

    if search:
        term = f"%{search}%"
        query = query.where(
            col(Book.title).ilike(term) | col(Book.author).ilike(term)
        )
    if status:
        query = query.where(Book.status == status)
    if favourite is not None:
        query = query.where(Book.is_favourite == favourite)
    if tag:
        query = query.where(col(Book.tags).contains(tag))
    if source:
        query = query.where(col(Book.source_site).ilike(f"%{source}%"))

    count_query = select(func.count()).select_from(query.subquery())
    total = session.exec(count_query).one()

    sort_col = getattr(Book, sort_by, Book.date_added)
    query = query.order_by(sort_col.desc() if sort_dir == "desc" else sort_col.asc())
    query = query.offset(skip).limit(limit)

    books = session.exec(query).all()
    return [_book_to_read(b, session) for b in books], total


def update_book(session: Session, user_id: int, book_id: int, data: BookUpdate) -> Optional[BookRead]:
    book = session.get(Book, book_id)
    if not book or book.user_id != user_id:
        return None
    update_data = data.model_dump(exclude_unset=True)
    if "tags" in update_data:
        update_data["tags"] = _tags_to_str(update_data["tags"])
    for k, v in update_data.items():
        setattr(book, k, v)
    session.add(book)
    session.commit()
    session.refresh(book)
    return _book_to_read(book, session)


def delete_book(session: Session, user_id: int, book_id: int) -> bool:
    book = session.get(Book, book_id)
    if not book or book.user_id != user_id:
        return False
    session.delete(book)
    session.commit()
    return True


def toggle_favourite(session: Session, user_id: int, book_id: int) -> Optional[BookRead]:
    book = session.get(Book, book_id)
    if not book or book.user_id != user_id:
        return None
    book.is_favourite = not book.is_favourite
    session.add(book)
    session.commit()
    session.refresh(book)
    return _book_to_read(book, session)


# ── lists ─────────────────────────────────────────────────────────────────────

def create_list(session: Session, user_id: int, data) -> ReadingListRead:
    lst = ReadingList(**data.model_dump(), user_id=user_id)
    session.add(lst)
    session.commit()
    session.refresh(lst)
    count = session.exec(
        select(func.count()).where(BookListLink.list_id == lst.id)
    ).one()
    return ReadingListRead(**lst.model_dump(), book_count=count)


def get_all_lists(session: Session, user_id: int) -> list[ReadingListRead]:
    lists = session.exec(select(ReadingList).where(ReadingList.user_id == user_id)).all()
    result = []
    for lst in lists:
        count = session.exec(
            select(func.count()).select_from(BookListLink).where(BookListLink.list_id == lst.id)
        ).one()
        result.append(ReadingListRead(**lst.model_dump(), book_count=count))
    return result


def update_list(session: Session, user_id: int, list_id: int, data) -> Optional[ReadingListRead]:
    lst = session.get(ReadingList, list_id)
    if not lst or lst.user_id != user_id:
        return None
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(lst, k, v)
    session.add(lst)
    session.commit()
    session.refresh(lst)
    count = session.exec(
        select(func.count()).select_from(BookListLink).where(BookListLink.list_id == lst.id)
    ).one()
    return ReadingListRead(**lst.model_dump(), book_count=count)


def delete_list(session: Session, user_id: int, list_id: int) -> bool:
    lst = session.get(ReadingList, list_id)
    if not lst or lst.user_id != user_id:
        return False
    session.delete(lst)
    session.commit()
    return True


def add_book_to_list(session: Session, user_id: int, book_id: int, list_id: int) -> bool:
    book = session.get(Book, book_id)
    lst = session.get(ReadingList, list_id)
    if not book or book.user_id != user_id or not lst or lst.user_id != user_id:
        return False

    existing = session.exec(
        select(BookListLink).where(
            BookListLink.book_id == book_id, BookListLink.list_id == list_id
        )
    ).first()
    if existing:
        return False
    session.add(BookListLink(book_id=book_id, list_id=list_id))
    session.commit()
    return True


def remove_book_from_list(session: Session, user_id: int, book_id: int, list_id: int) -> bool:
    book = session.get(Book, book_id)
    lst = session.get(ReadingList, list_id)
    if not book or book.user_id != user_id or not lst or lst.user_id != user_id:
        return False

    link = session.exec(
        select(BookListLink).where(
            BookListLink.book_id == book_id, BookListLink.list_id == list_id
        )
    ).first()
    if not link:
        return False
    session.delete(link)
    session.commit()
    return True


# ── stats ─────────────────────────────────────────────────────────────────────

def get_stats(session: Session, user_id: int) -> dict:
    all_books = session.exec(select(Book).where(Book.user_id == user_id)).all()

    total = len(all_books)
    read = sum(1 for b in all_books if b.status == "read")
    reading = sum(1 for b in all_books if b.status == "reading")
    want = sum(1 for b in all_books if b.status == "want_to_read")
    favs = sum(1 for b in all_books if b.is_favourite)

    rated = [b.rating for b in all_books if b.rating is not None]
    avg_rating = round(sum(rated) / len(rated), 2) if rated else None

    # top sources
    source_count: dict[str, int] = {}
    for b in all_books:
        source_count[b.source_site] = source_count.get(b.source_site, 0) + 1
    top_sources = sorted(
        [{"source": k, "count": v} for k, v in source_count.items()],
        key=lambda x: x["count"], reverse=True
    )[:5]

    # top tags
    tag_count: dict[str, int] = {}
    for b in all_books:
        for tag in _str_to_tags(b.tags):
            tag_count[tag] = tag_count.get(tag, 0) + 1
    top_tags = sorted(
        [{"tag": k, "count": v} for k, v in tag_count.items()],
        key=lambda x: x["count"], reverse=True
    )[:10]

    # books by month (last 12)
    month_count: dict[str, int] = {}
    for b in all_books:
        dt = b.date_read or b.date_added
        key = dt.strftime("%Y-%m")
        month_count[key] = month_count.get(key, 0) + 1
    books_by_month = sorted(
        [{"month": k, "count": v} for k, v in month_count.items()],
        key=lambda x: x["month"]
    )[-12:]

    return {
        "total_books": total,
        "books_read": read,
        "books_reading": reading,
        "books_want_to_read": want,
        "favourites": favs,
        "avg_rating": avg_rating,
        "top_sources": top_sources,
        "top_tags": top_tags,
        "books_by_month": books_by_month,
    }

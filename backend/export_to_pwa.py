#!/usr/bin/env python3
"""
Convert the old server database (bookshelf.db) into a backup file the PWA can restore.

    python3 export_to_pwa.py bookshelf.db                 # all users -> bookshelf-backup.json
    python3 export_to_pwa.py bookshelf.db --user lihi     # only one user's books
    python3 export_to_pwa.py bookshelf.db -o my.json

Then in the app: Settings -> Restore backup -> pick the JSON file.
Standard library only, no install needed.
"""
import argparse
import json
import sqlite3
import sys
from datetime import datetime, timezone


def iso(v):
    """SQLite stores datetimes as text like '2025-03-01 12:34:56.123456'."""
    if not v:
        return None
    s = str(v).replace(" ", "T")
    try:
        dt = datetime.fromisoformat(s)
    except ValueError:
        return s
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat().replace("+00:00", "Z")


def date_only(v):
    s = iso(v)
    return s[:10] if s else None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("db", help="path to bookshelf.db")
    ap.add_argument("--user", help="username or email to export (default: everyone)")
    ap.add_argument("-o", "--out", default="bookshelf-backup.json")
    args = ap.parse_args()

    con = sqlite3.connect(f"file:{args.db}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row

    users = con.execute("SELECT id, username, email FROM user").fetchall()
    if args.user:
        users = [u for u in users if args.user in (u["username"], u["email"])]
        if not users:
            sys.exit(f"No user '{args.user}'. Users in this DB: "
                     + ", ".join(r["username"] for r in con.execute("SELECT username FROM user")))
    user_ids = [u["id"] for u in users]
    if not user_ids:
        sys.exit("The database has no users.")
    ph = ",".join("?" * len(user_ids))

    lists = [{
        "id": r["id"],
        "name": r["name"],
        "description": r["description"],
        "color": r["color"] or "#6366f1",
        "icon": r["icon"],
        "created_at": iso(r["created_at"]) or iso(datetime.now(timezone.utc).isoformat()),
    } for r in con.execute(f"SELECT * FROM readinglist WHERE user_id IN ({ph}) ORDER BY id", user_ids)]
    list_ids = {l["id"] for l in lists}

    links = {}
    for r in con.execute("SELECT book_id, list_id FROM booklistlink"):
        if r["list_id"] in list_ids:
            links.setdefault(r["book_id"], []).append(r["list_id"])

    books = []
    for r in con.execute(f"SELECT * FROM book WHERE user_id IN ({ph}) ORDER BY id", user_ids):
        try:
            tags = json.loads(r["tags"] or "[]")
        except json.JSONDecodeError:
            tags = []
        books.append({
            "id": r["id"],
            "title": r["title"],
            "author": r["author"],
            "source_site": r["source_site"],
            "source_url": r["source_url"],
            "rating": r["rating"],
            "description": r["description"],
            "cover_url": r["cover_url"],
            "tags": tags,
            "is_favourite": bool(r["is_favourite"]),
            "status": r["status"] or "read",
            "date_read": date_only(r["date_read"]),
            "date_added": iso(r["date_added"]) or iso(datetime.now(timezone.utc).isoformat()),
            "notes": r["notes"],
            "page_count": r["page_count"],
            "language": r["language"],
            "list_ids": sorted(links.get(r["id"], [])),
        })

    backup = {
        "app": "bookshelf",
        "version": 1,
        "exported_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "books": books,
        "lists": lists,
    }
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(backup, f, ensure_ascii=False, indent=2)

    who = ", ".join(u["username"] for u in users)
    local_covers = sum(1 for b in books if (b["cover_url"] or "").startswith("/"))
    print(f"Exported {len(books)} books and {len(lists)} lists ({who}) -> {args.out}")
    if local_covers:
        print(f"Note: {local_covers} covers point to files on the old server (e.g. /static/...); "
              "those images won't load in the PWA – re-add them from the edit screen.")


if __name__ == "__main__":
    main()

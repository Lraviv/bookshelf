def test_create_book(client):
    response = client.post(
        "/books",
        json={
            "title": "Test Book",
            "author": "Test Author",
            "source_site": "Local",
            "tags": ["test"],
            "is_favourite": False,
            "status": "read"
        }
    )
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Test Book"
    assert data["id"] is not None
    assert data["status"] == "read"

def test_list_books(client):
    # First create a book
    client.post("/books", json={
        "title": "Book 1", "author": "A", "source_site": "S", "tags": [], "is_favourite": False, "status": "read"
    })
    
    response = client.get("/books")
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert len(data["items"]) == 1
    assert data["items"][0]["title"] == "Book 1"

def test_update_book(client):
    res1 = client.post("/books", json={
        "title": "Old Title", "author": "A", "source_site": "S", "tags": [], "is_favourite": False, "status": "read"
    })
    book_id = res1.json()["id"]

    res2 = client.patch(f"/books/{book_id}", json={"title": "New Title", "status": "reading"})
    assert res2.status_code == 200
    assert res2.json()["title"] == "New Title"
    assert res2.json()["status"] == "reading"

def test_delete_book(client):
    res1 = client.post("/books", json={
        "title": "To Delete", "author": "A", "source_site": "S", "tags": [], "is_favourite": False, "status": "read"
    })
    book_id = res1.json()["id"]

    res2 = client.delete(f"/books/{book_id}")
    assert res2.status_code == 204

    res3 = client.get(f"/books/{book_id}")
    assert res3.status_code == 404

def test_toggle_favourite(client):
    res1 = client.post("/books", json={
        "title": "Fav Book", "author": "A", "source_site": "S", "tags": [], "is_favourite": False, "status": "read"
    })
    book_id = res1.json()["id"]

    res2 = client.post(f"/books/{book_id}/favourite")
    assert res2.status_code == 200
    assert res2.json()["is_favourite"] is True

def test_reading_lists(client):
    # Create list
    res1 = client.post("/lists", json={"name": "My List", "color": "#000000"})
    assert res1.status_code == 201
    list_id = res1.json()["id"]

    # Get lists
    res2 = client.get("/lists")
    assert res2.status_code == 200
    assert len(res2.json()) == 1

    # Create book
    res_book = client.post("/books", json={
        "title": "List Book", "author": "A", "source_site": "S", "tags": [], "is_favourite": False, "status": "read"
    })
    book_id = res_book.json()["id"]

    # Add book to list
    res3 = client.post(f"/lists/{list_id}/books/{book_id}")
    assert res3.status_code == 204

    # Remove book from list
    res4 = client.delete(f"/lists/{list_id}/books/{book_id}")
    assert res4.status_code == 204

    # Delete list
    res5 = client.delete(f"/lists/{list_id}")
    assert res5.status_code == 204

def test_stats(client):
    client.post("/books", json={"title": "B1", "author": "A", "source_site": "S", "tags": [], "is_favourite": True, "status": "read"})
    client.post("/books", json={"title": "B2", "author": "A", "source_site": "S", "tags": [], "is_favourite": False, "status": "reading"})

    response = client.get("/stats")
    assert response.status_code == 200
    data = response.json()
    assert data["total_books"] == 2
    assert data["books_read"] == 1
    assert data["books_reading"] == 1
    assert data["favourites"] == 1

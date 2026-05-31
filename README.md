# 📚 Bookshelf

A modern, fast, and feature-rich full-stack application to track, rate, and manage your reading library.

![UI Overview](https://via.placeholder.com/1000x500.png?text=Bookshelf+Dashboard)

## ✨ Features

- **Personalized Library**: Add, edit, rate, and categorize your books.
- **Reading Lists**: Create custom lists with distinct color coding.
- **Authentication**: Secure user registration, password hashing, and email verification.
- **Archive Integration**: Seamlessly import fanfiction directly from Archive of Our Own.
- **AI Cover Generation**: Automatically generate beautiful covers for books lacking artwork using Pollinations AI.
- **Dynamic Stats**: Visualize your reading habits with real-time statistics.

## 🛠️ Tech Stack

### Frontend
- **Framework**: React 18 & Vite
- **Routing**: TanStack Router (File-based routing)
- **Data Fetching**: TanStack React Query
- **Styling**: Vanilla CSS Modules & Lucide React Icons

### Backend
- **Framework**: FastAPI (Python 3.12)
- **Database**: SQLite & SQLModel (SQLAlchemy 2.0 under the hood)
- **Security**: JWT (Jose), Bcrypt, Slowapi (Rate limiting)
- **Scraping**: Cloudscraper & BeautifulSoup4

---

## 🚀 Getting Started Locally

### Prerequisites
- Node.js (v18+)
- Python (3.12+)

### 1. Setup the Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Run the FastAPI development server:
```bash
uvicorn app.main:app --reload --port 8000
```
*The API will be available at http://localhost:8000 and the interactive Swagger docs at http://localhost:8000/docs*

### 2. Setup the Frontend

Open a new terminal window:
```bash
cd frontend
npm install
npm run dev
```
*The app will be available at http://localhost:5173*

---

## 🧪 Testing

The backend includes a comprehensive suite of unit and integration tests using `pytest` and an in-memory SQLite database.

To run the tests:
```bash
cd backend
pytest
```

## 📂 Project Structure

```text
├── backend/
│   ├── app/
│   │   ├── api/routes/    # FastAPI route definitions
│   │   ├── core/          # Security and config
│   │   ├── crud/          # Database operations
│   │   ├── db/            # Database engine and sessions
│   │   ├── models/        # SQLModel schemas
│   │   └── services/      # External integrations (Archive scraper)
│   ├── tests/             # Pytest suite
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api/           # Axios client and React Query hooks
    │   ├── components/    # Reusable UI components
    │   ├── context/       # React contexts (Auth)
    │   └── routes/        # TanStack file-based routes
    └── package.json
```

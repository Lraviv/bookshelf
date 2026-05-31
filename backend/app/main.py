from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from slowapi.errors import RateLimitExceeded
from slowapi import _rate_limit_exceeded_handler

from app.db.database import create_db_and_tables
from app.api.routes import auth, books, lists, stats, scraper

@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    yield

app = FastAPI(title="Bookshelf API", version="1.0.0", lifespan=lifespan)

app.state.limiter = auth.limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health", tags=["system"])
def healthcheck():
    return {"status": "ok", "version": "1.0.0"}

app.include_router(auth.router)
app.include_router(books.router)
app.include_router(lists.router)
app.include_router(stats.router)
app.include_router(scraper.router)

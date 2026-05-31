from fastapi import APIRouter, HTTPException, Query
import subprocess
import base64
import urllib.parse
from app.services import scraper

router = APIRouter(tags=["scraper"])

@router.get("/scrape/archive")
def scrape_archive(url: str = Query(..., description="The Archive URL to scrape")):
    try:
        data = scraper.scrape_archive_work(url)
        return data
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/generate-cover")
def generate_cover(prompt: str = Query(...)):
    url = f"https://image.pollinations.ai/prompt/{urllib.parse.quote(prompt)}?width=600&height=800&nologo=true"
    try:
        import httpx
        with httpx.Client(follow_redirects=True) as client:
            response = client.get(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}, timeout=30.0)
            response.raise_for_status()
            
        if b"Turnstile" in response.content or b"error" in response.content:
            raise Exception("Pollinations returned an error or Turnstile block.")
            
        b64 = base64.b64encode(response.content).decode('utf-8')
        return {"cover_url": f"data:image/jpeg;base64,{b64}"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

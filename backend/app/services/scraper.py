import os
import re
import urllib.request
from bs4 import BeautifulSoup
from typing import Dict, Any

def scrape_archive_work(url: str) -> Dict[str, Any]:
    # If the user pastes a chapter URL, extract just the main work URL
    host = re.escape(os.getenv('ARCHIVE_HOST', ''))
    match = re.search(rf'(https?://{host}/works/\d+)', url) if host else None
    if match:
        url = match.group(1)

    # Ensure view_adult=true is passed to bypass the warning page
    if 'view_adult=true' not in url:
        sep = '&' if '?' in url else '?'
        url += f"{sep}view_adult=true"
    
    try:
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"}
        )
        html = urllib.request.urlopen(req, timeout=15).read().decode('utf-8')
    except Exception as e:
        raise Exception(f"Failed to fetch Archive page: {e}")

    soup = BeautifulSoup(html, 'html.parser')

    # Basic error check
    if "This work could have adult content" in html and "view_adult=true" not in url:
        # Should be bypassed by our appended param, but just in case
        raise Exception("Archive Adult Content Warning not bypassed.")

    data = {
        "title": "",
        "author": "",
        "source_site": "Archive",
        "source_url": url,
        "description": "",
        "tags": [],
        "page_count": None,
    }

    # Title
    title_el = soup.find("h2", class_="title heading")
    if title_el:
        data["title"] = title_el.get_text(strip=True)

    # Author
    author_el = soup.find("a", rel="author")
    if author_el:
        data["author"] = author_el.get_text(strip=True)
    else:
        # Check for anonymous
        author_h3 = soup.find("h3", class_="byline heading")
        if author_h3:
            data["author"] = author_h3.get_text(strip=True)

    # Description (Summary)
    summary_div = soup.find("div", class_="summary module")
    if summary_div:
        summary_el = summary_div.find("blockquote", class_="userstuff")
        if summary_el:
            # Extract text, replace multiple newlines with single
            desc = summary_el.get_text(separator="\n", strip=True)
            data["description"] = desc

    # Tags
    tags = []
    for tag_class in ["fandom", "relationship", "character", "freeform"]:
        tag_dd = soup.find("dd", class_=tag_class)
        if tag_dd:
            # Extract all anchor tags within this dd
            for a in tag_dd.find_all("a", class_="tag"):
                tags.append(a.get_text(strip=True))

    # Limit tags to top 10
    data["tags"] = tags[:10]

    # Pages (from Word Count)
    words_dd = soup.find("dd", class_="words")
    if words_dd:
        words_str = words_dd.get_text(strip=True).replace(",", "")
        if words_str.isdigit():
            words = int(words_str)
            data["page_count"] = max(1, words // 250)

    return data

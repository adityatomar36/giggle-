from fastapi import APIRouter, Query
from ddgs import DDGS
from app.ai.gemini import get_ai_overview

router = APIRouter()

@router.get("/search")
async def search_all(q: str = Query(..., min_length=1), category: str = "all"):
    results = []
    ai_summary = None

    try:
        with DDGS() as ddgs:
            if category == "all":
                # Web results fetch karein
                web_results = list(ddgs.text(q, max_results=10))
                results = [
                    {
                        "title": item.get("title"),
                        "link": item.get("href"),
                        "snippet": item.get("body"),
                    }
                    for item in web_results
                ]
                # Sirf 'all' tab par Gemini AI Overview generate karein
                ai_summary = get_ai_overview(q)

            elif category == "images":
                img_results = list(ddgs.images(q, max_results=15))
                results = [
                    {
                        "title": item.get("title"),
                        "image": item.get("image"),
                        "thumbnail": item.get("thumbnail"),
                        "link": item.get("url"),
                    }
                    for item in img_results
                ]

            elif category == "videos":
                vid_results = list(ddgs.videos(q, max_results=10))
                results = [
                    {
                        "title": item.get("title"),
                        "link": item.get("content"),
                        "description": item.get("description"),
                        "publisher": item.get("publisher"),
                    }
                    for item in vid_results
                ]

            elif category == "news":
                news_results = list(ddgs.news(q, max_results=10))
                results = [
                    {
                        "title": item.get("title"),
                        "link": item.get("url"),
                        "snippet": item.get("body"),
                        "source": item.get("source"),
                        "date": item.get("date"),
                    }
                    for item in news_results
                ]

    except Exception as e:
        return {"query": q, "error": str(e), "results": []}

    return {
        "query": q,
        "category": category,
        "ai_overview": ai_summary,
        "results": results,
    }
import asyncio
import time
from urllib.parse import parse_qs, urlparse
from fastapi import APIRouter, File, Form, Query, UploadFile
from pydantic import BaseModel
from ddgs import DDGS
from app.ai.gemini import (
    ask_gemini_ai,
    classify_with_nemotron,
    generate_fast_text_answer,
    get_fast_ai_overview,
)

router = APIRouter()

SEARCH_CACHE: dict[str, tuple[float, dict]] = {}
AI_CACHE: dict[str, tuple[float, str]] = {}
QUERY_IMAGE_CACHE: dict[str, tuple[float, str]] = {}
CACHE_TTL = 1800  # 30 minutes
MAX_CACHE_ITEMS = 600

SEARCH_SEMAPHORE = asyncio.Semaphore(8)
AI_SEMAPHORE = asyncio.Semaphore(4)


class AIChatRequest(BaseModel):
    prompt: str


def get_cached(cache: dict, key: str):
    if key in cache:
        ts, data = cache[key]
        if time.time() - ts < CACHE_TTL:
            return data
        del cache[key]
    return None


def set_cached(cache: dict, key: str, data, max_items: int = MAX_CACHE_ITEMS):
    if key in cache:
        del cache[key]
    elif len(cache) >= max_items:
        oldest = next(iter(cache))
        del cache[oldest]
    cache[key] = (time.time(), data)


def _extract_youtube_id(url: str) -> str:
    if not url:
        return ""
    try:
        parsed = urlparse(url.strip())
        host = parsed.netloc.lower()
        if "youtu.be" in host:
            return parsed.path.strip("/").split("/")[0]
        if "youtube.com" in host:
            v = (parse_qs(parsed.query).get("v") or [""])[0]
            if v:
                return v
            parts = [p for p in parsed.path.split("/") if p]
            if len(parts) >= 2 and parts[0] in ("embed", "shorts", "live", "v"):
                return parts[1]
    except Exception:
        pass
    return ""


def _detect_video_platform(url: str, publisher: str = "") -> str:
    low_url = (url or "").lower()
    low_pub = (publisher or "").lower()
    if "youtube.com" in low_url or "youtu.be" in low_url or "youtube" in low_pub:
        return "YouTube"
    if "instagram.com" in low_url or "instagram" in low_pub:
        return "Instagram"
    if "x.com" in low_url or "twitter.com" in low_url or low_pub in ("x", "twitter"):
        return "X"
    if any(k in low_url for k in ("imdb.com", "rottentomatoes.com", "movie", "trailer")):
        return "Movies"
    return publisher.strip() if publisher and publisher.strip() else "YouTube"


def _extract_thumbnail(item: dict, video_url: str = "") -> str:
    imgs = item.get("images")
    if isinstance(imgs, dict):
        thumb = imgs.get("medium") or imgs.get("large") or imgs.get("small") or ""
        if thumb:
            return thumb
    if isinstance(imgs, str) and imgs.strip():
        return imgs.strip()

    direct = item.get("image") or item.get("thumbnail") or ""
    if direct:
        return direct

    vid = _extract_youtube_id(video_url or item.get("embed_url") or "")
    if vid:
        return f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
    return ""


def _get_query_topic_picture(ddgs, clean_q: str) -> str:
    key = clean_q.lower()
    cached_pic = get_cached(QUERY_IMAGE_CACHE, key)
    if cached_pic:
        return cached_pic
    try:
        img_items = list(ddgs.images(clean_q, max_results=6))
        for img in img_items:
            pic = (img.get("thumbnail") or img.get("image") or "").strip()
            if pic.startswith(("http://", "https://")):
                set_cached(QUERY_IMAGE_CACHE, key, pic, max_items=300)
                return pic
    except Exception:
        pass
    return ""


def run_ddgs_search(clean_q: str, category: str):
    with DDGS() as ddgs:
        if category == "all":
            web_results = list(ddgs.text(clean_q, max_results=8))
            return [
                {
                    "title": item.get("title"),
                    "link": item.get("href"),
                    "url": item.get("href"),
                    "snippet": item.get("body"),
                }
                for item in web_results
                if (item.get("href") or "").startswith(("http://", "https://"))
            ]

        if category == "images":
            formatted = []
            seen_imgs: set[str] = set()
            try:
                img_results = list(ddgs.images(clean_q, max_results=20))
            except Exception:
                img_results = []

            for item in img_results:
                thumb = (item.get("thumbnail") or "").strip()
                full_img = (item.get("image") or "").strip()
                chosen = full_img or thumb
                if not chosen.startswith(("http://", "https://")) or chosen in seen_imgs:
                    continue
                seen_imgs.add(chosen)
                page_url = (item.get("url") or chosen).strip()
                formatted.append(
                    {
                        "title": item.get("title") or clean_q,
                        "image": full_img or thumb,
                        "thumbnail": thumb or full_img,
                        "link": page_url,
                        "url": page_url,
                    }
                )
                if len(formatted) >= 15:
                    break
            return formatted

        if category in ("videos", "video"):
            formatted_videos = []
            seen_urls: set[str] = set()
            topic_pic = ""

            def ensure_topic_pic() -> str:
                nonlocal topic_pic
                if not topic_pic:
                    topic_pic = _get_query_topic_picture(ddgs, clean_q)
                return topic_pic

            video_queries = [
                clean_q,
                f"{clean_q} movie trailer",
                f"{clean_q} site:instagram.com",
                f"{clean_q} site:x.com",
            ]

            for vq in video_queries:
                if len(formatted_videos) >= 16:
                    break
                try:
                    vid_results = list(ddgs.videos(vq, max_results=6))
                except Exception:
                    vid_results = []

                for item in vid_results:
                    video_url = (
                        item.get("content")
                        or item.get("url")
                        or item.get("embed_url")
                        or ""
                    ).strip()
                    if (
                        not video_url.startswith(("http://", "https://"))
                        or video_url in seen_urls
                    ):
                        continue
                    seen_urls.add(video_url)

                    vid_id = _extract_youtube_id(video_url)
                    embed_url = (
                        item.get("embed_url")
                        or (f"https://www.youtube.com/embed/{vid_id}" if vid_id else "")
                    )
                    platform = _detect_video_platform(
                        video_url, item.get("publisher") or ""
                    )
                    thumb = _extract_thumbnail(item, video_url) or ensure_topic_pic()

                    formatted_videos.append(
                        {
                            "title": item.get("title") or f"{clean_q} Video",
                            "link": video_url,
                            "url": video_url,
                            "embed_url": embed_url,
                            "thumbnail": thumb,
                            "snippet": item.get("description") or "",
                            "duration": item.get("duration") or "",
                            "publisher": platform,
                            "source": platform,
                            "date": item.get("published") or "",
                        }
                    )

            if len(formatted_videos) < 6:
                fallback_queries = [
                    (f"{clean_q} site:youtube.com", "YouTube"),
                    (f"{clean_q} movie trailer", "Movies"),
                    (f"{clean_q} site:instagram.com", "Instagram"),
                    (f"{clean_q} site:x.com", "X"),
                ]
                for fq, default_plat in fallback_queries:
                    if len(formatted_videos) >= 12:
                        break
                    try:
                        web_vids = list(ddgs.text(fq, max_results=4))
                    except Exception:
                        web_vids = []

                    for item in web_vids:
                        video_url = (item.get("href") or "").strip()
                        if (
                            not video_url.startswith(("http://", "https://"))
                            or video_url in seen_urls
                        ):
                            continue
                        seen_urls.add(video_url)

                        vid_id = _extract_youtube_id(video_url)
                        embed_url = (
                            f"https://www.youtube.com/embed/{vid_id}" if vid_id else ""
                        )
                        platform = _detect_video_platform(video_url, default_plat)
                        thumb = _extract_thumbnail({}, video_url) or ensure_topic_pic()

                        formatted_videos.append(
                            {
                                "title": item.get("title") or f"{clean_q} ({platform})",
                                "link": video_url,
                                "url": video_url,
                                "embed_url": embed_url,
                                "thumbnail": thumb,
                                "snippet": item.get("body") or "",
                                "duration": "",
                                "publisher": platform,
                                "source": platform,
                                "date": "",
                            }
                        )

            return formatted_videos

        if category == "news":
            news_results = list(ddgs.news(clean_q, max_results=8))
            return [
                {
                    "title": item.get("title"),
                    "link": item.get("url"),
                    "url": item.get("url"),
                    "snippet": item.get("body"),
                    "source": item.get("source"),
                    "date": item.get("date"),
                }
                for item in news_results
                if (item.get("url") or "").startswith(("http://", "https://"))
            ]

        if category == "shopping":
            shop_results = list(
                ddgs.text(f"{clean_q} price buy india", max_results=8)
            )
            return [
                {
                    "title": item.get("title"),
                    "link": item.get("href"),
                    "url": item.get("href"),
                    "snippet": item.get("body"),
                }
                for item in shop_results
                if (item.get("href") or "").startswith(("http://", "https://"))
            ]

    return []


async def _fetch_search_results(clean_q: str, cat: str):
    async with SEARCH_SEMAPHORE:
        return await asyncio.to_thread(run_ddgs_search, clean_q, cat)


async def _fetch_overview(clean_q: str) -> str:
    cached_ov = get_cached(AI_CACHE, f"ov:{clean_q.lower()}")
    if cached_ov:
        return cached_ov
    async with AI_SEMAPHORE:
        ov = await asyncio.to_thread(get_fast_ai_overview, clean_q)
    if ov:
        set_cached(AI_CACHE, f"ov:{clean_q.lower()}", ov)
    return ov


@router.get("/search")
async def search_all(q: str = Query(..., min_length=1), category: str = "all"):
    clean_q = q.strip()
    cat = category.lower()
    cache_key = f"{cat}:{clean_q.lower()}"

    cached = get_cached(SEARCH_CACHE, cache_key)
    if cached:
        return cached

    try:
        if cat == "ai":
            cached_ai = get_cached(AI_CACHE, clean_q.lower())
            if cached_ai:
                return {
                    "query": clean_q,
                    "category": "ai",
                    "ai_overview": cached_ai,
                    "results": [],
                }
            async with AI_SEMAPHORE:
                ai_answer = await asyncio.to_thread(generate_fast_text_answer, clean_q)
            set_cached(AI_CACHE, clean_q.lower(), ai_answer)
            return {
                "query": clean_q,
                "category": "ai",
                "ai_overview": ai_answer,
                "results": [],
            }

        if cat == "all":
            results, ai_overview = await asyncio.gather(
                _fetch_search_results(clean_q, cat),
                _fetch_overview(clean_q),
            )
            response = {
                "query": clean_q,
                "category": cat,
                "ai_overview": ai_overview,
                "results": results,
            }
            set_cached(SEARCH_CACHE, cache_key, response)
            return response

        results = await _fetch_search_results(clean_q, cat)

    except Exception as e:
        return {"query": clean_q, "category": cat, "error": str(e), "results": []}

    response = {
        "query": clean_q,
        "category": cat,
        "results": results,
    }
    set_cached(SEARCH_CACHE, cache_key, response)
    return response


@router.post("/ai/chat")
async def ai_chat(payload: AIChatRequest):
    prompt_key = payload.prompt.strip().lower()
    cached_ai = get_cached(AI_CACHE, prompt_key)
    if cached_ai:
        return {"reply": cached_ai}

    async with AI_SEMAPHORE:
        reply = await asyncio.to_thread(generate_fast_text_answer, payload.prompt)
    set_cached(AI_CACHE, prompt_key, reply)
    return {"reply": reply}


@router.post("/ai/vision")
async def ai_vision(
    prompt: str = Form(default="Describe this image in detail."),
    file: UploadFile = File(...),
):
    image_bytes = await file.read()
    mime_type = file.content_type or "image/jpeg"
    async with AI_SEMAPHORE:
        reply = await asyncio.to_thread(
            ask_gemini_ai, prompt=prompt, image_bytes=image_bytes, mime_type=mime_type
        )
    return {"reply": reply}


@router.post("/ai/decision")
async def ai_decision(payload: AIChatRequest):
    async with AI_SEMAPHORE:
        answers = await asyncio.to_thread(classify_with_nemotron, payload.prompt)
    return {"answers": answers}
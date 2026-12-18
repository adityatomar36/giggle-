import json
import os
import time
from pathlib import Path
import requests
from dotenv import load_dotenv
from google import genai
from google.genai import types

BASE_DIR = Path(__file__).resolve().parents[2]
for env_candidate in [
    BASE_DIR / ".env",
    BASE_DIR / "app" / ".env",
    BASE_DIR.parent / ".env",
]:
    if env_candidate.exists():
        load_dotenv(dotenv_path=env_candidate, override=True)

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise ValueError(
        f"GEMINI_API_KEY .env file mein nahi mili! Checked paths: "
        f"{BASE_DIR / '.env'}, {BASE_DIR / 'app' / '.env'}, {BASE_DIR.parent / '.env'}"
    )

client = genai.Client(
    api_key=api_key,
    http_options=types.HttpOptions(timeout=9000),  # 9 sec timeout
)
http_session = requests.Session()

DEFAULT_MODEL = "gemini-3.5-flash-lite"
DECISION_MODEL = "nvidia/nemotron-3.5-decision-8b:free"


def _build_fast_config(system_instruction: str | None = None, max_tokens: int = 120):
    kwargs: dict = {
        "max_output_tokens": max_tokens,
        "temperature": 0.3,
    }
    if system_instruction:
        kwargs["system_instruction"] = system_instruction

    try:
        kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)
    except Exception:
        pass

    return types.GenerateContentConfig(**kwargs)


def get_ai_overview(query: str) -> str:
    start = time.perf_counter()
    try:
        response = client.models.generate_content(
            model=DEFAULT_MODEL,
            contents=f"Give a short, clear 3-line summary about: '{query}'.",
            config=_build_fast_config(max_tokens=120),
        )
        elapsed = time.perf_counter() - start
        print(f"[AI Overview Time]: {elapsed:.2f}s")
        return (response.text or "").strip()
    except Exception as e:
        elapsed = time.perf_counter() - start
        print(f"[Gemini AI Overview Error after {elapsed:.2f}s]: {e}")
        return ""


def get_fast_ai_overview(query: str) -> str:
    overview = generate_fast_text_answer(
        prompt=f"Give a short, clear 3-line summary about: '{query}'.",
        system_instruction="You are Giggle Search AI. Give a brief, accurate 3-line overview quickly.",
        max_tokens=120,
    )
    if overview and "busy right now" not in overview.lower():
        return overview
    fallback = get_ai_overview(query)
    return fallback or overview


def ask_gemini_ai(
    prompt: str,
    image_bytes: bytes | None = None,
    mime_type: str | None = None,
) -> str:
    start = time.perf_counter()
    try:
        contents: list = []
        has_image = bool(image_bytes and mime_type)

        if has_image:
            contents.append(
                types.Part.from_bytes(
                    data=image_bytes,
                    mime_type=mime_type,
                )
            )

        final_prompt = (
            prompt.strip()
            if prompt and prompt.strip()
            else "Analyze this image briefly and clearly."
        )
        contents.append(final_prompt)

        response = client.models.generate_content(
            model=DEFAULT_MODEL,
            contents=contents,
            config=_build_fast_config(
                system_instruction="You are Giggle AI. Reply briefly, directly, and fast.",
                max_tokens=320 if has_image else 150,
            ),
        )
        elapsed = time.perf_counter() - start
        print(f"[Gemini AI Time]: {elapsed:.2f}s")
        text = (response.text or "").strip()
        return text or "No response generated right now. Please try again."
    except Exception as e:
        elapsed = time.perf_counter() - start
        print(f"[Gemini AI Error after {elapsed:.2f}s]: {e}")
        return "AI service is busy right now. Please try again in a moment."


def classify_with_nemotron(text: str) -> dict:
    openrouter_key = os.getenv("OPENROUTER_API_KEY", "").strip()
    if not openrouter_key:
        return {"error": "OPENROUTER_API_KEY .env mein set nahi hai."}

    response = http_session.post(
        url="https://openrouter.ai/api/v1/decisions",
        headers={
            "Authorization": f"Bearer {openrouter_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:3000",
            "X-OpenRouter-Title": "Giggle Search",
        },
        data=json.dumps(
            {
                "model": DECISION_MODEL,
                "state": text,
                "questions": {
                    "is_urgent": {
                        "type": "noul",
                        "instructions": "Does this message convey urgency?",
                        "criteria": {
                            "true": "Explicitly time-sensitive",
                            "false": "No urgency expressed",
                        },
                    },
                    "department": {
                        "type": "choice",
                        "instructions": "Which team should handle this?",
                        "criteria": {
                            "billing": "Payments, invoicing, refunds",
                            "technical": "Bugs, outages, integrations",
                            "sales": "Pricing, upgrades, new accounts",
                        },
                    },
                    "frustration": {
                        "type": "score",
                        "instructions": "How frustrated is the customer?",
                        "criteria": ["Calm", "Frustrated", "Very angry"],
                    },
                },
            }
        ),
        timeout=8,
    )
    response.raise_for_status()
    return response.json().get("answers", {})


def generate_fast_text_answer(
    prompt: str,
    system_instruction: str = "You are Giggle AI. Answer clearly, concisely, and fast.",
    max_tokens: int = 160,
) -> str:
    start = time.perf_counter()
    openrouter_key = os.getenv("OPENROUTER_API_KEY", "").strip()
    chat_model = os.getenv("OPENROUTER_CHAT_MODEL", "").strip()

    if openrouter_key and chat_model:
        try:
            resp = http_session.post(
                url="https://openrouter.ai/api/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {openrouter_key}",
                    "Content-Type": "application/json",
                    "HTTP-Referer": "http://localhost:3000",
                    "X-OpenRouter-Title": "Giggle Search",
                },
                json={
                    "model": chat_model,
                    "messages": [
                        {"role": "system", "content": system_instruction},
                        {"role": "user", "content": prompt},
                    ],
                    "max_tokens": max_tokens,
                    "temperature": 0.3,
                },
                timeout=7,
            )
            if resp.ok:
                data = resp.json()
                choices = data.get("choices") or []
                msg = (choices[0].get("message") or {}).get("content") if choices else ""
                if msg and msg.strip():
                    elapsed = time.perf_counter() - start
                    print(f"[OpenRouter Fast AI Time]: {elapsed:.2f}s")
                    return msg.strip()
            else:
                print(f"[OpenRouter Chat Status {resp.status_code}]: {resp.text[:180]}")
        except Exception as e:
            print(f"[OpenRouter Chat Error]: {e}")

    return ask_gemini_ai(prompt)
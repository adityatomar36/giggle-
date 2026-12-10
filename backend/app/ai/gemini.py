import os
import google.generativeai as genai
from dotenv import load_dotenv

# Load API key
load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise ValueError("GEMINI_API_KEY .env file mein nahi mili!")

# Initialize Gemini with classic SDK
genai.configure(api_key=api_key)

def get_ai_overview(query: str) -> str:
    try:
        model = genai.GenerativeModel("gemini-1.5-flash")
        response = model.generate_content(
            f"Provide a clear, accurate, and concise AI Overview summary for the search query: '{query}'"
        )
        return response.text
    except Exception as e:
        return "AI Overview currently unavailable."
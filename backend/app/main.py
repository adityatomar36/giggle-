from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.search import router as search_router

app = FastAPI(title="Giggle Search Engine API", version="1.0.0")

# Frontend (Next.js) ko allow karne ke liye CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(search_router, prefix="/api")

@app.get("/")
def root():
    return {"message": "Welcome to Giggle Search Engine API!"}
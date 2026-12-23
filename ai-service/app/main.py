from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import router as ai_router, get_vector_store
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title="SupportAI Generative AI & RAG Service",
    version="1.0.0",
    description="FastAPI microservice for Gemini Agent tool calling and Qdrant RAG pipeline",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ai_router)


@app.get("/health")
def health_check():
    qdrant_mode = "cloud" if settings.qdrant_url else "local"
    return {
        "status": "ok",
        "service": "supportai-ai-service",
        "qdrant_mode": qdrant_mode,
        "gemini_configured": bool(settings.gemini_api_key),
    }

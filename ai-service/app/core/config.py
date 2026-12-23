from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    port: int = 8000
    gemini_api_key: str = ""
    gemini_chat_model: str = "gemini-2.5-flash"
    gemini_embedding_model: str = "gemini-embedding-001"
    qdrant_url: str = ""
    qdrant_api_key: str = ""
    qdrant_collection: str = "supportai_knowledge"
    qdrant_local_path: str = "./qdrant_data"
    node_backend_url: str = "http://localhost:5000"
    internal_api_secret: str = "dev-internal-secret-change-in-prod"
    embedding_dimension: int = 768

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()

import logging
from typing import List, Optional
from google import genai
from google.genai import types
from app.core.config import get_settings

logger = logging.getLogger(__name__)

FALLBACK_EMBEDDING_MODEL = "gemini-embedding-001"


class EmbeddingService:
    """Generates dense vector embeddings using Google Gemini Embeddings API."""

    def __init__(self, api_key: Optional[str] = None, model: Optional[str] = None):
        settings = get_settings()
        self.api_key = api_key if api_key is not None else settings.gemini_api_key
        configured_model = model or settings.gemini_embedding_model
        # text-embedding-004 is deprecated/removed on Gemini v1; upgrade automatically
        if configured_model == "text-embedding-004":
            logger.warning(
                "GEMINI_EMBEDDING_MODEL=text-embedding-004 is deprecated; using %s instead.",
                FALLBACK_EMBEDDING_MODEL,
            )
            configured_model = FALLBACK_EMBEDDING_MODEL
        self.model = configured_model
        self.output_dimensionality = settings.embedding_dimension
        self._client: Optional[genai.Client] = None

    def _get_client(self) -> genai.Client:
        if not self.api_key:
            raise RuntimeError(
                "GEMINI_API_KEY is not configured. Please set GEMINI_API_KEY in ai-service/.env."
            )
        if self._client is None:
            self._client = genai.Client(api_key=self.api_key)
        return self._client

    def _embed_with_fallback(self, contents, task_type: str):
        client = self._get_client()
        config_kwargs = {"task_type": task_type}
        if "gemini-embedding" in self.model:
            config_kwargs["output_dimensionality"] = self.output_dimensionality

        try:
            return client.models.embed_content(
                model=self.model,
                contents=contents,
                config=types.EmbedContentConfig(**config_kwargs),
            )
        except Exception as exc:
            if "NOT_FOUND" in str(exc) and self.model != FALLBACK_EMBEDDING_MODEL:
                logger.warning(
                    "Embedding model '%s' returned NOT_FOUND; retrying with '%s'.",
                    self.model,
                    FALLBACK_EMBEDDING_MODEL,
                )
                self.model = FALLBACK_EMBEDDING_MODEL
                return client.models.embed_content(
                    model=self.model,
                    contents=contents,
                    config=types.EmbedContentConfig(
                        task_type=task_type,
                        output_dimensionality=self.output_dimensionality,
                    ),
                )
            raise

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        vectors: List[List[float]] = []
        # Process in batches to respect free-tier payload limits
        batch_size = 50
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            response = self._embed_with_fallback(batch, task_type="RETRIEVAL_DOCUMENT")
            for emb in response.embeddings:
                vectors.append(list(emb.values))
        return vectors

    def embed_query(self, query: str) -> List[float]:
        response = self._embed_with_fallback(query, task_type="RETRIEVAL_QUERY")
        return list(response.embeddings[0].values)

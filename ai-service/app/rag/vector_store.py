import uuid
from typing import Any, Dict, List, Optional
from qdrant_client import QdrantClient
from qdrant_client.http import models as qdrant_models
from app.core.config import get_settings


class VectorStore:
    """Qdrant vector database wrapper supporting Qdrant Cloud and local persistent Qdrant."""

    def __init__(
        self,
        client: Optional[QdrantClient] = None,
        collection_name: Optional[str] = None,
        vector_size: Optional[int] = None,
    ):
        settings = get_settings()
        self.collection_name = collection_name or settings.qdrant_collection
        self.vector_size = vector_size or settings.embedding_dimension
        self._is_remote = bool(client is None and settings.qdrant_url)

        if client is not None:
            self.client = client
        elif settings.qdrant_url:
            self.client = QdrantClient(
                url=settings.qdrant_url,
                api_key=settings.qdrant_api_key or None,
                timeout=30,
            )
        else:
            self.client = QdrantClient(path=settings.qdrant_local_path)

    def has_collection(self) -> bool:
        existing = [c.name for c in self.client.get_collections().collections]
        return self.collection_name in existing

    def ensure_collection(self, vector_size: Optional[int] = None) -> None:
        size = vector_size or self.vector_size
        existing = [c.name for c in self.client.get_collections().collections]
        if self.collection_name not in existing:
            self.client.create_collection(
                collection_name=self.collection_name,
                vectors_config=qdrant_models.VectorParams(
                    size=size,
                    distance=qdrant_models.Distance.COSINE,
                ),
            )
        # Ensure payload index on document_id for fast filtered deletion on remote Qdrant Cloud
        if self._is_remote:
            try:
                self.client.create_payload_index(
                    collection_name=self.collection_name,
                    field_name="document_id",
                    field_schema=qdrant_models.PayloadSchemaType.KEYWORD,
                )
            except Exception:
                pass

    def upsert_chunks(
        self,
        document_id: str,
        filename: str,
        uploaded_by: str,
        chunks: List[str],
        embeddings: List[List[float]],
    ) -> int:
        if not chunks or not embeddings:
            return 0
        self.ensure_collection(vector_size=len(embeddings[0]))

        points = []
        for idx, (chunk_text, vector) in enumerate(zip(chunks, embeddings)):
            point_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, f"{document_id}:{idx}"))
            points.append(
                qdrant_models.PointStruct(
                    id=point_id,
                    vector=vector,
                    payload={
                        "document_id": document_id,
                        "filename": filename,
                        "uploaded_by": uploaded_by,
                        "chunk_index": idx,
                        "text": chunk_text,
                    },
                )
            )

        self.client.upsert(collection_name=self.collection_name, points=points)
        return len(points)

    def delete_document(self, document_id: str) -> None:
        existing = [c.name for c in self.client.get_collections().collections]
        if self.collection_name not in existing:
            return
        self.client.delete(
            collection_name=self.collection_name,
            points_selector=qdrant_models.FilterSelector(
                filter=qdrant_models.Filter(
                    must=[
                        qdrant_models.FieldCondition(
                            key="document_id",
                            match=qdrant_models.MatchValue(value=document_id),
                        )
                    ]
                )
            ),
        )

    def search(
        self,
        query_vector: List[float],
        top_k: int = 4,
        score_threshold: float = 0.45,
    ) -> List[Dict[str, Any]]:
        existing = [c.name for c in self.client.get_collections().collections]
        if self.collection_name not in existing:
            return []

        response = self.client.query_points(
            collection_name=self.collection_name,
            query=query_vector,
            limit=top_k,
            score_threshold=score_threshold,
            with_payload=True,
        )
        results = []
        for hit in response.points:
            payload = hit.payload or {}
            results.append(
                {
                    "documentId": payload.get("document_id", ""),
                    "filename": payload.get("filename", "Unknown Document"),
                    "chunkIndex": payload.get("chunk_index", 0),
                    "score": round(float(hit.score), 4),
                    "text": payload.get("text", ""),
                    "snippet": (payload.get("text", "")[:220] + "...")
                    if len(payload.get("text", "")) > 220
                    else payload.get("text", ""),
                }
            )
        return results

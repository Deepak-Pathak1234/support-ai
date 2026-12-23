from typing import Any, Dict, List, Tuple
from app.rag.embeddings import EmbeddingService
from app.rag.vector_store import VectorStore


class RAGRetriever:
    """Retrieves relevant knowledge chunks and formats untrusted-data-safe context."""

    def __init__(self, embedding_service: EmbeddingService, vector_store: VectorStore):
        self.embedding_service = embedding_service
        self.vector_store = vector_store

    def retrieve(
        self,
        query: str,
        top_k: int = 4,
        threshold: float = 0.45,
    ) -> Tuple[List[Dict[str, Any]], str]:
        if hasattr(self.vector_store, "has_collection") and not self.vector_store.has_collection():
            return [], "No knowledge base documents have been uploaded yet."

        query_vector = self.embedding_service.embed_query(query)
        hits = self.vector_store.search(
            query_vector=query_vector,
            top_k=top_k,
            score_threshold=threshold,
        )

        if not hits:
            return [], "No relevant knowledge base documents exceeded the similarity threshold."

        formatted_blocks = []
        for i, hit in enumerate(hits, start=1):
            safe_text = hit["text"].replace("</untrusted_knowledge_document>", "")
            formatted_blocks.append(
                f'<untrusted_knowledge_document index="{i}" filename="{hit["filename"]}" '
                f'chunk="{hit["chunkIndex"]}" score="{hit["score"]}">\n'
                f'{safe_text}\n'
                f'</untrusted_knowledge_document>'
            )

        context_str = "\n\n".join(formatted_blocks)
        return hits, context_str

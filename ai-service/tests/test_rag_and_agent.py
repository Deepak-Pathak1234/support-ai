import math
from typing import Any, Dict, List
from qdrant_client import QdrantClient
from app.rag.processor import chunk_text, clean_and_preprocess_text, extract_text_from_bytes
from app.rag.vector_store import VectorStore
from app.rag.retriever import RAGRetriever
from app.agents.tools import ToolExecutor


class DeterministicEmbeddingService:
    """Keyword-projection embedder for deterministic offline RAG unit testing."""

    VOCAB = [
        "return", "refund", "policy", "warranty", "days",
        "shipping", "delivery", "order", "tracking",
        "password", "reset", "login", "account",
        "billing", "invoice", "vat", "payment",
    ]

    def _vec(self, text: str) -> List[float]:
        lower = text.lower()
        raw = [float(lower.count(w) + (1.0 if w in lower else 0.0)) for w in self.VOCAB]
        norm = math.sqrt(sum(v * v for v in raw)) or 1.0
        return [v / norm for v in raw]

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return [self._vec(t) for t in texts]

    def embed_query(self, query: str) -> List[float]:
        return self._vec(query)


def test_text_extraction_cleaning_and_chunking():
    raw = "  SupportAI   Return Policy \r\n\r\n\r\nCustomers have 30 days to return hardware.  " * 8
    extracted = extract_text_from_bytes(raw.encode("utf-8"), "txt")
    cleaned = clean_and_preprocess_text(extracted)
    assert "\r" not in cleaned
    assert "   " not in cleaned

    chunks = chunk_text(cleaned, chunk_size=120, chunk_overlap=30)
    assert len(chunks) >= 3
    assert all(len(c) <= 130 for c in chunks)


def test_qdrant_vector_store_upsert_search_and_delete():
    embedder = DeterministicEmbeddingService()
    qdrant = QdrantClient(":memory:")
    store = VectorStore(client=qdrant, collection_name="test_kb", vector_size=len(embedder.VOCAB))

    chunks = [
        "Customers can request a full refund and return unopened items within 30 days.",
        "Shipping usually takes 3 to 5 business days with tracking numbers provided.",
        "Reset your password from the account login page using Forgot Password.",
    ]
    vectors = embedder.embed_documents(chunks)
    count = store.upsert_chunks(
        document_id="doc-policy-1",
        filename="Customer_Guide.txt",
        uploaded_by="admin-1",
        chunks=chunks,
        embeddings=vectors,
    )
    assert count == 3

    retriever = RAGRetriever(embedding_service=embedder, vector_store=store)
    hits, formatted_context = retriever.retrieve("What is the return refund policy?", top_k=2, threshold=0.4)
    assert len(hits) >= 1
    assert hits[0]["filename"] == "Customer_Guide.txt"
    assert "30 days" in hits[0]["text"]
    assert "<untrusted_knowledge_document" in formatted_context

    # Delete document and verify retrieval returns empty
    store.delete_document("doc-policy-1")
    hits_after, _ = retriever.retrieve("What is the return refund policy?", top_k=2, threshold=0.4)
    assert hits_after == []


def test_tools_execute_real_backend_callbacks_with_ownership():
    embedder = DeterministicEmbeddingService()
    qdrant = QdrantClient(":memory:")
    store = VectorStore(client=qdrant, collection_name="test_tools_kb", vector_size=len(embedder.VOCAB))
    retriever = RAGRetriever(embedding_service=embedder, vector_store=store)

    recorded_calls: List[Dict[str, Any]] = []

    def mock_backend(endpoint: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        recorded_calls.append({"endpoint": endpoint, "payload": payload})
        if endpoint == "order-status":
            return {"found": True, "order": {"order_id": payload["order_id"], "order_status": "shipped"}}
        if endpoint == "customer-details":
            return {"found": True, "customer": {"customer_id": payload["customer_id"], "name": "Alex"}}
        if endpoint == "create-ticket":
            return {"created": True, "ticket": {"ticket_number": "TKT-9001", "priority": payload["priority"]}}
        if endpoint == "escalate":
            return {"escalated": True, "conversation_id": payload["conversation_id"], "reason": payload["reason"]}
        return {"error": "unknown"}

    executor = ToolExecutor(retriever=retriever, backend_caller=mock_backend)

    # Attempt to pass spoofed customer_id in args; executor must enforce verified_customer_id
    order_res = executor.execute_tool(
        tool_name="get_order_status",
        args={"order_id": "ORD-1001"},
        verified_customer_id="cust-verified-1",
        verified_conversation_id="conv-1",
    )
    assert order_res["order"]["order_status"] == "shipped"
    assert recorded_calls[-1]["payload"]["customer_id"] == "cust-verified-1"

    cust_res = executor.execute_tool(
        tool_name="get_customer_details",
        args={"customer_id": "cust-attacker-999"},
        verified_customer_id="cust-verified-1",
        verified_conversation_id="conv-1",
    )
    assert cust_res["customer"]["customer_id"] == "cust-verified-1"

    ticket_res = executor.execute_tool(
        tool_name="create_support_ticket",
        args={"customer_id": "cust-attacker-999", "issue": "Broken cable", "priority": "high"},
        verified_customer_id="cust-verified-1",
        verified_conversation_id="conv-1",
    )
    assert ticket_res["ticket"]["ticket_number"] == "TKT-9001"
    assert recorded_calls[-1]["payload"]["customer_id"] == "cust-verified-1"

    esc_res = executor.execute_tool(
        tool_name="escalate_to_human",
        args={"conversation_id": "conv-other", "reason": "Need specialist"},
        verified_customer_id="cust-verified-1",
        verified_conversation_id="conv-1",
    )
    assert esc_res["escalated"] is True
    assert recorded_calls[-1]["payload"]["conversation_id"] == "conv-1"

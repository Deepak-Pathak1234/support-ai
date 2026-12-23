import logging
from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile
from app.core.config import get_settings
from app.rag.processor import chunk_text, clean_and_preprocess_text, extract_text_from_bytes
from app.rag.embeddings import EmbeddingService
from app.rag.vector_store import VectorStore
from app.rag.retriever import RAGRetriever
from app.agents.tools import ToolExecutor
from app.agents.support_agent import SupportAgent
from app.api.schemas import ChatRequest, ConfirmActionRequest, SearchRequest, SummarizeRequest

logger = logging.getLogger(__name__)
router = APIRouter()

_vector_store: VectorStore | None = None


def get_vector_store() -> VectorStore:
    global _vector_store
    if _vector_store is None:
        _vector_store = VectorStore()
    return _vector_store


def verify_internal_secret(x_internal_secret: str = Header(default="")) -> None:
    settings = get_settings()
    if not x_internal_secret or x_internal_secret != settings.internal_api_secret:
        raise HTTPException(status_code=403, detail="Forbidden: invalid internal secret")


def get_agent_deps():
    embedding_service = EmbeddingService()
    vector_store = get_vector_store()
    retriever = RAGRetriever(embedding_service=embedding_service, vector_store=vector_store)
    tool_executor = ToolExecutor(retriever=retriever)
    agent = SupportAgent(tool_executor=tool_executor)
    return embedding_service, vector_store, retriever, agent


@router.post("/ai/ingest", dependencies=[Depends(verify_internal_secret)])
async def ingest_document(
    document_id: str = Form(...),
    filename: str = Form(...),
    file_type: str = Form(...),
    uploaded_by: str = Form(...),
    chunk_size: int = Form(800),
    chunk_overlap: int = Form(150),
    file: UploadFile = File(...),
):
    try:
        file_bytes = await file.read()
        raw_text = extract_text_from_bytes(file_bytes, file_type)
        cleaned = clean_and_preprocess_text(raw_text)
        if not cleaned:
            raise HTTPException(status_code=400, detail="No readable text extracted from document")

        chunks = chunk_text(cleaned, chunk_size=chunk_size, chunk_overlap=chunk_overlap)
        if not chunks:
            raise HTTPException(status_code=400, detail="Document produced zero text chunks")

        embedding_service = EmbeddingService()
        vectors = embedding_service.embed_documents(chunks)
        vector_store = get_vector_store()
        stored_count = vector_store.upsert_chunks(
            document_id=document_id,
            filename=filename,
            uploaded_by=uploaded_by,
            chunks=chunks,
            embeddings=vectors,
        )

        return {
            "status": "completed",
            "document_id": document_id,
            "filename": filename,
            "chunk_count": stored_count,
            "character_count": len(cleaned),
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Error in /ai/ingest")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.delete("/ai/documents/{document_id}", dependencies=[Depends(verify_internal_secret)])
async def delete_document_vectors(document_id: str):
    try:
        vector_store = get_vector_store()
        vector_store.delete_document(document_id)
        return {"status": "deleted", "document_id": document_id}
    except Exception as exc:
        logger.exception("Error in /ai/chat")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/ai/search", dependencies=[Depends(verify_internal_secret)])
async def search_knowledge_base(payload: SearchRequest):
    try:
        _, _, retriever, _ = get_agent_deps()
        hits, _ = retriever.retrieve(
            query=payload.query,
            top_k=payload.top_k,
            threshold=payload.threshold,
        )
        return {"query": payload.query, "count": len(hits), "results": hits}
    except Exception as exc:
        logger.exception("Error in /ai/chat")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/ai/chat", dependencies=[Depends(verify_internal_secret)])
async def ai_chat(payload: ChatRequest):
    try:
        _, _, _, agent = get_agent_deps()
        result = agent.run_chat_turn(
            conversation_id=payload.conversation_id,
            customer_id=payload.customer_id,
            message=payload.message,
            history=[h.model_dump() for h in payload.history],
            ai_config=payload.ai_config.model_dump(),
        )
        return result
    except Exception as exc:
        logger.exception("Error in /ai/chat")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/ai/confirm-action", dependencies=[Depends(verify_internal_secret)])
async def confirm_action(payload: ConfirmActionRequest):
    try:
        _, _, _, agent = get_agent_deps()
        result = agent.execute_confirmed_action(
            conversation_id=payload.conversation_id,
            customer_id=payload.customer_id,
            action=payload.action,
            approved=payload.approved,
        )
        return result
    except Exception as exc:
        logger.exception("Error in /ai/chat")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/ai/summarize", dependencies=[Depends(verify_internal_secret)])
async def summarize_conversation(payload: SummarizeRequest):
    try:
        _, _, _, agent = get_agent_deps()
        summary = agent.summarize_conversation([m.model_dump() for m in payload.messages])
        return {"conversation_id": payload.conversation_id, "summary": summary}
    except Exception as exc:
        logger.exception("Error in /ai/chat")
        raise HTTPException(status_code=500, detail=str(exc)) from exc

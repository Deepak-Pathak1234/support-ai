from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=1000)
    top_k: int = Field(default=4, ge=1, le=15)
    threshold: float = Field(default=0.45, ge=0.0, le=1.0)


class HistoryMessage(BaseModel):
    role: str
    content: str


class AIConfigPayload(BaseModel):
    system_prompt: str = "You are SupportAI."
    temperature: float = 0.2
    retrieval_threshold: float = 0.45
    top_k: int = 4
    escalation_rules: Dict[str, Any] = Field(default_factory=dict)


class ChatRequest(BaseModel):
    conversation_id: str
    customer_id: str
    message: str = Field(..., min_length=1, max_length=4000)
    history: List[HistoryMessage] = Field(default_factory=list)
    ai_config: AIConfigPayload = Field(default_factory=AIConfigPayload)


class ConfirmActionRequest(BaseModel):
    conversation_id: str
    customer_id: str
    action: Dict[str, Any]
    approved: bool
    history: List[HistoryMessage] = Field(default_factory=list)
    ai_config: Optional[AIConfigPayload] = None


class SummarizeRequest(BaseModel):
    conversation_id: str
    messages: List[HistoryMessage]

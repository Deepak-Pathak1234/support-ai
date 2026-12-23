from typing import Any, Callable, Dict, List
import httpx
from google.genai import types
from app.core.config import get_settings
from app.rag.retriever import RAGRetriever


SENSITIVE_TOOLS = {"create_support_ticket", "escalate_to_human"}


def get_gemini_tool_declarations() -> List[types.Tool]:
    """Declare the 5 authorized support tools for Gemini function calling."""
    declarations = [
        types.FunctionDeclaration(
            name="search_knowledge_base",
            description="Search company documentation, policies, FAQs, and troubleshooting guides using semantic vector search.",
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "query": types.Schema(
                        type=types.Type.STRING,
                        description="Natural language search query for the company knowledge base.",
                    ),
                },
                required=["query"],
            ),
        ),
        types.FunctionDeclaration(
            name="get_order_status",
            description="Retrieve real-time order status, tracking number, items, and delivery estimate for an order ID from MongoDB.",
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "order_id": types.Schema(
                        type=types.Type.STRING,
                        description="Order identifier such as ORD-1001.",
                    ),
                },
                required=["order_id"],
            ),
        ),
        types.FunctionDeclaration(
            name="get_customer_details",
            description="Retrieve verified account details (name, email, company, order/ticket counts) for the authenticated customer.",
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "customer_id": types.Schema(
                        type=types.Type.STRING,
                        description="Authenticated customer ID.",
                    ),
                },
                required=["customer_id"],
            ),
        ),
        types.FunctionDeclaration(
            name="create_support_ticket",
            description="Create a support ticket in MongoDB for the customer's issue.",
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "customer_id": types.Schema(
                        type=types.Type.STRING,
                        description="Authenticated customer ID.",
                    ),
                    "issue": types.Schema(
                        type=types.Type.STRING,
                        description="Detailed description of the customer's issue.",
                    ),
                    "priority": types.Schema(
                        type=types.Type.STRING,
                        description="Ticket priority: low, medium, high, or urgent.",
                    ),
                },
                required=["customer_id", "issue", "priority"],
            ),
        ),
        types.FunctionDeclaration(
            name="escalate_to_human",
            description="Escalate the current conversation to a human support agent queue.",
            parameters=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "conversation_id": types.Schema(
                        type=types.Type.STRING,
                        description="Current conversation ID.",
                    ),
                    "reason": types.Schema(
                        type=types.Type.STRING,
                        description="Clear summary of why human assistance is needed.",
                    ),
                },
                required=["conversation_id", "reason"],
            ),
        ),
    ]
    return [types.Tool(function_declarations=declarations)]


class ToolExecutor:
    """Executes authorized backend and RAG tools with strict customer ownership enforcement."""

    def __init__(
        self,
        retriever: RAGRetriever,
        backend_caller: Callable[[str, Dict[str, Any]], Dict[str, Any]] | None = None,
    ):
        self.retriever = retriever
        self.settings = get_settings()
        self._backend_caller = backend_caller

    def _call_node_internal(self, endpoint: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        if self._backend_caller is not None:
            return self._backend_caller(endpoint, payload)

        url = f"{self.settings.node_backend_url.rstrip('/')}/api/internal/tools/{endpoint}"
        headers = {"X-Internal-Secret": self.settings.internal_api_secret}
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(url, json=payload, headers=headers)
            if resp.status_code >= 400:
                try:
                    detail = resp.json().get("error", resp.text)
                except Exception:
                    detail = resp.text
                return {"error": detail, "status_code": resp.status_code}
            return resp.json()

    def search_knowledge_base(
        self, query: str, top_k: int = 4, threshold: float = 0.45
    ) -> Dict[str, Any]:
        hits, context_str = self.retriever.retrieve(query=query, top_k=top_k, threshold=threshold)
        return {
            "found": len(hits) > 0,
            "count": len(hits),
            "results": [
                {
                    "documentId": h["documentId"],
                    "filename": h["filename"],
                    "chunkIndex": h["chunkIndex"],
                    "score": h["score"],
                    "snippet": h["snippet"],
                    "text": h["text"],
                }
                for h in hits
            ],
            "formatted_context": context_str,
        }

    def get_order_status(self, order_id: str, verified_customer_id: str) -> Dict[str, Any]:
        return self._call_node_internal(
            "order-status",
            {"order_id": order_id, "customer_id": verified_customer_id},
        )

    def get_customer_details(
        self, customer_id: str, verified_customer_id: str
    ) -> Dict[str, Any]:
        # Always scope to the verified authenticated customer_id
        return self._call_node_internal(
            "customer-details",
            {
                "customer_id": verified_customer_id,
                "requesting_customer_id": verified_customer_id,
            },
        )

    def create_support_ticket(
        self,
        customer_id: str,
        issue: str,
        priority: str,
        verified_customer_id: str,
        verified_conversation_id: str,
    ) -> Dict[str, Any]:
        return self._call_node_internal(
            "create-ticket",
            {
                "customer_id": verified_customer_id,
                "conversation_id": verified_conversation_id,
                "issue": issue,
                "priority": priority,
            },
        )

    def escalate_to_human(
        self,
        conversation_id: str,
        reason: str,
        verified_customer_id: str,
        verified_conversation_id: str,
    ) -> Dict[str, Any]:
        return self._call_node_internal(
            "escalate",
            {
                "conversation_id": verified_conversation_id,
                "customer_id": verified_customer_id,
                "reason": reason,
            },
        )

    def execute_tool(
        self,
        tool_name: str,
        args: Dict[str, Any],
        verified_customer_id: str,
        verified_conversation_id: str,
        top_k: int = 4,
        threshold: float = 0.45,
    ) -> Dict[str, Any]:
        if tool_name == "search_knowledge_base":
            return self.search_knowledge_base(
                query=str(args.get("query", "")),
                top_k=top_k,
                threshold=threshold,
            )
        if tool_name == "get_order_status":
            return self.get_order_status(
                order_id=str(args.get("order_id", "")),
                verified_customer_id=verified_customer_id,
            )
        if tool_name == "get_customer_details":
            return self.get_customer_details(
                customer_id=str(args.get("customer_id", verified_customer_id)),
                verified_customer_id=verified_customer_id,
            )
        if tool_name == "create_support_ticket":
            return self.create_support_ticket(
                customer_id=verified_customer_id,
                issue=str(args.get("issue", "")),
                priority=str(args.get("priority", "medium")),
                verified_customer_id=verified_customer_id,
                verified_conversation_id=verified_conversation_id,
            )
        if tool_name == "escalate_to_human":
            return self.escalate_to_human(
                conversation_id=verified_conversation_id,
                reason=str(args.get("reason", "Customer requested human support")),
                verified_customer_id=verified_customer_id,
                verified_conversation_id=verified_conversation_id,
            )
        return {"error": f"Unknown tool: {tool_name}"}

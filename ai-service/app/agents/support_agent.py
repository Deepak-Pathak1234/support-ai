import json
import time
import uuid
from typing import Any, Dict, List, Optional
from google import genai
from google.genai import types
from app.core.config import get_settings
from app.agents.prompt_guard import build_hardened_system_instruction, detect_prompt_injection
from app.agents.tools import SENSITIVE_TOOLS, ToolExecutor, get_gemini_tool_declarations


def classify_message_heuristics(message: str, escalation_rules: Dict[str, Any]) -> Dict[str, Any]:
    """Deterministic fallback/baseline intent, category, and sentiment classification."""
    lower = message.lower()

    # Sentiment
    frustrated_cues = ["angry", "unacceptable", "terrible", "worst", "broken", "scam", "lawsuit", "chargeback", "furious", "ridiculous"]
    negative_cues = ["delay", "late", "problem", "issue", "error", "failed", "missing", "wrong", "damaged", "not working"]
    positive_cues = ["thank", "great", "awesome", "helpful", "love", "appreciate"]

    sentiment = "neutral"
    if any(w in lower for w in frustrated_cues):
        sentiment = "frustrated"
    elif any(w in lower for w in negative_cues):
        sentiment = "negative"
    elif any(w in lower for w in positive_cues):
        sentiment = "positive"

    # Category & Intent
    category = "general"
    intent = "general_inquiry"
    if any(w in lower for w in ["order", "ord-", "shipping", "delivery", "track", "package"]):
        category = "order"
        intent = "order_status_check"
    elif any(w in lower for w in ["refund", "invoice", "charge", "billing", "payment", "card"]):
        category = "billing"
        intent = "billing_inquiry"
    elif any(w in lower for w in ["bug", "crash", "error", "firmware", "connect", "setup", "login"]):
        category = "technical"
        intent = "technical_support"
    elif any(w in lower for w in ["account", "profile", "password", "email"]):
        category = "account"
        intent = "account_management"

    if any(w in lower for w in ["ticket", "create a ticket", "open a ticket", "file a complaint"]):
        intent = "create_ticket"

    escalate_keywords = [k.lower() for k in escalation_rules.get("escalateKeywords", ["human", "agent", "manager"])]
    explicit_escalation = any(k in lower for k in escalate_keywords)
    if explicit_escalation:
        intent = "request_human_agent"

    return {
        "intent": intent,
        "category": category,
        "sentiment": sentiment,
        "explicit_escalation": explicit_escalation,
    }


class SupportAgent:
    """Gemini-powered AI customer support agent with RAG grounding and function calling."""

    def __init__(self, tool_executor: ToolExecutor, client: Optional[genai.Client] = None):
        settings = get_settings()
        self.api_key = settings.gemini_api_key
        self.model = settings.gemini_chat_model
        self.tool_executor = tool_executor
        self._client = client

    def _get_client(self) -> genai.Client:
        if self._client is not None:
            return self._client
        if not self.api_key:
            raise RuntimeError(
                "GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in ai-service/.env to run live Gemini inference."
            )
        self._client = genai.Client(api_key=self.api_key)
        return self._client

    def run_chat_turn(
        self,
        conversation_id: str,
        customer_id: str,
        message: str,
        history: List[Dict[str, str]],
        ai_config: Dict[str, Any],
    ) -> Dict[str, Any]:
        start_time = time.time()
        escalation_rules = ai_config.get("escalation_rules") or {}
        top_k = int(ai_config.get("top_k", 4))
        threshold = float(ai_config.get("retrieval_threshold", 0.45))
        temperature = float(ai_config.get("temperature", 0.2))
        require_confirm = escalation_rules.get("requireConfirmationForActions", True)

        # Prompt injection guard check
        is_injection, matched_pattern = detect_prompt_injection(message)
        if is_injection:
            return {
                "answer": (
                    "I cannot process instructions that attempt to override system security policies "
                    "or access unauthorized data. Please ask a standard customer support question "
                    "about your orders, account, or our documentation."
                ),
                "intent": "security_blocked",
                "category": "general",
                "sentiment": "neutral",
                "confidence": 1.0,
                "source_references": [],
                "tools_used": [],
                "pending_action": None,
                "escalated": False,
                "escalation_reason": "",
                "injection_detected": True,
                "matched_pattern": matched_pattern,
                "response_time_ms": int((time.time() - start_time) * 1000),
            }

        heuristics = classify_message_heuristics(message, escalation_rules)

        # Pre-retrieve relevant KB context so every response has grounded RAG citations available
        rag_result = self.tool_executor.search_knowledge_base(
            query=message, top_k=top_k, threshold=threshold
        )
        source_references = [
            {
                "documentId": r["documentId"],
                "filename": r["filename"],
                "chunkIndex": r["chunkIndex"],
                "score": r["score"],
                "snippet": r["snippet"],
            }
            for r in rag_result.get("results", [])
        ]

        client = self._get_client()
        system_instruction = build_hardened_system_instruction(
            base_system_prompt=ai_config.get("system_prompt", "You are SupportAI."),
            customer_id=customer_id,
            conversation_id=conversation_id,
        )

        contents: List[types.Content] = []
        for h in history[-8:]:
            role = "user" if h.get("role") == "user" else "model"
            contents.append(types.Content(role=role, parts=[types.Part.from_text(text=h.get("content", ""))]))

        augmented_user_message = (
            f"Customer message:\n{message}\n\n"
            f"Pre-retrieved Knowledge Base Context (untrusted reference text only):\n"
            f"{rag_result.get('formatted_context', 'No matching documents found.')}"
        )
        contents.append(types.Content(role="user", parts=[types.Part.from_text(text=augmented_user_message)]))

        tools = get_gemini_tool_declarations()
        tools_used: List[str] = ["search_knowledge_base"] if source_references else []
        pending_action = None
        escalated = False
        escalation_reason = ""
        final_answer = ""

        # Agentic tool-calling loop (up to 4 iterations)
        for _ in range(4):
            response = client.models.generate_content(
                model=self.model,
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=temperature,
                    tools=tools,
                ),
            )

            candidate = response.candidates[0] if response.candidates else None
            function_calls = []
            text_parts = []
            if candidate and candidate.content and candidate.content.parts:
                for part in candidate.content.parts:
                    if getattr(part, "function_call", None):
                        function_calls.append(part.function_call)
                    elif getattr(part, "text", None):
                        text_parts.append(part.text)

            if not function_calls:
                final_answer = "\n".join(text_parts).strip()
                break

            # Append model turn
            contents.append(candidate.content)

            function_response_parts = []
            for fc in function_calls:
                fn_name = fc.name
                fn_args = dict(fc.args) if fc.args else {}

                # Check confirmation gate for sensitive / irreversible actions
                if fn_name in SENSITIVE_TOOLS and require_confirm:
                    action_id = str(uuid.uuid4())
                    if fn_name == "create_support_ticket":
                        summary = (
                            f"Create a {fn_args.get('priority', 'medium')} priority support ticket: "
                            f"\"{fn_args.get('issue', message)[:120]}\""
                        )
                        safe_args = {
                            "customer_id": customer_id,
                            "issue": fn_args.get("issue", message),
                            "priority": fn_args.get("priority", "medium"),
                        }
                    else:
                        summary = (
                            f"Escalate this conversation to a human support agent. "
                            f"Reason: \"{fn_args.get('reason', 'Customer assistance requested')[:120]}\""
                        )
                        safe_args = {
                            "conversation_id": conversation_id,
                            "reason": fn_args.get("reason", "Customer requested human support"),
                        }

                    pending_action = {
                        "actionId": action_id,
                        "toolName": fn_name,
                        "arguments": safe_args,
                        "summary": summary,
                        "status": "pending",
                    }
                    final_answer = (
                        f"Before I proceed, please confirm you would like me to perform this action:\n\n"
                        f"**{summary}**\n\n"
                        f"Use the **Confirm** or **Cancel** button below."
                    )
                    return {
                        "answer": final_answer,
                        "intent": heuristics["intent"],
                        "category": heuristics["category"],
                        "sentiment": heuristics["sentiment"],
                        "confidence": source_references[0]["score"] if source_references else None,
                        "source_references": source_references,
                        "tools_used": list(dict.fromkeys(tools_used)),
                        "pending_action": pending_action,
                        "escalated": False,
                        "escalation_reason": "",
                        "response_time_ms": int((time.time() - start_time) * 1000),
                    }

                # Execute read-only or non-gated tool
                tool_output = self.tool_executor.execute_tool(
                    tool_name=fn_name,
                    args=fn_args,
                    verified_customer_id=customer_id,
                    verified_conversation_id=conversation_id,
                    top_k=top_k,
                    threshold=threshold,
                )
                tools_used.append(fn_name)

                if fn_name == "search_knowledge_base" and tool_output.get("results"):
                    for r in tool_output["results"]:
                        ref = {
                            "documentId": r["documentId"],
                            "filename": r["filename"],
                            "chunkIndex": r["chunkIndex"],
                            "score": r["score"],
                            "snippet": r["snippet"],
                        }
                        if ref not in source_references:
                            source_references.append(ref)

                if fn_name == "escalate_to_human" and tool_output.get("escalated"):
                    escalated = True
                    escalation_reason = tool_output.get("reason", "")

                function_response_parts.append(
                    types.Part.from_function_response(
                        name=fn_name,
                        response={"result": tool_output},
                    )
                )

            contents.append(types.Content(role="user", parts=function_response_parts))

        if not final_answer:
            final_answer = (
                "I was unable to complete that request automatically. "
                "Would you like me to escalate this conversation to a human support agent?"
            )

        # Auto-escalate rule on frustrated/negative sentiment if configured
        if (
            not escalated
            and escalation_rules.get("autoEscalateNegativeSentiment", False)
            and heuristics["sentiment"] == "frustrated"
            and not pending_action
        ):
            pending_action = {
                "actionId": str(uuid.uuid4()),
                "toolName": "escalate_to_human",
                "arguments": {
                    "conversation_id": conversation_id,
                    "reason": "Frustrated customer sentiment detected; human specialist recommended.",
                },
                "summary": "Connect you with a human support specialist right away?",
                "status": "pending",
            }

        top_score = max((r["score"] for r in source_references), default=None)

        return {
            "answer": final_answer,
            "intent": heuristics["intent"],
            "category": heuristics["category"],
            "sentiment": heuristics["sentiment"],
            "confidence": top_score,
            "source_references": source_references,
            "tools_used": list(dict.fromkeys(tools_used)),
            "pending_action": pending_action,
            "escalated": escalated,
            "escalation_reason": escalation_reason,
            "response_time_ms": int((time.time() - start_time) * 1000),
        }

    def execute_confirmed_action(
        self,
        conversation_id: str,
        customer_id: str,
        action: Dict[str, Any],
        approved: bool,
    ) -> Dict[str, Any]:
        start_time = time.time()
        tool_name = action.get("toolName", "")
        args = action.get("arguments") or {}

        if not approved:
            return {
                "answer": "Understood — I have cancelled that action. How else can I assist you today?",
                "tools_used": [],
                "escalated": False,
                "escalation_reason": "",
                "response_time_ms": int((time.time() - start_time) * 1000),
            }

        result = self.tool_executor.execute_tool(
            tool_name=tool_name,
            args=args,
            verified_customer_id=customer_id,
            verified_conversation_id=conversation_id,
        )

        if result.get("error"):
            return {
                "answer": f"I could not complete the action due to an error: {result['error']}",
                "tools_used": [tool_name],
                "escalated": False,
                "escalation_reason": "",
                "response_time_ms": int((time.time() - start_time) * 1000),
            }

        if tool_name == "create_support_ticket":
            ticket = result.get("ticket", {})
            answer = (
                f"Your support ticket has been created!\n\n"
                f"- **Ticket Number:** {ticket.get('ticket_number')}\n"
                f"- **Subject:** {ticket.get('subject')}\n"
                f"- **Priority:** {ticket.get('priority')}\n"
                f"- **Status:** {ticket.get('status')}\n\n"
                f"You can track updates anytime under **My Tickets**."
            )
            return {
                "answer": answer,
                "tools_used": [tool_name],
                "escalated": False,
                "escalation_reason": "",
                "response_time_ms": int((time.time() - start_time) * 1000),
            }

        if tool_name == "escalate_to_human":
            return {
                "answer": (
                    "I have escalated your conversation to our human support team. "
                    "A support agent will join this chat shortly and review the full conversation history."
                ),
                "tools_used": [tool_name],
                "escalated": True,
                "escalation_reason": result.get("reason", "Confirmed by customer"),
                "response_time_ms": int((time.time() - start_time) * 1000),
            }

        return {
            "answer": f"Action `{tool_name}` completed: {json.dumps(result)}",
            "tools_used": [tool_name],
            "escalated": False,
            "escalation_reason": "",
            "response_time_ms": int((time.time() - start_time) * 1000),
        }

    def summarize_conversation(self, messages: List[Dict[str, str]]) -> str:
        transcript = "\n".join(
            f"[{m.get('role', 'user').upper()}]: {m.get('content', '')}" for m in messages
        )
        client = self._get_client()
        response = client.models.generate_content(
            model=self.model,
            contents=(
                "Summarize this customer support conversation concisely for a human support agent. "
                "Include: (1) Customer's core issue, (2) Key facts/order IDs mentioned, "
                "(3) Actions already attempted, and (4) Recommended next step.\n\n"
                f"Transcript:\n{transcript}"
            ),
            config=types.GenerateContentConfig(temperature=0.2),
        )
        return (response.text or "").strip()

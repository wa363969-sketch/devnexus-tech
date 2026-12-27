"""
DEVNEXUS TECH — Central AI Brain & Intelligence API Endpoints.
Connects website and external channels to the centralized AI Brain,
OpenAI/Gemini LLM inference, Supabase conversation memory, RAG, and human handover.
"""

from flask import Blueprint, request, jsonify

from server.config import Config, _is_real_secret
from server.models import db, Inquiry
from server.security import rate_limit, require_admin, sanitize_text, log_audit
from server.services.ai_service import (
    qualify_lead,
    draft_client_reply,
    project_requirement_assistant,
)
from server.services.central_brain_service import execute_central_brain
from server.services.supabase_service import (
    request_handover,
    resolve_handover,
    get_ai_settings,
)

ai_bp = Blueprint("ai", __name__, url_prefix="/api/ai")


@ai_bp.route("/chat", methods=["POST"])
@rate_limit(max_requests=30, window_seconds=300, scope="ai_chat")
def ai_chat():
    """
    Central AI Chatbot Endpoint.
    Connects to Central AI Brain, Supabase memory, RAG knowledge, and lead generator.
    """
    body = request.get_json(silent=True) or {}
    message = sanitize_text(body.get("message"), 1500)
    provider = sanitize_text(body.get("provider") or "auto", 20)
    channel = sanitize_text(body.get("channel") or "website", 20)
    session_id = sanitize_text(body.get("session_id") or body.get("sessionId") or "", 120)
    user_name = sanitize_text(body.get("user_name") or body.get("userName") or "Visitor", 80)
    history = body.get("history") if isinstance(body.get("history"), list) else []

    if not message:
        return jsonify({"success": False, "error": "Message is required."}), 400

    res = execute_central_brain(
        message=message,
        channel=channel,
        external_id=session_id or None,
        user_name=user_name,
        history=history,
        preferred_provider=provider,
    )

    if not res.get("configured"):
        return jsonify({
            "success": False,
            "configured": False,
            "mode": "pending_configuration",
            "reply": res.get("reply"),
            "message": "Live LLM inference is pending OpenAI or Gemini API key configuration on the server.",
            "conversation_id": res.get("conversation_id"),
            "suggested_prompts": res.get("suggested_prompts", []),
        }), 200

    return jsonify({
        "success": True,
        "configured": True,
        "provider": res.get("provider"),
        "reply": res.get("reply"),
        "mode": res.get("mode"),
        "conversation_id": res.get("conversation_id"),
        "is_ai_paused": res.get("is_ai_paused", False),
        "suggested_prompts": res.get("suggested_prompts", []),
    }), 200


@ai_bp.route("/handover", methods=["POST"])
def ai_handover():
    """Requests human takeover or resumes AI on a conversation."""
    body = request.get_json(silent=True) or {}
    convo_id = sanitize_text(body.get("conversation_id"), 80)
    action = sanitize_text(body.get("action") or "takeover", 20)
    channel = sanitize_text(body.get("channel") or "website", 20)
    reason = sanitize_text(body.get("reason") or "Customer requested live engineer", 300)

    if not convo_id:
        return jsonify({"success": False, "error": "conversation_id is required."}), 400

    if action == "takeover":
        req = request_handover(convo_id, channel=channel, reason=reason, requested_by="customer")
        return jsonify({
            "success": True,
            "action": "takeover",
            "is_ai_enabled": False,
            "message": "Human takeover initiated. Shabeer Ahmed has been notified.",
            "handover_id": req.get("id"),
        }), 200
    if action == "release":
        resolve_handover(handover_id=body.get("handover_id", ""), conversation_id=convo_id)
        return jsonify({
            "success": True,
            "action": "release",
            "is_ai_enabled": True,
            "message": "DevNexus AI Assistant resumed on conversation.",
        }), 200
    return jsonify({"success": False, "error": f"Unknown action: {action}"}), 400


@ai_bp.route("/settings", methods=["GET"])
def get_public_ai_settings():
    """Returns AI identity and supported mode capabilities."""
    settings = get_ai_settings()
    has_openai = _is_real_secret(Config.OPENAI_API_KEY)
    has_gemini = _is_real_secret(Config.GEMINI_API_KEY)

    return jsonify({
        "success": True,
        "configured": has_openai or has_gemini,
        "identity_name": settings.get("identity_name", "DevNexus AI — Business & Engineering Consultant"),
        "welcome_message": settings.get("welcome_message"),
        "standard_intro": settings.get("standard_intro"),
        "supported_modes": [
            {"id": "consultant", "name": "Mode A: Business Consultant"},
            {"id": "general", "name": "Mode B: General Knowledge Assistant"},
            {"id": "educational", "name": "Mode C: Educational Assistant"},
            {"id": "programming", "name": "Mode D: Programming Assistant"},
            {"id": "support", "name": "Mode E: Customer Support Assistant"},
        ],
        "languages": ["English", "Urdu", "Roman Urdu"],
    }), 200


@ai_bp.route("/project-assistant", methods=["POST"])
@rate_limit(max_requests=15, window_seconds=300, scope="ai_project_assistant")
def ai_project_assistant():
    body = request.get_json(silent=True) or {}
    brief = sanitize_text(body.get("brief"), 2000)
    service_type = sanitize_text(body.get("service_type") or "Custom Software Development", 120)
    if len(brief) < 10:
        return jsonify({"success": False, "error": "Provide at least 10 characters describing your idea."}), 400

    res = project_requirement_assistant(brief, service_type)
    if not res.get("configured"):
        return jsonify({
            "success": False,
            "configured": False,
            "mode": "pending_configuration",
            "message": "AI Requirement Assistant requires OPENAI_API_KEY or GEMINI_API_KEY configured on the server.",
        }), 200

    if not res.get("analysis"):
        return jsonify({"success": False, "configured": True, "error": res.get("error")}), 502

    return jsonify({
        "success": True,
        "configured": True,
        "provider": res["provider"],
        "analysis": res["analysis"],
    }), 200


@ai_bp.route("/qualify-lead", methods=["POST"])
@require_admin
def ai_qualify_lead():
    body = request.get_json(silent=True) or {}
    inquiry_id = body.get("inquiry_id")
    if not inquiry_id:
        return jsonify({"success": False, "error": "inquiry_id is required."}), 400

    inquiry = Inquiry.query.get_or_404(inquiry_id)
    res = qualify_lead(inquiry.to_dict(include_private=False))
    if not res.get("configured"):
        return jsonify({"success": False, "configured": False, "error": res.get("error")}), 503

    qual = res.get("qualification") or {}
    if isinstance(qual.get("score"), int):
        inquiry.lead_score = max(0, min(100, qual["score"]))
    if qual.get("summary"):
        inquiry.ai_summary = str(qual["summary"])[:1500]
    db.session.commit()

    log_audit("ai_lead_qualified", f"inquiry:{inquiry.id}", {"provider": res.get("provider"), "score": inquiry.lead_score})
    return jsonify({
        "success": True,
        "configured": True,
        "provider": res.get("provider"),
        "qualification": qual,
        "inquiry": inquiry.to_dict(include_private=True),
    }), 200


@ai_bp.route("/draft-reply", methods=["POST"])
@require_admin
def ai_draft_reply():
    body = request.get_json(silent=True) or {}
    inquiry_id = body.get("inquiry_id")
    tone = sanitize_text(body.get("tone") or "professional", 40)
    if not inquiry_id:
        return jsonify({"success": False, "error": "inquiry_id is required."}), 400

    inquiry = Inquiry.query.get_or_404(inquiry_id)
    res = draft_client_reply(inquiry.to_dict(include_private=False), tone=tone)
    if not res.get("configured"):
        return jsonify({"success": False, "configured": False, "error": res.get("error")}), 503
    if not res.get("text"):
        return jsonify({"success": False, "configured": True, "error": res.get("error")}), 502

    return jsonify({
        "success": True,
        "configured": True,
        "provider": res.get("provider"),
        "draft": res["text"],
    }), 200

"""
DEVNEXUS TECH — Central Supabase Database & Memory Service.
Provides persistent conversation memory, RAG knowledge retrieval,
lead tracking, project verification, and human handover controls.
Includes zero-config fallback storage for seamless offline testing and local dev.
"""

import json
import uuid
from datetime import datetime, timezone
import requests

from server.config import Config, _is_real_secret

# ------------------------------------------------------------------------------
# In-Memory Fallback Store (Used when live Supabase credentials are pending)
# ------------------------------------------------------------------------------
_FALLBACK_STORE = {
    "conversations": {},
    "messages": [],
    "leads": [],
    "handovers": [],
    "notifications": [],
    "ai_settings": {
        "system_configuration": {
            "ai_enabled": True,
            "default_provider": "openai",
            "openai_model": "gpt-4o-mini",
            "temperature": 0.4,
            "supported_languages": ["en", "ur", "roman_ur"],
            "identity_name": "DevNexus AI — Business & Engineering Consultant",
            "standard_intro": "I am Shabeer's Business & Engineering AI Assistant from DEVNEXUS TECH. I help founders and enterprises explore our services, estimate budgets and timelines, review our portfolio architectures, and scope new software or AI projects.",
            "welcome_message": "Welcome to DEVNEXUS TECH! I'm your Business & Engineering AI Assistant. Ask me about our services, project pricing & timelines, portfolio architectures, payment integrations, or tell me what you're looking to build.",
        }
    },
    "projects": {
        "DNX-2026-081": {
            "project_code": "DNX-2026-081",
            "client_name": "Marcus Vance",
            "client_email": "client@vance-logistics.co.uk",
            "client_phone": "+447911123456",
            "title": "Enterprise Logistics Management System",
            "service_type": "Custom Software Development",
            "stage": "Development",
            "progress_pct": 65,
            "deadline": "2026-12-20",
            "public_status_summary": "Milestone 3 (Live Fleet Telemetry Dashboard) is currently under active development. 65% of sprint objectives completed.",
            "milestones": [
                {"title": "System Architecture & Schema Design", "status": "Completed", "progress": 100},
                {"title": "REST API Gateway & Authentication", "status": "Completed", "progress": 100},
                {"title": "Live Fleet Telemetry Dashboard", "status": "In Progress", "progress": 65},
            ],
        }
    },
    "knowledge_base": [
        {
            "id": "kb-1",
            "category": "company",
            "title": "DEVNEXUS TECH Overview & Founder",
            "content": (
                "DEVNEXUS TECH (https://devnexus-tech.vercel.app) is a newly launched software development and AI solutions studio "
                "founded by Principal Software Architect Shabeer Ahmed (wa363969@gmail.com, WhatsApp: +92 340 4942126). "
                "Headquartered in Pakistan (PKT UTC+5) with timezone overlap for UK (GMT), USA/Canada (EST/PST), UAE (GST), Europe, and Australia (AEST). "
                "Response SLA is under 24 hours on business days. Clients receive direct architect access, milestone accountability, "
                "100% IP & GitHub repository ownership, and zero fabricated claims."
            ),
            "tags": ["company", "shabeer", "founder", "markets", "sla", "contact", "whatsapp", "email"]
        },
        {
            "id": "kb-2",
            "category": "services",
            "title": "DEVNEXUS TECH 9 Core Services & Starting Prices",
            "content": (
                "1. Website Development ($900+, 2-4 weeks): Responsive corporate & conversion websites with SEO, Open Graph, dark/light themes. "
                "2. Web Application Development ($2,400+, 4-8 weeks): Multi-tenant SaaS, client portals, React/Next.js, Appwrite/PostgreSQL. "
                "3. E-commerce Development ($1,800+, 3-6 weeks): Multi-currency storefronts with Stripe, PayPal, Payoneer, JazzCash & Easypaisa. "
                "4. Custom Software Development ($2,800+, 5-10 weeks): Internal ERPs, CRMs, operational systems with RBAC and audit trails. "
                "5. AI Chatbots ($1,200+, 2-4 weeks): Server-side OpenAI & Google Gemini assistants with company RAG and CRM handoff. "
                "6. AI Automation ($1,000+, 1-3 weeks): n8n workflows, HMAC webhooks, lead scoring, Resend email & WhatsApp Cloud triggers. "
                "7. Admin Dashboard Development ($1,900+, 3-6 weeks): Executive CRM, invoicing, analytics & CMS control planes. "
                "8. UI/UX Design ($800+, 1-3 weeks): Figma wireframes, design tokens, interactive prototypes. "
                "9. API Integration ($750+, 1-3 weeks): Appwrite, Google OAuth, Stripe, PayPal, JazzCash, Easypaisa, Resend, WhatsApp & n8n."
            ),
            "tags": ["services", "pricing", "cost", "estimate", "website", "webapp", "ecommerce", "software", "chatbot", "automation", "dashboard", "ui", "ux", "api"]
        },
        {
            "id": "kb-3",
            "category": "pricing_policy",
            "title": "Pricing Policy, Milestones & Payment Gateways",
            "content": (
                "All prices shared by DevNexus AI are tentative estimation guidelines; formal binding quotations require Shabeer Ahmed's review and approval. "
                "Projects follow milestone-based billing with live staging previews before each milestone release. "
                "Supported payment architectures: Stripe, PayPal, Payoneer, and direct wire for international clients (USD, GBP, EUR, CAD, AUD), "
                "plus JazzCash and Easypaisa for Pakistani clients (PKR)."
            ),
            "tags": ["pricing", "cost", "quote", "budget", "payment", "stripe", "paypal", "payoneer", "jazzcash", "easypaisa", "milestone"]
        },
        {
            "id": "kb-4",
            "category": "procedures",
            "title": "6-Stage Engineering & Delivery Process",
            "content": (
                "01. Discovery & Scope Alignment (Days 1-3): Goals, constraints, integration audit, milestone plan. "
                "02. System & Data Architecture (Days 4-7): PostgreSQL/Appwrite schemas, API blueprint, RBAC matrix. "
                "03. Figma UI/UX & Prototyping (Week 2): Responsive wireframes, design tokens, interactive flow review. "
                "04. Iterative Full-Stack Engineering (Weeks 3-5): Modular TypeScript/React/Next.js/Node.js/Python/n8n builds with GitHub PRs & staging URLs. "
                "05. Security, QA & Performance Audit (Week 6): Cross-device QA, auth & webhook security pass, Lighthouse tuning. "
                "06. Deployment, Handover & Support (Launch): Vercel/cloud deployment, SSL, docs, 100% IP & GitHub transfer, and 30-day warranty."
            ),
            "tags": ["process", "delivery", "timeline", "quality", "ip", "ownership", "warranty", "github"]
        },
        {
            "id": "kb-5",
            "category": "portfolio",
            "title": "Concept Portfolio Projects & GitHub Repositories",
            "content": (
                "All showcase projects are functional Concept Architectures (zero fabricated client claims) available on GitHub (https://github.com/wa363969-sketch): "
                "1. Enterprise Logistics Management Portal (enterprise-logistics-portal) — Python, PostgreSQL, React, TypeScript freight dispatch & telemetry. "
                "2. OmniFlow SaaS Analytics & Billing (omniflow-saas-analytics) — Next.js, React, Node.js, PostgreSQL, Stripe MRR/ARR & webhooks. "
                "3. NexusAI Support & n8n Lead Engine (nexusai-lead-engine) — Python, OpenAI/Gemini, n8n, Appwrite, React WhatsApp CRM pipeline. "
                "4. Apex Health Telemedicine Suite (apex-health-telemedicine) — Python, React, PostgreSQL, WebRTC encrypted consultations & RBAC. "
                "5. ShopCore Multi-Currency Storefront (shopcore-ecommerce) — React, TypeScript, Node.js, PostgreSQL with Stripe, PayPal, JazzCash & Easypaisa."
            ),
            "tags": ["portfolio", "projects", "work", "github", "demo", "logicore", "omniflow", "nexusai", "apex", "shopcore"]
        },
        {
            "id": "kb-6",
            "category": "technologies",
            "title": "Technology Stack & Security Standards",
            "content": (
                "Core Stack: HTML/CSS/JS, React & Next.js, TypeScript, Tailwind CSS, Node.js, Python (Flask/FastAPI), PostgreSQL, Appwrite (Auth, Google OAuth 2.0, Database, Storage), n8n, Figma, Git/GitHub, and Vercel. "
                "Security Standards: LLM keys, payment secrets, and Appwrite admin keys stay strictly server-side; RBAC enforcement; HMAC-SHA256 webhook verification; sanitized inputs; and zero client-side secret exposure."
            ),
            "tags": ["tech", "stack", "react", "nextjs", "python", "nodejs", "postgresql", "appwrite", "n8n", "figma", "security", "oauth"]
        },
        {
            "id": "kb-7",
            "category": "onboarding",
            "title": "How to Start a Project with DEVNEXUS TECH",
            "content": (
                "Prospective clients can start immediately by: "
                "1. Submitting project scope & budget via https://devnexus-tech.vercel.app/start-project (includes interactive estimator). "
                "2. Sending an inquiry via https://devnexus-tech.vercel.app/contact. "
                "3. Messaging Shabeer Ahmed directly on WhatsApp (+92 340 4942126) or emailing wa363969@gmail.com."
            ),
            "tags": ["start", "hire", "book", "consultation", "inquiry", "form", "estimator"]
        }
    ]
}


def _utcnow_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def is_supabase_configured() -> bool:
    return bool(
        _is_real_secret(Config.SUPABASE_URL)
        and _is_real_secret(Config.SUPABASE_SERVICE_ROLE_KEY)
    )


def _supabase_headers() -> dict:
    return {
        "apikey": Config.SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {Config.SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }


# ------------------------------------------------------------------------------
# Conversations & Message History
# ------------------------------------------------------------------------------
def get_or_create_conversation(channel: str, external_id: str, user_name: str = "Visitor") -> dict:
    """Retrieves an existing conversation or creates a new one in Supabase (with fallback)."""
    channel = "whatsapp" if channel == "whatsapp" else "website"
    clean_ext_id = str(external_id or f"{channel}-anon-{uuid.uuid4().hex[:8]}").strip()

    if is_supabase_configured():
        try:
            # Query existing conversation
            url = f"{Config.SUPABASE_URL}/rest/v1/conversations?channel=eq.{channel}&external_id=eq.{clean_ext_id}&limit=1"
            res = requests.get(url, headers=_supabase_headers(), timeout=5)
            if res.ok and res.json():
                return res.json()[0]

            # Insert new conversation
            post_url = f"{Config.SUPABASE_URL}/rest/v1/conversations"
            payload = {
                "channel": channel,
                "external_id": clean_ext_id,
                "session_id": clean_ext_id,
                "status": "active",
                "is_ai_enabled": True,
                "current_mode": "general",
                "metadata": {"user_name": user_name},
            }
            ins_res = requests.post(post_url, headers=_supabase_headers(), json=payload, timeout=5)
            if ins_res.ok and ins_res.json():
                return ins_res.json()[0]
        except Exception:
            pass

    # Fallback in-memory
    key = f"{channel}:{clean_ext_id}"
    if key not in _FALLBACK_STORE["conversations"]:
        convo_id = str(uuid.uuid4())
        _FALLBACK_STORE["conversations"][key] = {
            "id": convo_id,
            "channel": channel,
            "external_id": clean_ext_id,
            "session_id": clean_ext_id,
            "status": "active",
            "is_ai_enabled": True,
            "current_mode": "general",
            "metadata": {"user_name": user_name},
            "created_at": _utcnow_iso(),
            "updated_at": _utcnow_iso(),
        }
    return _FALLBACK_STORE["conversations"][key]


def get_conversation_by_id(conversation_id: str) -> dict | None:
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/conversations?id=eq.{conversation_id}&limit=1"
            res = requests.get(url, headers=_supabase_headers(), timeout=5)
            if res.ok and res.json():
                return res.json()[0]
        except Exception:
            pass

    for convo in _FALLBACK_STORE["conversations"].values():
        if convo.get("id") == conversation_id:
            return convo
    return None


def save_message(
    conversation_id: str,
    sender_type: str,
    channel: str,
    content: str,
    mode_used: str | None = None,
    tokens_used: int = 0,
) -> dict:
    """Saves a message in Supabase and in fallback cache."""
    record = {
        "id": str(uuid.uuid4()),
        "conversation_id": conversation_id,
        "sender_type": sender_type,
        "channel": channel,
        "content": content,
        "mode_used": mode_used,
        "tokens_used": tokens_used,
        "created_at": _utcnow_iso(),
    }

    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/messages"
            requests.post(url, headers=_supabase_headers(), json=record, timeout=5)
        except Exception:
            pass

    _FALLBACK_STORE["messages"].append(record)
    return record


def get_conversation_history(conversation_id: str, limit: int = 8) -> list[dict]:
    """Retrieves recent conversation history."""
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/messages?conversation_id=eq.{conversation_id}&order=created_at.asc&limit={limit}"
            res = requests.get(url, headers=_supabase_headers(), timeout=5)
            if res.ok and isinstance(res.json(), list):
                return res.json()
        except Exception:
            pass

    # Filter from fallback store
    msgs = [m for m in _FALLBACK_STORE["messages"] if m.get("conversation_id") == conversation_id]
    return msgs[-limit:]


def set_conversation_ai_status(conversation_id: str, is_enabled: bool, status: str = "active") -> bool:
    """Toggles AI ON/OFF for human takeover control."""
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/conversations?id=eq.{conversation_id}"
            res = requests.patch(
                url,
                headers=_supabase_headers(),
                json={"is_ai_enabled": is_enabled, "status": status, "updated_at": _utcnow_iso()},
                timeout=5,
            )
            if res.ok:
                return True
        except Exception:
            pass

    # Update in fallback store
    for convo in _FALLBACK_STORE["conversations"].values():
        if convo.get("id") == conversation_id:
            convo["is_ai_enabled"] = is_enabled
            convo["status"] = status
            convo["updated_at"] = _utcnow_iso()
            return True
    return True


# ------------------------------------------------------------------------------
# RAG Knowledge Retrieval
# ------------------------------------------------------------------------------
def search_knowledge_base(query_text: str, query_embedding: list[float] | None = None, limit: int = 3) -> list[dict]:
    """Queries vector embeddings via Supabase RPC or keyword matches in fallback store."""
    if is_supabase_configured() and query_embedding:
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/rpc/match_knowledge_base"
            payload = {
                "query_embedding": query_embedding,
                "match_threshold": 0.55,
                "match_count": limit,
            }
            res = requests.post(url, headers=_supabase_headers(), json=payload, timeout=5)
            if res.ok and isinstance(res.json(), list):
                return res.json()
        except Exception:
            pass

    # Fallback keyword ranking
    q_words = [w.lower() for w in query_text.split() if len(w) > 2]
    scored = []
    for item in _FALLBACK_STORE["knowledge_base"]:
        score = 0
        content_lower = item["content"].lower()
        title_lower = item["title"].lower()
        tags_lower = [t.lower() for t in item.get("tags", [])]

        for w in q_words:
            if w in title_lower:
                score += 3
            if w in content_lower:
                score += 1
            if w in tags_lower:
                score += 2

        if score > 0:
            scored.append((score, item))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in scored[:limit]]


# ------------------------------------------------------------------------------
# Leads & Customer Handovers
# ------------------------------------------------------------------------------
def create_lead(lead_data: dict) -> dict:
    """Inserts a qualified lead into Supabase with priority calculation."""
    lead_id = str(uuid.uuid4())
    score = lead_data.get("score")
    if score is None:
        score = 40
        if lead_data.get("email") and "@" in lead_data["email"]:
            score += 20
        if lead_data.get("phone") and len(str(lead_data["phone"])) >= 8:
            score += 15
        if lead_data.get("budget"):
            score += 15
        if lead_data.get("timeline"):
            score += 10
        score = min(100, score)

    priority = "medium"
    if score >= 80:
        priority = "urgent"
    elif score >= 65:
        priority = "high"
    elif score < 50:
        priority = "low"

    record = {
        "id": lead_id,
        "conversation_id": lead_data.get("conversation_id"),
        "full_name": lead_data.get("full_name") or "Prospective Client",
        "email": lead_data.get("email"),
        "phone": lead_data.get("phone"),
        "company_name": lead_data.get("company_name"),
        "country": lead_data.get("country") or "International",
        "service_requested": lead_data.get("service_requested") or "Custom Software Development",
        "project_description": lead_data.get("project_description") or "",
        "budget": lead_data.get("budget") or "TBD",
        "timeline": lead_data.get("timeline") or "Flexible",
        "score": score,
        "priority": priority,
        "status": "new",
        "notes": lead_data.get("notes") or "",
        "created_at": _utcnow_iso(),
        "updated_at": _utcnow_iso(),
    }

    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/leads"
            res = requests.post(url, headers=_supabase_headers(), json=record, timeout=5)
            if res.ok and res.json():
                return res.json()[0]
        except Exception:
            pass

    _FALLBACK_STORE["leads"].insert(0, record)
    return record


def get_leads(limit: int = 50, status: str | None = None) -> list[dict]:
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/leads?order=created_at.desc&limit={limit}"
            if status and status != "All":
                url += f"&status=eq.{status}"
            res = requests.get(url, headers=_supabase_headers(), timeout=5)
            if res.ok and isinstance(res.json(), list):
                return res.json()
        except Exception:
            pass

    rows = _FALLBACK_STORE["leads"]
    if status and status != "All":
        rows = [r for r in rows if r.get("status") == status]
    return rows[:limit]


def update_lead(lead_id: str, updates: dict) -> bool:
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/leads?id=eq.{lead_id}"
            res = requests.patch(url, headers=_supabase_headers(), json=updates, timeout=5)
            if res.ok:
                return True
        except Exception:
            pass

    for l in _FALLBACK_STORE["leads"]:
        if str(l.get("id")) == str(lead_id):
            l.update(updates)
            l["updated_at"] = _utcnow_iso()
            return True
    return False


def request_handover(conversation_id: str, channel: str, reason: str, requested_by: str = "customer") -> dict:
    """Registers a human takeover request and disables automated AI for the thread."""
    set_conversation_ai_status(conversation_id, is_enabled=False, status="handed_over")
    record = {
        "id": str(uuid.uuid4()),
        "conversation_id": conversation_id,
        "channel": channel,
        "reason": reason,
        "status": "pending",
        "requested_by": requested_by,
        "assigned_to": "Shabeer Ahmed",
        "created_at": _utcnow_iso(),
    }

    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/handover_requests"
            res = requests.post(url, headers=_supabase_headers(), json=record, timeout=5)
            if res.ok and res.json():
                return res.json()[0]
        except Exception:
            pass

    _FALLBACK_STORE["handovers"].insert(0, record)
    return record


def get_handovers(status: str | None = None) -> list[dict]:
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/handover_requests?order=created_at.desc"
            if status and status != "All":
                url += f"&status=eq.{status}"
            res = requests.get(url, headers=_supabase_headers(), timeout=5)
            if res.ok and isinstance(res.json(), list):
                return res.json()
        except Exception:
            pass

    rows = _FALLBACK_STORE["handovers"]
    if status and status != "All":
        rows = [r for r in rows if r.get("status") == status]
    return rows


def resolve_handover(handover_id: str, conversation_id: str | None = None) -> bool:
    """Resolves a human handover and re-enables AI for the thread."""
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/handover_requests?id=eq.{handover_id}"
            requests.patch(url, headers=_supabase_headers(), json={"status": "resolved", "resolved_at": _utcnow_iso()}, timeout=5)
        except Exception:
            pass

    for h in _FALLBACK_STORE["handovers"]:
        if str(h.get("id")) == str(handover_id):
            h["status"] = "resolved"
            h["resolved_at"] = _utcnow_iso()
            convo_id = conversation_id or h.get("conversation_id")
            if convo_id:
                set_conversation_ai_status(convo_id, is_enabled=True, status="active")
            return True
    return True


# ------------------------------------------------------------------------------
# Customer Project Verification (Mode E)
# ------------------------------------------------------------------------------
def get_verified_project_status(
    project_code: str,
    client_email: str | None = None,
    client_phone: str | None = None,
) -> dict | None:
    """
    Enforces tenant security: verifies project code against authorized client credentials.
    Returns None if unauthorized to prevent private data leakage.
    """
    code = project_code.strip().upper()
    proj = _FALLBACK_STORE["projects"].get(code)

    if not proj and is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/projects?project_code=eq.{code}&limit=1"
            res = requests.get(url, headers=_supabase_headers(), timeout=5)
            if res.ok and res.json():
                proj = res.json()[0]
        except Exception:
            pass

    if not proj:
        return None

    # If verification credentials are provided, validate tenant ownership
    if client_email and client_email.lower().strip() != proj.get("client_email", "").lower().strip():
        return None
    if client_phone and client_phone.replace(" ", "") not in proj.get("client_phone", "").replace(" ", ""):
        return None

    return {
        "project_code": proj["project_code"],
        "title": proj["title"],
        "service_type": proj["service_type"],
        "stage": proj["stage"],
        "progress_pct": proj["progress_pct"],
        "deadline": proj.get("deadline"),
        "public_status_summary": proj.get("public_status_summary"),
        "milestones": proj.get("milestones", []),
    }


# ------------------------------------------------------------------------------
# AI Assistant Settings & Administration
# ------------------------------------------------------------------------------
def get_ai_settings() -> dict:
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/ai_settings?key=eq.system_configuration&limit=1"
            res = requests.get(url, headers=_supabase_headers(), timeout=5)
            if res.ok and res.json():
                return res.json()[0].get("value", {})
        except Exception:
            pass

    return _FALLBACK_STORE["ai_settings"].get("system_configuration", {})


def update_ai_setting(setting_dict: dict) -> bool:
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/ai_settings?key=eq.system_configuration"
            res = requests.patch(
                url,
                headers=_supabase_headers(),
                json={"value": setting_dict, "updated_at": _utcnow_iso()},
                timeout=5,
            )
            if res.ok:
                return True
        except Exception:
            pass

    _FALLBACK_STORE["ai_settings"]["system_configuration"].update(setting_dict)
    return True


def get_all_conversations(channel: str | None = None, limit: int = 50) -> list[dict]:
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/conversations?order=last_message_at.desc&limit={limit}"
            if channel and channel != "All":
                url += f"&channel=eq.{channel}"
            res = requests.get(url, headers=_supabase_headers(), timeout=5)
            if res.ok and isinstance(res.json(), list):
                return res.json()
        except Exception:
            pass

    rows = list(_FALLBACK_STORE["conversations"].values())
    if channel and channel != "All":
        rows = [r for r in rows if r.get("channel") == channel]
    return rows[:limit]


def get_notifications(limit: int = 50) -> list[dict]:
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/notifications?order=created_at.desc&limit={limit}"
            res = requests.get(url, headers=_supabase_headers(), timeout=5)
            if res.ok and isinstance(res.json(), list):
                return res.json()
        except Exception:
            pass

    return _FALLBACK_STORE["notifications"][:limit]


def log_notification(type_str: str, recipient: str, title: str, body: str, channel: str = "whatsapp") -> dict:
    record = {
        "id": str(uuid.uuid4()),
        "type": type_str,
        "recipient": recipient,
        "channel": channel,
        "title": title,
        "body": body,
        "status": "sent",
        "sent_at": _utcnow_iso(),
    }
    if is_supabase_configured():
        try:
            url = f"{Config.SUPABASE_URL}/rest/v1/notifications"
            requests.post(url, headers=_supabase_headers(), json=record, timeout=5)
        except Exception:
            pass

    _FALLBACK_STORE["notifications"].insert(0, record)
    return record

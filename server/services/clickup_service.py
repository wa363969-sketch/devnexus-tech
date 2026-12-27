"""
DEVNEXUS TECH — Server-Side ClickUp Task & Project Sync Service.
Uses CLICKUP_API_TOKEN and CLICKUP_LIST_ID strictly on the backend to mirror
new client inquiries and project milestones into ClickUp when configured.
"""

import requests

from server.config import Config, _is_real_secret

CLICKUP_API_BASE = "https://api.clickup.com/api/v2"


def is_clickup_configured() -> bool:
    return bool(
        _is_real_secret(Config.CLICKUP_API_TOKEN)
        and _is_real_secret(Config.CLICKUP_LIST_ID)
    )


def _headers() -> dict:
    return {
        "Authorization": Config.CLICKUP_API_TOKEN,
        "Content-Type": "application/json",
    }


def test_clickup_connection() -> dict:
    """Verifies ClickUp API token and target list accessibility."""
    if not _is_real_secret(Config.CLICKUP_API_TOKEN):
        return {
            "ok": False,
            "configured": False,
            "detail": "CLICKUP_API_TOKEN pending configuration.",
        }

    try:
        user_res = requests.get(f"{CLICKUP_API_BASE}/user", headers=_headers(), timeout=8)
        if not user_res.ok:
            return {
                "ok": False,
                "configured": True,
                "detail": f"ClickUp auth HTTP {user_res.status_code}: {user_res.text[:200]}",
            }
        username = (user_res.json().get("user") or {}).get("username", "authenticated")

        if not _is_real_secret(Config.CLICKUP_LIST_ID):
            return {
                "ok": False,
                "configured": False,
                "detail": f"Authenticated as {username}, but CLICKUP_LIST_ID is missing.",
            }

        list_res = requests.get(
            f"{CLICKUP_API_BASE}/list/{Config.CLICKUP_LIST_ID}",
            headers=_headers(),
            timeout=8,
        )
        if list_res.ok:
            list_name = list_res.json().get("name", Config.CLICKUP_LIST_ID)
            return {
                "ok": True,
                "configured": True,
                "detail": f"Connected as {username}; target list '{list_name}' verified.",
            }
        return {
            "ok": False,
            "configured": True,
            "detail": f"Authenticated as {username}, list check HTTP {list_res.status_code}",
        }
    except requests.RequestException as exc:
        return {"ok": False, "configured": True, "detail": str(exc)}


def create_clickup_inquiry_task(inquiry) -> dict:
    """Creates a tracked task in ClickUp for an incoming project inquiry."""
    if not is_clickup_configured():
        return {
            "synced": False,
            "configured": False,
            "detail": "ClickUp API token or List ID pending configuration.",
        }

    payload = {
        "name": f"[Lead #{inquiry.id}] {inquiry.project_type} — {inquiry.company_name or inquiry.full_name}",
        "description": (
            f"Client: {inquiry.full_name} ({inquiry.email})\n"
            f"Phone: {inquiry.phone or 'N/A'}\n"
            f"Company: {inquiry.company_name or 'N/A'}\n"
            f"Country: {inquiry.country}\n"
            f"Budget: {inquiry.budget}\n"
            f"Timeline: {inquiry.timeline or 'Flexible'}\n"
            f"Source: {inquiry.source}\n\n"
            f"Brief:\n{inquiry.message[:1800]}"
        ),
        "priority": 2,
        "tags": ["devnexus-lead", inquiry.project_type.lower().replace(" ", "-")],
    }

    try:
        res = requests.post(
            f"{CLICKUP_API_BASE}/list/{Config.CLICKUP_LIST_ID}/task",
            headers=_headers(),
            json=payload,
            timeout=8,
        )
        if res.ok:
            data = res.json()
            return {
                "synced": True,
                "configured": True,
                "task_id": data.get("id"),
                "url": data.get("url"),
                "detail": "ClickUp task created.",
            }
        return {
            "synced": False,
            "configured": True,
            "detail": f"ClickUp HTTP {res.status_code}: {res.text[:200]}",
        }
    except requests.RequestException as exc:
        return {"synced": False, "configured": True, "detail": str(exc)}

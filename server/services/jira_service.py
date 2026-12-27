"""
DEVNEXUS TECH — Server-Side Jira Cloud REST API v3 Integration.
Creates and checks Jira issues for incoming leads and engineering sprints when configured.
"""

import requests
from requests.auth import HTTPBasicAuth

from server.config import Config, _is_real_secret


def is_jira_configured() -> bool:
    return bool(
        _is_real_secret(Config.JIRA_BASE_URL)
        and _is_real_secret(Config.JIRA_EMAIL)
        and _is_real_secret(Config.JIRA_API_TOKEN)
        and _is_real_secret(Config.JIRA_PROJECT_KEY)
    )


def _auth() -> HTTPBasicAuth:
    return HTTPBasicAuth(Config.JIRA_EMAIL, Config.JIRA_API_TOKEN)


def _headers() -> dict:
    return {
        "Accept": "application/json",
        "Content-Type": "application/json",
    }


def test_jira_connection() -> dict:
    """Verifies Jira Cloud credentials and target project accessibility."""
    if not is_jira_configured():
        return {
            "ok": False,
            "configured": False,
            "detail": "Jira credentials (JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, JIRA_PROJECT_KEY) pending configuration.",
        }

    base = Config.JIRA_BASE_URL.rstrip("/")
    try:
        me_res = requests.get(f"{base}/rest/api/3/myself", auth=_auth(), headers=_headers(), timeout=8)
        if not me_res.ok:
            return {
                "ok": False,
                "configured": True,
                "detail": f"Jira auth HTTP {me_res.status_code}: {me_res.text[:200]}",
            }
        display_name = me_res.json().get("displayName", Config.JIRA_EMAIL)

        proj_res = requests.get(
            f"{base}/rest/api/3/project/{Config.JIRA_PROJECT_KEY}",
            auth=_auth(),
            headers=_headers(),
            timeout=8,
        )
        if proj_res.ok:
            proj_name = proj_res.json().get("name", Config.JIRA_PROJECT_KEY)
            return {
                "ok": True,
                "configured": True,
                "detail": f"Connected as {display_name}; project '{proj_name}' ({Config.JIRA_PROJECT_KEY}) verified.",
            }
        return {
            "ok": False,
            "configured": True,
            "detail": f"Authenticated as {display_name}, project check HTTP {proj_res.status_code}",
        }
    except requests.RequestException as exc:
        return {"ok": False, "configured": True, "detail": str(exc)}


def create_jira_inquiry_issue(inquiry) -> dict:
    """Creates a Jira Task for an incoming DEVNEXUS TECH client inquiry."""
    if not is_jira_configured():
        return {
            "synced": False,
            "configured": False,
            "detail": "Jira Cloud integration pending configuration.",
        }

    base = Config.JIRA_BASE_URL.rstrip("/")
    body_text = (
        f"Client: {inquiry.full_name} ({inquiry.email})\n"
        f"Phone: {inquiry.phone or 'N/A'}\n"
        f"Company: {inquiry.company_name or 'N/A'}\n"
        f"Country: {inquiry.country}\n"
        f"Service: {inquiry.project_type}\n"
        f"Budget: {inquiry.budget}\n"
        f"Timeline: {inquiry.timeline or 'Flexible'}\n\n"
        f"Requirements:\n{inquiry.message[:1800]}"
    )

    payload = {
        "fields": {
            "project": {"key": Config.JIRA_PROJECT_KEY},
            "summary": f"[Inquiry #{inquiry.id}] {inquiry.project_type} — {inquiry.company_name or inquiry.full_name}",
            "issuetype": {"name": Config.JIRA_ISSUE_TYPE or "Task"},
            "description": {
                "type": "doc",
                "version": 1,
                "content": [
                    {
                        "type": "paragraph",
                        "content": [{"type": "text", "text": body_text}],
                    }
                ],
            },
            "labels": ["devnexus-lead", "client-inquiry"],
        }
    }

    try:
        res = requests.post(
            f"{base}/rest/api/3/issue",
            auth=_auth(),
            headers=_headers(),
            json=payload,
            timeout=8,
        )
        if res.ok:
            data = res.json()
            key = data.get("key")
            return {
                "synced": True,
                "configured": True,
                "issue_key": key,
                "url": f"{base}/browse/{key}" if key else None,
                "detail": f"Jira issue {key} created.",
            }
        return {
            "synced": False,
            "configured": True,
            "detail": f"Jira HTTP {res.status_code}: {res.text[:200]}",
        }
    except requests.RequestException as exc:
        return {"synced": False, "configured": True, "detail": str(exc)}

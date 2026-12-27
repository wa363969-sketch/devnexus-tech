"""
DEVNEXUS TECH — Automated Multi-Breakpoint Responsive & SEO Verification Suite.
Captures AFTER screenshots into test-results/responsive/{mobile,tablet,desktop}/
and asserts zero horizontal overflow, clean headings, canonical links, and JSON-LD schemas.
"""

import pytest
from tests.selenium.responsive_audit import run_audit


EXTENDED_ROUTES = [
    ("home", "/"),
    ("services", "/services"),
    ("contact", "/contact"),
    ("insights", "/insights"),
    ("faq", "/faq"),
]


def test_responsive_viewports_and_seo_after_build():
    report = run_audit(phase="after", routes=EXTENDED_ROUTES)
    results = report["results"]
    assert len(results) == 35  # 7 viewports x 5 routes

    for entry in results:
        label = f"{entry['route']} @ {entry['viewport']} ({entry['width']}x{entry['height']})"
        assert entry["horizontalOverflow"] is False, f"Horizontal overflow on {label}: {entry['overflowPx']}px"
        assert entry["brokenImgs"] == 0, f"Broken images detected on {label}"
        assert entry["h1Count"] == 1, f"Expected single H1 on {label}, got {entry['h1Count']}"
        assert entry["hasMetaDesc"] is True, f"Missing meta description on {label}"
        assert entry["canonical"] and entry["canonical"].startswith("https://devnexus-tech.vercel.app"), (
            f"Invalid canonical on {label}: {entry['canonical']}"
        )
        assert entry["jsonLdCount"] >= 2, f"Expected >=2 JSON-LD schemas on {label}, got {entry['jsonLdCount']}"

"""
DEVNEXUS TECH — Automated Responsive Design, Accessibility & DOM Audit Runner.
Spins up the production Flask + built React SPA server on an ephemeral localhost port
and captures real screenshots & DOM metrics across mobile, tablet, and desktop breakpoints.
"""

import json
import os
import socket
import sys
import tempfile
import threading
import time
from pathlib import Path
from werkzeug.serving import make_server

from selenium import webdriver
from selenium.webdriver.chrome.options import Options as ChromeOptions
from selenium.webdriver.chrome.service import Service as ChromeService
from selenium.webdriver.edge.options import Options as EdgeOptions
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

# Isolate DB & env before importing server.app
_TMP_DB = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_TMP_DB.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP_DB.name}"
os.environ["ADMIN_API_KEY"] = "test-admin-key-responsive"
os.environ["FLASK_ENV"] = "testing"

from server.app import app  # noqa: E402


VIEWPORTS = [
    ("mobile", "mobile_320", 320, 640),
    ("mobile", "mobile_375", 375, 812),
    ("mobile", "mobile_430", 430, 932),
    ("tablet", "tablet_768", 768, 1024),
    ("desktop", "desktop_1024", 1024, 768),
    ("desktop", "desktop_1280", 1280, 800),
    ("desktop", "desktop_1536", 1536, 900),
]

ROUTES = [
    ("home", "/"),
    ("services", "/services"),
    ("contact", "/contact"),
]


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _find_cached_chromedriver() -> str | None:
    cache_root = Path.home() / ".cache" / "selenium" / "chromedriver"
    if not cache_root.exists():
        return None
    candidates = sorted(cache_root.rglob("chromedriver.exe"), reverse=True)
    return str(candidates[0]) if candidates else None


def _build_webdriver():
    chrome_opts = ChromeOptions()
    chrome_opts.add_argument("--headless=new")
    chrome_opts.add_argument("--no-sandbox")
    chrome_opts.add_argument("--disable-dev-shm-usage")
    chrome_opts.add_argument("--disable-gpu")
    cached_driver = _find_cached_chromedriver()
    try:
        if cached_driver:
            return webdriver.Chrome(service=ChromeService(executable_path=cached_driver), options=chrome_opts)
        return webdriver.Chrome(options=chrome_opts)
    except Exception:
        edge_opts = EdgeOptions()
        edge_opts.add_argument("--headless=new")
        edge_opts.add_argument("--no-sandbox")
        edge_opts.add_argument("--disable-dev-shm-usage")
        return webdriver.Edge(options=edge_opts)


DOM_AUDIT_JS = """
const docEl = document.documentElement;
const body = document.body;
const h1s = Array.from(document.querySelectorAll('h1')).map(el => el.innerText.trim());
const h2Count = document.querySelectorAll('h2').length;
const horizontalOverflow = docEl.scrollWidth > window.innerWidth;
const overflowPx = Math.max(0, docEl.scrollWidth - window.innerWidth);

const interactives = Array.from(document.querySelectorAll('a, button, input, select, textarea')).filter(el => {
  const rect = el.getBoundingClientRect();
  const style = window.getComputedStyle(el);
  return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
});
const smallTargets = interactives
  .map(el => {
    const r = el.getBoundingClientRect();
    return { tag: el.tagName.toLowerCase(), text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) };
  })
  .filter(item => item.h < 36 || item.w < 36);

const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') || null;
const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') || null;
const jsonLdCount = document.querySelectorAll('script[type="application/ld+json"]').length;
const brokenImgs = Array.from(document.querySelectorAll('img')).filter(img => !img.complete || img.naturalWidth === 0).length;

return {
  innerWidth: window.innerWidth,
  scrollWidth: docEl.scrollWidth,
  horizontalOverflow,
  overflowPx,
  h1Count: h1s.length,
  h1Text: h1s[0] || null,
  h2Count,
  smallTargetCount: smallTargets.length,
  smallTargetsSample: smallTargets.slice(0, 8),
  canonical,
  hasMetaDesc: Boolean(metaDesc),
  jsonLdCount,
  brokenImgs,
  bodyScrollHeight: body.scrollHeight,
};
"""


def run_audit(phase: str = "before", routes=None):
    target_routes = routes or ROUTES
    port = _find_free_port()
    srv = make_server("127.0.0.1", port, app, threaded=True)
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{port}"

    out_root = ROOT_DIR / "test-results" / "responsive"
    report = {"phase": phase, "base_url": base_url, "results": []}

    drv = _build_webdriver()
    try:
        for bucket, vp_name, w, h in VIEWPORTS:
            is_mobile = bucket in ("mobile", "tablet")
            try:
                drv.execute_cdp_cmd(
                    "Emulation.setDeviceMetricsOverride",
                    {"width": w, "height": h, "deviceScaleFactor": 2 if is_mobile else 1, "mobile": is_mobile},
                )
            except Exception:
                drv.set_window_size(w, h)
            for r_name, route in target_routes:
                drv.get(base_url + route)
                WebDriverWait(drv, 12).until(
                    lambda d: d.execute_script("return document.readyState") == "complete"
                )
                time.sleep(0.85)  # allow PageLoader (520ms) & framer-motion settle
                metrics = drv.execute_script(DOM_AUDIT_JS)

                if phase == "before":
                    shot_dir = out_root / "before" / bucket
                else:
                    shot_dir = out_root / bucket
                shot_dir.mkdir(parents=True, exist_ok=True)
                shot_path = shot_dir / f"{r_name}_{vp_name}.png"
                drv.save_screenshot(str(shot_path))

                entry = {
                    "route": route,
                    "viewport": vp_name,
                    "width": w,
                    "height": h,
                    "screenshot": str(shot_path.relative_to(ROOT_DIR)),
                    **metrics,
                }
                report["results"].append(entry)
    finally:
        drv.quit()
        srv.shutdown()

    report_path = out_root / f"audit_{phase}.json"
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"[Responsive Audit] Saved {len(report['results'])} captures to {report_path}")
    return report


if __name__ == "__main__":
    arg_phase = sys.argv[1] if len(sys.argv) > 1 else "before"
    run_audit(arg_phase)

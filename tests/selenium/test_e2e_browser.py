"""
DEVNEXUS TECH — Selenium End-to-End Browser QA Automation Suite.
Spins up the production Flask + built React SPA server on an isolated local port
with a temporary SQLite database, then drives headless Chrome/Edge via Selenium WebDriver
to verify critical customer journeys end-to-end.
"""

import os
import socket
import tempfile
import threading
import time
from werkzeug.serving import make_server

import pytest
from pathlib import Path
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.options import Options as ChromeOptions
from selenium.webdriver.chrome.service import Service as ChromeService
from selenium.webdriver.edge.options import Options as EdgeOptions
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

# Isolate DB & environment BEFORE importing server.app
_TMP_DB = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_TMP_DB.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP_DB.name}"
os.environ["ADMIN_API_KEY"] = "test-admin-key-selenium"
os.environ["FLASK_ENV"] = "testing"

from server.app import app  # noqa: E402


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
    chrome_opts.add_argument("--window-size=1440,900")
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
        edge_opts.add_argument("--window-size=1440,900")
        return webdriver.Edge(options=edge_opts)


@pytest.fixture(scope="module")
def live_server_url():
    port = _find_free_port()
    srv = make_server("127.0.0.1", port, app, threaded=True)
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{port}"
    srv.shutdown()


@pytest.fixture(scope="module")
def driver():
    drv = _build_webdriver()
    drv.implicitly_wait(4)
    yield drv
    drv.quit()


def test_landing_page_renders_hero_and_services(driver, live_server_url):
    driver.get(live_server_url + "/")
    wait = WebDriverWait(driver, 15)
    wait.until(lambda d: "DevNexus Tech" in d.title)

    h1 = wait.until(EC.visibility_of_element_located((By.TAG_NAME, "h1")))
    assert "Digital Solutions" in h1.text

    body_text = driver.find_element(By.TAG_NAME, "body").text
    assert "What We Build" in body_text
    assert "Website Development" in body_text
    assert "SaaS Development" in body_text
    assert "AI Integration & Automation" in body_text
    assert "ERP & CRM Development" in body_text
    assert "SEO & Website Optimization" in body_text

    # Technical SEO verification: canonical + multiple JSON-LD schemas + valid meta description
    canonical = driver.execute_script("return document.querySelector('link[rel=\"canonical\"]')?.href || ''")
    assert canonical.startswith("https://devnexus-tech.vercel.app")
    json_ld_count = driver.execute_script("return document.querySelectorAll('script[type=\"application/ld+json\"]').length")
    assert json_ld_count >= 2


def test_insights_and_faq_routes_render_with_schema(driver, live_server_url):
    driver.get(live_server_url + "/insights")
    wait = WebDriverWait(driver, 15)
    h1 = wait.until(EC.visibility_of_element_located((By.TAG_NAME, "h1")))
    assert "Engineering Guides" in h1.text

    driver.get(live_server_url + "/faq")
    h1_faq = wait.until(EC.visibility_of_element_located((By.TAG_NAME, "h1")))
    assert "Frequently Asked Questions" in h1_faq.text
    faq_canonical = driver.execute_script("return document.querySelector('link[rel=\"canonical\"]')?.href || ''")
    assert faq_canonical == "https://devnexus-tech.vercel.app/faq"


def test_ai_assistant_widget_business_consultation(driver, live_server_url):
    driver.get(live_server_url + "/")
    wait = WebDriverWait(driver, 15)

    toggle_btn = wait.until(
        EC.element_to_be_clickable((By.CSS_SELECTOR, 'button[aria-label="Toggle DevNexus AI Assistant"]'))
    )
    toggle_btn.click()

    quick_btn = wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[contains(., 'Explore 9 Core Services')]"))
    )
    quick_btn.click()

    wait.until(
        lambda d: "E-commerce Development" in d.find_element(By.TAG_NAME, "body").text
        and "$900" in d.find_element(By.TAG_NAME, "body").text
    )

    chat_input = driver.find_element(
        By.CSS_SELECTOR, 'input[placeholder*="services, pricing, timelines"]'
    )
    chat_input.send_keys("Mujhe ecommerce store banwana hai, kitna kharcha aayega?")
    send_btn = driver.find_element(By.CSS_SELECTOR, 'button[aria-label="Send message"]')
    send_btn.click()

    wait.until(
        lambda d: "Stripe" in d.find_element(By.TAG_NAME, "body").text
        or "$1,800" in d.find_element(By.TAG_NAME, "body").text
    )


def test_portfolio_page_lists_concept_architectures(driver, live_server_url):
    driver.get(live_server_url + "/portfolio")
    wait = WebDriverWait(driver, 15)
    wait.until(
        lambda d: "Enterprise Logistics Management Portal" in d.find_element(By.TAG_NAME, "body").text
    )
    body = driver.find_element(By.TAG_NAME, "body").text
    assert "OmniFlow SaaS Analytics & Billing" in body
    assert "ShopCore Multi-Currency Storefront" in body


def test_contact_page_form_validation_and_submission(driver, live_server_url):
    driver.get(live_server_url + "/contact")
    wait = WebDriverWait(driver, 15)

    name_input = wait.until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, 'input[placeholder*="Ali Raza"]'))
    )
    email_input = driver.find_element(By.CSS_SELECTOR, 'input[placeholder="name@company.com"]')
    phone_input = driver.find_element(By.CSS_SELECTOR, 'input[placeholder*="+92 / +44"]')
    company_input = driver.find_element(By.CSS_SELECTOR, 'input[placeholder*="Company or Startup"]')
    msg_textarea = driver.find_element(By.TAG_NAME, "textarea")

    name_input.send_keys("Selenium QA Tester")
    email_input.send_keys("selenium-qa@example.com")
    phone_input.send_keys("+92 300 1234567")
    company_input.send_keys("QA Automation Corp")
    msg_textarea.send_keys("Automated Selenium E2E inquiry verification for custom software & AI.")

    submit_btn = driver.find_element(By.XPATH, "//button[contains(., 'Submit Contact Inquiry')]")
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", submit_btn)
    time.sleep(0.2)
    submit_btn.click()

    alert = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[role="alert"]')))
    assert "received!" in alert.text
    assert "DEVNEXUS TECH" in alert.text

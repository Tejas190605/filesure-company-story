import os
import json
from playwright.sync_api import sync_playwright

OUT_DIR = r"C:\FileSure-Company-Story\docs\screenshots"
os.makedirs(OUT_DIR, exist_ok=True)
URL = "http://localhost:5173/"

VIEWPORTS = [
    (320, 740),
    (375, 812),
    (390, 844),
    (768, 1024),
    (1024, 768),
    (1440, 900),
]

console_errors = []
page_errors = []
overflow_report = []
checks = {}

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 900})

    page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
    page.on("pageerror", lambda err: page_errors.append(str(err)))

    page.goto(URL, wait_until="networkidle")
    page.wait_for_timeout(600)

    # Check horizontal overflow across all 6 viewports
    for w, h in VIEWPORTS:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(200)
        sw = page.evaluate("document.documentElement.scrollWidth")
        cw = page.evaluate("document.documentElement.clientWidth")
        overflow_report.append({"viewport": f"{w}x{h}", "scrollWidth": sw, "clientWidth": cw, "overflow": sw > cw})

    # Desktop 1440 screenshots
    page.set_viewport_size({"width": 1440, "height": 900})
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(300)
    page.screenshot(path=os.path.join(OUT_DIR, "desktop-overview.png"))

    # Desktop financials
    page.locator("#financials").scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    page.screenshot(path=os.path.join(OUT_DIR, "desktop-financials.png"))

    # Test chart tab switching
    page.get_by_role("tab", name="Profit", exact=True).click()
    page.wait_for_timeout(250)
    checks["tab_profit_selected"] = page.get_by_role("tab", name="Profit", exact=True).get_attribute("aria-selected") == "true"
    page.get_by_role("tab", name="Profit margin", exact=True).click()
    page.wait_for_timeout(250)
    checks["tab_margin_selected"] = page.get_by_role("tab", name="Profit margin", exact=True).get_attribute("aria-selected") == "true"
    page.get_by_role("tab", name="Revenue", exact=True).click()
    page.wait_for_timeout(250)

    # Test FinancialTable expansion on FY 2021-22
    page.get_by_role("button", name="Toggle details for FY 2021-22").click()
    page.wait_for_timeout(200)
    checks["table_revision_expanded"] = page.get_by_text("Revision comparison:").is_visible()

    # Desktop Data Quality (expand first item)
    page.locator("#data-quality").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    page.get_by_text("Contradictory loan chronology").first.click()
    page.wait_for_timeout(250)
    checks["dq_expanded"] = page.get_by_text("Original source evidence").first.is_visible()
    page.screenshot(path=os.path.join(OUT_DIR, "desktop-data-quality.png"))

    # Test ledger search & filter
    search = page.get_by_label("Search filing ledger")
    search.fill("S1239")
    page.wait_for_timeout(200)
    checks["ledger_search_S1239"] = page.get_by_text("Showing 1 of 19 records").is_visible()
    page.get_by_role("button", name="Clear").click()
    page.wait_for_timeout(150)

    # Mobile 390 screenshots
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(300)
    page.screenshot(path=os.path.join(OUT_DIR, "mobile-overview.png"))

    page.locator("#timeline").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    # Expand first timeline item
    page.get_by_text("FY 2016-17").first.click()
    page.wait_for_timeout(250)
    checks["timeline_expanded"] = page.get_by_text("Incorporation").first.is_visible()
    page.screenshot(path=os.path.join(OUT_DIR, "mobile-timeline.png"))

    page.locator("#data-quality").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    page.screenshot(path=os.path.join(OUT_DIR, "mobile-data-quality.png"))

    # Invalid input modal screenshot (desktop)
    page.set_viewport_size({"width": 1440, "height": 900})
    page.evaluate("window.scrollTo(0, 0)")
    page.get_by_role("button", name="Load JSON").click()
    page.wait_for_timeout(200)
    page.locator("#json-paste-area").fill('{ "company": "Broken", ')
    page.get_by_role("button", name="Validate & load").click()
    page.wait_for_timeout(200)
    checks["invalid_json_alert"] = page.get_by_role("alert").is_visible()
    page.screenshot(path=os.path.join(OUT_DIR, "invalid-input.png"))

    # Empty dataset screenshot
    page.locator("#json-paste-area").fill(json.dumps({"company": "Empty Demo Pvt Ltd", "filings": []}))
    page.get_by_role("button", name="Validate & load").click()
    page.wait_for_timeout(300)
    checks["empty_state_visible"] = page.get_by_text("No filing records supplied").is_visible()
    page.screenshot(path=os.path.join(OUT_DIR, "empty-state.png"))

    # Reset back to sample data
    page.get_by_role("button", name="Reset to sample data").click()
    page.wait_for_timeout(200)
    checks["reset_restored_company"] = page.get_by_role("heading", name="Tarangini Packaging Private Limited").is_visible()

    browser.close()

print("CHECKS:", json.dumps(checks, indent=2))
print("OVERFLOW:", json.dumps(overflow_report, indent=2))
print("CONSOLE_ERRORS:", console_errors)
print("PAGE_ERRORS:", page_errors)

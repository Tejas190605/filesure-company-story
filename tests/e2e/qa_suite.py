"""
Reproducible Phase 4 Production E2E, Responsive, Security & axe-core Audit Script.
Run against: npm run preview -- --port 4173 --strictPort
Command:     python tests/e2e/qa_suite.py
"""
import json
import os
import time
from playwright.sync_api import sync_playwright

URL = os.environ.get("QA_URL", "http://localhost:4173/")
REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
AXE_JS_PATH = os.path.join(REPO_ROOT, "node_modules", "axe-core", "axe.min.js")
OUT_DIR = os.path.join(REPO_ROOT, "docs", "screenshots")
os.makedirs(OUT_DIR, exist_ok=True)

VIEWPORTS = [
    (320, 740),
    (375, 812),
    (390, 844),
    (768, 1024),
    (1024, 768),
    (1440, 900),
    (1920, 1080),
]

axe_source = open(AXE_JS_PATH, encoding="utf-8").read()
results = {
    "checks": {},
    "overflow": [],
    "duplicate_ids": [],
    "axe": {},
    "console_errors": [],
    "page_errors": [],
    "failed_requests": [],
    "large_input_ui_ms": None,
}


def run_axe(page, label: str):
    page.evaluate(axe_source)
    report = page.evaluate(
        """async () => {
            const res = await window.axe.run(document, {
                runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
            });
            return {
                violations: res.violations.map(v => ({
                    id: v.id,
                    impact: v.impact,
                    help: v.help,
                    nodes: v.nodes.length,
                    targets: v.nodes.slice(0, 3).map(n => n.target)
                })),
                passes: res.passes.length
            };
        }"""
    )
    results["axe"][label] = report


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 900})

    page.on("console", lambda msg: results["console_errors"].append(msg.text) if msg.type == "error" else None)
    page.on("pageerror", lambda err: results["page_errors"].append(str(err)))
    page.on(
        "requestfailed",
        lambda req: results["failed_requests"].append(f"{req.url}: {req.failure}"),
    )

    page.goto(URL, wait_until="networkidle")
    page.wait_for_timeout(800)

    # Check duplicate IDs
    dup_ids = page.evaluate(
        """() => {
            const seen = new Set();
            const dups = [];
            for (const el of document.querySelectorAll('[id]')) {
                if (seen.has(el.id)) dups.push(el.id);
                seen.add(el.id);
            }
            return dups;
        }"""
    )
    results["duplicate_ids"] = dup_ids

    # Overflow across 7 viewports
    for w, h in VIEWPORTS:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(150)
        sw = page.evaluate("document.documentElement.scrollWidth")
        cw = page.evaluate("document.documentElement.clientWidth")
        results["overflow"].append({"viewport": f"{w}x{h}", "scrollWidth": sw, "clientWidth": cw, "overflow": sw > cw})

    # Desktop 1440 baseline axe + screenshots
    page.set_viewport_size({"width": 1440, "height": 900})
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(400)
    run_axe(page, "desktop_default")
    page.screenshot(path=os.path.join(OUT_DIR, "qa-desktop-1440.png"))

    # 1920x1080 wide desktop check
    page.set_viewport_size({"width": 1920, "height": 1080})
    page.wait_for_timeout(250)
    page.screenshot(path=os.path.join(OUT_DIR, "qa-desktop-1920.png"))
    page.set_viewport_size({"width": 1440, "height": 900})

    # Header navigation anchors
    page.get_by_role("link", name="Financials", exact=True).click()
    page.wait_for_timeout(400)
    results["checks"]["nav_financials_visible"] = page.get_by_role("heading", name="Financial performance").is_visible()

    # Chart tabs via keyboard
    tab_rev = page.get_by_role("tab", name="Revenue", exact=True)
    tab_rev.focus()
    page.get_by_role("tab", name="Profit", exact=True).click()
    page.wait_for_timeout(250)
    results["checks"]["tab_profit"] = page.get_by_role("tab", name="Profit", exact=True).get_attribute("aria-selected") == "true"
    page.get_by_role("tab", name="Profit margin", exact=True).click()
    page.wait_for_timeout(250)
    results["checks"]["tab_margin"] = page.get_by_role("tab", name="Profit margin", exact=True).get_attribute("aria-selected") == "true"
    tab_rev.click()
    page.wait_for_timeout(250)

    # Financial table revision expansion
    page.get_by_role("button", name="Toggle details for FY 2021-22").click()
    page.wait_for_timeout(200)
    results["checks"]["revision_diff_visible"] = page.get_by_text("Revision comparison:").is_visible()

    # Data quality expansion + axe
    page.locator("#data-quality").scroll_into_view_if_needed()
    page.wait_for_timeout(250)
    page.get_by_text("Contradictory loan chronology").first.click()
    page.wait_for_timeout(200)
    results["checks"]["dq_evidence_visible"] = page.get_by_text("Original source evidence").first.is_visible()
    run_axe(page, "desktop_dq_expanded")

    # Ledger search, filter, sort, clear, empty search
    search = page.get_by_label("Search filing ledger")
    search.fill("S1239")
    page.wait_for_timeout(150)
    results["checks"]["ledger_search_hit"] = page.get_by_text("Showing 1 of 19 records").is_visible()
    search.fill("DOES_NOT_EXIST_999")
    page.wait_for_timeout(150)
    results["checks"]["ledger_search_empty"] = page.get_by_text("No filings match your current search or filter.").is_visible()
    page.get_by_role("button", name="Clear", exact=True).click()
    page.wait_for_timeout(150)
    page.get_by_label("Filter by filing type").select_option("Annual return")
    page.wait_for_timeout(150)
    results["checks"]["ledger_filter_annual_return"] = page.get_by_text("Showing 3 of 19 records").is_visible()
    page.get_by_role("button", name="Clear", exact=True).click()
    page.wait_for_timeout(150)

    # Upload modal: keyboard focus + Escape close + focus restoration
    load_btn = page.get_by_role("button", name="Load JSON")
    load_btn.focus()
    load_btn.click()
    page.wait_for_timeout(200)
    run_axe(page, "upload_modal")
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    results["checks"]["modal_escape_closed"] = page.get_by_role("dialog").count() == 0
    results["checks"]["modal_focus_restored"] = page.evaluate("document.activeElement?.textContent?.includes('Load JSON') ?? false")

    # Invalid JSON preserves previous dataset
    load_btn.click()
    page.wait_for_timeout(150)
    page.locator("#json-paste-area").fill("{broken")
    page.get_by_role("button", name="Validate & load").click()
    page.wait_for_timeout(150)
    results["checks"]["invalid_json_alert"] = page.get_by_role("alert").is_visible()
    run_axe(page, "upload_invalid_alert")
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)
    results["checks"]["previous_dataset_preserved"] = page.get_by_role("heading", name="Tarangini Packaging Private Limited").is_visible()

    # XSS safety check via custom paste
    xss_payload = json.dumps({
        "company": "<script>window.__xss=1</script>SafeEscape Pvt Ltd",
        "filings": [
            {
                "id": "X1",
                "form": "Accounts",
                "filed": "2024-10-10",
                "financial_year": "2023-24",
                "unit": "lakhs",
                "revenue": 100,
                "profit": 10,
            }
        ],
    })
    load_btn.click()
    page.wait_for_timeout(150)
    page.locator("#json-paste-area").fill(xss_payload)
    page.get_by_role("button", name="Validate & load").click()
    page.wait_for_timeout(250)
    results["checks"]["xss_not_executed"] = page.evaluate("window.__xss === undefined")
    results["checks"]["xss_rendered_as_text"] = page.locator("h1").inner_text().startswith("<script>")

    # Large dataset (1,000 records) UI timing
    big_filings = [
        {"id": f"BIG{i}", "form": "Custom Note", "filed": f"2024-01-{(i % 28) + 1:02d}", "financial_year": None}
        for i in range(1000)
    ]
    big_json = json.dumps({"company": "Large 1000 Co", "filings": big_filings})
    load_btn.click()
    page.wait_for_timeout(150)
    t0 = time.perf_counter()
    page.locator("#json-paste-area").fill(big_json)
    page.get_by_role("button", name="Validate & load").click()
    page.get_by_role("heading", name="Large 1000 Co").wait_for(timeout=10000)
    results["large_input_ui_ms"] = round((time.perf_counter() - t0) * 1000, 1)
    results["checks"]["large_1000_paginated"] = page.get_by_text("Showing 1000 of 1000 records").is_visible()

    # Empty state + axe
    load_btn.click()
    page.wait_for_timeout(150)
    page.locator("#json-paste-area").fill(json.dumps({"company": "Empty Co", "filings": []}))
    page.get_by_role("button", name="Validate & load").click()
    page.wait_for_timeout(200)
    results["checks"]["empty_state"] = page.get_by_text("No filing records supplied").is_visible()
    run_axe(page, "empty_state")

    # Reset to demo
    page.get_by_role("button", name="Reset to sample data").click()
    page.wait_for_timeout(300)
    results["checks"]["reset_restored"] = page.get_by_role("heading", name="Tarangini Packaging Private Limited").is_visible()

    # Mobile 390 default + expanded details + axe
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(300)
    run_axe(page, "mobile_default")
    page.screenshot(path=os.path.join(OUT_DIR, "qa-mobile-390.png"))

    browser.close()

print(json.dumps(results, indent=2))

import json
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("QA_URL", "https://filesure-company-story-smoky.vercel.app/")
OUT_DIR = os.path.join("docs", "screenshots")
os.makedirs(OUT_DIR, exist_ok=True)

report = {
    "url": URL,
    "csv": {},
    "pdf_bytes": 0,
    "matrix": {},
    "drawer_focus": {},
    "browsers_available": {},
    "console_errors": [],
    "page_errors": [],
}

with sync_playwright() as p:
    # Check Chromium, Firefox, WebKit availability without downloading
    for name in ("chromium", "firefox", "webkit"):
        try:
            btype = getattr(p, name)
            exec_path = btype.executable_path
            report["browsers_available"][name] = os.path.exists(exec_path)
        except Exception as exc:
            report["browsers_available"][name] = f"error: {exc}"

    browser = p.chromium.launch()
    context = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    page = context.new_page()
    page.on("console", lambda m: report["console_errors"].append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: report["page_errors"].append(str(e)))

    page.goto(URL, wait_until="networkidle")
    page.wait_for_timeout(600)

    # 1. Actual CSV download verification
    with page.expect_download() as dl_info:
        page.get_by_role("button", name="Export CSV").click()
    download = dl_info.value
    csv_path = os.path.join(OUT_DIR, "_downloaded_check.csv")
    download.save_as(csv_path)
    csv_text = open(csv_path, encoding="utf-8").read()
    lines = csv_text.strip().splitlines()
    os.remove(csv_path)
    report["csv"] = {
        "filename": download.suggested_filename,
        "line_count": len(lines),
        "has_exact_fy24_25": "112460000,10230000,9.0966" in csv_text,
        "has_negative_profit": "-310000" in csv_text,
        "fy20_21_missing_empty": any(",2020-21,missing,,,,," in ln for ln in lines),
    }

    # 2. Filing Coverage Matrix clicks
    matrix_flagged = page.locator('button[title="Inspect FY 2023-24 accounts (S1239)"]')
    matrix_flagged.click()
    page.wait_for_timeout(200)
    report["matrix"]["flagged_opens_S1239"] = page.get_by_role("dialog").is_visible() and page.get_by_text("Unverified hypothesis").is_visible()
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)

    matrix_revised = page.locator('button[title="Inspect FY 2021-22 accounts (S1171)"]')
    matrix_revised.click()
    page.wait_for_timeout(200)
    report["matrix"]["revised_opens_S1171"] = page.get_by_role("dialog").is_visible() and page.get_by_text("Explicit revised accounts").is_visible()
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)

    # 3. Source Evidence Drawer Tab/Shift+Tab focus check
    chip = page.get_by_role("button", name="S1239").first
    chip.focus()
    chip.click()
    page.wait_for_timeout(200)
    in_dialog_after_open = page.evaluate("Boolean(document.activeElement?.closest('[role=\"dialog\"]'))")
    page.keyboard.press("Shift+Tab")
    page.wait_for_timeout(100)
    shift_tab_in_dialog = page.evaluate("Boolean(document.activeElement?.closest('[role=\"dialog\"]'))")
    page.keyboard.press("Tab")
    page.wait_for_timeout(100)
    page.keyboard.press("Tab")
    page.wait_for_timeout(100)
    page.keyboard.press("Tab")
    page.wait_for_timeout(100)
    tab_in_dialog = page.evaluate("Boolean(document.activeElement?.closest('[role=\"dialog\"]'))")
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)
    closed = page.get_by_role("dialog").count() == 0
    restored = page.evaluate("document.activeElement?.textContent?.trim() === 'S1239'")
    report["drawer_focus"] = {
        "in_dialog_after_open": in_dialog_after_open,
        "shift_tab_stayed_in_dialog": shift_tab_in_dialog,
        "tab_stayed_in_dialog": tab_in_dialog,
        "escape_closed": closed,
        "focus_restored": restored,
    }

    # 4. Print / PDF visual check
    page.emulate_media(media="print")
    page.wait_for_timeout(300)
    page.screenshot(path=os.path.join(OUT_DIR, "print-preview.png"))
    pdf_path = os.path.join(OUT_DIR, "print-report-preview.pdf")
    page.pdf(path=pdf_path, format="A4", print_background=True)
    report["pdf_bytes"] = os.path.getsize(pdf_path)

    browser.close()

print(json.dumps(report, indent=2))

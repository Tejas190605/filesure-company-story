import json
from playwright.sync_api import sync_playwright

URL = "http://localhost:4173/"
AXE = open("node_modules/axe-core/axe.min.js", encoding="utf-8").read()

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 1440, "height": 900})
    page.goto(URL, wait_until="networkidle")
    page.wait_for_timeout(500)
    page.screenshot(path="docs/screenshots/after-phase7-desktop.png")

    # Click S1239 chip in summary to open Source Evidence Drawer
    chip = page.get_by_role("button", name="S1239").first
    chip.focus()
    chip.click()
    page.wait_for_timeout(250)
    drawer_open = page.get_by_role("dialog").is_visible()
    has_orig = page.get_by_text("Original declared").is_visible()
    page.evaluate(AXE)
    axe_res = page.evaluate(
        """async () => (await window.axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] }
        })).violations.map(v => v.id)"""
    )
    page.screenshot(path="docs/screenshots/after-phase7-drawer.png")

    # Escape close & focus restore
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    closed = page.get_by_role("dialog").count() == 0
    restored = page.evaluate("document.activeElement?.textContent?.trim() === 'S1239'")

    # Mobile overview
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(250)
    page.screenshot(path="docs/screenshots/after-phase7-mobile.png")
    b.close()

print(json.dumps({
    "drawer_open": drawer_open,
    "has_orig_vs_norm": has_orig,
    "axe_violations_with_drawer": axe_res,
    "escape_closed": closed,
    "focus_restored": restored,
}))

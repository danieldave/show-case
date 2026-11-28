"""Browser smoke test for every page at 320, 375, 768 and 1366 px, light and dark.

Checks: no horizontal overflow, no console errors, the first Tab lands on the
skip link, and cumulative layout shift stays under 0.02.

Run (optional, needs Python Playwright and Chrome or Chromium):
    pip install playwright && python3 tools/smoke.py [--chrome /usr/bin/google-chrome]
"""
import argparse, os, subprocess, sys, time, glob

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument("--chrome", default=None)
ap.add_argument("--port", type=int, default=8765)
args = ap.parse_args()

pages = sorted(os.path.relpath(p, ROOT) for p in glob.glob(os.path.join(ROOT, "**", "*.html"), recursive=True))
SITE = "https://danieldave.github.io/show-case/"  # 404.html uses <base href>; served locally below
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(args.port), "-d", ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
failures, runs = [], 0
CLS_JS = """() => new Promise(res => { let v = 0; try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) v += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {} setTimeout(() => res(v), 600); })"""

def local(route):
    rel = route.request.url.split("/show-case/", 1)[1].split("?")[0] or "index.html"
    f = os.path.join(ROOT, rel)
    route.fulfill(path=f) if os.path.isfile(f) else route.fulfill(status=404, body="")

try:
    with sync_playwright() as p:
        kw = {"args": ["--no-sandbox"]}
        if args.chrome: kw["executable_path"] = args.chrome
        browser = p.chromium.launch(**kw)
        for theme in ("light", "dark"):
            for width in (320, 375, 768, 1366):
                ctx = browser.new_context(viewport={"width": width, "height": 800}, color_scheme=theme)
                ctx.route(SITE + "**", local)
                page = ctx.new_page()
                errors = []
                page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: errors.append(str(e)))
                for path in pages:
                    errors.clear(); runs += 1
                    page.goto(f"http://localhost:{args.port}/{path}", wait_until="networkidle")
                    cls = page.evaluate(CLS_JS)
                    sw = page.evaluate("document.documentElement.scrollWidth")
                    page.keyboard.press("Tab")
                    first = page.evaluate("document.activeElement && document.activeElement.className")
                    tag = f"{path} @{width}px {theme}"
                    if sw > width: failures.append(f"{tag}: overflow {sw}px")
                    if errors: failures.append(f"{tag}: console {errors[:2]}")
                    if first != "skip": failures.append(f"{tag}: first Tab went to '{first}'")
                    if cls > 0.02: failures.append(f"{tag}: layout shift {cls:.3f}")
                ctx.close()
        browser.close()
finally:
    srv.terminate()

print(f"{runs} page loads ({len(pages)} pages x 4 widths x 2 themes)")
if failures:
    print("\n".join(failures)); sys.exit(1)
print("Smoke test passed: no overflow, no console errors, skip link first, CLS < 0.02")

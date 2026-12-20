"""Exercise the built starter at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch()
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.locator("#timeline button").first.wait_for()
                assert "retained revisions" in page.locator("#status").inner_text()
                assert page.locator("#feeds a").count() >= 2
                assert page.locator("#timeline button").count()==12
                if page.locator("#ranking button").count():
                    page.locator("#ranking button").first.click()
                    title=page.locator("#ranking [aria-pressed=true]").get_attribute("data-key")
                    page.locator("#timeline button:enabled").first.click()
                    assert page.locator(".revision h2").all_text_contents()==[title]*page.locator(".revision").count()
                    assert page.locator(".revision").count()>0
                    url=page.locator("#share").evaluate("a => a.href")
                    assert "end=" in url and "article=" in url and "from=" in url
                    page.goto(url)
                    page.locator("#timeline [aria-pressed=true]").wait_for()
                    page.locator("#read").click()
                    assert page.locator(".revision details").first.get_attribute("open") is not None
                    assert "wikipedia.org" in page.locator(".revision a").first.get_attribute("href")
                    page.locator("#reset").click()
                # Include older edits when Halifax has been quiet in the opening period.
                page.locator("#month").select_option("recent")
                page.locator("#search").fill("Halifax")
                assert "#q=Halifax" in page.locator("#share").get_attribute("href")
                assert "Halifax" not in page.url
                # Monthly archives remain searchable when the recent sample rolls forward.
                page.locator("#search").fill("")
                page.locator(".revision").first.wait_for()
                assert page.locator("#lead-title").inner_text() == page.locator(".revision h2").first.inner_text()
                page.locator("#lead-open").click()
                assert page.locator(".reader button").first.is_disabled()
                if page.locator(".revision").count() > 1:
                    page.locator(".reader").first.get_by_text("Older →").click()
                    assert page.locator(".revision details").nth(1).get_attribute("open") is not None
                    page.locator(".reader").nth(1).get_by_text("← Newer").click()
                page.locator(".revision summary").first.click()
                page.locator(".revision summary").first.click()
                assert page.locator(".revision details").first.get_attribute("open") is not None
                page.locator("#search").fill("<img src=x onerror=alert(1)>")
                assert not page.locator("#lead").is_visible()
                assert "No captured revisions" in page.locator("#results").inner_text()
                assert page.locator("img").count() == 0
                page.locator("#search").fill("")
                values=page.locator("#month option").evaluate_all("els => els.map(e=>e.value)")
                if len(values)>2:
                    page.locator("#month").select_option(values[-1])
                    page.locator(".revision").first.wait_for()
                    assert "month=" in page.url
                    assert page.locator("#ranking button").count()>=1
                    page.route("**/history/*.json",lambda r:r.abort())
                    page.locator("#month").select_option("recent")
                    page.locator("#month").select_option(values[-1])
                    page.locator("#count").filter(has_text="Reload").wait_for()
                    page.locator("#search").fill("retry")
                    assert page.locator("#chart").is_hidden() and not page.locator(".revision").count()
                    page.locator("#search").fill("")
                    page.locator("#month").select_option("recent")
                    page.locator(".revision").first.wait_for()
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 320, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                assert not errors, errors
                browser.close()
            print("Browser checks passed: project subpath, sample, clear, safe text and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()

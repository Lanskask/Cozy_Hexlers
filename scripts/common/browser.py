"""Question: how do I open the built game over file:// in headless Chrome and catch console errors?
Answer: `with open_game() as (page, problems):`; append your own failures to `problems`, then call report(problems).
Uses the installed Google Chrome (channel='chrome'), so no browser download is needed.
"""
import sys
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

from playwright.sync_api import Page, sync_playwright

from .project import DIST_HTML, ROOT


@contextmanager
def open_game(wait_ms: int = 3000, width: int = 1000, height: int = 700, url: str | None = None) -> Iterator[tuple[Page, list[str]]]:
    """Yield (page, problems). `problems` collects console errors/warnings and uncaught page errors.
    `url` replaces dist/index.html (used by the tests to open a throwaway page)."""
    if not url and not DIST_HTML.exists():
        sys.exit(f"{DIST_HTML} missing: run `make build` first")
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        try:
            page = browser.new_page(viewport={"width": width, "height": height})
            problems: list[str] = []
            page.on("console", lambda m: m.type in ("error", "warning") and problems.append(f"{m.type}: {m.text}"))
            page.on("pageerror", lambda e: problems.append(f"pageerror: {e}"))
            page.goto(url or DIST_HTML.as_uri())
            page.wait_for_timeout(wait_ms)
            yield page, problems
        finally:
            browser.close()


def world(page: Page, expr: str = "window.world.stock") -> Any:
    """Evaluate a JS expression on the game (window.world / window.scene) and return it as Python data."""
    return page.evaluate(f"() => ({expr})")


def report(problems: list[str], ok_message: str) -> None:
    """Print problems to stderr and exit 1, or print the OK message."""
    if problems:
        print("\n".join(problems), file=sys.stderr)
        sys.exit(1)
    print("OK:", ok_message)


def shot(page: Page, name: str) -> None:
    """Screenshot into the project root (git-ignored dist-*.png)."""
    page.screenshot(path=str(ROOT / name))

"""Question: how do I open the built game over file:// in headless Chrome and catch console errors?
Answer: `with open_game() as (page, problems):`; append your own failures to `problems`, then call report(problems).
Uses the installed Google Chrome (channel='chrome'), so no browser download is needed.
"""
import os
import sys
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

from .project import DIST_HTML, ROOT


def default_browser() -> str:
    """`--browser firefox` on the command line (or BROWSER=firefox) selects Firefox; the default is Chrome."""
    argv = sys.argv
    return argv[argv.index("--browser") + 1] if "--browser" in argv[:-1] else os.environ.get("BROWSER", "chrome")


@contextmanager
def open_game(wait_ms: int = 3000, width: int = 1000, height: int = 700, url: str | None = None, profile: Path | None = None, browser: str | None = None) -> Iterator[tuple[Page, list[str]]]:
    """Yield (page, problems). `problems` collects console errors/warnings and uncaught page errors.
    `url` replaces dist/index.html (used by the tests to open a throwaway page).
    `profile` is a directory for a persistent browser profile: localStorage then survives between two open_game calls
    with the same directory (without it every call starts from a clean browser).
    `browser` is "chrome" (installed Google Chrome) or "firefox" (playwright's own build); default: default_browser()."""
    browser = browser or default_browser()
    assert browser in ("chrome", "firefox"), browser
    if not url and not DIST_HTML.exists():
        sys.exit(f"{DIST_HTML} missing: run `make build` first")
    with sync_playwright() as p:
        viewport = {"width": width, "height": height}
        kind, extra = (p.firefox, {}) if browser == "firefox" else (p.chromium, {"channel": "chrome"})
        if profile:
            ctx = kind.launch_persistent_context(str(profile), viewport=viewport, **extra)
        else:
            ctx = kind.launch(**extra)
        try:
            page = ctx.new_page(**({} if profile else {"viewport": viewport}))
            problems: list[str] = []
            page.on("console", lambda m: m.type in ("error", "warning") and problems.append(f"{m.type}: {m.text}"))
            page.on("pageerror", lambda e: problems.append(f"pageerror: {e}"))
            page.goto(url or DIST_HTML.as_uri())
            page.wait_for_timeout(wait_ms)
            yield page, problems
        finally:
            ctx.close()


def world(page: Page, expr: str = "window.world.stock") -> Any:
    """Evaluate a JS expression on the game (window.world / window.scene) and return it as Python data."""
    return page.evaluate(f"() => ({expr})")


def finish_goals(page: Page) -> None:
    """Force the end screen: only the points goal is left and its target is reached (needs a fresh, empty island)."""
    page.evaluate("() => { const w = window.world; w.goals = w.goals.filter((g) => g.kind === 'points'); w.production = w.goals[0].target }")


def report(problems: list[str], ok_message: str) -> None:
    """Print problems to stderr and exit 1, or print the OK message."""
    if problems:
        print("\n".join(problems), file=sys.stderr)
        sys.exit(1)
    print("OK:", ok_message)


def shot(page: Page, name: str) -> None:
    """Screenshot into the project root (git-ignored dist-*.png)."""
    page.screenshot(path=str(ROOT / name))

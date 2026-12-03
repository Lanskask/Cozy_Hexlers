"""Question: do the non-browser helpers in common/ behave? Run: make scripts-test"""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import ROOT, report, run  # noqa: E402


def test_root_is_project():
    assert (ROOT / "package.json").exists()


def test_run_fails_loudly():
    with pytest.raises(Exception):
        run("false")


def test_report_exit_codes(capsys):
    with pytest.raises(SystemExit) as e:
        report(["console error"], "x")
    assert e.value.code == 1
    report([], "fine")
    assert "OK: fine" in capsys.readouterr().out


def test_console_error_makes_report_fail(tmp_path):
    """The path `make verify` relies on: a page that logs console.error ends in exit code 1."""
    from common import open_game

    page_file = tmp_path / "bad.html"
    page_file.write_text("<script>console.error('boom')</script>")
    with open_game(wait_ms=200, url=page_file.as_uri()) as (_, problems):
        pass
    assert problems == ["error: boom"]
    with pytest.raises(SystemExit) as e:
        report(problems, "x")
    assert e.value.code == 1


def test_profile_keeps_local_storage_between_runs(tmp_path):
    """The saves stage relies on this: with a profile directory localStorage survives a browser restart over file://."""
    from common import open_game, world

    page_file = tmp_path / "p.html"
    page_file.write_text("<script>document.title = localStorage.getItem('k') || 'none'</script>")
    profile = tmp_path / "profile"
    with open_game(wait_ms=100, url=page_file.as_uri(), profile=profile) as (page, _):
        assert world(page, "document.title") == "none"
        page.evaluate("() => localStorage.setItem('k', 'kept')")
    with open_game(wait_ms=100, url=page_file.as_uri(), profile=profile) as (page, _):
        assert world(page, "document.title") == "kept"


def test_firefox_catches_console_error(tmp_path):
    from common import open_game

    page_file = tmp_path / "bad.html"
    page_file.write_text("<script>console.error('boom')</script>")
    with open_game(wait_ms=200, url=page_file.as_uri(), browser="firefox") as (_, problems):
        pass
    assert problems == ["error: boom"]


def test_browser_flag(monkeypatch):
    from common.browser import default_browser

    monkeypatch.setattr(sys, "argv", ["x", "--browser", "firefox"])
    assert default_browser() == "firefox"
    monkeypatch.setattr(sys, "argv", ["x"])
    assert default_browser() in ("chrome", "firefox")

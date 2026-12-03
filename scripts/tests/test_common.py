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

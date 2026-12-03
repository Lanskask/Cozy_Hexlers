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

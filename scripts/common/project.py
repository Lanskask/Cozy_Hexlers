"""Question: where is the project and how do scripts run bun/make commands? Answer: ROOT and run()."""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DIST_HTML = ROOT / "dist" / "index.html"


def run(*cmd: str) -> None:
    """Run a command in the project root, streaming output; raises CalledProcessError on failure."""
    subprocess.run(cmd, cwd=ROOT, check=True)

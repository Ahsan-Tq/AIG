"""Set AIG up on the first run, then start it and open the browser.

Run start.bat on Windows or ./start.sh on macOS and Linux. Only the standard
library is used here, because nothing else is installed yet.
"""
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENV = ROOT / ".venv"
PYTHON = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
READY = VENV / "aig-ready.txt"
REQUIREMENTS = ROOT / "backend/requirements.txt"
MODEL = ("from huggingface_hub import snapshot_download; from backend.semantic import MODEL, REVISION; "
         "snapshot_download(MODEL, revision=REVISION, allow_patterns=['*.json','model.safetensors','vocab.txt'])")


def run(*command):
    return subprocess.run([str(part) for part in command], cwd=ROOT).returncode == 0


def stop(message):
    print("\n" + message)
    raise SystemExit(1)


def install():
    if READY.exists() and READY.read_text() == REQUIREMENTS.read_text():
        return
    print("First start. Installing AIG. This downloads a few hundred MB and can take several minutes.\n")
    if not PYTHON.exists() and not run(sys.executable, "-m", "venv", VENV):
        stop("Could not create the Python environment.")
    pip = (PYTHON, "-m", "pip", "install", "--disable-pip-version-check")
    # The CPU build is far smaller. macOS has no separate CPU index.
    if sys.platform != "darwin" and not run(*pip, "--index-url", "https://download.pytorch.org/whl/cpu", "torch>=2.6,<2.10"):
        print("\nThe CPU build of PyTorch was unavailable. Trying the default one.")
    if not run(*pip, "-r", REQUIREMENTS):
        stop("Could not install the packages. Check the internet connection and start again.")
    READY.write_text(REQUIREMENTS.read_text())


def open_when_ready(url):
    for _ in range(240):
        try:
            with urllib.request.urlopen(url + "api/health", timeout=2):
                pass
            print("\nAIG is running at " + url + "\nKeep this window open. Press Ctrl+C to stop.\n")
            if not os.environ.get("AIG_NO_BROWSER"):
                webbrowser.open(url)
            return
        except OSError:
            time.sleep(.5)


def main():
    if not (3, 11) <= sys.version_info[:2] <= (3, 13):
        stop("AIG needs Python 3.12 (3.11 and 3.13 also work). Install it from https://www.python.org/downloads/ and start again.")
    port = int(os.environ.get("AIG_PORT", "8010"))
    with socket.socket() as probe:
        probe.settimeout(1)
        if probe.connect_ex(("127.0.0.1", port)) == 0:
            stop(f"Port {port} is already in use. Another copy of AIG may be running. Stop it and start again.")
    install()
    if not run(PYTHON, "-c", MODEL):
        print("\nThe local language model could not be downloaded. Exact recall works. Start again later for semantic matching.\n")
    if not (ROOT / "frontend/dist/index.html").exists():
        npm = shutil.which("npm")
        if not npm:
            stop("The built interface is missing. Install Node.js 24 from https://nodejs.org/ and start again.")
        if not (run(npm, "ci", "--prefix", "frontend") and run(npm, "run", "build", "--prefix", "frontend")):
            stop("Could not build the interface.")
    if not (ROOT / ".env").exists():
        shutil.copyfile(ROOT / ".env.example", ROOT / ".env")
        print("Created .env. Add LLM_API_KEY and TAVILY_API_KEY to it and restart to enable new research.")
    url = f"http://127.0.0.1:{port}/"
    threading.Thread(target=open_when_ready, args=(url,), daemon=True).start()
    try:
        run(PYTHON, "-m", "uvicorn", "backend.main:create_app", "--factory", "--host", "127.0.0.1", "--port", port)
    except KeyboardInterrupt:
        print("AIG stopped.")


if __name__ == "__main__":
    main()

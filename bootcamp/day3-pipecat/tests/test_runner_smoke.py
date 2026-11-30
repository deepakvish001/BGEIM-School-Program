"""Smoke test: start the real Pipecat dev runner, check the browser client, then stop it.

This runs `python bot.py -t webrtc --port <free port>` exactly as students do (and the
same for bot_solution.py), with fake keys. No browser session is started, so nothing
calls Deepgram, Gemini or ElevenLabs. Skip it with:  python -m pytest -m "not slow"
"""

import http.client
import json
import os
import socket
import subprocess
import sys
import time
from pathlib import Path

import pytest
from conftest import FAKE_SETTINGS

PROJECT_DIR = Path(__file__).resolve().parents[1]
STARTUP_TIMEOUT_SECS = 120


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def request(port, method, path, body=None):
    connection = http.client.HTTPConnection("localhost", port, timeout=10)
    try:
        headers = {"Content-Type": "application/json"} if body is not None else {}
        connection.request(method, path, body=json.dumps(body) if body else None, headers=headers)
        response = connection.getresponse()
        return response.status, dict(response.getheaders()), response.read()
    finally:
        connection.close()


def wait_until_serving(port, process, log_path):
    deadline = time.monotonic() + STARTUP_TIMEOUT_SECS
    while time.monotonic() < deadline:
        if process.poll() is not None:
            pytest.fail(f"the runner exited early:\n{log_path.read_text(errors='replace')[-3000:]}")
        try:
            return request(port, "GET", "/")
        except OSError:
            time.sleep(0.5)
    pytest.fail(f"runner did not answer within {STARTUP_TIMEOUT_SECS} s")


@pytest.mark.slow
@pytest.mark.parametrize("script", ["bot.py", "bot_solution.py"])
def test_dev_runner_serves_the_browser_client(tmp_path, script):
    port = free_port()
    log_path = tmp_path / "runner.log"
    env = {
        **os.environ,
        **FAKE_SETTINGS,
        "BOOKINGS_DB_PATH": str(tmp_path / "bookings.db"),
        "PYTHONUTF8": "1",  # the runner prints emoji; Windows pipes need UTF-8
    }
    with log_path.open("w", encoding="utf-8") as log:
        process = subprocess.Popen(
            [sys.executable, script, "-t", "webrtc", "--port", str(port)],
            cwd=PROJECT_DIR,
            env=env,
            stdout=log,
            stderr=subprocess.STDOUT,
        )
        try:
            status, headers, _ = wait_until_serving(port, process, log_path)
            assert status == 307
            assert headers["location"] == "/client/"

            status, headers, page = request(port, "GET", "/client/")
            assert status == 200
            assert headers["content-type"].startswith("text/html")
            assert b"<html" in page.lower()

            status, _, body = request(port, "POST", "/start", {"transport": "webrtc"})
            assert status == 200
            assert json.loads(body)["sessionId"]
        finally:
            process.terminate()
            try:
                process.wait(timeout=20)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=10)
    assert not (tmp_path / "bookings.db").exists()  # no session, so the database is not touched

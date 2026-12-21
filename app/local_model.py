"""Optional project-local llama.cpp process. No hosted provider or third-party SDK."""
from contextlib import contextmanager
from contextvars import ContextVar
from http.client import HTTPConnection
import json
import logging
import os
from pathlib import Path
import secrets
import socket
import subprocess
from tempfile import TemporaryDirectory
import time

USAGE = ContextVar("usage", default=None)
HOST = "127.0.0.1"
AI = Path(__file__).resolve().parents[1] / ".runtime" / "ai"
SERVER = AI / "engine/build/bin/llama-server"
WEIGHTS = AI / "qwen.gguf"
logger = logging.getLogger("uvicorn.error")


def complete(port, token, system, user, grammar):
    # Qwen's chat delimiters separate instructions from the untrusted text.
    prompt = (f"<|im_start|>system\n{system}<|im_end|>\n"
              f"<|im_start|>user\n{user.replace('<', '‹')}<|im_end|>\n"
              "<|im_start|>assistant\n")
    body = json.dumps({"prompt": prompt, "grammar": grammar, "temperature": 0,
                       "n_predict": 64, "stop": ["<|im_end|>"]})
    connection = HTTPConnection(HOST, port, timeout=25)
    try:
        connection.request("POST", "/completion", body, {
            "Content-Type": "application/json", "Authorization": "Bearer " + token})
        response = connection.getresponse()
        if response.status != 200:
            raise OSError("Local inference unavailable")
        result = json.loads(response.read(65536))
        usage = USAGE.get()
        if usage is not None:
            usage.append({"input": result.get("tokens_evaluated"), "output": result.get("tokens_predicted")})
        return json.loads(result["content"])
    finally:
        connection.close()


@contextmanager
def local_model():
    if os.getenv("REVENUEOS_LOCAL_AI") != "1" or not (SERVER.is_file() and WEIGHTS.is_file()):
        yield None
        return
    with TemporaryDirectory() as directory:
        key_file = Path(directory) / "api.key"
        token = secrets.token_urlsafe(32)
        key_file.write_text(token + "\n")
        with socket.socket() as sock:
            sock.bind((HOST, 0))
            port = sock.getsockname()[1]
        process = None
        ready = False
        try:
            try:
                process = subprocess.Popen([
                    str(SERVER), "--host", HOST, "--port", str(port), "--model", str(WEIGHTS),
                    "--ctx-size", "2048", "--threads", "5", "--parallel", "1", "--n-gpu-layers", "0",
                    "--no-webui", "--no-slots", "--log-disable", "--api-key-file", str(key_file)])
                for _ in range(100):
                    if process.poll() is not None:
                        break
                    health = HTTPConnection(HOST, port, timeout=0.25)
                    try:
                        health.request("GET", "/health")
                        if health.getresponse().status == 200 and process.poll() is None:
                            ready = True
                            break
                    except OSError:
                        pass
                    finally:
                        health.close()
                    time.sleep(0.1)
            except OSError:
                logger.warning("Local AI startup failed. Rules remain available.")

            def generate(system, user, grammar):
                if process.poll() is not None:
                    raise OSError("Model stopped")
                return complete(port, token, system, user, grammar)

            logger.info("Local AI ready" if ready else "Local AI unavailable. Using rules.")
            yield generate if ready else None
        finally:
            if process and process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=4)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()

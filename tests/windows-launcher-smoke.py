"""Run on Windows after scripts/build-windows.ps1. No browser or AI calls."""
from pathlib import Path
import concurrent.futures
import socket
import subprocess
import time

exe = Path(__file__).resolve().parents[1] / "outputs/windows-portable/Presentation Studio AI.exe"
proc = subprocess.Popen([str(exe), "--smoke-test"], creationflags=subprocess.CREATE_NO_WINDOW)
def request(path="/studio/", method="GET", host="127.0.0.1:5173"):
    with socket.create_connection(("127.0.0.1", 5173), timeout=4) as s:
        s.sendall(f"{method} {path} HTTP/1.1\r\nHost: {host}\r\nConnection: close\r\n\r\n".encode())
        chunks = []
        while True:
            block = s.recv(65536)
            if not block: break
            chunks.append(block)
    return b"".join(chunks)
try:
    for attempt in range(40):
        if proc.poll() is not None: raise AssertionError("Launcher exited or port already occupied")
        try:
            page = request()
            break
        except OSError: time.sleep(.1)
    else: raise AssertionError("Launcher did not start")
    assert b"200 OK" in page and b"app.js" in page
    assert b"text/javascript" in request("/studio/app.js")
    assert b"text/css" in request("/studio/slides.css")
    assert b"200 OK" in request("/")
    assert request(method="HEAD").endswith(b"\r\n\r\n")
    for path in ["/../package.json", "/%2e%2e/.dev.vars", "/.env", "/studio/%5c../index.html", "/C:/Windows/win.ini"]:
        assert b"403 " in request(path), path
    assert b"403 " in request(host="attacker.example:5173")
    assert b"405 " in request(method="POST")
    assert b"401 " in request("/api/account")
    assert b"404 " in request("/missing.txt")
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        assert all(b"200 OK" in x for x in pool.map(lambda _: request("/studio/app.js"), range(16)))
    # A second instance must fail without taking over the original server.
    other = subprocess.run([str(exe), "--smoke-test"], timeout=15, creationflags=subprocess.CREATE_NO_WINDOW)
    assert other.returncode == 1
    assert b"200 OK" in request()
    print("PASS: launch, assets, HEAD, concurrent requests, host/path/method guards and occupied port")
finally:
    proc.terminate()
    proc.wait(timeout=5)

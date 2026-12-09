#!/usr/bin/env python3
"""Preview the site on your own computer, behaving like GitHub Pages.

    python tools/serve_local.py              ->  http://localhost:8000/
    python tools/serve_local.py --prefix /my-repo
                                             ->  http://localhost:8000/my-repo/
    (the prefix imitates a GitHub project site: username.github.io/my-repo/)

Missing URLs return 404.html, exactly like GitHub Pages does.
"""
import argparse
import http.server
import os
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def make_handler(prefix):
    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=str(ROOT), **k)

        def translate_path(self, path):
            path = urllib.parse.urlsplit(path).path
            if prefix:
                if path == prefix:
                    path = prefix + "/"
                if not path.startswith(prefix + "/"):
                    return str(ROOT / "__missing__")
                path = path[len(prefix):]
            return super().translate_path(path)

        def send_error(self, code, message=None, explain=None):
            f = ROOT / "404.html"
            if code == 404 and f.exists() and self.command in ("GET", "HEAD"):
                body = f.read_bytes()
                self.send_response(404)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                if self.command == "GET":
                    self.wfile.write(body)
                return
            super().send_error(code, message, explain)

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

        def log_message(self, fmt, *args):
            pass

    return Handler


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--prefix", default="")
    a = ap.parse_args()
    prefix = ("/" + a.prefix.strip("/")) if a.prefix.strip("/") else ""
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", a.port), make_handler(prefix))
    print(f"Serving on http://localhost:{a.port}{prefix or ''}/   (Ctrl+C to stop)")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass

"""Private, single-worker DOCX conversion endpoint."""
import os
import subprocess
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

class Converter(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(204 if self.path == "/healthz" else 404)
        self.end_headers()

    def do_POST(self):
        if self.path != "/convert":
            self.send_error(404)
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        if not 0 < size <= 10 * 1024 * 1024:
            self.send_error(413)
            return
        self.connection.settimeout(30)
        data = self.rfile.read(size)
        if len(data) != size:
            self.send_error(400)
            return
        try:
            result = subprocess.run(
                [sys.executable, str(Path(__file__).with_name("convert.py"))],
                input=data, stdout=subprocess.PIPE, check=True, timeout=55)
        except (OSError, subprocess.SubprocessError):
            self.send_error(422, "Conversion failed")
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/pdf")
        self.send_header("Content-Length", str(len(result.stdout)))
        self.end_headers()
        self.wfile.write(result.stdout)

if __name__ == "__main__":
    HTTPServer(("0.0.0.0", int(os.environ.get("PORT", "8090"))), Converter).serve_forever()

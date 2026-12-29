"""Restart the native agent with both possible durable acknowledgement states."""
import hashlib
import http.server
import os
from pathlib import Path
import secrets
import subprocess
import tempfile
import threading
import uuid
import json

seen = []
class Handler(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length",0)))
        seen.append((self.path,json.loads(body) if body else None))
        self.send_response(401 if self.path == "/agent/claim" else 204)
        self.end_headers()

with http.server.HTTPServer(("127.0.0.1",0),Handler) as server, tempfile.TemporaryDirectory() as directory:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}"
    secret=secrets.token_urlsafe(32)
    scope=Path(directory)/hashlib.sha256((url+"|"+secret).encode()).hexdigest()
    scope.mkdir()
    for submitted in (False,True):
        job=str(uuid.uuid4())
        (scope/(job+".pending")).write_bytes(b"1")
        if submitted: (scope/(job+".submitted")).write_bytes(b"1")
        env=dict(os.environ,PRINTSHARE_DISPOSABLE="1",SECURE_PRINT_PDF_OUTPUT=directory,SECURE_PRINT_API_URL=url,SECURE_PRINT_DEVICE_SECRET=secret,SECURE_PRINT_JOURNAL=directory)
        subprocess.run(["java","-Dloader.main=com.secureprint.agent.PrintAgent","-cp",env["PRINTSHARE_TEST_JAR"],
                        "org.springframework.boot.loader.launch.PropertiesLauncher","Microsoft Print to PDF"],env=env,
                       capture_output=True,timeout=30)
        assert seen[1][0]=="/agent/status" and seen[1][1]["profile"]["ready"]
        assert seen[0:1]+seen[2:]==[(f"/agent/jobs/{job}/result",{"submitted":submitted}),("/agent/claim",None)],seen
        assert not list(scope.glob("*.pending")) and not list(scope.glob("*.submitted"))
        seen.clear()
    server.shutdown()
print("Both restart states acknowledged before polling. No document payload supplied or reprinted.")

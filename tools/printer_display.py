"""Loopback presentation display for the paired virtual printer."""
import json
import sys
from uuid import UUID
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
from threading import Lock
from time import monotonic

HOST = "127.0.0.1"
PORT = 3003
PAGE = Path(__file__).with_name("printer_display.html")
# Same receipt criteria as ExactPrintController. Never select filenames, content,
# credentials, paths or customer identifiers into the response.
device = UUID(os.environ["PRINTSHARE_DISPLAY_ID"])
SQL = f"""
START TRANSACTION READ ONLY;
SELECT EXISTS(SELECT 1 FROM sp_print_devices a
 WHERE a.id='{device}' AND a.printer='Microsoft Print to PDF'
 AND NOT a.revoked AND a.pairing_hash IS NULL AND a.printer_ready
 AND a.last_seen>NOW()-INTERVAL 1 MINUTE);
SELECT JSON_OBJECT('id', LEFT(j.id,8), 'copies',r.copies,'settings',r.settings,
 'time',DATE_FORMAT(j.updated_at,'%d %b %H:%i:%s'),
 'state',CASE WHEN j.state='QUEUED' AND j.expires_at<=NOW() THEN 'EXPIRED'
 WHEN j.state='CLAIMED' AND j.updated_at<NOW()-INTERVAL 5 MINUTE THEN 'OUTCOME_UNKNOWN'
 ELSE j.state END,
 'closed',(p.revoked OR p.expiry_timestamp<=UTC_TIMESTAMP(6) OR p.current_print_count>=p.max_print_count),
 'clean',(d.deleted AND NOT EXISTS (SELECT 1 FROM sp_document_keys k WHERE k.document_id=d.id)
 AND NOT EXISTS (SELECT 1 FROM sp_document_versions v JOIN sp_blob_deletions b
 ON b.path=v.encrypted_path WHERE v.document_id=d.id)))
FROM sp_device_jobs j JOIN sp_action_requests r ON r.id=j.request_id
JOIN sp_print_devices a ON a.id=j.device_id
JOIN sp_documents d ON d.id=r.document_id JOIN sp_access_policies p ON p.id=r.policy_id
WHERE a.id='{device}' AND a.printer='Microsoft Print to PDF'
ORDER BY j.updated_at DESC,j.id LIMIT 6;
COMMIT;
"""
lock = Lock()
snapshot = None
expires = 0


def read_queue():
    global snapshot, expires
    with lock:
        if monotonic() >= expires:
            try:
                result = subprocess.run(
                    ["mysql.exe", "--no-defaults", "--host=127.0.0.1", "--port=" + sys.argv[1],
                     "--user=" + sys.argv[3], "--database=" + sys.argv[2], "--batch", "--raw",
                     "--skip-column-names", "--connect-timeout=2"],
                    input=SQL, capture_output=True, text=True, check=True, timeout=4,
                    creationflags=subprocess.CREATE_NO_WINDOW)
                ready, *jobs = result.stdout.splitlines()
                snapshot = json.dumps(dict(ready=ready == "1", jobs=list(map(json.loads, jobs)))).encode()
            except (OSError, subprocess.SubprocessError, ValueError):
                snapshot = None
            expires = monotonic() + 0.8
        return snapshot


class Display(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.headers.get("Host") != f"{HOST}:{PORT}" or self.headers.get("Sec-Fetch-Site") == "cross-site":
            return self.send_error(403)
        if self.path == "/":
            body, kind = PAGE.read_bytes(), "text/html"
        elif self.path == "/queue":
            body, kind = read_queue(), "application/json"
        else:
            return self.send_error(404)
        self.send_response(200 if body else 503)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", "default-src 'none'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(body or b"{}")


if __name__ == "__main__":
    if not os.getenv("MYSQL_PWD"):
        raise SystemExit("Start with Show-Printer.ps1")
    with ThreadingHTTPServer((HOST, PORT), Display) as server:
        print(f"Virtual printer display http://{HOST}:{PORT}/")
        server.serve_forever()

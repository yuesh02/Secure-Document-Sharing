"""Create a private Compose environment for a fresh local container installation."""
import argparse
import base64
import os
from pathlib import Path
import secrets

parser = argparse.ArgumentParser()
parser.add_argument("--admin-email", required=True)
args = parser.parse_args()
if not args.admin_email.isascii() or not all(c.isalnum() or c in ".+@_-" for c in args.admin_email) or args.admin_email.count("@") != 1:
    parser.error("Supply an administrator email address")
target = Path(__file__).resolve().parents[1] / ".env"
values = {
    "ADMIN_EMAIL": args.admin_email,
    "ADMIN_PASSWORD": secrets.token_urlsafe(32),
    "JWT_SECRET": secrets.token_urlsafe(48),
    "APP_MASTER_KEY": base64.b64encode(secrets.token_bytes(32)).decode(),
    "DB_PASSWORD": secrets.token_urlsafe(32),
    "MYSQL_ROOT_PASSWORD": secrets.token_urlsafe(40),
    "PUBLIC_SIGNUP": "false",
    "PORTAL_ORIGIN": "http://localhost:3001",
    "SECURE_COOKIE": "false",
}
try:
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
except FileExistsError:
    parser.exit(1, "An environment file already exists. Keep its encryption keys and edit it in place.\n")
with os.fdopen(fd, "w", encoding="utf-8") as out:
    for key, value in values.items():
        out.write(f"{key}={value}\n")
print("Private .env created. Read ADMIN_PASSWORD locally for the first sign-in.")

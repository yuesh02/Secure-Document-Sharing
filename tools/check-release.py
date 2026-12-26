"""Validate merged release settings without printing credentials or contacting hosts."""
import json
import os
import secrets
import subprocess

for profile in ("staging", "production"):
    env = dict(os.environ, PORTAL_HOST="portal.example.test", MAIL_FROM="ops@example.test",
               SMTP_HOST="smtp.example.test", SMTP_USERNAME="probe", SMTP_PASSWORD=secrets.token_hex(20))
    env.pop("COMPOSE_PROJECT_NAME", None)
    command = ["docker", "compose", "-f", "compose.yaml", "-f", "compose.https.yaml",
               "-f", f"compose.{profile}.yaml", "config", "--format", "json"]
    config = json.loads(subprocess.check_output(command, env=env))
    services = config["services"]
    assert config["name"] == "printshare-" + profile
    assert {str(p["published"]) for p in services["portal"]["ports"]} == {"80", "443"}
    assert all(not s.get("ports") for key, s in services.items() if key != "portal")
    api = services["api"]["environment"]
    assert api["SPRING_PROFILES_ACTIVE"] == profile
    assert api["APP_REFRESH_COOKIE_SECURE"] == api["SECUREPRINT_VERIFY_EMAIL"] == "true"
    assert api["SECUREPRINT_PUBLIC_SIGNUP"] == "false"
    assert api["CORS_ALLOWED_ORIGIN"] == api["SECUREPRINT_PORTAL_URL"] == services["portal"]["environment"]["SITE_ADDRESS"] == "https://portal.example.test"
    print(profile, "configuration passed")

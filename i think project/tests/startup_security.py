"""Run after mvn package. Never connect to a real database or inherit app credentials."""
import base64
import os
import secrets
import subprocess

env = {k: v for k, v in os.environ.items()
       if k.upper() in {"PATH", "JAVA_HOME", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "USERPROFILE"}}
env.update(DB_URL="jdbc:mysql://127.0.0.1:1/unreachable", DB_USERNAME="probe",
           DB_PASSWORD=secrets.token_hex(24), ADMIN_EMAIL="probe@example.test",
           ADMIN_PASSWORD=secrets.token_hex(24), APP_MASTER_KEY=base64.b64encode(secrets.token_bytes(32)).decode(),
           JWT_SECRET=secrets.token_hex(32), SECUREPRINT_ADMIN_TOTP_HEX=secrets.token_hex(20),
           SPRING_PROFILES_ACTIVE="production", SECUREPRINT_PORTAL_URL="https://portal.example.test", CORS_ALLOWED_ORIGIN="https://portal.example.test", SERVER_ADDRESS="127.0.0.1", SERVER_PORT="0")
jar = os.environ.get("PRINTSHARE_TEST_JAR", "target/secure-print-0.0.1-SNAPSHOT.jar")
for key, value, reason in [
    ("SECUREPRINT_ADMIN_TOTP_HEX", "", "SECUREPRINT_ADMIN_TOTP_HEX"),
    ("SPRING_PROFILES_ACTIVE", "production,demo", "demo profile"),
    ("JWT_SECRET", "replace-with-a-long-random-secret", "app.jwt.secret"),
    ("APP_MASTER_KEY", "", "app.master-key"),
    ("DB_PASSWORD", "", "spring.datasource.password"),
    ("ADMIN_PASSWORD", "", "app.admin-password"),
]:
    result = subprocess.run(["java", "-jar", jar], env={**env, key: value},
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=45)
    assert result.returncode != 0 and ("Unsafe PrintShare configuration: check " + reason).encode() in result.stdout, key
    assert b"HikariPool" not in result.stdout and b"Flyway" not in result.stdout
    for secret in ("ADMIN_PASSWORD", "DB_PASSWORD", "APP_MASTER_KEY", "JWT_SECRET", "SECUREPRINT_ADMIN_TOTP_HEX"):
        assert env[secret].encode() not in result.stdout
    if key == "JWT_SECRET":
        assert value.encode() not in result.stdout
    print(f"{key}: refused before database initialization (exit {result.returncode})")

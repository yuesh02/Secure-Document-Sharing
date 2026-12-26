"""Run the repository quota UPDATE concurrently on an isolated local MySQL instance."""
import concurrent.futures
import pathlib
import re
import shutil
import socket
import subprocess
import tempfile
import time
import os
import sys
import secrets
import base64
import requests

root = pathlib.Path(__file__).resolve().parents[1]
repository = next(root.rglob("AccessPolicyRepository.java")).read_text()
update = re.search(r'value = "(UPDATE sp_access_policies SET token = NULL[^"]+)"', repository)[1]
update = update.replace(":copies", "2").replace(":now", "CURRENT_TIMESTAMP").replace(":id", "1")
with tempfile.TemporaryDirectory() as tmp:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    server = [shutil.which("mysqld"), "--no-defaults", "--datadir=" + tmp + "/data"]
    subprocess.run(server + ["--initialize-insecure"], check=True)
    proc = subprocess.Popen(server + ["--bind-address=127.0.0.1", f"--port={port}", "--mysqlx=OFF"])
    client = ["--no-defaults", "-h127.0.0.1", f"-P{port}", "-uroot"]

    def sql(statement):
        return subprocess.run(["mysql", *client, "-N"], input=statement, text=True,
                              capture_output=True, check=True).stdout.strip()

    try:
        for attempt in range(60):
            try:
                sql("SELECT 1")
                break
            except subprocess.CalledProcessError:
                time.sleep(0.5)
        for name in ("shared-local", "migration"):
            migrations = sorted((root / "src/main/resources/db" / name).glob("V*.sql"),
                                key=lambda p: int(p.name.split("__")[0][1:]))
            schema = name.replace("-", "_")
            migrations += sorted((root / "src/main/resources/db/common").glob("V*.sql"))
            sql(f"CREATE DATABASE {schema}; USE {schema};\n" +
                "\n".join(p.read_text() for p in migrations))
        sql("""CREATE DATABASE race; USE race; CREATE TABLE sp_access_policies (
            id INT PRIMARY KEY, token VARCHAR(64), token_hash BINARY(32), token_ciphertext BLOB, manual_hash BINARY(32), manual_ciphertext BLOB,
            current_print_count INT, max_print_count INT, expiry_timestamp DATETIME, revoked BOOLEAN);
            INSERT INTO sp_access_policies VALUES(1,NULL,NULL,NULL,NULL,NULL,0,2,NOW()+INTERVAL 1 HOUR,0);""")
        with concurrent.futures.ThreadPoolExecutor(max_workers=12) as workers:
            results = list(workers.map(lambda _: sql("USE race;" + update + "; SELECT ROW_COUNT();"), range(24)))
        assert results.count("1") == 1 and results.count("0") == 23, results
        assert sql("SELECT current_print_count FROM race.sp_access_policies") == "2"
        print("Both migration histories applied. 24 concurrent two-copy updates: 1 accepted, 23 rejected, 2 copies consumed.")
        if "--workflow" in sys.argv:
            with socket.socket() as sock:
                sock.bind(("127.0.0.1", 0))
                api_port = sock.getsockname()[1]
            with socket.socket() as sock:
                sock.bind(("127.0.0.1", 0))
                frontend_port = sock.getsockname()[1]
            sql("CREATE DATABASE workflow")
            password = secrets.token_urlsafe(30)
            env = dict(os.environ, PRINTSHARE_DISPOSABLE="1", TEST_PORTAL=f"http://127.0.0.1:{frontend_port}", CORS_ALLOWED_ORIGIN=f"http://127.0.0.1:{frontend_port}", APP_REFRESH_COOKIE_SECURE="false", RATE_LIMIT_REQUESTS="500", SERVER_ADDRESS="127.0.0.1", SERVER_PORT=str(api_port),
                       DB_URL=f"jdbc:mysql://127.0.0.1:{port}/workflow", DB_USERNAME="root", DB_PASSWORD="",
                       ADMIN_EMAIL="admin@secureprint.local", ADMIN_PASSWORD=password, LOCAL_VERIFY_ADMIN=password,
                       JWT_SECRET=base64.b64encode(os.urandom(32)).decode(),
                       APP_MASTER_KEY=base64.b64encode(os.urandom(32)).decode(), STORAGE_DIRECTORY=tmp+"/storage",
                       SECUREPRINT_APPROVED_PRINTERS="Microsoft Print to PDF", CLEANUP_INTERVAL_MS="2000",
                       SECURE_PRINT_API_URL=f"http://127.0.0.1:{api_port}", SECURE_PRINT_PDF_OUTPUT=tmp+"/output")
            env["SECUREPRINT_ADMIN_TOTP_HEX"] = ""
            env["SPRING_PROFILES_ACTIVE"] = "local"
            env.setdefault("PRINTSHARE_TEST_JAR",str(root/"target/secure-print-0.0.1-SNAPSHOT.jar"))
            env["SECURE_PRINT_JOURNAL"] = tmp+"/journal"
            env["APP_OPERATIONS_INTERVAL_MS"]="2000"
            with tempfile.TemporaryFile() as log:
                # Terminate the JVM itself, even when PATH points at Oracle's Windows launcher.
                java = "java"
                if os.name == "nt":
                    settings = subprocess.check_output(["java", "-XshowSettings:properties", "-version"],
                                                       stderr=subprocess.STDOUT, text=True)
                    home = next(line.split("=", 1)[1].strip() for line in settings.splitlines()
                                if line.strip().startswith("java.home ="))
                    java = str(pathlib.Path(home) / "bin" / "java.exe")
                if "--mail-only" in sys.argv:
                    import smtp_drill
                    smtp_drill.run(java,os.environ.get("PRINTSHARE_TEST_JAR","target/secure-print-0.0.1-SNAPSHOT.jar"),env,log)
                    sys.exit(0)
                app=subprocess.Popen([java,"-jar",os.environ.get("PRINTSHARE_TEST_JAR","target/secure-print-0.0.1-SNAPSHOT.jar")],cwd=root,env=env,stdout=log,stderr=log)
                try:
                    for attempt in range(100):
                        if app.poll() is not None:
                            log.seek(0)
                            errors=[line for line in log.read().decode(errors="replace").splitlines() if "Caused by:" in line]
                            raise RuntimeError(errors[-3:] or "Application exited before readiness")
                        try:
                            if requests.get(env["SECURE_PRINT_API_URL"]+"/ready",timeout=2).ok:break
                        except requests.ConnectionError: pass
                        time.sleep(1)
                    origin=env["SECURE_PRINT_API_URL"]
                    login=requests.post(origin+"/auth/login",json={"email":env["ADMIN_EMAIL"],"password":password},timeout=15)
                    login.raise_for_status()
                    admin=login.json()["token"]
                    admin_headers={"Authorization":"Bearer "+admin}
                    probe=requests.post(origin+"/auth/signup",json={"name":"Pairing test","role":"PRINT_SHOP",
                        "email":"queue@example.test","password":secrets.token_urlsafe(24)},timeout=15).json()["id"]
                    requests.patch(origin+f"/admin/users/{probe}/status",headers=admin_headers,json={"status":"ACTIVE"},timeout=15).raise_for_status()
                    def enroll():
                        return requests.post(origin+"/admin/print-devices",headers=admin_headers,
                            json={"shopId":probe,"printer":"Microsoft Print to PDF"},timeout=15).json()
                    expired=enroll()
                    sql("USE workflow; UPDATE sp_print_devices SET pairing_deadline=NOW()-INTERVAL 1 SECOND WHERE pairing_hash IS NOT NULL")
                    refused=requests.post(origin+"/agent/pair",json={"printer":"Microsoft Print to PDF","code":expired["code"]},timeout=15)
                    assert refused.status_code==401
                    print("Expired pairing refused.")
                    if os.name=="nt":
                        pair=enroll()
                        runner=pathlib.Path(tmp)/"runner"
                        runner.mkdir()
                        for script in ("Print-Agent.ps1","Pair-Agent.ps1"):
                            shutil.copyfile(root/script,runner/script)
                        # Windows PowerShell must discover its own security module, not PowerShell 7's.
                        launcher_env={k:v for k,v in env.items() if k.upper()!="PSMODULEPATH"}
                        cli=["powershell.exe","-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass","-Command"]
                        command="& ./Print-Agent.ps1 -VirtualTest -ReportOnly -Jar $env:PRINTSHARE_TEST_JAR -ApiUrl $env:SECURE_PRINT_API_URL"
                        subprocess.run(cli+[command+" -Pair -PairingCode (ConvertTo-SecureString -AsPlainText -Force $env:PAIR_TEST_CODE)"],
                                       env={**launcher_env,"PAIR_TEST_CODE":pair["code"]},cwd=runner,timeout=40,check=True)
                        subprocess.run(cli+[command],env=launcher_env,cwd=runner,timeout=40,check=True)
                        assert sql(f"USE workflow; SELECT printer_ready FROM sp_print_devices WHERE shop_id={int(probe)} AND pairing_deadline IS NULL AND revoked=0")=="1"
                        requests.delete(origin+"/admin/print-devices/"+pair["id"],headers=admin_headers,timeout=15).raise_for_status()
                        print("Virtual launcher pairing, Windows protected credential reload and reporting passed.")
                    store=pathlib.Path(env["STORAGE_DIRECTORY"])
                    for name in ["aborted.bin","aborted.bin.tmp"]:
                        (store/name).write_bytes(b"orphan")
                    sql("""USE workflow;
                        INSERT INTO sp_upload_intents VALUES('aborted.bin',NOW()-INTERVAL 11 MINUTE);
                        INSERT INTO sp_audit_logs(id,action,status,details,timestamp)
                        VALUES(UUID_TO_BIN(UUID()),'UPLOAD','SUCCESS','purge fixture',NOW()-INTERVAL 91 DAY);""")
                    for _ in range(20):
                        if (not any(store.glob("aborted.bin*")) and
                            sql("USE workflow; SELECT COUNT(*) FROM sp_audit_logs WHERE details='purge fixture'")=="0"): break
                        time.sleep(1)
                    else: raise AssertionError("Crash recovery or audit retention failed")
                    print("Abandoned upload intent and staging files recovered. Old audit fixture purged.")
                    subprocess.run([sys.executable,"tests/local_device_workflow.py"],cwd=root,env=env,check=True,timeout=240)
                    # Age only our synthetic fixtures on the private server.
                    sql("""USE workflow;
                        UPDATE sp_documents SET uploaded_at=UTC_TIMESTAMP()-INTERVAL 25 HOUR WHERE filename='abandoned-case.pdf';
                        UPDATE sp_access_policies p JOIN sp_documents d ON p.document_id=d.id
                        SET p.expiry_timestamp=UTC_TIMESTAMP()-INTERVAL 1 MINUTE WHERE d.filename='expired-case.pdf';""")
                    for attempt in range(30):
                        cleaned=sql("""USE workflow; SELECT COUNT(*) FROM sp_documents d
                            LEFT JOIN sp_document_keys k ON k.document_id=d.id
                            WHERE d.filename IN ('expired-case.pdf','abandoned-case.pdf','revoked-case.pdf')
                            AND d.deleted AND k.document_id IS NULL;""")
                        if cleaned=="3" and not list(pathlib.Path(env["STORAGE_DIRECTORY"]).rglob("*.bin")):
                            break
                        time.sleep(1)
                    else:
                        raise AssertionError("Temporary files or keys were retained")
                    print("Revoked, expired and abandoned uploads deleted with files and keys.")
                    web=root.parent/"printshare frontend"
                    env["VITE_API_BASE_URL"]=env["SECURE_PRINT_API_URL"]
                    env["TEST_PDF"]=str(next(pathlib.Path(env["SECURE_PRINT_PDF_OUTPUT"]).glob("*.pdf")))
                    vite=subprocess.Popen(["node","node_modules/vite/bin/vite.js","--host","127.0.0.1","--port",str(frontend_port)],cwd=web,env=env,stdout=log,stderr=log)
                    try:
                        for attempt in range(30):
                            try:
                                if requests.get(env["TEST_PORTAL"],timeout=2).ok:break
                            except requests.ConnectionError:pass
                            time.sleep(1)
                        subprocess.run(["node","tests/local-workflow.cjs"],cwd=web,env=env,check=True,timeout=180)
                    finally:
                        vite.terminate()
                        vite.wait(timeout=20)
                finally:
                    app.terminate()
                    app.wait(timeout=30)
                log.seek(0)
                output=log.read()
                for warning in [b"InvalidDefinitionException",b"Using generated security password",b"Flyway upgrade recommended"]:
                    assert warning not in output,warning
                assert b"ADMIN MFA DISABLED" in output, "Missing password-only startup warning"
                print("Verified admin MFA disabled startup warning.")
    finally:
        subprocess.run(["mysqladmin", *client, "shutdown"], capture_output=True)
        proc.wait(timeout=20)

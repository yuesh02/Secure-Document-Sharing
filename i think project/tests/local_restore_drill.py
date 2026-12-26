"""Run from the backend directory. Uses a private disposable MySQL instance and synthetic data."""
import base64
import hashlib
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import requests
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"ops"))
import backup_gpg

def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1",0))
        return s.getsockname()[1]

def wait_for(check,process):
    for _ in range(180):
        if process.poll() is not None: raise RuntimeError("Drill process exited before readiness")
        try:
            if check():return
        except (requests.RequestException,OSError):pass
        time.sleep(0.5)
    raise RuntimeError("Drill service readiness timeout")

with tempfile.TemporaryDirectory(prefix="sp-drill-",dir=".local",ignore_cleanup_errors=True) as tmp:
    folder=Path(tmp).resolve()
    mysql_port,api_port=free_port(),free_port()
    data=folder/"mysql"
    pw=secrets.token_hex(30)
    # The initialization file sets the disposable instance password before it accepts clients.
    init=folder/"init.sql"
    init.write_text(f"ALTER USER 'root'@'localhost' IDENTIFIED BY '{pw}';\nCREATE DATABASE drill_source;\nCREATE DATABASE drill_restored;\n")
    mysql=[shutil.which("mysqld"),"--no-defaults","--datadir="+str(data)]
    log=(folder/"drill.log").open("wb")
    subprocess.run([*mysql,"--initialize-insecure"],stdout=log,stderr=log,check=True)
    server=subprocess.Popen([*mysql,"--bind-address=127.0.0.1","--mysqlx=OFF",f"--port={mysql_port}","--init-file="+str(init)],stdout=log,stderr=log)
    app=None
    gpg=os.environ.get("GPG_BINARY") or shutil.which("gpg") or r"C:\Program Files\Git\usr\bin\gpg.exe"
    home=folder/"gnupg";home.mkdir()
    env={**os.environ,"GNUPGHOME":str(home),"GPG_BINARY":gpg,"MYSQL_PWD":pw,"DB_PASSWORD":pw,"DB_USERNAME":"root","DB_PORT":str(mysql_port),"DB_HOST":"127.0.0.1","APP_MASTER_KEY":base64.b64encode(secrets.token_bytes(32)).decode(),"JWT_SECRET":secrets.token_hex(32),"SERVER_PORT":str(api_port),"SERVER_ADDRESS":"127.0.0.1","SECUREPRINT_VERIFY_EMAIL":"false","ADMIN_EMAIL":"","ADMIN_PASSWORD":"","SPRING_FLYWAY_TABLE":"sp_flyway_history","SPRING_FLYWAY_LOCATIONS":"classpath:db/shared-local"}
    import hmac
    env.update(SPRING_PROFILES_ACTIVE="production", SECUREPRINT_PORTAL_URL="https://portal.example.test", CORS_ALLOWED_ORIGIN="https://portal.example.test", ADMIN_EMAIL="operator@example.test",
               ADMIN_PASSWORD=secrets.token_urlsafe(30), SECUREPRINT_ADMIN_TOTP_HEX=secrets.token_hex(20),
               RESEND_API_KEY="", APP_ADDITIONAL_KEYS="", APP_KEY_VERSION="1")
    # Oracle's Windows PATH shim can leave the source JVM serving the restore port.
    settings = subprocess.check_output(["java", "-XshowSettings:properties", "-version"],
                                       stderr=subprocess.STDOUT, text=True)
    java_home = next(line.split("=", 1)[1].strip() for line in settings.splitlines()
                if line.strip().startswith("java.home ="))
    java = Path(java_home) / "bin" / ("java.exe" if os.name == "nt" else "java")
    jar = os.environ.get("PRINTSHARE_TEST_JAR", "target/secure-print-0.0.1-SNAPSHOT.jar")
    target=f"http://127.0.0.1:{api_port}"
    def start(schema,store):
        a=subprocess.Popen([java,"-jar",jar],env={**env,"DB_URL":f"jdbc:mysql://127.0.0.1:{mysql_port}/{schema}","STORAGE_DIRECTORY":str(store)},stdout=log,stderr=log)
        try:wait_for(lambda:requests.get(target+"/documents",timeout=2).status_code==401,a)
        except BaseException:a.terminate();a.wait();raise
        return a
    def post(path,**kw):
        r=requests.post(target+path,timeout=15,**kw);r.raise_for_status();return r.json()
    try:
        cli=["mysql","--protocol=TCP","--host=127.0.0.1",f"--port={mysql_port}","-uroot","-e","SELECT 1"]
        wait_for(lambda:subprocess.run(cli,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0,server)
        init.unlink()
        if os.name=="nt" and not os.environ.get("GPG_BINARY"):
            env["SECUREPRINT_WSL_GPG_HOME"]=subprocess.check_output(["wsl.exe","-d","Ubuntu","--","mktemp","-d","/tmp/secureprint-drill.XXXXXXXX"],text=True).strip()
        subprocess.run(backup_gpg.command(env,"--batch","--pinentry-mode","loopback","--passphrase-fd","0","--quick-generate-key","Drill <drill@example.test>","rsa2048","encr","1d"),env=env,input=b"\n",check=True,stdout=log,stderr=log)
        listing=subprocess.check_output(backup_gpg.command(env,"--with-colons","--list-keys"),env=env,text=True)
        fp=next(line.split(":")[9] for line in listing.splitlines() if line.startswith("fpr:"))
        store=folder/"storage"
        app=start("drill_source",store)
        admin={"email":env["ADMIN_EMAIL"],"password":env["ADMIN_PASSWORD"]}
        def denied(**fields):
            response=requests.post(target+"/auth/login",json={**admin,**fields},timeout=15)
            assert response.status_code==401, response.status_code
        denied()
        denied(code="")
        def totp(step):
            digest=hmac.digest(bytes.fromhex(env["SECUREPRINT_ADMIN_TOTP_HEX"]),step.to_bytes(8,"big"),"sha1")
            offset=digest[-1]&15
            return f"{(int.from_bytes(digest[offset:offset+4],'big')&0x7fffffff)%1000000:06d}"
        step=int(time.time())//30
        window={totp(i) for i in range(step-1,step+3)}
        denied(code=next(f"{n:06d}" for n in range(5) if f"{n:06d}" not in window))
        code=totp(int(time.time())//30)
        assert post("/auth/login",json={**admin,"code":code})["token"]
        denied(code=code)
        print("Production MFA: missing, empty, wrong and replayed codes rejected; fresh code accepted.")
        login={"email":"drill@example.test","password":secrets.token_urlsafe(20)}
        post("/auth/signup",json={**login,"role":"USER","name":"Restore drill"})
        def headers():return {"Authorization":"Bearer "+post("/auth/login",json=login)["token"]}
        png=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN1sAAAAASUVORK5CYII=")
        doc=post("/documents",headers=headers(),files={"file":("drill.png",png,"image/png")})["id"]
        def pdf():
            h=headers()
            versions=requests.get(target+f"/documents/{doc}/versions",headers=h,timeout=10).json()
            r=requests.get(target+f"/documents/{doc}/versions/{versions[0]['id']}/content",headers=h,timeout=10)
            r.raise_for_status();assert r.content.startswith(b"%PDF")
            return r.content
        pdf()
        digests=lambda path:sorted(hashlib.sha256(f.read_bytes()).digest() for f in path.glob("*.bin"))
        original=digests(store);assert original
        app.terminate();app.wait();app=None
        archive=folder/"recovery.tar.gpg"
        subprocess.run([sys.executable,"ops/backup.py","--database","drill_source","--storage",str(store),"--recipient",fp,"--output",str(archive),"--writers-stopped"],env=env,check=True)
        restored=folder/"restored"
        subprocess.run([sys.executable,"ops/restore.py","--archive",str(archive),"--target-dir",str(restored),"--empty-database","drill_restored"],env=env,check=True)
        assert original==digests(restored/"storage")
        env.update(APP_ADDITIONAL_KEYS="2:"+base64.b64encode(secrets.token_bytes(32)).decode(),
                   APP_KEY_VERSION="2", PRINTSHARE_REWRAP_ON_START="true")
        api_port = free_port()
        env["SERVER_PORT"] = str(api_port)
        target = f"http://127.0.0.1:{api_port}"
        app=start("drill_restored",restored/"storage")
        # HTTP readiness can precede the startup runner committing key rotation.
        def rotation_complete():
            versions = subprocess.check_output(
                [*cli[:-1], "SELECT DISTINCT key_version FROM drill_restored.sp_document_keys"],
                env=env, text=True,
            )
            return versions.strip().splitlines()[1:] == ["2"]
        wait_for(rotation_complete, app)
        pdf()
        assert rotation_complete()
        print("Restored document keys rewrapped to version 2 and document opened.")
        print("Encrypted backup restored into an empty database; restored account authenticated and its protected document opened.")
    finally:
        if app is not None:app.terminate();app.wait()
        subprocess.run(["mysqladmin","--protocol=TCP","--host=127.0.0.1",f"--port={mysql_port}","-uroot","shutdown"],env=env,stdout=log,stderr=log)
        if server.poll() is None:
            try:server.wait(timeout=15)
            except subprocess.TimeoutExpired:server.terminate();server.wait()
        log.close()
        conf=Path(gpg).with_name("gpgconf.exe")
        if not env.get("SECUREPRINT_WSL_GPG_HOME") and conf.is_file():subprocess.run([str(conf),"--kill","all"],env=env,check=False)

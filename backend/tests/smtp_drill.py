"""Disposable SMTP sink, never contacts a provider, never logs account links."""
import contextlib
import email
import email.policy
import queue
import re
import secrets
import socketserver
import subprocess
import threading
import time
import requests


class Sink(socketserver.StreamRequestHandler):
    def handle(self):
        self.wfile.write(b"220 localhost SMTP\r\n")
        while line := self.rfile.readline():
            command = line.split()[0].upper()
            if command == b"DATA":
                self.wfile.write(b"354 end with dot\r\n")
                data = bytearray()
                while body := self.rfile.readline():
                    if body == b".\r\n":
                        break
                    data += body
                self.server.mail.put(email.message_from_bytes(bytes(data), policy=email.policy.default))
            elif command == b"QUIT":
                self.wfile.write(b"221 bye\r\n")
                break
            self.wfile.write(b"250 localhost\r\n")


def run(java, jar, env, log):
    assert env["PRINTSHARE_DISPOSABLE"] == "1" and env["SPRING_PROFILES_ACTIVE"] == "local"
    base = env["SECURE_PRINT_API_URL"]
    with socketserver.ThreadingTCPServer(("127.0.0.1", 0), Sink) as server:
        server.mail = queue.Queue()
        threading.Thread(target=server.serve_forever, daemon=True).start()
        app = subprocess.Popen([java, "-jar", jar,
            "--spring.mail.host=127.0.0.1", f"--spring.mail.port={server.server_address[1]}",
            "--spring.mail.properties.mail.smtp.auth=false",
            "--spring.mail.properties.mail.smtp.starttls.enable=false",
            "--spring.mail.properties.mail.smtp.starttls.required=false"],
            env={**env, "SECUREPRINT_VERIFY_EMAIL":"true", "SECUREPRINT_MAIL_FROM":"test@example.test",
                 "SECUREPRINT_PORTAL_URL":base, "RATE_LIMIT_REQUESTS":"6"},
            stdout=log, stderr=log)
        try:
            for _ in range(100):
                assert app.poll() is None, "SMTP test API did not start"
                with contextlib.suppress(requests.ConnectionError):
                    if requests.get(base+"/ready",timeout=3).ok:
                        break
                time.sleep(1)
            def send(path, status, **data):
                r=requests.post(base+"/auth/"+path,json=data,timeout=20)
                assert r.status_code==status,(path,r.status_code)
                return r
            def link(purpose):
                msg=server.mail.get(timeout=5)
                assert msg["To"]==user["email"]
                return re.search(r"/account/"+purpose+r"#([\w-]{43})",msg.get_content())[1]
            user={"email":"smtp-test@example.test","password":secrets.token_urlsafe(24)}
            send("signup",201,**user,role="USER",name="Mail test")
            send("login",401,**user)
            token=link("verify")
            send("account/verify",200,token=token)
            send("account/verify",400,token=token)
            old=send("login",200,**user).json()["token"]
            send("account/reset/request",200,email=user["email"])
            token=link("reset")
            password=secrets.token_urlsafe(24)
            send("account/reset",200,token=token,password=password)
            send("account/reset",400,token=token,password=password)
            assert requests.get(base+"/documents",headers={"Authorization":"Bearer "+old},timeout=10).status_code==401
            send("login",401,**user)
            user["password"]=password
            send("login",200,**user)
            for _ in range(6):
                send("account/verify/request",200,email=user["email"])
            limited=send("account/verify/request",429,email=user["email"])
            assert limited.json()["code"]=="RATE_LIMITED" and limited.headers["Retry-After"]
            print("Loopback SMTP verification, reset, single-use links, session invalidation and JSON 429 passed.")
        finally:
            app.terminate()
            app.wait(timeout=30)
            server.shutdown()

import os, subprocess, pathlib, time, uuid, secrets, requests, zipfile, io
base=os.environ.get("SECURE_PRINT_API_URL","http://127.0.0.1:8080")
def call(method,path,token=None,**kw):
    r=requests.request(method,base+path,headers={"Authorization":"Bearer "+token} if token else {},timeout=90,**kw)
    if not r.ok: raise RuntimeError((method,path,r.status_code,r.text[:240]))
    return r
def post(p,t=None,**data):return call("POST",p,t,json=data)
def login(mail,password):return post("/auth/login",email=mail,password=password).json()["token"]
admin=login("admin@secureprint.local",os.environ["LOCAL_VERIFY_ADMIN"])
def account(role):
    email=str(uuid.uuid4())+"@example.test"
    password=secrets.token_urlsafe(24)
    uid=post("/auth/signup",name="Local verification",email=email,password=password,role=role).json()["id"]
    if role=="PRINT_SHOP":call("PATCH",f"/admin/users/{uid}/status",admin,json={"status":"ACTIVE"})
    return uid,login(email,password)
shopid,shop=account("PRINT_SHOP")
_,owner=account("USER")
def upload(name,mime,data):
    return call("POST","/documents",owner,files={"file":(name,data,mime)}).json()["id"]
def editable_pdf():
    objects = [
        "<< /Type /Catalog /Pages 2 0 R /AcroForm 4 0 R >>",
        "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Annots [5 0 R] >>",
        "<< /Fields [5 0 R] /DR << /Font << /Helv 6 0 R >> >> /DA (/Helv 12 Tf 0 g) >>",
        "<< /Type /Annot /Subtype /Widget /FT /Tx /T (Customer) /V (Original) /P 3 0 R /Rect [50 50 250 80] >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    result=bytearray(b"%PDF-1.4\n")
    offsets=[]
    for number,obj in enumerate(objects,1):
        offsets.append(len(result))
        result.extend(f"{number} 0 obj\n{obj}\nendobj\n".encode())
    start=len(result)
    result.extend(f"xref\n0 {len(objects)+1}\n0000000000 65535 f \n".encode())
    for offset in offsets: result.extend(f"{offset:010} 00000 n \n".encode())
    result.extend(f"trailer << /Size 7 /Root 1 0 R >>\nstartxref\n{start}\n%%EOF".encode())
    return bytes(result)

if os.environ.get("PRINTSHARE_DISPOSABLE"):
    import concurrent.futures
    def check_error(response,expected):
        assert response.status_code==expected,response.status_code
        data=response.json()
        assert data["status"]==expected and all(data.get(k) for k in ("timestamp","path","message","code"))
    check_error(requests.get(base+"/documents",timeout=10),401)
    check_error(requests.get(base+"/admin/operations",headers={"Authorization":"Bearer "+owner},timeout=10),403)
    assert call("GET","/admin/operations",admin).json()["pendingDeletions"]>=0
    key=str(uuid.uuid4())
    def send(data):
        return requests.post(base+"/documents",headers={"Authorization":"Bearer "+owner,"Idempotency-Key":key},
                             files={"file":("sample.pdf",data,"application/pdf")},timeout=40)
    check_error(send(b"%PDF-1.4 corrupt"),400)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        responses=list(pool.map(send,[editable_pdf()]*4))
    assert all(r.status_code==201 for r in responses),[(r.status_code,r.json().get("message")) for r in responses]
    assert len({r.json()["id"] for r in responses})==1
    doc=responses[0].json()["id"]
    check_error(send(editable_pdf()+b" "),409)
    print("401 and 403 JSON, malformed PDF, four concurrent upload retries and mismatched retry checks passed.")
else:
    doc=upload("sample.pdf","application/pdf",editable_pdf())
policy=post(f"/documents/{doc}/policy",owner,allowedActions=["PRINT"],maxPrintCount=2,expiryMinutes=15).json()
token=policy["manualCode"]
assert len(token)==16 and token!=policy["token"]
assert call("GET",f"/policies/{policy['id']}/qr",owner).content.startswith(b"\x89PNG")
admin_docs=call("GET","/admin/documents?page=0&size=20",admin).json()["content"]
assert any(row["id"]==doc for row in admin_docs)
_,stranger=account("USER")
versions_path=f"/documents/{doc}/versions"
version=next(v for v in call("GET",versions_path,owner).json() if v["status"]=="ACTIVE")
content_path=versions_path+"/"+version["id"]+"/content"
assert call("GET",content_path,owner).content.startswith(b"%PDF")
for actor in (shop,stranger):
    for path in (versions_path,content_path):
        denied=requests.get(base+path,headers={"Authorization":"Bearer "+actor},timeout=10)
        assert denied.status_code in (403,404) and not denied.content.startswith(b"%PDF")
print("Owner version preview passed. Shop and unrelated owner denied.")
history=call("GET","/audit",owner).json()["content"]
assert history and all(event["documentId"]==doc for event in history)
assert call("GET","/audit",stranger).json()["totalElements"]==0
print("Admin documents and owner-only audit passed.")
def preview(actor=shop):
    return requests.post(base+"/requests/preview",json={"token":token},headers={"Authorization":"Bearer "+actor},timeout=10)
assert preview().status_code==403
post(f"/policies/{policy['id']}/preview-setting",owner,enabled=True)
assert preview().status_code==403
printer="Microsoft Print to PDF"
cancelled=post("/admin/print-devices",admin,shopId=shopid,printer=printer).json()
call("DELETE",f"/admin/print-devices/{cancelled['id']}",admin)
assert requests.post(base+"/agent/pair",json={"code":cancelled["code"],"printer":printer},timeout=10).status_code==401
enroll=post("/admin/print-devices",admin,shopId=shopid,printer=printer).json()
assert "secret" not in enroll and len(enroll["code"])==16
assert requests.post(base+"/agent/pair",json={"code":enroll["code"],"printer":"Wrong queue"},timeout=10).status_code==401
def redeem(_):
    return requests.post(base+"/agent/pair",json={"code":enroll["code"],"printer":printer},timeout=15)
import concurrent.futures
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
    replies=list(pool.map(redeem,range(2)))
assert sorted(r.status_code for r in replies)==[200,401],[r.status_code for r in replies]
device=next(r.json() for r in replies if r.ok)
assert device["id"]==enroll["id"] and redeem(0).status_code==401
agent=["java","-Dloader.main=com.secureprint.agent.PrintAgent","-cp",os.environ["PRINTSHARE_TEST_JAR"],"org.springframework.boot.loader.launch.PropertiesLauncher",printer]
agent_env={**os.environ,"SECURE_PRINT_DEVICE_SECRET":device["secret"]}
blocked=subprocess.run(agent+["--report-only"],env={**agent_env,"PRINTSHARE_DISPOSABLE":"0"},capture_output=True,timeout=30)
assert blocked.returncode!=0 and b"HTTPS" in blocked.stderr
subprocess.run(agent+["--report-only"],env=agent_env,check=True,timeout=30)
status=next(d for d in call("GET","/shop/devices",shop).json() if d["id"]==device["id"])
assert status["online"] and status["profile"]["maxCopies"]>=2
unsupported=requests.post(base+f"/policies/{policy['id']}/exact-grant",headers={"Authorization":"Bearer "+owner},
    json={"device":device["id"],"copies":2,"settings":"DEFAULT/DUPLEX/DEFAULT/ALL"},timeout=10)
assert unsupported.status_code==409,unsupported.status_code
print("Pairing race: one success, one denial. Wrong printer, replay and unsupported duplex rejected.")
post(f"/policies/{policy['id']}/exact-grant",owner,device=device["id"],copies=2,settings="COLOR/DEFAULT/DEFAULT/1")
_,wrong_shop=account("PRINT_SHOP")
assert preview(wrong_shop).status_code==403
image=preview()
assert image.ok and image.content.startswith(b"\x89PNG") and "no-store" in image.headers["Cache-Control"]
post(f"/policies/{policy['id']}/preview-setting",owner,enabled=False)
assert preview().status_code==403
print("Verified default, unassigned and other shop denial, chosen shop PNG and opt-out.")
request=post("/requests",shop,type="PRINT",token=token,device=device["id"],copies=2,settings="COLOR/DEFAULT/DEFAULT/1").json()
assert request["status"]=="APPROVED" and request["copies"]==2
rid=request["id"]
job=post(f"/requests/{rid}/dispatch",shop,device=device["id"]).json()["id"]
assert post(f"/requests/{rid}/dispatch",shop,device=device["id"]).json()["id"]==job
device_headers={"X-Device-Secret":device["secret"]}
offline=requests.post(base+"/agent/status",headers=device_headers,json={"printer":printer,"profile":{"ready":False,"maxCopies":1,"features":[]}},timeout=10)
assert offline.status_code==204
assert requests.post(base+"/agent/claim",headers=device_headers,timeout=10).status_code==409
assert next(d for d in call("GET","/shop/devices",shop).json() if d["id"]==device["id"])["online"] is False
print("Offline workstation blocked before release. Agent will report recovery and claim the same job.")
assert requests.get(base+f"/requests/{rid}/document",headers={"Authorization":"Bearer "+shop}).status_code==403
out=pathlib.Path(os.environ.get("SECURE_PRINT_PDF_OUTPUT",".local/agent-output")).resolve()
out.mkdir(exist_ok=True)
env={**os.environ,"SECURE_PRINT_DEVICE_SECRET":device["secret"],"SECURE_PRINT_PDF_OUTPUT":str(out)}
spool=subprocess.run(agent+["--once","--retain-fixture"],env=env,check=True,timeout=120,stdout=subprocess.PIPE,text=True)
assert "Virtual queue output verified: 2 page(s)." in spool.stdout,spool.stdout
print(spool.stdout.strip())
jobs=call("GET","/shop/device-jobs",shop).json()
assert any(j["id"]==job and j["state"]=="SPOOLED" for j in jobs),jobs
assert requests.post(base+f"/agent/jobs/{job}/result",headers={"X-Device-Secret":device["secret"]},json={"submitted":True},timeout=10).ok
for credential in (policy["token"],policy["manualCode"]):
    attempt=requests.post(base+"/requests",headers={"Authorization":"Bearer "+shop},json={"type":"PRINT","copies":1,"device":device["id"],"token":credential},timeout=10)
    assert 400<=attempt.status_code<500
file=out/(job+".pdf")
for i in range(20):
    if file.exists() and file.stat().st_size>100:break
    time.sleep(0.5)
assert file.read_bytes().startswith(b"%PDF")
print("Virtual queue submitted two copies with range 1 and colour selected.")
print("PDF upload, job dispatch, one-time device delivery, spool callback and output PDF passed.",file.stat().st_size)
for attempt in range(30):
    receipts=call("GET","/owners/me/print-receipts",owner).json()
    if any(r["cleanupComplete"] and r["copies"]==2 and r["remaining"]==0 and r["accessClosed"] for r in receipts):
        break
    time.sleep(1)
else: raise AssertionError("Release receipt never reached cleanup complete")
assert not list(pathlib.Path(os.environ["STORAGE_DIRECTORY"]).glob("*.bin")) if os.environ.get("STORAGE_DIRECTORY") and os.environ.get("PRINTSHARE_DISPOSABLE") else True
print("Owner receipt confirmed closed access, zero remaining copies and completed cleanup")
# An interrupted delivery requires an operator's decision and a new owner approval.
other=upload("recovery.pdf","application/pdf",editable_pdf())
bad= requests.post(base+f"/documents/{other}/policy",headers={"Authorization":"Bearer "+owner},
                   json={"allowedActions":["PRINT","VIEW"],"maxPrintCount":1,"expiryMinutes":15},timeout=10)
assert bad.status_code==400
access=post(f"/documents/{other}/policy",owner,allowedActions=["PRINT"],maxPrintCount=1,expiryMinutes=15).json()["token"]
request_key=str(uuid.uuid4())
def retry_request():
    r=requests.post(base+"/requests",headers={"Authorization":"Bearer "+shop,"Idempotency-Key":request_key},
                    json={"type":"PRINT","token":access,"device":device["id"]},timeout=20)
    assert r.status_code==201,r.status_code
    return r.json()["id"]
req=retry_request()
assert req==retry_request()
post(f"/requests/{req}/approve",owner,note="Failure test")
post(f"/requests/{req}/approve",owner,note="Failure test")
assert requests.post(base+f"/requests/{req}/reject",headers={"Authorization":"Bearer "+owner},json={"note":"conflict"},timeout=10).status_code==409
delivery=post(f"/requests/{req}/dispatch",shop,device=device["id"]).json()["id"]
headers={"X-Device-Secret":device["secret"]}
assert requests.post(base+"/agent/claim",headers=headers,timeout=20).status_code==200
assert requests.post(base+f"/agent/jobs/{delivery}/result",headers=headers,json={"submitted":False},timeout=10).ok
assert any(j["id"]==delivery for j in call("GET","/admin/device-jobs/review",admin).json())
time.sleep(3)
assert call("GET","/admin/operations",admin).json()["deliveriesForReview"]>=1
assert not next(r for r in call("GET","/owners/me/print-receipts",owner).json() if r["filename"]=="recovery.pdf")["cleanupComplete"]
post(f"/admin/device-jobs/{delivery}/resolve",admin,reissue=True,reason="Synthetic ambiguous outcome reviewed")
receipt=next(r for r in call("GET","/owners/me/print-receipts",owner).json() if r["filename"]=="recovery.pdf")
assert receipt["status"]=="REISSUE_REQUESTED" and receipt["remaining"]==0
pending=call("GET","/owners/me/pending-requests",owner).json()["content"]
assert not any(r["documentId"]==other and r["id"]!=req and r["status"]=="PENDING" for r in pending)
second=requests.post(base+f"/admin/device-jobs/{delivery}/resolve",headers={"Authorization":"Bearer "+admin},
                     json={"reissue":True,"reason":"Repeat"},timeout=10)
assert second.status_code==409
call("DELETE",f"/admin/print-devices/{device['id']}",admin)
assert requests.post(base+"/agent/claim",headers=headers,timeout=10).status_code==401
if os.environ.get("PRINTSHARE_DISPOSABLE"):
    email=str(uuid.uuid4())+"@example.test"
    pw=secrets.token_urlsafe(24)
    erased=post("/auth/signup",name="Disposable",email=email,password=pw,role="USER").json()["id"]
    victim=login(email,pw)
    call("POST","/documents",victim,files={"file":("erase.pdf",editable_pdf(),"application/pdf")})
    check_error(requests.delete(base+"/account",headers={"Authorization":"Bearer "+victim},json={"password":"incorrect"},timeout=10),401)
    call("DELETE","/account",victim,json={"password":pw})
    check_error(requests.get(base+"/documents",headers={"Authorization":"Bearer "+victim},timeout=10),401)
    check_error(requests.patch(base+f"/admin/users/{erased}/status",headers={"Authorization":"Bearer "+admin},json={"status":"ACTIVE"},timeout=10),409)
    print("Account erasure, password confirmation, token revocation and reactivation denial passed.")
    revoked=upload("revoked-case.pdf","application/pdf",editable_pdf())
    rule=post(f"/documents/{revoked}/policy",owner,allowedActions=["PRINT"],maxPrintCount=1,expiryMinutes=15).json()
    call("POST",f"/policies/{rule['id']}/revoke",owner)
    upload("abandoned-case.pdf","application/pdf",editable_pdf())
    exp=upload("expired-case.pdf","application/pdf",editable_pdf())
    post(f"/documents/{exp}/policy",owner,allowedActions=["PRINT"],maxPrintCount=1,expiryMinutes=15)
post("/auth/sessions/revoke",owner)
assert requests.get(base+"/documents",headers={"Authorization":"Bearer "+owner},timeout=10).status_code==401
print("Mixed policy rejected, failed delivery reconciled exactly once, device and account sessions revoked.")

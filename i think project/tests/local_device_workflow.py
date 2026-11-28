import os, subprocess, pathlib, time, uuid, secrets, requests, zipfile, io
base="http://127.0.0.1:8080"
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

form=upload("application.pdf","application/pdf",editable_pdf())
edit_token=post(f"/documents/{form}/policy",owner,allowedActions=["EDIT"],maxEditCount=1,expiryMinutes=15).json()["token"]
change={"page":1,"x":0,"y":0,"text":"Updated","fontSize":12,"fieldName":"Customer"}
request=post("/requests/edit",shop,token=edit_token,changeNote="Populate customer field",overlays=[change]).json()["id"]
versions=lambda:call("GET",f"/documents/{form}/versions",owner).json()
assert [v["status"] for v in versions()]==["ACTIVE","PENDING"]
post(f"/requests/{request}/approve",owner,note="Reviewed")
assert [v["status"] for v in versions()]==["ARCHIVED","ACTIVE"]
print("Named-field edit and owner-approved version transition passed.")
buffer=io.BytesIO()
with zipfile.ZipFile(buffer,"w") as archive:
    archive.writestr('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
    archive.writestr('_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
    archive.writestr('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Verified local Word document</w:t></w:r></w:p></w:body></w:document>')
doc=upload("check.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document",buffer.getvalue())
token=post(f"/documents/{doc}/policy",owner,allowedActions=["PRINT"],maxPrintCount=1,expiryMinutes=15).json()["token"]
rid=post("/requests",shop,type="PRINT",token=token).json()["id"]
post(f"/requests/{rid}/approve",owner,note="Agent test")
printer="Microsoft Print to PDF"
device=post("/admin/print-devices",admin,shopId=shopid,printer=printer).json()
job=post(f"/requests/{rid}/dispatch",shop,device=device["id"]).json()["id"]
assert requests.get(base+f"/requests/{rid}/document",headers={"Authorization":"Bearer "+shop}).status_code==403
out=pathlib.Path(".local/agent-output").resolve()
out.mkdir(exist_ok=True)
env={**os.environ,"SECURE_PRINT_DEVICE_SECRET":device["secret"],"SECURE_PRINT_PDF_OUTPUT":str(out)}
subprocess.run(["java","-Dloader.main=com.secureprint.agent.PrintAgent","-cp","target/secure-print-0.0.1-SNAPSHOT.jar","org.springframework.boot.loader.launch.PropertiesLauncher",printer,"--once"],env=env,check=True,timeout=120)
jobs=call("GET","/shop/device-jobs",shop).json()
assert any(j["id"]==job and j["state"]=="SPOOLED" for j in jobs),jobs
file=out/(job+".pdf")
for i in range(20):
    if file.exists() and file.stat().st_size>100:break
    time.sleep(0.5)
assert file.read_bytes().startswith(b"%PDF")
print("DOCX upload, job dispatch, one-time device delivery, spool callback and output PDF passed.",file.stat().st_size)
# An interrupted delivery requires an operator's decision and a new owner approval.
other=upload("recovery.pdf","application/pdf",editable_pdf())
bad= requests.post(base+f"/documents/{other}/policy",headers={"Authorization":"Bearer "+owner},
                   json={"allowedActions":["PRINT","VIEW"],"maxPrintCount":1,"expiryMinutes":15},timeout=10)
assert bad.status_code==400
access=post(f"/documents/{other}/policy",owner,allowedActions=["PRINT"],maxPrintCount=1,expiryMinutes=15).json()["token"]
req=post("/requests",shop,type="PRINT",token=access).json()["id"]
post(f"/requests/{req}/approve",owner,note="Failure test")
delivery=post(f"/requests/{req}/dispatch",shop,device=device["id"]).json()["id"]
headers={"X-Device-Secret":device["secret"]}
assert requests.post(base+"/agent/claim",headers=headers,timeout=20).status_code==200
assert requests.post(base+f"/agent/jobs/{delivery}/result",headers=headers,json={"submitted":False},timeout=10).ok
post(f"/admin/device-jobs/{delivery}/resolve",admin,reissue=True,reason="Synthetic spool failure confirmed")
pending=call("GET","/owners/me/pending-requests",owner).json()["content"]
assert any(r["documentId"]==other and r["id"]!=req and r["status"]=="PENDING" for r in pending)
second=requests.post(base+f"/admin/device-jobs/{delivery}/resolve",headers={"Authorization":"Bearer "+admin},
                     json={"reissue":True,"reason":"Repeat"},timeout=10)
assert second.status_code==409
call("DELETE",f"/admin/print-devices/{device['id']}",admin)
assert requests.post(base+"/agent/claim",headers=headers,timeout=10).status_code==401
post("/auth/sessions/revoke",owner)
assert requests.get(base+"/documents",headers={"Authorization":"Bearer "+owner},timeout=10).status_code==401
print("Mixed policy rejected, failed delivery reconciled exactly once, device and account sessions revoked.")

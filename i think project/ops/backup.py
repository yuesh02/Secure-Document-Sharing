"""Offline backup. Stop every writer before invoking this program."""
import backup_gpg
import argparse
import os
import pathlib
import shutil
import subprocess
import tempfile
import uuid
import tarfile

parser = argparse.ArgumentParser()
parser.add_argument("--database", required=True)
parser.add_argument("--storage", type=pathlib.Path, required=True)
parser.add_argument("--recipient", required=True, help="Trusted GPG encryption key fingerprint")
parser.add_argument("--output", required=True, type=pathlib.Path)
parser.add_argument("--s3-prefix", help="Optional s3://bucket/prefix")
parser.add_argument("--writers-stopped", action="store_true", required=True)
args = parser.parse_args()
if not args.storage.is_dir() or args.output.exists():
    parser.error("Supply an existing storage directory and a new archive filename")
if not args.database.replace("_","").isalnum() or not args.database[0].isalnum():
    parser.error("Invalid database name")
gpg = os.environ.get("GPG_BINARY","gpg")
password_env = {**os.environ, "MYSQL_PWD":os.environ["DB_PASSWORD"]}
connection = ["--protocol=TCP","--host="+os.environ.get("DB_HOST","127.0.0.1"),
              "--port="+os.environ.get("DB_PORT","3306"),"--user="+(os.environ.get("DB_USERNAME") or os.environ["DB_USER"])]
query = subprocess.check_output(["mysql",*connection,"--batch","--skip-column-names",args.database,"-e","SHOW TABLES"],env=password_env,text=True)
tables = [name for name in query.splitlines() if name.startswith("sp_") or name=="flyway_schema_history" and "sp_flyway_history" not in query.splitlines()]
if "sp_documents" not in tables: parser.error("Secure Print schema missing")
with tempfile.TemporaryDirectory(dir=args.output.parent) as tmp:
    tmp = pathlib.Path(tmp)
    sql = tmp/"schema.sql.gpg"
    encrypt = [gpg,"--batch","--trust-model","always","--recipient",args.recipient,"--encrypt"]
    with subprocess.Popen(["mysqldump",*connection,"--single-transaction","--no-tablespaces","--set-gtid-purged=OFF","--hex-blob",args.database,*tables],env=password_env,stdout=subprocess.PIPE) as dump:
        subprocess.run(backup_gpg.command(os.environ,*encrypt[1:],"--output",str(sql.resolve())),stdin=dump.stdout,check=True)
        if dump.wait(): raise RuntimeError("Database dump failed")
    output=tmp/"archive.gpg"
    with subprocess.Popen(backup_gpg.command(os.environ,*encrypt[1:],"--output",str(output.resolve())),stdin=subprocess.PIPE) as enc:
        with tarfile.open(fileobj=enc.stdin,mode="w|") as archive:
            archive.add(sql,arcname=sql.name)
            for blob in args.storage.glob("*.bin"):
                if blob.is_symlink(): raise ValueError("Unexpected storage symlink")
                archive.add(blob,arcname="storage/"+blob.name)
        enc.stdin.close()
        if enc.wait(): raise RuntimeError("Archive encryption failed")
    with args.output.open("xb") as target, output.open("rb") as source:
        shutil.copyfileobj(source,target)
if args.s3_prefix:
    if not args.s3_prefix.startswith("s3://"): parser.error("Expected s3:// destination")
    subprocess.run(["aws","s3","cp",str(args.output),args.s3_prefix.rstrip("/")+"/"+uuid.uuid4().hex+".tar.gpg","--sse","aws:kms"],check=True)

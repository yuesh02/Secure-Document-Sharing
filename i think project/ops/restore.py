"""Restore an encrypted backup into a new directory and an empty MySQL database."""
import backup_gpg
import argparse
import os
import pathlib
import re
import subprocess
import tarfile

parser=argparse.ArgumentParser()
parser.add_argument("--archive",type=pathlib.Path,required=True)
parser.add_argument("--target-dir",type=pathlib.Path,required=True)
parser.add_argument("--empty-database",required=True)
args=parser.parse_args()
if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*",args.empty_database):
    parser.error("Invalid target database")
connection=["mysql","--protocol=TCP","--host="+os.environ.get("DB_HOST","127.0.0.1"),
            "--port="+os.environ.get("DB_PORT","3306"),"--user="+(os.environ.get("DB_USERNAME") or os.environ["DB_USER"]),args.empty_database]
env={**os.environ,"MYSQL_PWD":os.environ["DB_PASSWORD"]}
if subprocess.check_output([*connection,"--batch","--skip-column-names","-e","SHOW TABLES"],env=env).strip():
    parser.error("Target database must be empty")
args.target_dir.mkdir(exist_ok=False)
storage=args.target_dir/"storage"
storage.mkdir()
gpg=os.environ.get("GPG_BINARY","gpg")
with subprocess.Popen(backup_gpg.command(os.environ,"--batch","--decrypt",str(args.archive.resolve())),stdout=subprocess.PIPE) as decrypt:
    with tarfile.open(fileobj=decrypt.stdout,mode="r|*") as bundle:
        for item in bundle:
            if not item.isfile() or not (item.name=="schema.sql.gpg" or re.fullmatch(r"storage/[a-fA-F0-9-]{36}\.bin",item.name)):
                raise ValueError("Unexpected backup entry")
            with (args.target_dir/item.name).open("xb") as out:
                import shutil
                shutil.copyfileobj(bundle.extractfile(item),out)
    while decrypt.stdout.read(65536): pass
    if decrypt.wait():raise RuntimeError("Archive authentication failed")
with subprocess.Popen(backup_gpg.command(os.environ,"--batch","--decrypt",str((args.target_dir/"schema.sql.gpg").resolve())),stdout=subprocess.PIPE) as dump:
    subprocess.run(connection,stdin=dump.stdout,env=env,check=True)
    if dump.wait():raise RuntimeError("Database backup authentication failed")
print("Restored. Supply independently escrowed wrapping keys, then verify a document release before cutover.")

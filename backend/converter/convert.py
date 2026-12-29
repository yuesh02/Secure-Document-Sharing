import pathlib
import subprocess
import sys
import tempfile

with tempfile.TemporaryDirectory(dir="/tmp") as work:
    folder = pathlib.Path(work)
    original = folder / "document.docx"
    original.write_bytes(sys.stdin.buffer.read(10485761))
    if original.stat().st_size > 10485760:
        raise ValueError("File exceeds limit")
    subprocess.run(["soffice", "-env:UserInstallation=" + (folder / "profile").as_uri(),
                    "--headless", "--convert-to", "pdf", "--outdir", work, str(original)],
                   stdout=sys.stderr, check=True, timeout=45)
    result = folder / "document.pdf"
    if result.stat().st_size > 32 * 1024 * 1024:
        raise ValueError("Converted document exceeds limit")
    sys.stdout.buffer.write(result.read_bytes())

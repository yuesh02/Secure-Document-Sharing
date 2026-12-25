"""Run on Windows from the backend directory. Does not install or start an SCM service."""
import os
from pathlib import Path
import subprocess
import tempfile

compiler = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
with tempfile.TemporaryDirectory() as scratch:
    exe = Path(scratch) / "ServiceTest.exe"
    subprocess.run([compiler, "/nologo", "/target:exe", "/main:ServiceTest", "/out:"+str(exe),
                    "/reference:System.ServiceProcess.dll", "/reference:System.Security.dll",
                    Path("agent-service/PrintShareService.cs"), Path("tests/ServiceTest.cs")], check=True)
    subprocess.run([exe], timeout=50, check=True)

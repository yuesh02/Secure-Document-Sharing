"""Run Compose from the project root without ambient overrides of private settings."""
import argparse
import os
from pathlib import Path
import re
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument("environment", choices=("dev", "staging", "production"))
parser.add_argument("arguments", nargs=argparse.REMAINDER)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
if not (root / ".env").is_file():
    parser.error("Missing private root .env")
files = ["compose.yaml"]
if args.environment != "dev":
    files.extend(["compose.https.yaml", f"compose.{args.environment}.yaml"])
env = dict(os.environ)
command = ["docker", "compose", "--env-file", ".env"]
for name in files:
    command.extend(["-f", name])
    for key in re.findall(r"\$\{([A-Z0-9_]+)", (root / name).read_text()):
        env.pop(key, None)
for key in ("COMPOSE_PROJECT_NAME", "COMPOSE_FILE", "COMPOSE_ENV_FILES"):
    env.pop(key, None)
raise SystemExit(subprocess.call(command + args.arguments, cwd=root, env=env))

"""Build a native or Ubuntu WSL GPG invocation without using a shell."""
import os
from pathlib import Path

def command(env, *arguments):
    home = env.get("SECUREPRINT_WSL_GPG_HOME")
    if not home:
        return [env.get("GPG_BINARY", "gpg"), *arguments]
    args = []
    for arg in arguments:
        value = str(arg)
        if len(value) > 2 and value[1:3] in (":\\", ":/"):
            path = Path(value)
            value = "/mnt/" + path.drive[0].lower() + "/" + "/".join(path.parts[1:])
        args.append(value)
    return ["wsl.exe", "-d", "Ubuntu", "--", "gpg", "--homedir", home, *args]

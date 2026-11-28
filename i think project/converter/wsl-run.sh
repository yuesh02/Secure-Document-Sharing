

#!/bin/sh
set -eu
worker="$(realpath ./converter/convert.py)"
exec prlimit --as=1610612736 --cpu=55 --fsize=67108864 -- bwrap \
  --unshare-all --die-with-parent --new-session --clearenv \
  --ro-bind /usr /usr --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib64 /lib64 \
  --dir /etc --ro-bind /etc/fonts /etc/fonts --ro-bind /etc/libreoffice /etc/libreoffice \
  --ro-bind /etc/passwd /etc/passwd --ro-bind /etc/group /etc/group \
  --proc /proc --dev /dev --tmpfs /tmp --dir /opt --ro-bind "$worker" /opt/convert.py \
  --setenv PATH /usr/bin --setenv HOME /tmp --setenv LANG C.UTF-8 --chdir /tmp \
  /usr/bin/python3 /opt/convert.py

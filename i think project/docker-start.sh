#!/bin/sh
set -eu
if [ "$(id -u)" = 0 ]; then
    chown 10001:10001 "$STORAGE_DIRECTORY"
    exec gosu 10001:10001 java -Dserver.port="${SERVER_PORT:-$PORT}" -jar /app/app.jar
fi
exec java -Dserver.port="${SERVER_PORT:-$PORT}" -jar /app/app.jar

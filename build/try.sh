#!/usr/bin/env bash
# Tries the packed Element Web: it unpacks, it is Element v1.12.38, it carries the mod, and it serves:
# a local web server returns its page and its sample config. Usage: bash build/try.sh <folder with the .tar.gz>
set -euo pipefail
dir="$1"
pkg=$(ls "$dir"/element-v1.12.38-account-notification-sound.tar.gz)
work=$(mktemp -d)
tar -xzf "$pkg" -C "$work"
root="$work/element-v1.12.38-account-notification-sound"
test -f "$root/index.html"
test -f "$root/config.sample.json"
grep -q '"1.12.38"\|v1\.12\.38\|1\.12\.38' "$root/version" 2>/dev/null || grep -rq '1\.12\.38' "$root/index.html" "$root/version" 2>/dev/null
echo "version: $(cat "$root/version" 2>/dev/null || echo unknown)"
grep -rlq 'mx_NotificationSoundSettings_upload' "$root/bundles"
echo "the mod is in the app code"
port=$((20000 + RANDOM % 20000))
py=$(command -v python3 || command -v python)
(cd "$root" && exec "$py" -m http.server "$port" --bind 127.0.0.1 >/dev/null 2>&1) &
server=$!
trap 'kill $server 2>/dev/null || true' EXIT
for i in $(seq 1 50); do curl -fs "http://127.0.0.1:$port/" -o "$work/page.html" && break; sleep 0.2; done
grep -q '<div id="matrixchat"' "$work/page.html"
curl -fs "http://127.0.0.1:$port/config.sample.json" | "$py" -c 'import json,sys; json.load(sys.stdin)'
echo "served from a plain local web server"
echo OK

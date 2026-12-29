#!/usr/bin/env bash
# Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de
set -euo pipefail

fail() { echo "$*" >&2; exit 1; }

[ $# -ge 1 ] && [ $# -le 2 ] || fail "Usage: bash install.sh <server> [look]"

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
server=${1%/}
look=${2:-}
look=${look%/}

[ -d "$server/resources" ] || fail "$server has no folder resources. Pass the folder of your ArcaneMP server."
[ "$(cd "$server" && pwd)" != "$here" ] || fail "The server and this repository are the same folder."
[ -z "$look" ] || [ -d "$look" ] || fail "$look is not a folder."

count=0
for module in "$here"/resources/rw-*; do
  [ -f "$module/package.json" ] || continue
  target=$server/resources/$(basename "$module")
  rm -rf "$target"
  cp -R "$module" "$target"
  count=$((count + 1))
done
[ "$count" -gt 0 ] || fail "No modules found in $here/resources."

for module in "$here"/resources/rw-*; do
  page=$server/resources/$(basename "$module")/page
  [ -d "$page" ] || continue
  mkdir -p "$page/kit"
  cp -R "$here/resources/rw-core/kit/." "$page/kit/"
  [ -n "$look" ] || continue
  for part in "$look"/*; do
    [ -e "$part" ] || continue
    [ "$(basename "$part")" = modules ] || cp -R "$part" "$page/kit/"
  done
done

if [ -n "$look" ] && [ -d "$look/modules" ]; then
  for module in "$look"/modules/*; do
    [ -d "$module" ] || continue
    target=$server/resources/$(basename "$module")
    [ -d "$target" ] || fail "$module has no module of that name on the server."
    cp -R "$module/." "$target/"
  done
fi

echo "$count modules copied to $server/resources. Settings in $server/data were not touched."

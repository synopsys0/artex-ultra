#!/usr/bin/env bash
set -euo pipefail

app="${1:?Pass the absolute path of an installed .app bundle}"
if [[ ! "$app" = /* || ! -d "$app" ]]; then echo "Installed app path is required." >&2; exit 1; fi
app_url="$(python3 - "$app" <<'PY'
import sys
from pathlib import Path
from urllib.parse import quote
path = Path(sys.argv[1]).resolve()
print('file://' + quote(str(path), safe='/') + '/')
PY
)"
if grep -Fq "$app_url" < <(defaults read com.apple.dock persistent-apps 2>/dev/null); then
  echo "App is already pinned in the Dock."
  exit 0
fi
tile="<dict><key>tile-data</key><dict><key>file-data</key><dict><key>_CFURLString</key><string>${app_url}</string><key>_CFURLStringType</key><integer>15</integer></dict></dict><key>tile-type</key><string>file-tile</string></dict>"
defaults write com.apple.dock persistent-apps -array-add "$tile"
killall Dock
echo "Pinned the app to the Dock."

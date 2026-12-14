#!/usr/bin/env bash
set -euo pipefail
umask 077

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root_dir"
output_dir="${ARTEX_APP_OUTPUT_DIR:-$root_dir/dist/macos}"
app="$output_dir/ARTEX Ultra Local.app"
iconset="$root_dir/.private/AppIcon.$$.iconset"
mode="${1:-}"
if [[ "$mode" != "" && "$mode" != "--install-dock" ]]; then
  echo "Usage: $0 [--install-dock]" >&2
  exit 1
fi
if [[ "$(uname -s)" != "Darwin" ]]; then echo "macOS is required." >&2; exit 1; fi
for binary in sips iconutil ditto plutil swiftc; do command -v "$binary" >/dev/null || exit 1; done
"$root_dir/scripts/build-local-mac.sh"
mkdir -p "$output_dir"
if [[ -e "$app" || -e "$iconset" ]]; then
  echo "The output app or iconset already exists. Choose a new ARTEX_APP_OUTPUT_DIR." >&2
  exit 1
fi
mkdir -p "$iconset" "$app/Contents/MacOS" "$app/Contents/Resources/scripts" "$app/Contents/Resources/browser-tools"

for size in 16 32 128 256 512; do
  sips -s format png -z "$size" "$size" packaging/macos/AppIcon.png --out "$iconset/icon_${size}x${size}.png" >/dev/null
done
for size in 16 32 128 256 512; do
  double=$((size*2))
  sips -s format png -z "$double" "$double" packaging/macos/AppIcon.png --out "$iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$iconset" -o "$app/Contents/Resources/AppIcon.icns"
ditto packaging/macos/Info.plist "$app/Contents/Info.plist"
ditto packaging/macos/launch.sh "$app/Contents/Resources/launch.sh"
swiftc -O -framework Cocoa -o "$app/Contents/MacOS/artex-launcher" packaging/macos/Launcher.swift
ditto artex "$app/Contents/MacOS/artex"
ditto scripts/init-local-postgres.sh "$app/Contents/Resources/scripts/init-local-postgres.sh"
ditto skills "$app/Contents/Resources/skills"
ditto docker/node_modules "$app/Contents/Resources/browser-tools/node_modules"
ditto .private/playwright "$app/Contents/Resources/playwright"
chmod 0755 "$app/Contents/MacOS/artex-launcher" "$app/Contents/MacOS/artex" "$app/Contents/Resources/launch.sh" "$app/Contents/Resources/scripts/init-local-postgres.sh"
plutil -lint "$app/Contents/Info.plist" >/dev/null
codesign --force --sign - --timestamp=none "$app" >/dev/null
codesign --verify "$app"
echo "Packaged $app"

if [[ "$mode" == "--install-dock" ]]; then
  installed="$HOME/Applications/ARTEX Ultra Local.app"
  if [[ -e "$installed" ]]; then
    echo "An installed ARTEX Ultra Local app already exists at $installed. Leaving it untouched." >&2
    exit 1
  fi
  mkdir -p "$HOME/Applications"
  ditto "$app" "$installed"
  "$root_dir/scripts/pin-local-app-to-dock.sh" "$installed"
  echo "Installed $installed"
fi

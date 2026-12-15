#!/bin/sh
# Only use cleared, reviewed footage. Check identity, consent, location and
# visible phone numbers, names, social handles and signage before publishing.
# Usage: scripts/prepare-clip.sh spread /path/outside/repo/approved.mp4
set -eu
case "${1:-}" in spread|cut|stitch|finished) ;; *) echo "Expected spread, cut, stitch or finished" >&2; exit 1 ;; esac
test "$#" = 2 && test -f "$2" || { echo "Select a local approved input file" >&2; exit 1; }
root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
out="$root/src/$1.mp4"
temp=$(mktemp -d)
trap 'rm -f "$temp/clip.mp4"; rmdir "$temp"' EXIT
ffmpeg -nostdin -loglevel error -i "$2" -map 0:v:0 -map_metadata -1 -map_chapters -1 -an -sn -dn \
  -vf 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,setsar=1,fps=25' \
  -c:v libx264 -preset slow -pix_fmt yuv420p -crf 25 -maxrate 1600k -bufsize 3200k \
  -movflags +faststart "$temp/clip.mp4"
if [ "$(wc -c < "$temp/clip.mp4")" -gt 4194304 ]; then
  echo "Clip exceeds 4 MiB. Trim the original before encoding." >&2
  exit 1
fi
if [ -e "$out" ]; then echo "Output already exists: $out" >&2; exit 1; fi
mv "$temp/clip.mp4" "$out"
echo "Review the 9:16 crop before committing: $out"

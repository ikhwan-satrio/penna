#!/usr/bin/env bash
# Pastikan rilis GitHub sudah ada, lalu unggah asset ke rilis tersebut.
#
# Pemakaian: bash scripts/release-upload.sh <tag> <file...>
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "usage: bash scripts/release-upload.sh <tag> <file...>" >&2
  exit 2
fi

TAG="$1"
shift

: "${GH_TOKEN:?GH_TOKEN wajib diisi}"

missing=0
for file in "$@"; do
  if [ ! -e "$file" ]; then
    echo "file tidak ditemukan: $file" >&2
    missing=1
  fi
done
if [ "$missing" -ne 0 ]; then
  exit 1
fi

# Build standalone (workflow_dispatch) bisa jalan tanpa job prepare, jadi
# rilisnya dibuat di sini kalau memang belum ada. Kalau sudah ada, jangan
# disentuh -- body changelog-nya sudah diisi oleh job prepare.
if ! gh release view "$TAG" >/dev/null 2>&1; then
  echo "rilis $TAG belum ada, membuat rilis kosong"
  gh release create "$TAG" --title "$TAG" --notes ""
fi

echo "mengunggah $# asset ke rilis $TAG:"
printf '  - %s\n' "$@"
gh release upload "$TAG" "$@" --clobber

#!/usr/bin/env python3
"""Sinkronkan versi rilis ke src-tauri/tauri.conf.json dan src-tauri/Cargo.toml."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

TAURI_CONF = Path("src-tauri/tauri.conf.json")
CARGO_TOML = Path("src-tauri/Cargo.toml")


def sync_tauri_conf(version: str) -> bool:
    if not TAURI_CONF.exists():
        return False

    data = json.loads(TAURI_CONF.read_text(encoding="utf-8"))
    if "version" in data:
        data["version"] = version
    elif isinstance(data.get("package"), dict):
        data["package"]["version"] = version
    else:
        raise RuntimeError(f"tidak menemukan field versi di {TAURI_CONF}")

    TAURI_CONF.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    return True


def sync_cargo_toml(version: str) -> bool:
    if not CARGO_TOML.exists():
        return False

    text = CARGO_TOML.read_text(encoding="utf-8")
    text, count = re.subn(
        r'(^\[package\][\s\S]*?^version\s*=\s*")[^"]*(")',
        lambda match: f"{match.group(1)}{version}{match.group(2)}",
        text,
        count=1,
        flags=re.MULTILINE,
    )
    if count == 0:
        raise RuntimeError(f"tidak menemukan [package] version di {CARGO_TOML}")

    CARGO_TOML.write_text(text, encoding="utf-8")
    return True


def main(argv: list[str]) -> int:
    if len(argv) < 2 or not argv[1].strip():
        print("usage: sync-version.py <version>", file=sys.stderr)
        return 2

    version = argv[1].strip().lstrip("v")
    touched = [path for path, ok in ((TAURI_CONF, sync_tauri_conf(version)), (CARGO_TOML, sync_cargo_toml(version))) if ok]
    print(f"versi {version} disinkronkan ke: {', '.join(str(p) for p in touched) or 'tidak ada file'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))

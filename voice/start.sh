#!/usr/bin/env bash
# Starts the local TTS service on 127.0.0.1:8765. The first run creates .venv, installs
# the requirements and downloads the voice model into voice/models/.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

PY="${VOICE_PYTHON:-}"
if [ -z "$PY" ]; then
  for c in python3.12 python3.11 python3.10 python3; do
    if command -v "$c" >/dev/null 2>&1; then PY="$c"; break; fi
  done
fi
[ -n "$PY" ] || { echo "voice: python 3.10 or newer is required" >&2; exit 1; }

if [ ! -x .venv/bin/python ]; then
  echo "voice: creating .venv" >&2
  "$PY" -m venv .venv
fi

# Reinstall only when requirements.txt changed.
STAMP=.venv/.requirements.sha
WANT="$(sha256sum requirements.txt | cut -d' ' -f1)"
if [ ! -f "$STAMP" ] || [ "$(cat "$STAMP")" != "$WANT" ]; then
  echo "voice: installing requirements" >&2
  .venv/bin/python -m pip install --quiet --disable-pip-version-check -r requirements.txt
  echo "$WANT" > "$STAMP"
fi

# `start.sh --setup` only prepares .venv. tools/deploy/build-voice.mjs uses it for the model download and patch.
[ "${1:-}" = "--setup" ] && exit 0

exec .venv/bin/python -m voice_service

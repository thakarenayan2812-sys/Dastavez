#!/bin/sh
# First run installs everything. After that it only starts.
cd "$(dirname "$0")" || exit 1
PY=$(command -v python3 || command -v python) || { echo "Python 3.11 or newer is needed."; exit 1; }
[ -x .venv/bin/python ] || "$PY" -m venv .venv || exit 1
[ -f .venv/ready ] || { .venv/bin/python -m pip install -q -r requirements.txt && touch .venv/ready; } || exit 1
exec .venv/bin/python manage.py start "$@"

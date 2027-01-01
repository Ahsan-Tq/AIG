#!/bin/sh
cd "$(dirname "$0")" || exit 1
for python in python3.12 python3.13 python3.11 python3; do
  command -v "$python" >/dev/null 2>&1 && exec "$python" start.py
done
echo "Install Python 3.12 and start again."
exit 1

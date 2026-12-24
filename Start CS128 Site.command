#!/bin/bash
# Double-click to start the CS 128 study site. Keep the window open while you study.
cd "$(dirname "$0")" || exit 1
for py in python3 /usr/local/bin/python3 /opt/homebrew/bin/python3 /usr/bin/python3; do
  if command -v "$py" >/dev/null 2>&1; then
    exec "$py" server.py --open
  fi
done
echo "Python 3 was not found. Install the Xcode command line tools with: xcode-select --install"
read -r -p "Press Return to close."

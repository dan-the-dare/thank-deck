#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ ! -d node_modules ]]; then
  npm ci --omit=dev || exit 1
fi
(sleep 1; open http://127.0.0.1:3015/) &
exec node server.js

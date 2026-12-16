#!/bin/zsh
cd -- "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH:$HOME/.nvm/versions/node/v22.17.1/bin"
if ! command -v node >/dev/null; then
  echo 'Node.js is required to launch this game.'
  exit 1
fi
exec node --experimental-strip-types serve.mjs --open

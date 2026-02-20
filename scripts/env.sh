#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

export PATH="${ROOT_DIR}/.tools/node/bin:${PATH}"
export NPM_CONFIG_USERCONFIG=/dev/null
export npm_config_cache="${ROOT_DIR}/.npm-cache"

mkdir -p "${npm_config_cache}"

echo "Using Node: $(node -v)"
echo "Using npm:  $(npm -v)"


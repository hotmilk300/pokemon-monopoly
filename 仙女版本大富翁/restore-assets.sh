#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cat assets-archive/assets.tar.gz.b64.part-* | base64 -d > /tmp/xiannu-assets.tar.gz
echo "6f84b85cddc8954b460cb108adf22490318e01a803a032b426b1727bbfb4513a  /tmp/xiannu-assets.tar.gz" | sha256sum -c -
mkdir -p game
tar -xzf /tmp/xiannu-assets.tar.gz -C game
echo "assets restored to game/assets/"

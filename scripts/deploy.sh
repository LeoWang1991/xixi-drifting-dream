#!/bin/bash
# npm run deploy。服务器写在 .deploy（不进仓库）：HOST=…、ROOT=…、SITE=…。只动 ROOT；先传资源，最后才换页面，正在玩的人不受影响
set -euo pipefail
cd "$(dirname "$0")/.."; [ -f .deploy ] && . ./.deploy; : "${HOST:?先在 .deploy 里写 HOST=用户@服务器}"; ROOT=${ROOT:-/var/www/boat}
npm run build:web
grep -q '游船清梦' dist-web/index.html
COPYFILE_DISABLE=1 tar --no-xattrs -C dist-web -cf - . | ssh "$HOST" "set -e; mkdir -p $ROOT; T=\$(mktemp -d $ROOT.XXXXXX); tar --no-same-owner -xmf - -C \$T; chmod -R a+rX \$T; mkdir -p $ROOT/assets; cp -a \$T/assets/. $ROOT/assets/; cp -a \$T/icon-*.png \$T/manifest.webmanifest \$T/robots.txt \$T/sitemap.xml $ROOT/; mkdir -p $ROOT/about/en; cp -a \$T/about/. $ROOT/about/; mv -f \$T/index.html $ROOT/index.html; mv -f \$T/sw.js $ROOT/sw.js; rm -r \$T; find $ROOT/assets -type f -mtime +30 -delete"
echo "已上线 ${SITE:-}"

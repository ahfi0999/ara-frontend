#!/usr/bin/env bash
# Build the website as one AWS Lambda package: .runtime/lambda-frontend.zip.
# Lambda runs the self-contained Next.js server behind the AWS Lambda Web Adapter layer.
# Build on Linux x86_64 (CI does) so native modules such as sharp match Lambda.
set -euo pipefail
cd "$(dirname "$0")/.."

dist="${FIONA_BUILD_DIR:-.next}"
out=.runtime/lambda-frontend
rm -rf "$dist" "$out" .runtime/lambda-frontend.zip
NEXT_OUTPUT_STANDALONE=1 npm run build

mkdir -p "$out"
cp -a "$dist/standalone/." "$out/"
cp -a "$dist/static" "$out/$dist/static"
cp -a public "$out/public"
# Never ship local settings files; Lambda supplies the environment.
find "$out" -maxdepth 1 -name '.env*' -exec rm -f {} +
# Lambda's code folder is read-only; Next.js writes its cache under /tmp instead.
rm -rf "$out/$dist/cache"
ln -s /tmp/next-cache "$out/$dist/cache"
printf '%s\n' '#!/bin/sh' 'mkdir -p /tmp/next-cache' 'export HOSTNAME=0.0.0.0 PORT=8080' 'exec node server.js' > "$out/run.sh"
chmod 755 "$out/run.sh"

(cd "$out" && zip -qry ../lambda-frontend.zip .)
ls -l .runtime/lambda-frontend.zip

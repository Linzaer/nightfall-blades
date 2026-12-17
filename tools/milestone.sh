#!/bin/sh
set -eu
mkdir -p versions
npm run build
cp dist/Nightfall-Blades.html "versions/Nightfall-Blades-v$1.html"
cp output/Nightfall-Blades-DEV.html "versions/Nightfall-Blades-DEV-v$1.html"

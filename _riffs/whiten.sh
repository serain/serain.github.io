#!/bin/sh
# Stretch an image's levels so its paper colour (sampled from the top-left
# corner) becomes pure white; with mix-blend-mode: multiply the paper then
# vanishes into whatever page background sits behind it.
#   _riffs/whiten.sh in out
set -e
IN=$1; OUT=$2
read R G B <<EOF
$(magick "$IN" -crop 40x40+5+5 -resize 1x1\! -format '%[fx:int(100*r)] %[fx:int(100*g)] %[fx:int(100*b)]' info:)
EOF
R=$((R-2)); G=$((G-2)); B=$((B-2))
magick "$IN" -channel R -level 0%,${R}% -channel G -level 0%,${G}% -channel B -level 0%,${B}% +channel "$OUT"
echo "paper ~ $R $G $B -> white: $OUT"

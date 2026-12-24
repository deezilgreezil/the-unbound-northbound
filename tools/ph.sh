#!/bin/bash
# usage: ph.sh name...   fetch 1k diff/nor_gl/arm of Poly Haven CC0 textures from the mirror
cd ~/work/dl; mkdir -p ~/work/ph; export GIT_TERMINAL_PROMPT=0
one(){ n=$1; [ -d ~/work/ph/$n ] && return; for d in ph-*; do if git -C $d ls-tree HEAD --name-only 2>/dev/null | grep -qx "$n"; then
 mkdir -p ~/work/ph/$n; for f in $(git -C $d ls-tree -r HEAD --name-only -- $n/1k | grep -E '(diff|nor_gl|arm|rough|ao)_1k\.jpg$'); do git -C $d show HEAD:$f > ~/work/ph/$n/$(basename $f); done; echo "$n ok $(ls ~/work/ph/$n | tr '\n' ' ')"; return; fi; done; echo "$n MISSING"; }
export -f one; printf '%s\n' "$@" | xargs -P 6 -I{} bash -c 'one {}'

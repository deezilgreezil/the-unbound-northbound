#!/bin/bash
# pm.sh name...  fetch 1k gltf of Poly Haven CC0 models from the mirror into ~/work/pm/<name>
cd ~/work/dl; mkdir -p ~/work/pm; export GIT_TERMINAL_PROMPT=0
one(){ n=$1; [ -d ~/work/pm/$n ] && return; for d in pm-*; do if git -C $d ls-tree HEAD --name-only | grep -qx "$n"; then mkdir -p ~/work/pm/$n; git -C $d ls-tree -r HEAD --name-only -- $n/1k | while read f; do o=~/work/pm/$n/${f#$n/1k/}; mkdir -p $(dirname $o); git -C $d show HEAD:$f > $o; done; return; fi; done; echo "$n MISSING"; }
export -f one; printf '%s\n' "$@" | xargs -P 6 -I{} bash -c 'one {}'

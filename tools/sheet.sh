#!/bin/bash
# sheet.sh out.jpg WxH url... : render several views side by side
o=$1; s=$2; shift 2; a=(); i=0; for u in "$@"; do a+=("/tmp/_s$i.jpg" "$s" "http://127.0.0.1:5199/view.html?$u"); i=$((i+1)); done; node ~/work/chr/shot.mjs "${a[@]}" | grep -v ready
~/work/venv/bin/python - "$o" $i <<'P'
import sys
from PIL import Image
o,n=sys.argv[1],int(sys.argv[2]); I=[Image.open(f'/tmp/_s{k}.jpg') for k in range(n)]; W=Image.new('RGB',(sum(x.width for x in I),I[0].height)); x=0
for k in I: W.paste(k,(x,0)); x+=k.width
W.save(o,quality=88)
P

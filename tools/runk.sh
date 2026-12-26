#!/bin/bash
cd ~/work/tools; for f in "$@"; do (OMP_NUM_THREADS=2 timeout 200 ~/work/venv/bin/python c_${f}_k.py 2>&1 | grep -vE '^Fra|Saved|Time|^$|Info|Warning' | tail -${N:-2} | sed "s/^/$f: /") & done; wait; mkdir -p ~/work/game/public/ink; for f in "$@"; do cp ~/work/out/ink/${f}_*.webp ~/work/out/ink/$f.glb ~/work/game/public/ink/; done

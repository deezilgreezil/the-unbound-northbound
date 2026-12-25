#!/bin/bash
cd ~/work/tools; for f in "$@"; do (OMP_NUM_THREADS=2 timeout 200 ~/work/venv/bin/python c_${f}_ink.py 2>&1 | grep -vE '^Fra|Saved|Time|^$|Info|Warning' | tail -${N:-2} | sed "s/^/$f: /") & done; wait; mkdir -p ~/work/game/public/ink; cp ~/work/out/ink/*.webp ~/work/out/ink/*.glb ~/work/game/public/ink/

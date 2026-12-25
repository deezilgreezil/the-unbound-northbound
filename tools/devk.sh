#!/bin/bash
# build figures small and quick, look at them: devk.sh isaiah josiah
cd ~/work/tools; for f in "$@"; do (OMP_NUM_THREADS=2 TEX=${TEX:-1024} timeout 170 ~/work/venv/bin/python c_${f}_k.py > /tmp/k_$f.log 2>&1; grep -A12 Traceback /tmp/k_$f.log | tail -6; grep exported /tmp/k_$f.log) & done; wait; cp ~/work/out/ink/*.webp ~/work/out/ink/*.glb ~/work/game/public/ink/

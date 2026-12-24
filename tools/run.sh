#!/bin/bash
cd ~/work/tools; for f in "$@"; do (OMP_NUM_THREADS=2 timeout 280 ~/work/venv/bin/python $f 2>&1 | grep -vE '^Fra|Saved|Time|^$|Info|Warning' | tail -${N:-3} | sed "s/^/$f: /") & done; wait; mkdir -p ~/work/game/public/chars; cp ~/work/out/chars/*.webp ~/work/out/chars/*.glb ~/work/game/public/chars/

#!/bin/bash
# rebuild every character: 4 at a time, then simplify the enemies
cd ~/work/tools; N=1; export N
./run.sh c_isaiah.py "c_hollow.py a" "c_hollow.py b" c_warden.py; ./run.sh c_overseer.py c_josiah.py c_dinah.py c_celestine.py
cd ~/work/out/chars; for x in "hollow_a .3" "hollow_b .3" "warden .5" "overseer .35"; do set -- $x; node ~/work/tools/simp.mjs $1.glb $2; done; cp *.glb ~/work/game/public/chars/; echo ALLDONE

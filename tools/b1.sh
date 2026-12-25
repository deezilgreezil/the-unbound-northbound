cd ~/work/tools; export OMP_NUM_THREADS=1 TEX=${TEX:-1024}
one(){ n=$1; a=$2; timeout 280 ~/work/venv/bin/python c_${n}_k.py $a > /tmp/k_$n$a.log 2>&1; grep -A14 Traceback /tmp/k_$n$a.log | tail -7; grep exported /tmp/k_$n$a.log; echo "$n $a done"; }; export -f one
printf '%s\n' "$@" | xargs -P4 -I{} bash -c 'one $(echo {} | tr : " ")'; cp ~/work/out/ink/*.webp ~/work/out/ink/*.glb ~/work/game/public/ink/; echo ALL

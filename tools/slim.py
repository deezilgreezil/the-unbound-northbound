"""smaller sheets where nobody will see the difference: python slim.py (all of public/ink but Isaiah)"""
import glob,os,re; from PIL import Image
D='/root/work/game/public/ink/'; V=set(open('/tmp/vars.txt').read().split()) if os.path.exists('/tmp/vars.txt') else set()
MAIN='sarah samuel moses jeremiah dinah esther amos father young ruth solomon kit ida abigail june caleb lettie hester'.split()
def to(f,w,h,q):
    i=Image.open(f)
    if i.size[0]>w: i.convert('RGB').resize((w,h),Image.LANCZOS).save(f,quality=q,method=6); return 1
    return 0
n=0
for f in glob.glob(D+'*_x_d.webp'):
    p=os.path.basename(f)[:-9]
    if p=='isaiah': continue
    n+=to(f,512,512,90)
    if p in V: n+=to(D+p+'_eye.webp',512,256,92)
    b=D+p+'_b_d.webp'
    if p not in MAIN and os.path.exists(b): n+=to(b,256,512,90)
print('smaller',n)

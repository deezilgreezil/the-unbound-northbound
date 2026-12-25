import json,struct; from tiles_ink import paint
I='/root/work/game/public/chars/'; I2='/root/work/out/chars/'; O='/root/work/out/ink/'
import os; src=I if os.path.exists(I+'hound.glb') else I2
print(paint(src+'hound_o_d.webp',O+'hound_o_d.webp',r=9,levels=3,sat=1.35,ink=.045,sig=8,mode='nearest',minpx=40,gain=1.75,contrast=1.1))
b=open(src+'hound.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); rest=b[20+n:]
j['materials']=[dict(name='outfit',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.95))]; j['images']=[dict(uri='hound_o_d.webp')]; j['textures']=j['textures'][:1]
s=json.dumps(j,separators=(',',':')).encode(); s+=b' '*(-len(s)%4); open(O+'hound.glb','wb').write(struct.pack('<III',0x46546C67,2,20+len(s)+len(rest))+struct.pack('<II',len(s),0x4E4F534A)+s+rest)

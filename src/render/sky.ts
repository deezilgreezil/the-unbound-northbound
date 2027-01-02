import * as T from 'three';
import { MOON } from './fog';
import { shared } from './materials';
import { INK, inkU } from './ink';
/** Night sky for the Gulf states in November. The pole star stands 31 degrees up, due north; Cassiopeia's crooked W hangs above it while the Dipper is down on the horizon. */
const dir = (az: number, alt: number) => {
  const a = (az * Math.PI) / 180,
    e = (alt * Math.PI) / 180;
  return new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
};
export const POLARIS = dir(0, 31.2);
const named: [T.Vector3, number][] = [
  [POLARIS, 1.5],
  ...(
    [
      [-19, 58, 1.1],
      [-13, 62.5, 1.15],
      [-6, 58.5, 1.2],
      [2, 62, 1.0],
      [8, 57, 0.85],
    ] as number[][]
  ).map(([a, e, m]) => [dir(a, e), m] as [T.Vector3, number]),
  ...(
    [
      [20, 13, 1.1],
      [13, 11.5, 1.1],
      [11.5, 6.5, 1],
      [18, 7, 0.8],
      [6, 5.2, 1.1],
      [1, 5, 1.05],
      [-5, 2.5, 1.05],
    ] as number[][]
  ).map(([a, e, m]) => [dir(a, e), m] as [T.Vector3, number]),
];
export class Sky {
  mesh: T.Mesh;
  stars: T.Points;
  u = {
    time: shared.time,
    clear: { value: 0 },
    horizon: { value: new T.Color(0x24406a) },
    top: { value: new T.Color(0x0f2350) },
    flash: shared.flash,
    glow: { value: new T.Vector4(0, 0, 0, 0) },
    cloud: { value: new T.Color(0.2, 0.36, 0.78) },
    halo: { value: new T.Color(0.36, 0.5, 0.8) },
    disc: { value: 2.6 },
    inkCutN: inkU.inkCutN,
  };
  constructor(scene: T.Scene) {
    const m = new T.ShaderMaterial({
      uniforms: this.u,
      side: T.BackSide,
      depthWrite: false,
      depthTest: true,
      fog: false,
      vertexShader: `varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*400.,1.); gl_Position=p.xyww; }`,
      fragmentShader: `varying vec3 d; uniform float time,clear,flash; uniform vec3 inkCutN; uniform vec3 horizon,top,cloud,halo; uniform float disc; uniform vec4 glow; float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*n(p);p=p*2.03+7.;a*=.5;}return r;}
 void main(){ vec3 v=normalize(d); if(dot(inkCutN,inkCutN)>.5&&dot(v,inkCutN)<.02){ gl_FragColor=vec4(.006,.005,.008,1.); return; } float y=max(v.y,0.); vec3 moon=vec3(${MOON.x},${MOON.y},${MOON.z}); float md=dot(v,moon); vec2 p=v.xz/(y+.22); float c=fb(p*1.1+time*.008); float c2=fb(p*2.6-time*.013+c); float cov=smoothstep(.42-.02,.66,c*.65+c2*.35+(.17-clear*.42)); ${INK ? 'cov=.12*smoothstep(.10,.14,cov)+.38*smoothstep(.42,.47,cov)+.45*smoothstep(.78,.83,cov); c2=.35+.25*smoothstep(.44,.47,c2)+.22*smoothstep(.60,.63,c2);' : ''} vec3 s=mix(horizon,top,smoothstep(0.,.55,y)); s+=halo*(pow(max(md,0.),220.)*2.2+pow(max(md,0.),14.)*.16); float dk=smoothstep(.9982,.9985,md); s+=vec3(1.,.96,.86)*dk*disc*(.8+.2*n(v.xy*90.)); vec3 cl=mix(horizon*.75,cloud,pow(max(md,0.),5.)*.34+.07)*(.55+.8*c2); cl+=vec3(.6,.7,.95)*flash*(.3+c2)*.9; s=mix(s,cl,cov*(1.-dk*.35)); s=mix(horizon,s,smoothstep(-.02,.2,v.y)); s+=vec3(1.,.36,.08)*glow.w*pow(max(dot(normalize(vec3(v.x,0.,v.z)+1e-4),glow.xyz),0.),18.)*smoothstep(.4,0.,v.y); gl_FragColor=vec4(s,1.-cov); }`,
    });
    this.mesh = new T.Mesh(new T.SphereGeometry(1, 32, 20), m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    scene.add(this.mesh);
    const P: number[] = [],
      S: number[] = [];
    let s = 9;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1500; i++) {
      const z = r(),
        a = r() * 6.283,
        q = Math.sqrt(1 - z * z);
      P.push(Math.cos(a) * q, z, Math.sin(a) * q);
      S.push(Math.pow(r(), 6) * 1.0 + 0.16);
    }
    for (const [v, k] of named) {
      P.push(v.x, v.y, v.z);
      S.push(k * 1.35);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('sz', new T.Float32BufferAttribute(S, 1));
    this.stars = new T.Points(
      g,
      new T.ShaderMaterial({
        uniforms: { time: shared.time, clear: this.u.clear, dpr: { value: 1 } },
        transparent: true,
        depthWrite: false,
        // the sky leaves in the alpha how much of it is open: a cloud hides what is behind it
        blending: T.CustomBlending,
        blendSrc: T.DstAlphaFactor,
        blendDst: T.OneFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
        vertexShader: `attribute float sz; varying float a; uniform float time,clear,dpr; void main(){ vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*390.,1.); gl_Position=p.xyww; a=min(1.,sz)*clear*(.8+.2*sin(time*3.+position.x*400.))*smoothstep(.02,.14,position.y); gl_PointSize=(1.3+2.3*sz)*dpr; }`,
        fragmentShader: `varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.85,.92,1.)*smoothstep(.5,.05,d)*a*1.6,1.); }`,
      }),
    );
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -9;
    scene.add(this.stars);
  }
}

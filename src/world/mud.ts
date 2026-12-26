import * as T from 'three';
import { inkify } from '../render/ink';
/** Ground that boots and wheels have worked to soup: a ragged edge with spatter round it, two wheel ruts, and water standing in them. */
export function wetMud(x: number, z: number, r: number) {
  const m = inkify(
      new T.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.6,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
      'prop',
    ),
    was = m.onBeforeCompile,
    key = m.customProgramCacheKey.bind(m),
    a = x * 1.7 + z * 0.9;
  const wl = { value: new T.Vector4(Math.cos(a), Math.sin(a), r, (Math.abs(x * 13.7 + z * 7.3) % 97) + 3) };
  m.onBeforeCompile = (s, q) => {
    was.call(m, s, q);
    s.uniforms.wl = wl;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMp=position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec4 wl; varying vec2 vMp; float wWet=0.,wGl=0.;
float wH(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float wN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wH(i),wH(i+vec2(1,0)),f.x),mix(wH(i+vec2(0,1)),wH(i+vec2(1,1)),f.x),f.y);}
float wF(vec2 p){return wN(p)*.55+wN(p*2.3+7.)*.29+wN(p*5.1+3.)*.16;}
float wRut(vec2 q){ float w=.16*sin(q.x*1.7+wl.w)+.10*(wN(q*2.+wl.w)-.5); return min(abs(q.y-.42+w),abs(q.y+.42+w)); }`,
      )
      .replace(
        '#include <map_fragment>',
        `{ vec2 p=vMp+wl.w; mat2 M=mat2(wl.x,wl.y,-wl.y,wl.x); vec2 q=M*vMp; float L=length(vec2(q.x*.80,q.y*1.12))/wl.z;
 float n=wF(p*1.5),f=wF(p*5.5); float e=1.02-L+(n-.5)*.95+(f-.5)*.34;
 // clots thrown out past the edge
 vec2 c=floor(p*3.2); vec2 o=fract(p*3.2)-vec2(.3+.4*wH(c),.3+.4*wH(c+9.)); float clot=step(length(o),.07+.20*wH(c+4.))*step(.52,wH(c+2.))*step(L,1.34);
 if(e<0.&&clot<.5) discard;
 float rut=wRut(q),in1=smoothstep(.0,.30,e);
 float gr=1.-smoothstep(.10,.17,rut+(f-.5)*.07),ridge=smoothstep(.13,.18,rut+(f-.5)*.07)*(1.-smoothstep(.21,.29,rut+(n-.5)*.08));
 float low=wF(p*1.15+20.); wWet=max(gr*smoothstep(.36,.46,wF(p*1.9+4.)+.10*in1),smoothstep(.57,.60,low))*smoothstep(.10,.20,e);
 vec3 crust=vec3(.080,.045,.023),mud=vec3(.036,.0195,.0098);
 vec3 col=mix(crust,mud,smoothstep(.05,.24,e+(f-.5)*.22)); col*=.78+.5*f; col=mix(col,crust*1.28,ridge*in1*.85); col=mix(col,mud*.42,gr*in1*.8);
 // a dark lip where the wet stops
 col*=1.-.55*(1.-smoothstep(.0,.045,e))*step(0.,e);
 // heel marks
 vec2 hc=floor(p*2.1); vec2 ho=M*(fract(p*2.1)-.5); float heel=step(length(ho*vec2(1.,1.9)),.24)*step(.62,wH(hc+5.)); col*=1.-.35*heel*in1;
 diffuseColor.rgb=col;
 float t=wF(vec2(q.x*2.2,q.y*9.)+11.); wGl=smoothstep(.60,.64,t)*wWet+.6*smoothstep(.66,.70,wF(p*8.+31.))*in1*(1.-wWet); }`,
      )
      .replace(
        '#include <fog_fragment>',
        `{ float fr=pow(1.-saturate(dot(normalize(vViewPosition),normalize(vNormal))),2.2);
#ifdef USE_FOG
 vec3 sky=fogColor;
#else
 vec3 sky=vec3(.2,.25,.32);
#endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*.35+sky*(.16+.62*fr),wWet*.86); gl_FragColor.rgb+=sky*wGl*(.10+.42*fr); }
#include <fog_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'wetmud' + key();
  return m;
}

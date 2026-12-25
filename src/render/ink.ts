import * as T from 'three';
/** The drawn look: flat paint, one hard edge between light and shadow, and ink around everything that matters.
 *  1) `inkify` rewrites how a lit surface turns light into color. 2) `addHull` puts a brush line round a figure.
 *  3) `EDGE` finds folds and overlaps from depth and inks them over the finished picture. */
export const INK = !/[?&]look=old/.test(location.search) && ((import.meta as any).env?.VITE_LOOK === 'ink' || /[?&]look=ink/.test(location.search));
export const inkU = {
  inkK: { value: 1 },
  /** what a shadow is painted with */
  inkSh: { value: new T.Color(0.33, 0.36, 0.62) },
  inkRim: { value: 1 },
};
const LUM = 'vec3(.3,.55,.15)';
type Kind = 'body' | 'env' | 'eye' | 'hair' | 'prop';
export function inkify<M extends T.Material>(m: M, kind: Kind = 'env'): M {
  if (!INK || (m as any).userData.inked) return m;
  m.userData.inked = kind;
  const was = m.onBeforeCompile,
    key = m.customProgramCacheKey.bind(m);
  const std = (m as any).isMeshStandardMaterial;
  const fig = kind === 'body' || kind === 'hair' || kind === 'eye';
  if (fig) (m as any).normalMap = null;
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r);
    Object.assign(s.uniforms, inkU);
    let f = s.fragmentShader;
    f = f.replace('#include <common>', '#include <common>\nuniform float inkK,inkRim; uniform vec3 inkSh; vec3 iOn=vec3(0.),iAll=vec3(0.),iRim=vec3(0.),iSp=vec3(0.);');
    if (std)
      f = f.replace(
        '#include <lights_physical_pars_fragment>',
        `#include <lights_physical_pars_fragment>
void RE_Direct_Ink(const in IncidentLight L,const in vec3 gP,const in vec3 gN,const in vec3 gV,const in vec3 gC,const in PhysicalMaterial mt,inout ReflectedLight rl){
 float n=dot(gN,L.direction); float w=clamp(fwidth(n)*.9,.004,.05);
 float k=smoothstep(${fig ? '.10' : '.02'}-w,${fig ? '.10' : '.02'}+w,n);
 iOn+=L.color*k${fig ? '' : '*(.55+.45*smoothstep(.42-w,.42+w,n))'}; iAll+=L.color;
 float nv=saturate(dot(gN,gV)); iRim+=L.color*k*smoothstep(.60,.64,1.-nv)*smoothstep(.25,-.45,dot(L.direction,gV));
 vec3 h=normalize(L.direction+gV); float sp=pow(saturate(dot(gN,h)),mix(90.,8.,mt.roughness)); iSp+=L.color*k*smoothstep(.45,.5,sp);
 rl.directDiffuse+=saturate(n)*L.color*BRDF_Lambert(mt.diffuseColor);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Ink`,
      );
    const base = 'vec3 iB=max(diffuseColor.rgb,vec3(.002)); vec3 iAm=reflectedLight.indirectDiffuse/iB;';
    const fin = fig
      ? `{ ${base} float a=dot(iAll,${LUM}),am=dot(iAm,${LUM}),on=dot(iOn,${LUM});
 float E=(a*.32+am*1.)*inkK; float lev=E/(E+1.1); lev=mix(lev,1.,.12);
 float lit=smoothstep(.40,.44,on/max(a,1e-4))*smoothstep(.02,.10,a/(a+am*2.));
 vec3 hue=iAll/max(max(iAll.r,max(iAll.g,iAll.b)),1e-4); hue=mix(vec3(1.),hue,.62); hue/=max(dot(hue,${LUM}),.35);
 vec3 L1=iB*hue*(.16+1.25*lev), S1=iB*inkSh*(.07+.92*lev);
 outgoingLight=mix(S1,L1,lit);
 ${kind === 'eye' ? 'outgoingLight=iB*mix(vec3(1.),hue,.4)*(.3+.95*lev);' : ''}
 outgoingLight+=min(iRim*inkRim*.30,vec3(1.1))*(.25+iB*2.2)*${kind === 'hair' ? '.8' : '1.'};
 ${kind === 'hair' ? '' : 'outgoingLight+=min(iSp*.10,vec3(.5))*max(0.,.8-roughnessFactor)*(.2+iB);'}
 outgoingLight+=totalEmissiveRadiance; }`
      : `{ ${base} iAm*=.34; vec3 tot=reflectedLight.directDiffuse/iB+iAm; ${std ? 'tot=mix(tot,iOn*.3183+iAm,.6);' : ''}
 float l=max(tot.r,max(tot.g,tot.b))*inkK*.5; float wob=(dot(iB,${LUM})-.12)*1.2; float x=log2(max(l,1e-3))*.72+wob+.18; float fr=fract(x),w=clamp(fwidth(x)*.8,.01,.2);
 float q=floor(x)+smoothstep(.5-w,.5+w,fr); q=(q-wob*.35-.18)/.72; float l2=exp2(q); l2=pow(l2,1.75)*1.0;
 float br=smoothstep(.05,1.0,l2); vec3 hue=tot/max(max(tot.r,max(tot.g,tot.b)),1e-4); hue=mix(inkSh*vec3(1.15,1.45,2.0),mix(vec3(1.),hue,.86)*1.08,.12+.88*br);
 float g0=dot(iB,vec3(.3,.55,.15)); iB=mix(vec3(g0),iB,.62+.30*br); outgoingLight=iB*hue*(min(l2,3.6)*1.12+.04); ${std ? 'outgoingLight+=min(iSp*.05,vec3(.35))*(1.-roughnessFactor)*(.1+iB);' : ''}
 outgoingLight+=totalEmissiveRadiance; }`;
    f = f.replace('#include <opaque_fragment>', fin + '\n#include <opaque_fragment>');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'ink' + kind + key();
  return m;
}
const hullU = { hRes: { value: new T.Vector2(1280, 720) }, hPx: { value: 1 } };
const hulls = new Map<string, T.Material>();
function hullMat(skin: boolean) {
  const k = String(skin);
  let m = hulls.get(k) as T.MeshBasicMaterial | undefined;
  if (!m) {
    m = new T.MeshBasicMaterial({ color: 0x07060a, side: T.BackSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, hullU);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec2 hRes; uniform float hPx; attribute vec3 hn;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=hn;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>\n{ vec3 q=${skin ? 'transformedNormal' : 'normalMatrix*hn'}; vec2 d=(projectionMatrix*vec4(q,0.)).xy; d/=max(length(d),1e-5); float wv=.75+.5*sin(position.y*23.+position.x*31.);
 gl_Position.xy+=d*hPx*2.*wv*clamp(3.4/gl_Position.w,.35,2.1)*2./hRes*gl_Position.w; gl_Position.z+=.0006*gl_Position.w; }`,
        );
      if (skin && !s.vertexShader.includes('skinnormal_vertex')) console.warn('hull: no skin normals');
    };
    m.customProgramCacheKey = () => 'hull' + k;
    hulls.set(k, m);
  }
  return m;
}
/** one normal per place, so a line never splits open at a seam */
export function smoothNormals(g: T.BufferGeometry) {
  if (g.getAttribute('hn')) return;
  const p = g.getAttribute('position'),
    n = g.getAttribute('normal'),
    M = new Map<string, number[]>(),
    v = new T.Vector3(),
    q = new T.Vector3();
  const key = (i: number) => (v.fromBufferAttribute(p as any, i), `${Math.round(v.x * 4000)},${Math.round(v.y * 4000)},${Math.round(v.z * 4000)}`);
  for (let i = 0; i < p.count; i++) {
    const k = key(i);
    q.fromBufferAttribute(n as any, i);
    const a = M.get(k);
    if (a) (a[0] += q.x), (a[1] += q.y), (a[2] += q.z);
    else M.set(k, [q.x, q.y, q.z]);
  }
  const o = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const a = M.get(key(i))!,
      l = Math.hypot(a[0], a[1], a[2]) || 1;
    o[i * 3] = a[0] / l;
    o[i * 3 + 1] = a[1] / l;
    o[i * 3 + 2] = a[2] / l;
  }
  g.setAttribute('hn', new T.BufferAttribute(o, 3));
}
export function addHull(o: any) {
  if (!INK || o.userData.hull || o.userData.hulled) return;
  smoothNormals(o.geometry);
  const m = hullMat(!!o.isSkinnedMesh);
  let h: any;
  if (o.isSkinnedMesh) {
    h = new T.SkinnedMesh(o.geometry, m);
    h.bind(o.skeleton, o.bindMatrix);
    h.morphTargetInfluences = o.morphTargetInfluences;
    h.morphTargetDictionary = o.morphTargetDictionary;
  } else h = new T.Mesh(o.geometry, m);
  h.position.copy(o.position);
  h.quaternion.copy(o.quaternion);
  h.scale.copy(o.scale);
  h.frustumCulled = false;
  h.castShadow = h.receiveShadow = false;
  h.userData.hull = true;
  h.name = 'hull';
  h.raycast = () => {};
  o.userData.hulled = true;
  o.parent.add(h);
  return h;
}
export function hullSize(w: number, h: number) {
  hullU.hRes.value.set(w, h);
  hullU.hPx.value = Math.max(0.75, Math.min(w, h) / 620);
}
/** goes in the finishing pass: second difference of raw depth is nothing on a flat surface, and something at every fold and overlap */
export const EDGE = `uniform sampler2D dT; uniform vec2 nf; uniform vec2 px; uniform float ang, wid;
 float dd(vec2 o){ return texture2D(dT,v+o*px).r; }
 float far1(vec2 o,float w,float d){ return max(0.,min(dd(o*w),dd(o*w*2.3))+dd(-o*w)-2.*d); }
 float edge(){ float n=nf.x,f=nf.y,A=f/(f-n),B=f*n/(f-n),d=dd(vec2(0.)),z=B/max(A-d,1e-6); if(d>.99999) return 0.;
 float w=wid*(1.+.5*smoothstep(6.,1.5,z));
 // a real overlap stays far for a while; a slit between boards does not, and would only break into dots
 float si=max(max(far1(vec2(1.,0.),w,d),far1(vec2(-1.,0.),w,d)),max(far1(vec2(0.,1.),w,d),far1(vec2(0.,-1.),w,d)))/B*z; si=smoothstep(.025,.07,si)*(1.-.7*smoothstep(9.,34.,z));
 float u=w*.8,c=abs(dd(vec2(-u,-u))+dd(vec2(u,u))-2.*d),e=abs(dd(vec2(u,-u))+dd(vec2(-u,u))-2.*d); float lap=min(max(c,e)/B*z,.03);
 float cr=smoothstep(.9,1.7,lap/(ang*w))*(1.-smoothstep(3.,8.,z)); return max(cr*.7,si)*(1.-smoothstep(18.,60.,z)); }`;

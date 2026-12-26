import * as T from 'three';
import { assets } from '../core/assets';
import { INK, inkify } from './ink';
export const shared = {
  time: { value: 0 },
  wind: { value: 1 },
  wet: { value: 1 },
  /** duckweed on still water: how much, and the stretch of open river it keeps off */
  weed: { value: new T.Vector3(1, -999, -999) },
  player: { value: new T.Vector3() },
  flash: { value: 0 },
};
export type Mats = Record<string, T.Material>;
const TILES = [
  'leaf',
  'mud',
  'soil',
  'grass',
  'planks',
  'plankd',
  'floor',
  'siding',
  'white',
  'beam',
  'brick',
  'bark',
  'pine',
  'iron',
  'ash',
  'burlap',
];
export async function loadMaterials(normals = true): Promise<Mats> {
  const M: Mats = {};
  const d: Record<string, T.Texture> = {},
    n: Record<string, T.Texture> = {};
  await Promise.all(
    TILES.flatMap((t) => [
      assets.loadTex(`${INK ? 'ink/' : ''}world/t_${t}_d.webp`, true).then((x) => (d[t] = x)),
      normals && !INK ? assets.loadTex(`world/t_${t}_n.webp`).then((x) => (n[t] = x)) : null,
    ]),
  );
  const std = (t: string, o: any = {}) =>
    new T.MeshStandardMaterial({ map: d[t], normalMap: n[t] || null, roughness: 0.86, metalness: 0, vertexColors: true, ...o });
  for (const t of ['planks', 'plankd', 'siding', 'beam', 'brick', 'ash', 'burlap']) M[t] = std(t);
  M.floor = std('floor', { roughness: 0.74 });
  M.iron = std('iron', { metalness: 0.65, roughness: 0.55 });
  M.bark = std('bark', { roughness: 0.9 });
  M.pine = std('pine', { roughness: 0.9 });
  M.cane = std('planks', { color: 0x9a8a68 });
  M.plaster = new T.MeshStandardMaterial({
    color: 0x8d8674,
    map: d.ash,
    normalMap: n.ash || null,
    roughness: 0.95,
    vertexColors: true,
  });
  M.white = std('white', { color: new T.Color(1.5, 1.42, 1.3) });
  M.tin = std('iron', { metalness: 0.3, roughness: 0.6, color: 0x8a8580 });
  M.cloth = std('burlap', { side: T.DoubleSide, color: 0xb0a48c });
  // the sale house at Mercy Landing: red curtains, dust sheets, green walls, and blue suits by the dozen
  M.velvet = std('burlap', { side: T.DoubleSide, color: new T.Color(1.25, 0.16, 0.2) });
  M.linen = std('burlap', { side: T.DoubleSide, color: new T.Color(2.1, 2.0, 1.8) });
  M.blue = std('burlap', { side: T.DoubleSide, color: new T.Color(0.3, 0.48, 1.0) });
  M.green = std('white', { color: new T.Color(0.34, 0.62, 0.5) });
  M.gilt = std('beam', { color: new T.Color(3.0, 1.9, 0.75) });
  M.glass = new T.MeshStandardMaterial({ color: 0x0c1013, roughness: 0.12, metalness: 0.2 });
  M.glow = new T.MeshBasicMaterial({ color: new T.Color(2.6, 1.35, 0.45) });
  M.pane = new T.MeshBasicMaterial({ color: new T.Color(1.9, 1.15, 0.42) });
  M.coal = coalMat();
  M.dirtfloor = std('soil', { color: 0x8b7f70 });
  for (const m of Object.values(M) as any[]) {
    wetten(m);
    if (m.isMeshStandardMaterial) inkify(m);
  }
  // ground: four layers blended by a per-vertex weight, height-sharpened by the texture itself, with puddles in the mud
  const g = new T.MeshStandardMaterial({ roughness: 0.95, map: d.leaf, normalMap: n.leaf || null });
  g.onBeforeCompile = (s) => {
    s.uniforms.t1 = { value: d.mud };
    s.uniforms.t2 = { value: d.soil };
    s.uniforms.t3 = { value: d.grass };
    s.uniforms.n1 = { value: n.mud || null };
    s.uniforms.wet = shared.wet;
    s.uniforms.time = shared.time;
    s.uniforms.flash = shared.flash;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 splat; varying vec4 vS; varying vec3 vWp;')
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>\nvec2 guv=(modelMatrix*vec4(position,1.)).xz; vMapUv=guv*.42;\n#ifdef USE_NORMALMAP\nvNormalMapUv=guv*.42;\n#endif\nvS=splat; vWp=(modelMatrix*vec4(position,1.)).xyz;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec4 vS; varying vec3 vWp; uniform sampler2D t1,t2,t3,n1; uniform float wet,time,flash; float pud; vec4 W;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`,
      )
      .replace(
        '#include <map_fragment>',
        `vec2 u=vWp.xz; float gr=max(0.,1.-vS.x-vS.y-vS.z); vec3 a0=texture2D(map,u*.42).rgb,a1=texture2D(t1,u*.36).rgb,a2=texture2D(t2,u*.4).rgb,a3=texture2D(t3,u*.45).rgb; float big=vn(u*.21); a0*=mix(.75,1.15,vn(u*.13+9.)); a3*=mix(.7,1.1,big);
 vec4 h=vec4(dot(a0,vec3(.5)),dot(a1,vec3(.55)),dot(a2,vec3(.6)),dot(a3,vec3(.6)))*.5; W=vec4(vS.xyz,gr); W=W*W*(.2+h); W/=(W.x+W.y+W.z+W.w+1e-4); vec3 al=a0*W.x+a1*W.y+a2*W.z+a3*W.w; float n2=vn(u*.55)*.65+vn(u*1.7)*.35; pud=smoothstep(.56,.66,n2)*smoothstep(.45,.8,W.y)*wet*smoothstep(-.35,-.05,vWp.y+.3); al*=mix(1.,.62,wet*.8)*mix(1.,.45,pud); al*=vS.w; diffuseColor.rgb*=al;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor=mix(.96,mix(.86,.52,W.y),wet); roughnessFactor=mix(roughnessFactor,.07,pud);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#ifdef USE_NORMALMAP\n vec3 mn=mix(texture2D(normalMap,vWp.xz*.42).xyz,texture2D(n1,vWp.xz*.36).xyz,clamp(W.y+W.z*.7,0.,1.))*2.-1.; float rp=0.; if(pud>.01){ vec2 c=floor(vWp.xz*3.); for(int i=0;i<2;i++){ vec2 cc=c+float(i)*vec2(13.,7.); vec2 f=fract(vWp.xz*3.+float(i)*.5)-.5; float t=fract(time*1.4+hh(cc)); float d=length(f); rp+=sin((d-t*.5)*46.)*exp(-abs(d-t*.5)*22.)*(1.-t);} } mn.xy*=mix(1.1,.0,pud); mn.xy+=rp*.25*pud*wet; normal=normalize(tbn*mn);\n#endif`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{ vec3 V=normalize(vWp-cameraPosition); vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz); float fr=pow(1.-max(dot(-V,wn),0.),3.); outgoingLight+=pud*(vec3(.075,.09,.115)*(1.+.7*reflect(V,wn).y)+flash*.2)*(.16+fr); }\n#include <opaque_fragment>`,
      );
  };
  inkify(g);
  M.ground = g;
  g.userData.key = 'ground';
  return M;
}
/** rain-darkened look: lower roughness where the surface faces up, driven by one global wetness */
function wetten(m: any) {
  if (!m.isMeshStandardMaterial) return;
  m.onBeforeCompile = (s: any) => {
    s.uniforms.wet = shared.wet;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float wet;')
      .replace(
        '#include <lights_physical_fragment>',
        `roughnessFactor*=mix(1.,.72,wet*clamp((vec4(normal,0.)*viewMatrix).y*.8+.35,0.,1.));\n#include <lights_physical_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'wet';
}
function coalMat() {
  return new T.ShaderMaterial({
    uniforms: { time: shared.time, heat: { value: 0.35 } },
    vertexShader: `varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec3 w; uniform float time,heat; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} void main(){ vec2 p=w.xz*17.; vec2 i=floor(p),f=fract(p); float md=9.,id=0.; for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 g=vec2(a,b);vec2 o=vec2(h(i+g),h(i+g+7.));float d=length(g+o-f); if(d<md){md=d;id=h(i+g+3.);}} float gl=smoothstep(.75,.15,md)*(.55+.45*sin(time*(1.+id*2.)+id*40.)); float e=clamp(heat*1.4*(.35+id)*(.5+gl),0.,1.4); vec3 c=mix(vec3(.012,.01,.01),mix(vec3(1.3,.13,.01),vec3(5.5,2.6,.6),clamp(e*e,0.,1.)),smoothstep(.12,.7,e)); gl_FragColor=vec4(c*(1.-.5*smoothstep(.3,.75,md)),1.); }`,
  });
}
/** atlas-textured hero assets (weapons, props, machinery) */
export async function loadAtlas(name: string) {
  const [g, d, n, m] = await Promise.all([
    assets.loadGlb(`world/${name}.glb`),
    assets.loadTex(`${INK ? 'ink/' : ''}world/${name}_d.webp`, true, false, false),
    INK ? null : assets.loadTex(`world/${name}_n.webp`, false, false, false),
    assets.loadTex(`world/${name}_m.webp`, false, false, false),
  ]);
  const mat = new T.MeshStandardMaterial({
    map: d,
    normalMap: INK ? null : n,
    aoMap: m,
    roughnessMap: m,
    metalnessMap: m,
    roughness: 1,
    metalness: 1,
  });
  inkify(mat, 'prop');
  const geo: Record<string, T.BufferGeometry> = {};
  g.scene.traverse((o: any) => {
    if (o.isMesh) {
      const q = o.geometry;
      o.updateMatrixWorld(true);
      geo[o.name] = q;
    }
  });
  return { mat, geo };
}

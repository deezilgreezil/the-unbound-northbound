import * as T from 'three';
/** One height fog shared by every material: thicker near the ground, brighter toward the moon. Patched into three's fog chunks so all built-in shaders get it. */
export const MOON = new T.Vector3(-0.46, 0.62, -0.63).normalize();
const d = (v: number) => v.toFixed(5);
export const FOG_FN = `
vec3 ubFog(vec3 c, vec3 rel, float dens, vec3 fcol){ float L=length(rel); vec3 dir=rel/max(L,1e-4); float k=.17; float fy=dir.y*k*L; float it=abs(fy)>1e-3?(1.-exp(-fy))/fy:1.; float a=1.-exp(-(dens*L*.42+dens*1.15*exp(-max(cameraPosition.y+.4,0.)*k)*L*it)); float g=pow(max(dot(dir,vec3(${d(MOON.x)},${d(MOON.y)},${d(MOON.z)})),0.),5.); return mix(c,fcol*(1.+1.5*g),clamp(a,0.,1.)); }`;
export function patchFog() {
  const C = T.ShaderChunk as any;
  C.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vFogRel;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG\nvFogRel = mvPosition.xyz * mat3(viewMatrix);\n#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;\nvarying vec3 vFogRel;\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#endif\n${FOG_FN}\n#endif`;
  C.fog_fragment = `#ifdef USE_FOG\ngl_FragColor.rgb = ubFog(gl_FragColor.rgb, vFogRel, fogDensity, fogColor);\n#endif`;
}
/** for additive/transparent effects: fade them out in fog instead of tinting */
export const FOG_FADE = `float ubFade(vec3 rel,float dens){ float L=length(rel); return exp(-dens*L*1.3); }`;

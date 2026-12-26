import * as T from 'three';
import { G } from '../game/ctx';
import { ITEMS } from '../game/items';
/** small things that read better drawn than photographed: ink line, flat color, one step of shade */
const D: Record<string, string> = {
  ball: '<path d="M8 32h48v20H8z" fill="#8a5c38"/><path d="M8 43h48v9H8z" fill="#6b4328"/><g fill="#d8c49a"><path d="M12 32V20q4-8 8 0v12z"/><path d="M23 32V17q4-8 8 0v15z"/><path d="M34 32V20q4-8 8 0v12z"/><path d="M45 32V17q4-8 8 0v15z"/></g><g fill="#8b8f98" stroke-width="1.6"><path d="M12 21q4-9 8 0z"/><path d="M23 18q4-9 8 0z"/><path d="M34 21q4-9 8 0z"/><path d="M45 18q4-9 8 0z"/></g>',
  shell: '<path d="M10 24h18v28H10zM36 24h18v28H36z" fill="#b8522f"/><path d="M22 24h6v28h-6zM48 24h6v28h-6z" fill="#8c3a20"/><path d="M10 44h18v8H10zM36 44h18v8H36z" fill="#d6a24e"/><path d="M10 24q9-9 18 0zM36 24q9-9 18 0z" fill="#d8c49a"/>',
  powder: '<path d="M25 18h14l2 8q14 8 9 24-3 6-18 6t-18-6Q9 34 23 26z" fill="#a8683a"/><path d="M41 26q14 8 9 24-3 6-12 6 9-14 0-30z" fill="#7d4826"/><path d="M27 8h10v10H27z" fill="#d6a24e"/><path d="M12 40q20 8 39 0" fill="none"/>',
  lead: '<path d="M10 46l8-14h30l8 14z" fill="#9aa0ab"/><path d="M10 46h46v8H10z" fill="#6d737f"/><path d="M20 28l6-11h22l6 11z" fill="#b4bac4"/><path d="M20 28h34v5H20z" fill="#7d838f"/>',
  leather: '<path d="M14 14q28-8 36 6 6 14-10 16-16 0-14 10 1 6 24 4v7q-30 4-33-10-2-15 18-17 9-1 6-7-5-6-24-1z" fill="#a5683a"/><path d="M12 12h10v12H12z" fill="#d6a24e"/>',
  cloth: '<path d="M12 22q20-10 40 0v22q-20 10-40 0z" fill="#e8dcc0"/><path d="M34 17q10 1 18 5v22q-8 4-18 5z" fill="#c9b994"/><path d="M12 30q20 9 40 0M12 38q20 9 40 0" fill="none" stroke-width="1.6"/><path d="M40 47l4 10 8-4-3-9z" fill="#e8dcc0"/>',
  bread: '<ellipse cx="32" cy="42" rx="25" ry="12" fill="#6f8a4c"/><ellipse cx="32" cy="34" rx="19" ry="12" fill="#d39a4c"/><path d="M14 36q18 12 37-1-2 11-19 11-15 0-18-10z" fill="#a36c2c"/><path d="M24 30l5 5M34 27l5 6" fill="none" stroke-width="2"/>',
  persimmon: '<circle cx="24" cy="38" r="15" fill="#d9702a"/><path d="M30 24q12 8 8 22-4 7-13 7 10-12 5-29z" fill="#a84a1c"/><circle cx="44" cy="44" r="11" fill="#e08436"/><path d="M16 25l8 4 9-4-5-6h-7z" fill="#56743c"/><path d="M38 34l6 3 7-3-4-4h-5z" fill="#56743c"/>',
  rabbit: '<path d="M10 44q2-16 20-16 12 0 16 8l8 2q4 6-2 9-6 7-20 7-22 0-22-10z" fill="#8a6a4c"/><path d="M42 34q-6-16 0-24 8 6 6 24zM48 34q2-14 9-18 3 10-4 20z" fill="#a5835f"/><path d="M12 46q18 8 38 0-4 8-18 8-18 0-20-8z" fill="#5f4731"/><circle cx="50" cy="40" r="1.8" fill="#1a1512"/>',
  yarrow: '<path d="M32 60V26M32 44L18 30M32 40l14-14M32 52l-9-5M32 50l10-6" fill="none" stroke="#56743c" stroke-width="4"/><g fill="#f0e6cf"><circle cx="16" cy="25" r="7"/><circle cx="26" cy="17" r="7"/><circle cx="38" cy="16" r="7"/><circle cx="48" cy="23" r="7"/><circle cx="32" cy="24" r="6"/></g>',
  punch: '<path d="M14 54l6-14 24-26 6 6-26 24z" fill="#8f96a3"/><path d="M42 12l9-4 6 6-4 9z" fill="#c4cad4"/>',
  pin: '<path d="M12 46l30-30 8 8-30 30z" fill="#8f96a3"/><path d="M38 14l8-6 12 12-6 8z" fill="#c4cad4"/>',
};
export const drawn = (id: string) => D[id];
const art = (id: string) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" stroke="#120d0a" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${D[id]}</svg>`,
  );
/** Item pictures are photographs of the real models, taken by the game's own renderer. */
export class Icons {
  url: Record<string, string> = {};
  private rt = new T.WebGLRenderTarget(192, 192, { samples: 4 });
  private sc = new T.Scene();
  private cam = new T.PerspectiveCamera(28, 1, 0.01, 20);
  private m: T.Mesh | null = null;
  private buf = new Uint8Array(192 * 192 * 4);
  constructor() {
    const k = new T.DirectionalLight(0xffd9a8, 5);
    k.position.set(2, 3, 3);
    const r = new T.DirectionalLight(0x9db8ff, 3);
    r.position.set(-3, 1, -2);
    this.sc.add(k, r, new T.HemisphereLight(0xffffff, 0x8a7460, 5.5));
  }
  private set(id: string) {
    const it = ITEMS[id];
    if (this.m) this.sc.remove(this.m);
    const [a, n] = it.model || ['guns', 'pouch'];
    const at = (G.world.at as any)[a];
    this.m = new T.Mesh(at.geo[n], at.mat);
    const g = at.geo[n] as T.BufferGeometry;
    g.computeBoundingSphere();
    const s = g.boundingSphere!;
    this.m.position.copy(s.center).negate();
    const h = new T.Group();
    h.add(this.m);
    this.sc.add(h);
    this.cam.position.set(0, s.radius * 0.45, s.radius * 3.0);
    this.cam.lookAt(0, 0, 0);
    return h;
  }
  shot(id: string, c: HTMLCanvasElement, yaw = 0.7, pitch = 0) {
    const h = this.set(id);
    const n = ITEMS[id].model?.[1];
    const flat = ['revolver', 'shotgun', 'bowie', 'key'].includes(n || '');
    h.rotation.set(
      pitch + (n === 'paper' ? 0.9 : 0),
      (flat ? Math.PI / 2 - 0.35 : 0) + yaw,
      ['hammer', 'hatchet', 'axe'].includes(n || '') ? 0.6 : 0,
    );
    const r = G.stage.r;
    const old = r.getRenderTarget(),
      cc = r.getClearAlpha();
    r.setRenderTarget(this.rt);
    r.setClearAlpha(0);
    r.clear();
    const tm = r.toneMapping;
    r.render(this.sc, this.cam);
    r.readRenderTargetPixels(this.rt, 0, 0, 192, 192, this.buf);
    r.setClearAlpha(cc);
    r.setRenderTarget(old);
    r.toneMapping = tm;
    this.sc.remove(h);
    this.m = null;
    const g = c.getContext('2d')!;
    c.width = c.height = 192;
    const im = g.createImageData(192, 192);
    for (let y = 0; y < 192; y++)
      for (let x = 0; x < 192; x++) {
        const s = ((191 - y) * 192 + x) * 4,
          d = (y * 192 + x) * 4;
        for (let q = 0; q < 3; q++) im.data[d + q] = Math.min(255, Math.pow(this.buf[s + q] / 255, 0.4545) * 270);
        im.data[d + 3] = this.buf[s + 3];
      }
    g.putImageData(im, 0, 0);
  }
  all() {
    const c = document.createElement('canvas');
    for (const id in ITEMS) {
      if (D[id]) {
        this.url[id] = art(id);
        continue;
      }
      this.shot(id, c);
      this.url[id] = c.toDataURL('image/png');
    }
  }
}

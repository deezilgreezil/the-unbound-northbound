import * as T from 'three';
import { G } from '../game/ctx';
import { ITEMS } from '../game/items';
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
    this.sc.add(k, r, new T.HemisphereLight(0xffffff, 0x554433, 2.4));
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
    this.cam.position.set(0, s.radius * 0.6, s.radius * 4.1);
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
      this.shot(id, c);
      this.url[id] = c.toDataURL('image/png');
    }
  }
}

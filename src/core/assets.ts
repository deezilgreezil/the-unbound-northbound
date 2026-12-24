import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
/** loads with progress, retries interrupted downloads, and never leaves the loading screen hanging */
export class Assets {
  total = 0;
  done = 0;
  failed: string[] = [];
  onProgress: (f: number, label: string) => void = () => {};
  gltf = new GLTFLoader();
  tl = new T.TextureLoader();
  tex = new Map<string, T.Texture>();
  glb = new Map<string, any>();
  aniso = 4;
  texScale = 1;
  private async retry<A>(label: string, f: () => Promise<A>): Promise<A> {
    this.total++;
    let e: any;
    for (let i = 0; i < 4; i++) {
      try {
        const r = await f();
        this.done++;
        this.onProgress(this.done / this.total, label);
        return r;
      } catch (x) {
        e = x;
        await new Promise((r) => setTimeout(r, 400 * (i + 1) ** 2));
      }
    }
    this.failed.push(label);
    throw new Error('Could not load ' + label + ': ' + (e?.message || e));
  }
  async loadGlb(url: string) {
    if (this.glb.has(url)) return this.glb.get(url);
    const g = await this.retry(url, () => this.gltf.loadAsync(url));
    this.glb.set(url, g);
    return g;
  }
  async loadTex(url: string, srgb = false, repeat = true, flipY = true) {
    const k = url + flipY;
    if (this.tex.has(k)) return this.tex.get(k)!;
    const t = await this.retry(url, () => this.tl.loadAsync(url));
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.flipY = flipY;
    t.anisotropy = this.aniso;
    this.tex.set(k, t);
    return t;
  }
  async json(url: string) {
    return this.retry(url, async () => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
  }
  async bin(url: string) {
    return this.retry(url, async () => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(String(r.status));
      return r.arrayBuffer();
    });
  }
}
export const assets = new Assets();

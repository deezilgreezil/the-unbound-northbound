import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
/** a drawn sheet out of a handful of bytes; older phones go the long way round */
async function picture(b: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function')
    try {
      return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    } catch {
      try {
        return await createImageBitmap(b);
      } catch {}
    }
  const u = URL.createObjectURL(b);
  try {
    const i = new Image();
    i.src = u;
    await i.decode();
    return i;
  } finally {
    setTimeout(() => URL.revokeObjectURL(u), 5000);
  }
}
/** loads with progress, retries interrupted downloads, and never leaves the loading screen hanging */
export class Assets {
  total = 0;
  done = 0;
  failed: string[] = [];
  onProgress: (f: number, label: string) => void = () => {};
  gltf = new GLTFLoader();
  tl = new T.TextureLoader();
  constructor() {
    // three's default reads embedded pictures with fetch(blob:), which strict hosts block; an <img> is allowed everywhere
    this.gltf.register((p: any) => {
      p.textureLoader = new T.TextureLoader(p.options.manager);
      return { name: 'pictures-as-img' } as any;
    });
  }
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
    const seen = new Set<T.Texture>();
    g.scene.traverse((o: any) => {
      const m = o.material as T.MeshStandardMaterial | undefined;
      for (const [t, k] of [
        [m?.map, '_d.webp'],
        [m?.normalMap, '_n.webp'],
        [m?.roughnessMap, '_m.webp'],
        [m?.aoMap, '_m.webp'],
      ] as [T.Texture | null | undefined, string][])
        if (t && !seen.has(t)) {
          seen.add(t);
          this.shrink(k, t);
        }
    });
    this.glb.set(url, g);
    return g;
  }
  /** one person in one file: body, lighter lists and every sheet, read straight out of memory with no addresses for a strict host to refuse */
  async loadPak(url: string, name: string) {
    const b = await this.loadBuf(url),
      n = new DataView(b).getUint32(0, true),
      F = new Map<string, Uint8Array<ArrayBuffer>>();
    for (const [f, o, l] of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as [string, number, number][]) F.set(f, new Uint8Array(b, 4 + n + o, l));
    const own = (u: string) => F.get(u.split('/').pop()!);
    const L = new GLTFLoader();
    L.register((p: any) => {
      p.textureLoader = {
        load: (u: string, ok: (t: T.Texture) => void, _: any, bad: (e: any) => void) => {
          const d = own(u);
          if (!d) return bad(new Error('no ' + u));
          picture(new Blob([d], { type: 'image/webp' })).then((im) => {
            const t = new T.Texture(im as any);
            t.needsUpdate = true;
            ok(t);
          }, bad);
        },
      };
      return { name: 'pictures-from-pak' } as any;
    });
    const at = F.get(name + '.glb')!;
    const g = await this.retry(url + ' unpacking', () => L.parseAsync(at.slice().buffer, ''));
    const seen = new Set<T.Texture>();
    g.scene.traverse((o: any) => {
      const t = o.material?.map as T.Texture | null | undefined;
      if (t && !seen.has(t)) seen.add(t), this.shrink('_d.webp', t);
    });
    /** a second sheet for the same shape, read only for somebody who has one */
    const sheet = async (f: string) => {
      const d = own(f);
      if (!d) return null;
      const t = new T.Texture((await picture(new Blob([d], { type: 'image/webp' }))) as any);
      t.flipY = false;
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      t.needsUpdate = true;
      this.shrink('_d.webp', t);
      return t;
    };
    return { scene: g.scene as T.Object3D, sheet, animations: g.animations, light: F.get(name + '_l.bin')!.slice().buffer, axes: F.has(name + '_axes.json') ? JSON.parse(new TextDecoder().decode(F.get(name + '_axes.json')!)) : null };
  }
  loadBuf(url: string): Promise<ArrayBuffer> {
    return this.retry(url, async () => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(String(r.status));
      return r.arrayBuffer();
    });
  }
  async loadTex(url: string, srgb = false, repeat = true, flipY = true) {
    const k = url + flipY;
    if (this.tex.has(k)) return this.tex.get(k)!;
    const t = await this.retry(url, () => this.tl.loadAsync(url));
    this.shrink(url, t);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.flipY = flipY;
    t.anisotropy = this.aniso;
    this.tex.set(k, t);
    return t;
  }
  /** phones run out of graphics memory long before they run out of speed, so halve what the eye misses least */
  lean: 0 | 1 | 2 = 0;
  private shrink(url: string, t: T.Texture) {
    const im = t.image as HTMLImageElement;
    if (!im?.width || im instanceof HTMLCanvasElement) return;
    const fine = url.endsWith('_d.webp');
    if (!this.lean || url.includes('cards') || url.includes('eye_') || im.width < 1024 || (fine && this.lean < 2)) return;
    const c = document.createElement('canvas');
    c.width = im.width / 2;
    c.height = im.height / 2;
    const g = c.getContext('2d');
    if (!g) return;
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, c.width, c.height);
    t.image = c;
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

// everything one person is made of, in one file, so a phone asks once and not eight times. Made from public/ink before the game is served or built.
import fs from 'node:fs';
export function pak(src = 'public/ink', dst = 'public/pak') {
  fs.mkdirSync(dst, { recursive: true });
  let n = 0;
  const made = [];
  for (const g of fs.readdirSync(src).filter((f) => f.endsWith('.glb'))) {
    const nm = g.slice(0, -4),
      b = fs.readFileSync(`${src}/${g}`),
      j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))),
      ax = nm + '_axes.json',
      F = [g, nm + '_l.bin', ...(j.images || []).map((i) => i.uri).filter(Boolean), ...(fs.existsSync(`${src}/${ax}`) ? [ax] : []), ...[`${nm}_taken_b.webp`, `${nm}_taken_f.webp`].filter((f) => fs.existsSync(`${src}/${f}`))],
      out = `${dst}/${nm}.pak`;
    made.push(...F);
    if (fs.existsSync(out) && F.every((f) => fs.statSync(`${src}/${f}`).mtimeMs < fs.statSync(out).mtimeMs)) continue;
    const H = [],
      B = [];
    let o = 0;
    for (const f of F) {
      const x = fs.readFileSync(`${src}/${f}`),
        pad = Buffer.alloc((4 - (x.length % 4)) % 4);
      H.push([f, o, x.length]);
      B.push(x, pad);
      o += x.length + pad.length;
    }
    let h = Buffer.from(JSON.stringify(H));
    h = Buffer.concat([h, Buffer.alloc((4 - (h.length % 4)) % 4, 32)]);
    const l = Buffer.alloc(4);
    l.writeUInt32LE(h.length);
    fs.writeFileSync(out, Buffer.concat([l, h, ...B]));
    n++;
  }
  if (n) console.log(`packed ${n} people`);
  return made;
}
/** pack before, and leave the loose pieces out of the finished game */
export const people = () => {
  let made = [];
  return {
    name: 'people',
    configureServer: () => void pak(),
    buildStart: () => void (made = pak()),
    closeBundle: () => made.forEach((f) => fs.rmSync('dist/ink/' + f, { force: true })),
  };
};

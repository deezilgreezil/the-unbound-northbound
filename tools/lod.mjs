// lighter index lists over the same vertices: for the drawn outline, the shadow, and anybody far away. node lod.mjs public/ink/a.glb ...
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; const { MeshoptSimplifier: M } = await import(createRequire('/root/work/game/').resolve('meshoptimizer')); await M.ready;
for (const f of process.argv.slice(2)) {
  const b = fs.readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(20 + n + 8), out = [];
  const acc = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], c = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], sz = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType], st = v.byteStride || sz * c, o0 = (v.byteOffset || 0) + (a.byteOffset || 0), r = new Float64Array(a.count * c);
    for (let k = 0; k < a.count; k++) for (let q = 0; q < c; q++) { const o = o0 + k * st + q * sz; r[k * c + q] = a.componentType === 5126 ? bin.readFloatLE(o) : a.componentType === 5122 ? bin.readInt16LE(o) : a.componentType === 5123 ? bin.readUInt16LE(o) : a.componentType === 5125 ? bin.readUInt32LE(o) : a.componentType === 5120 ? bin.readInt8(o) : bin.readUInt8(o); } return r; };
  for (const m of j.meshes) for (const p of m.primitives) { const mat = j.materials[p.material].name; if (mat === 'eye' || mat === 'hair' || mat === 'face') continue; const P = Float32Array.from(acc(p.attributes.POSITION)), I = Uint32Array.from(acc(p.indices)); const s = M.getScale(P, 3);
    // cloth that swings keeps every point: thinned out, its outline cuts through it as it folds
    const A = p.attributes, swing = new Set((j.skins?.[0]?.joints || []).map((n, i) => (/^x_(a|b|k)/.test(j.nodes[n].name || '') ? i : -1)).filter((i) => i >= 0)); let lock = null;
    if (swing.size && A.JOINTS_0 !== undefined) { const J = acc(A.JOINTS_0), W = acc(A.WEIGHTS_0); lock = new Uint8Array(P.length / 3); for (let i = 0; i < J.length; i++) if (W[i] > 0 && swing.has(J[i])) lock[i >> 2] = 1;
      if (/_drawn/.test(f)) for (let i = 0; i < lock.length; i++) if (P[i * 3 + 1] > 1.6 && P[i * 3 + 1] < 1.68 && P[i * 3 + 2] > 0.06 && Math.abs(P[i * 3]) < 0.07) lock[i] = 1; }
    const [L, e] = lock ? M.simplifyWithAttributes(I, P, 3, new Float32Array(P.length / 3), 1, [0], lock, Math.floor((I.length * 0.24) / 3) * 3, 0.012, []) : M.simplify(I, P, 3, Math.floor((I.length * (mat === 'hair_t' ? 0.34 : 0.24)) / 3) * 3, mat === 'hair_t' ? 0.05 : 0.012, []); out.push({ v: P.length / 3, L, e: e * s, was: I.length / 3 }); }
  const head = new Uint32Array(1 + out.length * 2); head[0] = out.length; out.forEach((o, i) => ((head[1 + i * 2] = o.v), (head[2 + i * 2] = o.L.length)));
  const buf = Buffer.concat([Buffer.from(head.buffer), ...out.map((o) => Buffer.from(Uint16Array.from(o.L).buffer))]); fs.writeFileSync(f.replace('.glb', '_l.bin'), buf);
  console.log(path.basename(f),  out.map((o) => `${o.was}->${o.L.length / 3} err ${o.e.toFixed(4)}`).join('  '), buf.length);
}

// a drawn person's model with its two sheets taken out beside it, so everybody is packed and loaded the same way. node unpack_drawn.mjs in.glb out/name
import fs from 'node:fs';
const [, , src, out] = process.argv, b = fs.readFileSync(src), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(20 + n + 8), nm = out.split('/').pop(), dir = out.slice(0, -nm.length) || './';
const kind = {}; for (const m of j.materials) kind[j.textures[m.pbrMetallicRoughness.baseColorTexture.index].source ?? j.textures[m.pbrMetallicRoughness.baseColorTexture.index].extensions.EXT_texture_webp.source] = m.name === 'face' ? 'f' : 'b';
const drop = new Set(); j.images = j.images.map((im, i) => { const v = j.bufferViews[im.bufferView], f = `${nm}_${kind[i]}_d.webp`; fs.writeFileSync(dir + f, bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)); drop.add(im.bufferView); return { uri: f, mimeType: im.mimeType }; });
const map = {}, V = [], B = []; let at = 0;
j.bufferViews.forEach((v, i) => { if (drop.has(i)) return; const d = bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), pad = Buffer.alloc((4 - (d.length % 4)) % 4); map[i] = V.length; V.push({ ...v, byteOffset: at }); B.push(d, pad); at += d.length + pad.length; });
for (const a of j.accessors) if (a.bufferView !== undefined) a.bufferView = map[a.bufferView];
j.bufferViews = V; j.buffers = [{ byteLength: at }]; let J = Buffer.from(JSON.stringify(j)); J = Buffer.concat([J, Buffer.alloc((4 - (J.length % 4)) % 4, 32)]); const body = Buffer.concat(B), h = Buffer.alloc(20), h2 = Buffer.alloc(8);
h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + J.length + body.length, 8); h.writeUInt32LE(J.length, 12); h.write('JSON', 16); h2.writeUInt32LE(body.length, 0); h2.write('BIN\0', 4); fs.writeFileSync(out + '.glb', Buffer.concat([h, J, h2, body])); console.log(nm, fs.statSync(out + '.glb').size, j.images);

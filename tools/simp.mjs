// node simp.mjs file.glb ratio : simplify the skin primitive, respecting uv seams
import {NodeIO} from '/root/work/game/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/root/work/game/node_modules/@gltf-transform/extensions/dist/index.js';
import {simplifyPrimitive,weldPrimitive,compactPrimitive} from '/root/work/game/node_modules/@gltf-transform/functions/dist/index.js';
import {MeshoptSimplifier} from '/root/work/game/node_modules/meshoptimizer/meshopt_simplifier.js';
await MeshoptSimplifier.ready; const io=new NodeIO().registerExtensions(ALL_EXTENSIONS); const [,,f,r]=process.argv; const d=await io.read(f);
for(const m of d.getRoot().listMeshes()) for(const p of m.listPrimitives()) if(p.getMaterial().getName()==='skin'&&p.listTargets().length===0){ const a=p.getIndices().getCount()/3; simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:+r,error:.02,lockBorder:false}); compactPrimitive(p); console.log(f,a,'->',p.getIndices().getCount()/3); }
await io.write(f,d);

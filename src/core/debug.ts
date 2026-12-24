import { G } from '../game/ctx';
export function debugText() {
  const s = G.stage,
    i = s.r.info,
    m = (performance as any).memory;
  const near = G.enemies
    .slice()
    .sort((a, b) => a.pos.distanceTo(G.player.pos) - b.pos.distanceTo(G.player.pos))
    .slice(0, 7);
  return (
    `fps ${(1000 / Math.max(1, s.ms)).toFixed(0)}  ${s.ms.toFixed(1)} ms  tier ${s.tier} scale ${s.scale.toFixed(2)}\ncalls ${i.render.calls}  tris ${(i.render.triangles / 1000).toFixed(0)}k  tex ${i.memory.textures}  geo ${i.memory.geometries}${m ? `  heap ${(m.usedJSHeapSize / 1e6).toFixed(0)}MB` : ''}\nmode ${G.mode} stage ${G.ch.stage}  pos ${G.player.pos.x.toFixed(1)}, ${G.player.pos.y.toFixed(2)}, ${G.player.pos.z.toFixed(1)}  act ${G.player.act}\nhp ${G.player.hp.toFixed(0)}  exposure ${G.pursuit.exposure.toFixed(2)}  tracks ${G.pursuit.tracks.length}  colliders ${G.world.col.cols.length}  path nodes ${G.world.nav.expanded}\n` +
    near
      .map(
        (e) =>
          `${e.id.padEnd(6)} ${e.name.padEnd(8)} ${e.alive ? e.alert : 'dead'} ${e.act} aware ${e.aware.toFixed(2)} hp ${e.hp.toFixed(0)} d ${e.pos.distanceTo(G.player.pos).toFixed(1)}`,
      )
      .join('\n')
  );
}

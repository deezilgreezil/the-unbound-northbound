import { G } from '../game/ctx';
import { ASHCROFT, landNow, type Land } from './terrain';
import { buildLayout } from './layout';
import { BAYOU, buildBayou } from './bayou';
const L: Record<string, [Land, (w: any) => void]> = { ashcroft: [ASHCROFT, buildLayout], bayou: [BAYOU, buildBayou] };
/** put another chapter's ground under everybody's feet; false if it is there already */
export function standOn(id: keyof typeof L) {
  if (landNow().id === id) return false;
  const W = G.world;
  W.reload(L[id][0]);
  L[id][1](W);
  W.finish(W.cards, W.dens);
  G.stage.fx.decals.wipe();
  return true;
}

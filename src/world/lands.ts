import { shared } from '../render/materials';
import { G } from '../game/ctx';
import { ASHCROFT, landNow, type Land } from './terrain';
import { buildLayout } from './layout';
import { BAYOU, buildBayou } from './bayou';
import { PINEY, buildPiney } from './piney';
import { CHAPEL, buildChapel } from './chapel';
import { LANDING, buildLanding } from './landing';
import { ACCORD, buildAccord } from './accord';
import { OHIO, buildOhio } from './ohio';
import { HARROW, buildHarrow } from './harrow';
import { DEEPLAND, buildDeep } from './deep';
import { BELOW, buildBelow } from './below';
import { DAYBREAK, buildDaybreak } from './daybreak';
import { shelter } from './shelter';
const L: Record<string, [Land, (w: any) => void]> = {
  ashcroft: [ASHCROFT, buildLayout],
  bayou: [BAYOU, buildBayou],
  piney: [PINEY, buildPiney],
  chapel: [CHAPEL, buildChapel],
  landing: [LANDING, buildLanding],
  accord: [ACCORD, buildAccord],
  ohio: [OHIO, buildOhio],
  harrow: [HARROW, buildHarrow],
  deep: [DEEPLAND, buildDeep],
  below: [BELOW, buildBelow],
  daybreak: [DAYBREAK, buildDaybreak],
};
/** put another chapter's ground under everybody's feet; false if it is there already */
export function standOn(id: keyof typeof L) {
  shared.weed.value.set(
    id === 'landing' || id === 'ohio' || id === 'harrow' || id === 'deep' || id === 'below' || id === 'daybreak' ? 0 : id === 'piney' || id === 'chapel' || id === 'accord' ? 0.5 : 1,
    id === 'bayou' ? -48 : -999,
    id === 'bayou' ? -113 : -999,
  );
  if (landNow().id === id) return false;
  const W = G.world;
  W.reload(L[id][0]);
  L[id][1](W);
  shelter(W, id as string);
  W.finish(W.cards, W.dens);
  G.stage.fx.decals.wipe();
  return true;
}

export type Cat = 'weapon' | 'ammo' | 'medicine' | 'food' | 'material' | 'valuable' | 'quest';
export interface Item {
  id: string;
  name: string;
  cat: Cat;
  max: number;
  desc: string;
  model?: [string, string, number];
  heal?: number;
  stop?: boolean;
  quest?: boolean;
}
const I = (id: string, name: string, cat: Cat, max: number, desc: string, o: Partial<Item> = {}): Item => ({
  id,
  name,
  cat,
  max,
  desc,
  ...o,
});
export const ITEMS: Record<string, Item> = Object.fromEntries(
  [
    I(
      'hammer',
      'Forge hammer',
      'weapon',
      1,
      'Four pounds of steel on a hickory haft worn to the shape of one hand. It never belonged to the smithy. Isaiah made it.',
      { model: ['tools', 'hammer', 1.6] },
    ),
    I('knife', 'Bowie knife', 'weapon', 1, 'Quick and quiet. Cuts loose a grab without a struggle.', {
      model: ['guns', 'bowie', 1.4],
    }),
    I('hatchet', 'Hatchet', 'weapon', 1, 'Bites deeper than the hammer, but the head will not hold for long.', {
      model: ['tools', 'hatchet', 1.5],
    }),
    I(
      'revolver',
      'Navy revolver',
      'weapon',
      1,
      'A six-shot .36 percussion revolver, 1851 pattern. The overseer kept it clean. That was the only thing he kept clean.',
      { model: ['guns', 'revolver', 1.3] },
    ),
    I('shotgun', 'Double-barrel shotgun', 'weapon', 1, 'Two barrels, two caps, two chances.', {
      model: ['guns', 'shotgun', 0.42],
    }),
    I('ball', 'Pistol cartridges', 'ammo', 24, 'Paper cartridges of ball and black powder for the revolver, with caps.', {
      model: ['guns', 'pouch', 2.2],
    }),
    I('shell', 'Shot charges', 'ammo', 12, 'Buckshot, wad and powder, measured out for the shotgun.', {
      model: ['guns', 'pouch', 2.2],
    }),
    I(
      'salve',
      'Pine salve and binding',
      'medicine',
      3,
      'Pine resin, yarrow and clean cloth. Closes a wound and stops the bleeding.',
      { heal: 45, stop: true, model: ['guns', 'medicine', 2.2] },
    ),
    I('cloth', 'Clean cloth', 'medicine', 6, 'Torn homespun. Stops bleeding in a pinch. Better with yarrow.', {
      heal: 10,
      stop: true,
      model: ['props', 'basket', 1],
    }),
    I(
      'bread',
      'Ash cake',
      'food',
      4,
      'Cornmeal baked in the coals, wrapped in a cabbage leaf. Someone gave up their own supper for this.',
      { heal: 18, model: ['props', 'basket', 1.1] },
    ),
    I('persimmon', 'Persimmon', 'food', 6, 'Sweet since the frost. Before that it would turn your mouth inside out.', { heal: 8, model: ['props', 'basket', 0.8] }),
    I('rabbit', 'Rabbit', 'food', 2, 'Taken out of somebody else\u2019s snare. He left them the snare.', { heal: 30, model: ['props', 'basket', 1] }),
    I('penkey', 'Crowe\u2019s key', 'quest', 1, 'A long iron key, worn bright. It has been turned a great many times.', { quest: true, model: ['guns', 'key', 1.6] }),
    I('yarrow', 'Yarrow', 'material', 6, 'Grows at the field edges. The older women use it to stop blood.', {
      model: ['props', 'basket', 1],
    }),
    I('iron', 'Iron scrap', 'material', 12, 'Nails, a broken hinge, links of chain. Everything is something else, given heat.', {
      model: ['works', 'shackles', 1.2],
    }),
    I('powder', 'Black powder', 'material', 8, 'Keep it dry.', { model: ['guns', 'pouch', 2.2] }),
    I('lead', 'Lead', 'material', 8, 'Soft, heavy, easily cast.', { model: ['guns', 'pouch', 2] }),
    I('leather', 'Harness leather', 'material', 4, 'Cut from a plough harness.', { model: ['guns', 'pouch', 2.4] }),
    I(
      'silver',
      'Silver button',
      'valuable',
      9,
      'Stamped with a serpent eating its own tail around a barred gate. Good silver. Bad company.',
      { model: ['guns', 'key', 1.6] },
    ),
    I('punch', 'Drift punch', 'quest', 1, 'A tapered steel pin, forged tonight. It will drive a hinge pin clean out.', {
      quest: true,
      model: ['guns', 'key', 1.6],
    }),
    I('gear', 'Drum gear', 'quest', 1, 'The missing wheel from the gate drum.', { quest: true, model: ['works', 'gear', 0.7] }),
    I('smokekey', 'Smokehouse key', 'quest', 1, 'Tagged in the overseer\u2019s hand: SMOKE H.', {
      quest: true,
      model: ['guns', 'key', 1.6],
    }),
    I(
      'star',
      'Iron star',
      'quest',
      1,
      'Five points, no bigger than a dollar. He made it for Samuel. He is only holding on to it.',
      { quest: true, model: ['works', 'gear', 0.5] },
    ),
    I('pin', 'Drum pin', 'quest', 1, 'Four inches of iron, forged on a stove. It holds the ferry drum to its shaft.', { quest: true, model: ['guns', 'key', 1.4] }),
    I('slipkey', 'Key to the slip', 'quest', 1, 'A brass tag, RIVER & INLAND, and a key for a lock the size of a fist.', { quest: true, model: ['guns', 'key', 1.6] }),
    I('wax', 'Tallow and wax', 'quest', 1, 'A lump the size of an egg, still warm from Viney\u2019s hand. It will take the shape of anything pressed in it.', { quest: true, model: ['guns', 'pouch', 1.2] }),
    I('print', 'Print of a lock', 'quest', 1, 'Eight pins and a false one, the wrong way round, in wax. Ambrose Tull\u2019s own work.', { quest: true, model: ['guns', 'pouch', 1.2] }),
    I('paykey', 'The third key', 'quest', 1, 'Ambrose made one, and they broke the second. This one was filed out of a blank tonight, by eye, to a piece of wax.', { quest: true, model: ['guns', 'key', 1.6] }),
    I('bread8', 'Bread and an egg', 'quest', 1, 'Tied in a clean cloth. She has cut the crust off.', { quest: true, model: ['guns', 'pouch', 1.6] }),
    I('plates9', 'Brass name plates', 'quest', 3, 'The kind that goes on a desk, or a box. Somebody has engraved them very well.', { quest: true, model: ['guns', 'key', 1.6] }),
    I('jar10_spirits', 'Spirits', 'quest', 1, 'Wood alcohol would have been cheaper. This is good brandy, and he has written what it is for on the label.', { quest: true, model: ['guns', 'medicine', 1.6] }),
    I('jar10_iron', 'Tincture of iron', 'quest', 1, 'Red-brown, and it smells like a forge. It has never come near this.', { quest: true, model: ['guns', 'medicine', 1.6] }),
    I('jar10_salt', 'Saltpeter', 'quest', 1, 'White, and cold on the tongue. People were made to dig it out of this same hill.', { quest: true, model: ['guns', 'pouch', 1.6] }),
    I('pay11', 'A dollar and a quarter', 'quest', 1, 'Five quarters. The first money anybody ever handed him for his own work, and he is not going to spend it.', { quest: true, model: ['guns', 'pouch', 1.4] }),
    I('board11', 'A cherry board', 'quest', 1, 'Wide, and planed on both sides. Gabriel had been saving it.', { quest: true, model: ['guns', 'paper', 1.8] }),
    I('paint11', 'White lead and lampblack', 'quest', 1, 'Two little pots and a good brush, with the school\u2019s name on the handle.', { quest: true, model: ['guns', 'medicine', 1.4] }),
    I('papers9', 'Free papers', 'quest', 1, 'Three of them, sealed and signed. They say what was always so, and they are signed by the wrong man.', { quest: true, model: ['guns', 'paper', 1.3] }),
    I('names', 'Moses\u2019s book', 'quest', 1, 'A hundred and nineteen names, and one more. It weighs nothing at all.', { quest: true, model: ['guns', 'paper', 1.2] }),
    I('ledger', 'Ashcroft\u2019s ledger', 'quest', 1, 'Every sale in it is false. Sarah and Samuel are in it. So is a place called Providence.', {
      quest: true,
      model: ['guns', 'paper', 1.4],
    }),
  ].map((i) => [i.id, i]),
);
export interface Weapon {
  id: string;
  name: string;
  kind: 'melee' | 'gun';
  dmg: number;
  heavy?: number;
  range: number;
  rate: number;
  noise: number;
  stagger: number;
  wear?: number;
  ammo?: string;
  mag?: number;
  reload?: number;
  spread?: number;
  pellets?: number;
  kick?: number;
  head: number;
  grip: string;
  model: [string, string];
  accuracy: number;
}
export const WEAPONS: Record<string, Weapon> = {
  /** always with him, never in the satchel */
  fists: {
    id: 'fists',
    name: 'Bare hands',
    kind: 'melee',
    dmg: 13,
    heavy: 25,
    range: 1.3,
    rate: 1,
    noise: 2,
    stagger: 15,
    head: 1.25,
    grip: 'haft',
    model: ['', ''],
    accuracy: 1,
  },
  hammer: {
    id: 'hammer',
    name: 'Forge hammer',
    kind: 'melee',
    dmg: 30,
    heavy: 68,
    range: 1.75,
    rate: 1,
    noise: 6,
    stagger: 34,
    wear: 1,
    head: 1.25,
    grip: 'haft',
    model: ['tools', 'hammer'],
    accuracy: 1,
  },
  knife: {
    id: 'knife',
    name: 'Bowie knife',
    kind: 'melee',
    dmg: 22,
    heavy: 44,
    range: 1.5,
    rate: 1.4,
    noise: 2.5,
    stagger: 16,
    wear: 0,
    head: 1.5,
    grip: 'pistol',
    model: ['guns', 'bowie'],
    accuracy: 1,
  },
  hatchet: {
    id: 'hatchet',
    name: 'Hatchet',
    kind: 'melee',
    dmg: 44,
    heavy: 92,
    range: 1.7,
    rate: 1.05,
    noise: 5,
    stagger: 42,
    wear: 6,
    head: 1.4,
    grip: 'haft',
    model: ['tools', 'hatchet'],
    accuracy: 1,
  },
  revolver: {
    id: 'revolver',
    name: 'Navy revolver',
    kind: 'gun',
    dmg: 34,
    range: 45,
    rate: 0.42,
    noise: 55,
    stagger: 22,
    ammo: 'ball',
    mag: 6,
    reload: 1.95,
    spread: 0.011,
    kick: 0.045,
    head: 2.7,
    grip: 'pistol',
    model: ['guns', 'revolver'],
    accuracy: 0.8,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Double-barrel shotgun',
    kind: 'gun',
    dmg: 15,
    range: 24,
    rate: 0.55,
    noise: 70,
    stagger: 12,
    ammo: 'shell',
    mag: 2,
    reload: 2.5,
    spread: 0.055,
    pellets: 9,
    kick: 0.11,
    head: 1.5,
    grip: 'long',
    model: ['guns', 'shotgun'],
    accuracy: 0.45,
  },
};
export interface Recipe {
  id: string;
  name: string;
  need: Record<string, number>;
  give?: [string, number];
  at: 'forge' | 'field';
  act?: string;
  desc: string;
  once?: boolean;
  req?: string;
}
export const RECIPES: Recipe[] = [
  {
    id: 'salve',
    name: 'Pine salve and binding',
    need: { cloth: 1, yarrow: 1 },
    give: ['salve', 1],
    at: 'field',
    desc: 'Pound the yarrow, wrap the wound.',
  },
  {
    id: 'balls',
    name: 'Cast pistol cartridges',
    need: { lead: 1, powder: 1 },
    give: ['ball', 6],
    at: 'forge',
    desc: 'Six rounds for the revolver.',
  },
  {
    id: 'shells',
    name: 'Measure shot charges',
    need: { lead: 1, powder: 1, cloth: 1 },
    give: ['shell', 4],
    at: 'forge',
    desc: 'Four charges for the shotgun.',
  },
  {
    id: 'repair',
    name: 'Dress and reseat the hammer',
    need: { iron: 1 },
    at: 'forge',
    act: 'repair',
    desc: 'Restores the hammer\u2019s condition.',
  },
  {
    id: 'reinforce',
    name: 'Weld a steel face',
    need: { iron: 3 },
    at: 'forge',
    act: 'reinforce',
    desc: 'The hammer strikes a quarter harder and wears half as fast.',
    once: true,
  },
  {
    id: 'collar',
    name: 'Iron-bound haft',
    need: { iron: 2, leather: 1 },
    at: 'forge',
    act: 'collar',
    desc: 'Heavy blows break an enemy\u2019s footing sooner.',
    once: true,
    req: 'reinforce',
  },
  {
    id: 'trigger',
    name: 'Stone the revolver\u2019s sear',
    need: { iron: 2 },
    at: 'forge',
    act: 'trigger',
    desc: 'A lighter trigger. Steadier shots.',
    once: true,
  },
  {
    id: 'satchel',
    name: 'Stitch a second pocket',
    need: { leather: 2 },
    at: 'forge',
    act: 'satchel',
    desc: 'The satchel holds four more things.',
    once: true,
  },
];

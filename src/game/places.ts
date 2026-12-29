import { G } from './ctx';
import type { CastName } from '../actors/character';
import { FLATS, SLIP } from '../world/ohio';
import { FERRY } from '../world/bayou';
import { road } from './road';
/** Nine places, and what is still in them once the story has gone by. Everybody named here is invented. */
export interface At {
  x: number;
  z: number;
  yaw?: number;
  y?: number;
}
export interface Name {
  id: string;
  /** look: plain to anybody who goes there. listen: needs Awareness. root: something has hold of it */
  k: 'look' | 'listen' | 'root';
  name: string;
  by: string;
  b: string;
  at: () => At;
  label?: string;
  /** what is heard, and whose voice */
  t?: string;
  who?: string;
  /** it talks to him while he works, and only somebody who can stand it gets near */
  calls?: boolean;
  /** which side of a crossing it is on */
  far?: boolean;
}
export interface Folk {
  cast: CastName;
  who: string;
  /** the chapter that has to be behind him before they are here */
  from: number;
  at: () => At;
  clip?: string;
  lines: string[];
  /** what they say if the story went another way */
  or?: { when: () => boolean; lines: string[] };
  /** said first, once Moses is gone */
  moses?: string;
  gift?: [string, number];
}
export interface Foe {
  k: 'h' | 'd' | 'a' | 'o' | 'k' | 'e' | 's';
  x: number;
  z: number;
  route?: number[][];
  /** only once this chapter is behind him */
  from?: number;
}
export interface Place {
  n: number;
  land: string;
  name: string;
  sub: string;
  ch: string;
  /** what the two ends of it say, where south and north would be a lie */
  ways?: { south?: string; north?: string };
  /** the end of the road, for now: what it says there, and what he says */
  shut?: [string, string];
  /** where it is on the big map, in hundredths */
  m: [number, number];
  /** how it stands with this place now */
  now: string;
  south: () => At;
  north: () => At;
  /** what must be so for the ground to be open end to end */
  sure: Record<string, any>;
  stage: string;
  build: string;
  hour?: 'dusk' | 'gold' | 'night' | 'morning';
  papers: () => { id: string; at: { x: number; y: number; z: number }; label: string; learn?: string }[];
  /** ways across what cannot be walked */
  hops?: () => { id: string; label: string; at: At; to: At; when?: () => boolean; say?: string }[];
  names: Name[];
  folk: Folk[];
  foes: Foe[];
  mood: string;
}
const R = () => G.world.ref;
const p3 = (o: any) => ({ x: o.x, y: o.y ?? G.world.floorAt(o.x, o.z) + 1, z: o.z });
const g3 = (x: number, z: number, h = 1) => ({ x, y: G.world.floorAt(x, z) + h, z });
const at = (x: number, z: number, yaw = 0) => () => ({ x, z, yaw });
const PI = Math.PI;
export const PLACES: Place[] = [
  {
    n: 1,
    land: 'ashcroft',
    name: 'Ashcroft Plantation',
    sub: 'Louisiana',
    ch: 'Chapter One, The Breaking',
    m: [9, 80],
    now: 'Nobody has rung the bell since. The gate stands open, and it is the first time he has walked in through it.',
    south: at(0, 104, PI),
    north: at(2.8, -146.6, 0),
    sure: { proDone: 1, door: 1, ohfront: 1, shelf: 1, ledger: 1, smoke: 1, gear: 1, gate: 1, star: 1, pot: 1, fork: 1, moses: 'with', regroup: 1, t_harbor: 1, t_bog: 1, post: 1 },
    stage: 'gin',
    build: 'gin',
    mood: 'sorrow',
    papers: () => {
      const o = R().oh,
        s = R().start,
        g = R().gin,
        c = R().crib;
      return [
        { id: 'circular', at: { x: -10.3, y: G.world.H(-14, 112) + 1.3, z: 111.1 }, label: 'Read the circular', learn: 'smiths' },
        { id: 'daybook', at: { x: o.x - 1.1, y: o.y + 0.95, z: o.z + 1 }, label: 'Read Rusk\u2019s daybook' },
        { id: 'whitmore', at: p3(R().desk), label: 'Read the letter on the desk' },
        { id: 'marks', at: { x: c.x + 1.8, y: c.y + 1.2, z: c.z + 0.6 }, label: 'Marks on the wall' },
        { id: 'fitting', at: { x: g.x - 9.4, y: g.y + 1.2, z: g.z + 2.4 }, label: 'Read the order' },
        ...(s ? [] : []),
      ];
    },
    names: [
      {
        id: 'hannah',
        k: 'look',
        name: 'Hannah',
        by: 'Under a hearthstone in the quarters',
        label: 'Lift the loose hearthstone',
        at: () => {
          const a = R().cab_q3.at(-1.2, 1.2);
          return { x: a.x, z: a.z };
        },
        b: 'A string of buttons, no two alike, wrapped in a piece of blue check.\n\nOn the underside of the stone somebody has scratched with a nail:\n\nHANNAH. THESE ARE MINE\n\nThe Colonel\u2019s book has her down as Cook, abt. 50. Isaiah ate at her table for eleven years. He writes it the way she cut it.',
      },
      {
        id: 'isom',
        k: 'listen',
        name: 'Isom',
        by: 'The cotton barn, under the press',
        who: 'A man, short of breath',
        t: 'Isom. Tell them it was Isom had the press. I never let it take a hand off anybody. Not one, in nineteen years.',
        at: () => ({ x: R().press.x - 1.6, z: R().press.z + 1.4 }),
        b: 'He had the running of the screw press for nineteen years, and in all that time nobody under his eye lost a hand to it. He was prouder of that than of anything.\n\nThe Root had kept the pride and lost the name. It came up with the name when somebody asked.',
      },
      {
        id: 'delia',
        k: 'root',
        name: 'Delia and Prince',
        by: 'Beside the smokehouse',
        at: at(-26, 60),
        b: 'Under where it stood there is a tin cup with two holes punched in the rim, and a wire through them, so that a child could wear it.\n\nTwo names on the bottom, done with a point, one by a grown hand and one not:\n\nDELIA\nPRINS\n\nIsaiah puts the e in for him and leaves the rest alone.',
      },
    ],
    folk: [
      {
        cast: 'ned',
        who: 'Ned',
        from: 4,
        at: at(-7.5, 84, -0.6),
        lines: [
          'I can shoe a mule and I can walk at night. Moses said that\u2019s most of it.',
          'There\u2019s two in the end cabin won\u2019t come. Not till they\u2019ve seen somebody go and come back. So I came back.',
          'Rusk\u2019s chair is still on that gallery. I sat in it. It\u2019s only a chair.',
          'You left the forge tidy. I\u2019d have burned it.',
        ],
        moses: 'I heard about Moses. I was going to tell him I\u2019d done it on my own. Walked down here, and nobody\u2019s hand on my back.',
        gift: ['ball', 6],
      },
    ],
    foes: [
      { k: 'h', x: -14, z: 66 },
      { k: 'h', x: 21, z: 78 },
      { k: 'o', x: 9, z: 46, route: [[9, 46, 3], [-10, 44, 3], [-6, 60, 1], [6, 62, 2]] },
      { k: 'd', x: -4, z: 11 },
      { k: 'k', x: 20, z: -1, route: [[20, -1, 3], [6, -6, 2], [-8, -4, 2], [4, 9, 2]] },
      { k: 'a', x: 5, z: -52 },
      { k: 'h', x: -8, z: -70 },
      { k: 'h', x: 8, z: -136 },
      { k: 'e', x: 2, z: -104, from: 7 },
    ],
  },
  {
    n: 2,
    land: 'bayou',
    name: 'Nathaniel\u2019s Landing',
    sub: 'The bayou, Louisiana',
    ch: 'Chapter Two, Blood in the Bayou',
    m: [20, 63],
    now: 'The frogs have come back. The water is still not a thing to put a hand in.',
    south: at(2, 112, PI),
    north: at(1.5, -122, 0),
    sure: { voice: 1, t_smoke2: 1, t_road: 1, esther: 1, stove: 1, pin: 1, head0: 1, head1: 1 },
    stage: 'docks',
    build: 'far',
    mood: 'dread',
    papers: () => {
      const c = R().camp,
        g = R().wagon;
      return [
        { id: 'notice', at: { x: c.x + 3.6, y: c.y + 0.7, z: c.z - 2.4 }, label: 'Read the handbill', learn: 'catchers' },
        { id: 'ferrybook', at: p3(R().hut_last.at(-1.5, -1.05, 0.95)), label: 'Read the ferry book', learn: 'swamps' },
        { id: 'manifest', at: { x: g.x + 2.7, y: g.y + 0.7, z: g.z + 3 }, label: 'Read the paper' },
      ];
    },
    hops: () => [
      { id: 'over', label: 'Take the ferry across', at: { x: 0, z: -49.4 }, to: { x: 0, z: -116, yaw: PI } },
      { id: 'back', label: 'Take the ferry back', at: { x: 0, z: -109 }, to: { x: 0, z: -46.4, yaw: 0 } },
    ],
    names: [
      {
        id: 'lucien',
        k: 'look',
        name: 'Lucien',
        by: 'A doorpost in the settlement',
        label: 'Look at the marks on the doorpost',
        at: () => {
          const a = R().hut_home.at(1.5, 0.9);
          return { x: a.x, z: a.z };
        },
        b: 'Notches up the inside of the post, a year apart, each with an L beside it. They begin at a man\u2019s knee. The last is level with Isaiah\u2019s own eyes.\n\nNathaniel\u2019s book only says that Lucien laughed and put his hand in the water.\n\nHe was somebody\u2019s boy first. They measured him sixteen times.',
      },
      {
        id: 'odile',
        k: 'listen',
        name: 'Odile',
        by: 'The end of the long dock',
        who: 'A woman, calling across water',
        t: 'Nathaniel, you come in and eat. It\u2019s Odile. It\u2019s only Odile. Why won\u2019t you look at me?',
        at: at(1.6, 13.6),
        b: 'Nathaniel wrote that his wife was calling him from the water, and that he would not go. He never wrote what she was called.\n\nShe said it herself, twice. It was the thing she most wanted him to know.',
      },
      {
        id: 'big-joe',
        k: 'root',
        name: 'Joseph Baptiste',
        by: 'The far bank',
        far: true,
        at: at(6.4, -121),
        b: 'It had grown round a boat pole, and the pole has been cut down its whole length with little pictures: a gar, a heron, a man with a hat, a woman, and a star with a line under it.\n\nAt the top, in good square letters:\n\nJO. BAPTISTE HIS POLE\nPUT IT BACK\n\nIsaiah stands it up in the mud where it can be found.',
      },
    ],
    folk: [
      {
        cast: 'esther',
        who: 'Esther',
        from: 4,
        at: at(1.5, -44.8, 0.2),
        lines: [
          'Nathaniel\u2019s book says no charge. So, no charge.',
          'First night I came back there wasn\u2019t one frog. Now I can\u2019t hear myself think. I like it.',
          'I put a star on that post. Small. You\u2019d have to know to look.',
          'I\u2019ve never had the running of a thing before. I keep getting up in the night to see if it\u2019s still there.',
        ],
        moses: 'They told me about Moses. I took the lamp down and cleaned it and put it back. I couldn\u2019t think what else a person does.',
        gift: ['salve', 1],
      },
    ],
    foes: [
      { k: 'k', x: -19, z: 64, route: [[-19, 64, 3], [2, 58, 3], [-5, 62, 2]] },
      { k: 'd', x: 6.2, z: 34.4 },
      { k: 'd', x: 17.4, z: 33.6 },
      { k: 'h', x: -7.4, z: 3.4 },
      { k: 'h', x: 9.6, z: -8 },
      { k: 'a', x: 1.6, z: -18 },
      { k: 'h', x: -5.6, z: -38 },
      { k: 'o', x: 30, z: -14, route: [[30, -14, 3], [24, -8, 2]] },
    ],
  },
  {
    n: 3,
    land: 'piney',
    name: 'Hester\u2019s Woods',
    sub: 'Mississippi',
    ch: 'Chapter Three, Follow the North Star',
    m: [31, 74],
    now: 'Crowe\u2019s pens are open and the traps are sprung. Men still come through here at night with dogs, because men like that are never only one man.',
    south: at(0, 111, PI),
    north: at(0, -150, 0),
    sure: { t_tree: 1, t_water: 1, knocked: 1, caleb: 'beside', pen_girl: 1, pen_men: 1, desk: 1 },
    stage: 'lodge',
    build: 'dawn',
    mood: 'north',
    papers: () => [
      { id: 'knots', at: { ...p3(R().snare), y: R().snare.y + 0.8 }, label: 'Read the note under the snare' },
      { id: 'blind', at: { x: R().end_w1.x - 0.6, y: R().end_w1.y + 0.6, z: R().end_w1.z + 1.4 }, label: 'Read what is pinned inside the blind', learn: 'hounds' },
      { id: 'string', at: p3(R().lodge.at(-4.2, 1.2, 1.4)), label: 'Look at the string by the hearth', learn: 'quilts' },
    ],
    names: [
      {
        id: 'william',
        k: 'look',
        name: 'William',
        by: 'A tree beside Crowe\u2019s western blind',
        label: 'Look at the back of the tree',
        at: () => ({ x: R().end_w1.x + 2.6, z: R().end_w1.z - 0.6 }),
        b: 'Crowe\u2019s tally says: one, a boy, alone. Would not say where from. Told him I had all night. I did.\n\nRound the back of the tree, low down, where a boy sitting tied would have his hands:\n\nWILLIAM. I AM 14. I DID NOT TELL HIM\n\nIsaiah writes down all of it.',
      },
      {
        id: 'peggy',
        k: 'listen',
        name: 'Peggy Ann',
        by: 'Crowe\u2019s pens',
        who: 'A girl, very fast',
        t: 'Peggy Ann, Peggy Ann, Peggy Ann. If I keep on saying it they can\u2019t give me another one.',
        at: at(13.6, -84),
        b: 'She said it over and over, so as to have it ready.\n\nIsaiah says it back to her, out loud, three times, in the dark, with nobody by. After that it is quiet in there.',
      },
      {
        id: 'three',
        k: 'root',
        name: 'Rose, Jacob and little Ann',
        by: 'The hunting ground',
        at: at(7.5, -117),
        b: 'November the twentieth. A woman with three. Heard the smallest cough.\n\nThere is a bundle under the roots, tied the way a person ties it who has had to run before. A shirt cut down small, then smaller, then smaller again. A name is stitched in each.\n\nROSE\nJACOB\nANN\n\nThere is nothing in the bundle that belonged to her. He goes through it twice.',
      },
    ],
    folk: [
      {
        cast: 'hester',
        who: 'Hester',
        from: 4,
        at: () => {
          const a = R().lodge.at(-2.5, -0.5);
          return { x: a.x, z: a.z, yaw: 1.6 };
        },
        lines: [
          'I went home. Somebody has to be in when they knock.',
          'I\u2019ve cut that string nineteen more times. I\u2019m going to want a longer string.',
          'You look thin. Everybody that comes in at that door looks thin.',
          'There\u2019s a loop set east of the road. Take what\u2019s in it, and set it again after.',
        ],
        moses: 'I tied a knot for Moses. I\u2019ve had the knife in my hand since, and I don\u2019t know whether to cut it.',
        gift: ['bread', 2],
      },
    ],
    foes: [
      { k: 'k', x: -10, z: 92, route: [[-10, 92, 3], [6, 84, 2], [10, 98, 2]] },
      { k: 'h', x: 15.4, z: 21.4 },
      { k: 'h', x: 2.4, z: -9 },
      { k: 'd', x: -22, z: 30 },
      { k: 'o', x: 12, z: -78, route: [[12, -78, 4], [6, -90, 2], [20, -92, 3]] },
      { k: 'a', x: 3, z: -106 },
      { k: 'h', x: -8, z: -126 },
      { k: 'h', x: 5, z: -131 },
    ],
  },
  {
    n: 4,
    land: 'chapel',
    name: 'Ruth Bell\u2019s Church',
    sub: 'Tennessee',
    ch: 'Chapter Four, Sanctuary',
    m: [43, 55],
    now: 'They burned the pulpit and left the walls. There is a lamp in the east window again.',
    south: at(4, 76, PI),
    north: at(-31.5, -45.4, 1.4),
    sure: { lk_bills: 1, lk_cert: 1, lk_roll: 1, lk_county: 1, names: 1 },
    stage: 'wake',
    build: 'rest',
    hour: 'morning',
    mood: 'sanctuary',
    papers: () => {
      const K = R().cellar;
      return [
        { id: 'names', at: p3(R().graves), label: 'Read the boards', learn: 'naming' },
        { id: 'slate', at: p3(R().well), label: 'Look at the letters in the dirt', learn: 'reading' },
        { id: 'freight', at: p3(K.at(-1.7, 2.9, 1.5)), label: 'Look at the bills on the wall', learn: 'still' },
        { id: 'certificate', at: p3(K.at(-2.9, 1.8, 0.9)), label: 'Unfold the certificates', learn: 'graves' },
        { id: 'churchroll', at: p3(K.at(-4.6, -1.4, 1.1)), label: 'Look at the church roll' },
        { id: 'county', at: p3(K.at(-0.9, -2.5, 0.7)), label: 'Open the tin box', learn: 'freeblack' },
      ];
    },
    hops: () => {
      const h = R().hatch,
        l = R().ladder;
      return [
        { id: 'down4', label: 'Climb down to the cellar', at: { x: h.x, z: h.z + 0.9 }, to: { x: R().cellar.x + 1.4, z: R().cellar.z + 0.6, yaw: PI / 2 } },
        { id: 'up4', label: 'Climb the ladder', at: { x: l.x, z: l.z, y: l.y }, to: { x: h.x - 0.6, z: h.z + 2.2, yaw: 0 } },
      ];
    },
    names: [
      {
        id: 'pears',
        k: 'look',
        name: 'Abram Tate',
        by: 'Ruth Bell\u2019s house, behind the flour',
        label: 'Look behind the flour bin',
        at: () => ({ x: R().stores.x, z: R().stores.z + 0.6 }),
        b: 'A letter that came too late, from a sister in Alabama.\n\n\u2026if he should pass by your way he is a tall man and stoops, and he will talk to you about fruit trees until you could scream. His name is ABRAM TATE\u2026\n\nOut in the yard there is a board that says: A MAN. HE SAID HE LIKED PEARS.\n\nIt has been six years. Isaiah goes and finds a nail.',
      },
      {
        id: 'hope',
        k: 'listen',
        name: 'Hope',
        by: 'The boards under the oak',
        who: 'A young woman, whispering',
        t: 'Hope. I called her Hope. I had her two days, and nobody asked me.',
        at: at(-15.2, -15),
        b: 'BETTY AND HER BABY. 1849.\n\nRuth had put down everything she had been told. She had not been told there was more.\n\nThere is room under it for four letters. Whoever cut the board left room.',
      },
      {
        id: 'tobias',
        k: 'root',
        name: 'Milly and Jack Tobias',
        by: 'The creek path',
        calls: true,
        at: at(-19, -47),
        b: 'Tobias walked from Alabama in 1852, and he is in Ruth\u2019s yard. He told her there were two behind him, and that he had only stopped to let them catch up.\n\nThey were four hundred paces behind him. They were here the whole time.\n\nIn a wallet gone soft with wet: a pass, badly forged, for MILLY and for JACK.',
      },
    ],
    folk: [
      {
        cast: 'dinah',
        who: 'Dinah',
        from: 4,
        at: at(3.4, 11.4, -0.5),
        lines: [
          'The walls held. So we\u2019ve a church and no pulpit. Amos says it\u2019s an improvement.',
          'Miss Ruth said keep one lamp in the east window. We keep two.',
          'Four came last night. Four. They\u2019d heard there was somebody here, and there was.',
        ],
        moses: 'I had it in my head he\u2019d come up that lane again. I still look, about dark.',
        gift: ['cloth', 2],
      },
      {
        cast: 'amos',
        who: 'Amos',
        from: 4,
        at: at(-3.2, 12, 0.6),
        lines: [
          'She\u2019s got me on the roof. Ten good toes, and she wants them on a roof.',
          'I found the bell rope. Somebody had cut it. I spliced it. You\u2019d never know, unless you rang it.',
          'You see anybody on the road that\u2019s lost, you tell them it\u2019s the one with the bad shingles.',
        ],
      },
    ],
    foes: [
      { k: 'h', x: -9.4, z: 53 },
      { k: 'h', x: 11.5, z: 44 },
      { k: 'd', x: -5.4, z: 36.4 },
      { k: 'a', x: 7.4, z: 33.4 },
      { k: 'h', x: -10.4, z: -47 },
      { k: 'd', x: -23.6, z: -46.8 },
      { k: 'e', x: 2, z: 48, from: 7 },
    ],
  },
  {
    n: 5,
    land: 'landing',
    name: 'Mercy Landing',
    sub: 'On the river, Tennessee',
    ch: 'Chapter Five, The Auction',
    m: [55, 67],
    now: 'The big house is dark and to let. The dealers have moved their yard two towns down, and the men who watched the street are still paid to watch it.',
    south: at(3, 78, PI),
    north: at(-3.4, -50, 0),
    sure: { armed: 1, pike: 1, passed: 1, lock5: 4, longopen: 1, l_safe: 1, names5: 1, burn5: 1, freed: [1, 2, 3, 4] },
    stage: 'house5',
    build: 'wharf',
    mood: 'dread',
    papers: () => [
      { id: 'bill5', at: p3(R().board5), label: 'Read the bills on the board', learn: 'market' },
      { id: 'policy', at: p3(R().assure), label: 'Look in the window', learn: 'assurance' },
      { id: 'prospectus', at: { ...p3(R().slit), x: R().slit.x - 1.8 }, label: 'Pick up the card on the tray' },
      { id: 'lots', at: { x: R().long.x + 1.4, y: R().long.y + 1.2, z: R().long.z + 10.2 }, label: 'Read the book on the nail' },
    ],
    names: [
      {
        id: 'jubal',
        k: 'look',
        name: 'Jubal Cole',
        by: 'The traders\u2019 yard, in a coat',
        label: 'Look through the coats',
        at: () => ({ x: R().suits.x, z: R().suits.z + 0.9 }),
        b: 'Twenty coats on a rail, all cut the one size. They were put on men for the day and taken off them after.\n\nInside the collar of the fourth there is a scrap of paper on a pin:\n\nWHOEVER HAS THIS ON NEXT\nI WAS JUBAL COLE\nIT IS TIGHT ACROSS THE BACK\nGOOD LUCK',
      },
      {
        id: 'delphine',
        k: 'listen',
        name: 'Delphine Roy',
        by: 'The long room, Number Five',
        who: 'Number Five',
        t: 'Delphine Roy. I had a shop. I had a green door. They turned me, and they wrote down: do not open.',
        at: () => ({ x: R().long.cells[4].x + 0.5, z: R().long.cells[4].z }),
        b: 'The sale book has her as No. 5. Turned. Do not open.\n\nShe was free. She had a shop with a green door, and papers to say so, and the papers were in the stove before she was in the cart.\n\nIsaiah sets down the name, the shop and the color of the door.',
      },
      {
        id: 'cato',
        k: 'root',
        name: 'Silvey, and a man called Dutch',
        by: 'The bank below the town',
        calls: true,
        at: at(14, -46.5),
        b: 'Two people who got as far as the water.\n\nThey had tied themselves together at the wrist with a strip of sacking, so as not to lose each other in the dark. It is still tied. On the inside, in lampblack, where the wet has not got to it:\n\nSILVEY\nDUTCH\n\nIt is a good knot. He leaves it.',
      },
    ],
    folk: [
      {
        cast: 'gabriel',
        who: 'Gabriel',
        from: 5,
        at: at(-1.6, -49, 0.4),
        lines: [
          'There\u2019s always one more boat. I keep thinking the next one will be empty.',
          'They\u2019ve hung a sign on the big house. To let. Nobody\u2019s asked.',
          'I used to hit what I looked at. Now I just count it, and send word.',
          'Under the wharf is the best place in this town. Nobody\u2019s ever thought to charge for it.',
        ],
        moses: 'He and I lay under these boards one whole night, up to the chin. He told me jokes. Terrible ones. I can\u2019t get one of them out of my head.',
        gift: ['shell', 3],
      },
    ],
    foes: [
      { k: 'o', x: 2, z: 46, route: [[2, 46, 3], [-2, 30, 2], [3, 14, 3]] },
      { k: 's', x: -16, z: -2, route: [[-16, -2, 3], [-16, -20, 2]] },
      { k: 's', x: 14, z: 14 },
      { k: 'd', x: -5, z: -34 },
      { k: 'h', x: -14, z: -40 },
      { k: 'a', x: 6, z: -44 },
      { k: 'k', x: -8, z: 60, route: [[-8, 60, 3], [6, 66, 2]] },
      { k: 'e', x: 0, z: 6, from: 7 },
    ],
  },
  {
    n: 6,
    land: 'accord',
    name: 'Good Accord',
    sub: 'The Tennessee hills',
    ch: 'Chapter Six, The Congregation',
    m: [66, 45],
    now: 'They eat at different times now. Some of them cannot stop crying, and none of them are doing it together.',
    south: at(-2.4, 66, PI),
    north: at(8.6, -39, 0),
    sure: { t_shed: 1, heard6: 1, pins: [0, 1, 2], moved6: 1, vd0: 1, vd1: 1, vd2: 1, key6: 1, t_bar: 1, l_graves: 1, deacon: 0 },
    stage: 'night6',
    build: 'shepherd',
    hour: 'morning',
    mood: 'sorrow',
    papers: () => [
      { id: 'waybill6', at: p3(R().freight6), label: 'Read the waybill' },
      { id: 'loaves', at: p3(R().table6), label: 'Read the kitchen slate', learn: 'nashoba' },
      { id: 'sermon6', at: { x: R().church.x + 1.4, y: R().church.y + 1.2, z: R().church.z - 6.6 }, label: 'Read the notes on the pulpit', learn: 'widest' },
      { id: 'covenant', at: { x: R().church.x + 3.7, y: R().church.y + 1.1, z: R().church.z - 7.9 }, label: 'Read the church book', learn: 'onesimus' },
      { id: 'keeper6', at: p3(R().desk6), label: 'Read the keeper\u2019s book' },
    ],
    hops: () => [
      { id: 'down6', label: 'Climb down under the church', at: { x: R().hatch.x, z: R().hatch.z, y: R().hatch.y }, to: { x: 0, z: -112.4, yaw: PI } },
      { id: 'up6', label: 'Climb the ladder', at: { x: 0, z: -110.4, y: 1 }, to: { x: 0, z: -24, yaw: 0 } },
    ],
    names: [
      {
        id: 'orrin',
        k: 'look',
        name: 'Orrin',
        by: 'The long table, at the place they kept empty',
        label: 'Feel under the edge of the table',
        at: () => ({ x: R().table6.x - 0.4, z: R().table6.z - 1.4 }),
        b: 'Moses noticed it. Every place was laid but one.\n\nUnder the edge of the board, where fingers would find it and eyes would not, somebody has cut letters by feel:\n\nORRIN SAID NO\n\nThere are twenty-six names in the covenant, and his is not one of them. The others set a place for him for a year, and could not have told you why.',
      },
      {
        id: 'willa',
        k: 'listen',
        name: 'Willa',
        by: 'The long passage under the church',
        far: true,
        who: 'Somebody young',
        t: 'Is it Tuesday? Willa\u2019s to be fetched on Tuesday. That\u2019s me. I\u2019m Willa.',
        at: at(0, -124.4),
        b: 'She had been told Tuesday, and she had held on to Tuesday, for longer than anybody had kept count of.\n\nIsaiah tells her that it is. It may be. He has lost track himself.',
      },
      {
        id: 'chamber',
        k: 'root',
        name: 'The ones who stood in the wall',
        by: 'The chamber',
        calls: true,
        far: true,
        at: at(0, -158.4),
        b: 'Six places, three a side, built to a person\u2019s height. In every one, about where a shoulder would rest, the brick has been worn to a shine.\n\nWhen it lets go they come up all together, and he has to ask them to go one at a time.\n\nNAN. ELIZA. YOUNG SOL. MARTIN. CLARISSA. BEN, FROM GUINEA.\n\nHe writes until the pencil is done, and finishes with a nail.',
      },
    ],
    folk: [
      {
        cast: 'brother',
        who: 'A man with a spade',
        from: 6,
        at: at(-16.2, -24.4, -2.4),
        lines: [
          'I was a cooper. I believe I was a cooper. My hands know it, and they\u2019re not saying.',
          'We each dug where we thought our own was. It took us two days to say what we were doing.',
          'I had toast by myself this morning. I sat there and had it by myself.',
        ],
        gift: ['yarrow', 2],
      },
      {
        cast: 'sister',
        who: 'A woman, not looking up',
        from: 6,
        at: at(-20.6, -23.8, 2.2),
        lines: [
          'I signed it. Nobody made me. I dig knowing that.',
          'I knew there were people under the floor. We all did. We were so happy.',
          'I don\u2019t want you to say anything kind to me. I\u2019d only write it down.',
        ],
      },
    ],
    foes: [
      { k: 'h', x: 6, z: 55 },
      { k: 'h', x: -11, z: 48 },
      { k: 'd', x: 22, z: 6 },
      { k: 'a', x: 14, z: -34 },
      { k: 'd', x: 2.8, z: -125.6 },
      { k: 'h', x: 0, z: -131 },
      { k: 'h', x: 1, z: -139 },
      { k: 'e', x: 0, z: 40, from: 7 },
    ],
  },
  {
    n: 7,
    land: 'ohio',
    name: 'The Ohio Landing',
    sub: 'Kentucky, and the other side',
    ch: 'Chapter Seven, The Crossing',
    m: [81, 25],
    ways: { north: 'Go down the works road to Harrow Furnace' },
    now: 'Forty-one went over, and the word has gone back down the road. Somebody is waiting at the slip most nights.',
    south: at(2.2, 84, PI),
    north: at(28, 15.2, -PI / 2),
    sure: { key7: 1, box7: 1, books7: 1, refused: 1, load: 2, l_desk: 1 },
    stage: 'wharf7',
    build: 'drowned',
    hour: 'dusk',
    mood: 'north',
    papers: () => [
      { id: 'bill7', at: g3(-9, 18.8, 1.2), label: 'Read the handbill', learn: 'act1850' },
      { id: 'list7', at: p3(R().chest7), label: 'Read Ruth\u2019s list' },
      { id: 'waybill7', at: p3(R().desk7), label: 'Read what is on the desk', learn: 'ironhands' },
    ],
    hops: () => [
      { id: 'over7', label: 'Cross to Ohio', at: { x: SLIP.x, z: SLIP.z - 1.2 }, to: { x: -5, z: -124, yaw: PI } },
      { id: 'back7', label: 'Go back over the river', at: { x: -5, z: -121.4 }, to: { x: SLIP.x, z: SLIP.z + 1.6, yaw: 0 } },
    ],
    names: [
      {
        id: 'fisher',
        k: 'look',
        name: 'Fisher John',
        by: 'The coal boats',
        label: 'Look at the cuts in the gunwale',
        at: () => ({ x: FLATS.x - 7.4, z: FLATS.z - 4.4 }),
        b: 'A row of cuts, in tens. A hundred and four of them. At the end, a fish, and under the fish:\n\nJOHN. OVER AND BACK\n\nKit says there was a man before her, and that he stopped coming, and that nobody ever knew what he was called but Fisher.\n\nA hundred and four times over and back. He got off on the wrong side every time.',
      },
      {
        id: 'quill',
        k: 'listen',
        name: 'Peter Quill',
        by: 'The river bank, below the store',
        who: 'A man, out in the current',
        t: 'Peter Quill. I could see it. I could see the lamp. Would you tell them I could see the lamp?',
        at: at(4.6, -13.6),
        b: 'He was not one of the forty-one. He was from some other year.\n\nIt is seven hundred paces from bank to bank, and he had swum six hundred of them, in March.\n\nIsaiah writes it down as crossed. He does not care who argues.',
      },
      {
        id: 'annis',
        k: 'root',
        name: 'Annis Moore, and hers',
        by: 'The river road',
        calls: true,
        at: at(-27, 14.6),
        b: 'It had come up through a wagon, and lifted it, and shut.\n\nThere is a quilt inside that was somebody\u2019s best, and in the corner of it a whole family in red thread, oldest to youngest, with the dates left open:\n\nANNIS MOORE\nCALEB\nSUKEY\nWASH\nTHE NEW ONE\n\nHe copies it all. He puts down The New One just as she had it.',
      },
    ],
    folk: [
      {
        cast: 'kit',
        who: 'Kit Marrow',
        from: 7,
        at: () => ({ x: SLIP.x - 1.7, z: SLIP.z + 2.6, yaw: 0.6 }),
        lines: [
          'I go at moonset, and I bring back whoever\u2019s standing there. There\u2019s been somebody every night.',
          'I put a line down this morning. The lead came back. It\u2019s only a river.',
          'You want to look at it? The other side? Get in. I don\u2019t charge the smith.',
          'Six miles down that road there\u2019s a chimney, and it never goes out. That\u2019s yours. This is mine.',
        ],
        moses: 'I keep the bank clear, under the sycamore. He can see right across.',
        gift: ['shell', 4],
      },
      {
        cast: 'caleb',
        who: 'Caleb',
        from: 7,
        at: at(-10.4, 22.6, 0.9),
        lines: [
          'Lettie\u2019s over. She waved. Then she went up that hill like she had somewhere to be.',
          'I know how men like Crowe look for people. So I walk the road ahead of them, and I look for Crowe.',
          'Hester handed me that baby to hold. I think about that more than anything else anybody ever did to me.',
        ],
      },
    ],
    foes: [
      { k: 'k', x: 22, z: 13, route: [[22, 13, 3], [4, 14, 2], [14, 13, 2]] },
      { k: 'h', x: 8, z: 48 },
      { k: 'h', x: -6, z: 58 },
      { k: 'd', x: 9, z: -31 },
      { k: 'a', x: 16, z: -29 },
      { k: 'e', x: 11, z: -8 },
      { k: 'h', x: -30, z: 18 },
    ],
  },
  {
    n: 8,
    land: 'harrow',
    name: 'Harrow Furnace',
    sub: 'Kentucky, six miles south of the river',
    ch: 'Chapter Eight, The Foundry',
    m: [93, 36],
    ways: { south: 'Go back up the works road to the Ohio Landing' },
    now: 'Nobody has fed the furnace. It is the first quiet there has been on this hill in twenty-two years, and people keep stopping to listen to it.',
    south: at(2.6, -94.5, 0),
    north: at(0, 93.2, PI),
    sure: { voice8: 1, top8: 1, broke8: 1, bunk8: 1, wax8: 1, print8: 1, key8: 1, open8: 1, met8: 1, plates8: 0, gate8: 1, under8: 0 },
    stage: 'boy8',
    build: 'boy8',
    hour: 'gold',
    mood: 'sorrow',
    papers: () => [
      { id: 'charge8', at: p3(R().scale8), label: 'Read the charge book', learn: 'colliers' },
      { id: 'overwork8', at: p3(R().slate8), label: 'Read the slate', learn: 'overwork' },
      { id: 'whitmore8', at: p3(R().desk8), label: 'Read what he was writing', learn: 'kyiron' },
    ],
    hops: () => [
      { id: 'down8', label: 'Go down under the hill', at: { x: R().drop8.x, z: R().drop8.z }, to: { x: 0, z: 71.4, yaw: 0 } },
      { id: 'up8', label: 'Climb back up to the pay office', at: { x: 0, z: 70.8, y: 1 }, to: { x: R().drop8.x - 0.6, z: R().drop8.z, yaw: -PI / 2 } },
    ],
    names: [
      {
        id: 'thumb',
        k: 'look',
        name: 'Anson Pike',
        by: 'The sand floor of the casting house',
        label: 'Look at the mark in the iron',
        at: () => ({ x: -2.3, z: -13 }),
        b: 'The last iron out of the furnace went cold in the beds, and nobody has broken it up.\n\nIn every tenth bar there is a dent the size of a thumb, pressed in the sand before the iron came. Isaiah goes along on his knees counting them. In one bed, just once, the thumb has turned into letters:\n\nA. PIKE\n\nFor eleven years a piece of him went out of the gate every day, and nobody at the other end ever knew what they were looking at.',
      },
      {
        id: 'harmon',
        k: 'listen',
        name: 'Harmon',
        by: 'The furnace top, by the rail',
        who: 'A man, a long way down',
        t: 'Harmon. It was slick. That\u2019s all it was. It was only slick. Tell my mother I wasn\u2019t pushed and I didn\u2019t jump.',
        at: at(3.4, -27.2),
        b: 'Ambrose remembers him. He was seventeen, and he sang.\n\nThe company put it down as a loss of one, and wrote to Mr. Nance\u2019s estate about the money. They did not stop the blast. You can\u2019t, they said.\n\nIsaiah writes that it was slick, because he was asked to.',
      },
      {
        id: 'colliers8',
        k: 'root',
        name: 'Old Fed, and the boy Christmas',
        by: 'The charcoal pits',
        calls: true,
        at: at(9.2, -72.4),
        b: 'Colliers work in twos: one to sleep, and one to walk the pit and listen for the fire breaking out. It had taken them that way, one lying down and one standing over him.\n\nThere is a stick beside them with a notch for every night the old man let the boy sleep through. The boy never knew it. There are sixty-one.\n\nHe writes them on one line, with nothing in between.',
      },
    ],
    folk: [
      {
        cast: 'ambrose',
        who: 'Ambrose Tull',
        from: 8,
        at: at(-4.8, -8.4, 1.4),
        lines: [
          'Hear that? No. Nor me. I keep holding my breath to hear it better.',
          'I had two hundred and twelve dollars toward her. I\u2019m going to walk down there and not pay it.',
          'Twenty-two years I kept her lit. I thought I\u2019d be sorry.',
        ],
        or: {
          when: () => !road.lands[8]?.flags.hands8,
          lines: [
            'We were on the slip. The ferry was in. And I looked round, and there wasn\u2019t any smoke.',
            'I came back up by myself to hear it. That\u2019s all I wanted. Then I\u2019ll go over.',
            'I had two hundred and twelve dollars toward her. I\u2019m going to walk down there and not pay it.',
          ],
        },
      },
      {
        cast: 'viney',
        who: 'Viney',
        from: 8,
        at: at(-17.6, 6.2, 1.3),
        lines: [
          'Your boy likes his crust cut off. He was ashamed to say it. I knew by what came back on the plate.',
          'I cooked for a hundred and six, and the last two months a hundred of them never lifted a spoon. I cooked it anyway.',
          'Sit down. I know you won\u2019t. I say it to everybody.',
        ],
        gift: ['salve', 1],
      },
      {
        cast: 'dovie',
        who: 'Dovie',
        from: 8,
        at: at(-9.4, 9.8, 2.6),
        lines: [
          'I said good morning to my sister. She said, is it?',
          'We sit them down and tell them what they\u2019re called. Some of them argue.',
          'Eleven don\u2019t know who they were. We\u2019ve said we\u2019ll stay till they do.',
        ],
        or: {
          when: () => !road.lands[8]?.flags.hands8,
          lines: [
            'I got as far as the sycamore. My sister was still up here. So that was that.',
            'I said good morning to her. She said, is it?',
            'We sit them down and tell them what they\u2019re called. Some of them argue.',
          ],
        },
      },
    ],
    foes: [
      { k: 'h', x: 6, z: -66 },
      { k: 'h', x: -8, z: -60 },
      { k: 'a', x: 14, z: -52 },
      { k: 'o', x: -30, z: 18, route: [[-30, 18, 3], [-14, 15, 2]] },
      { k: 'e', x: 6, z: -80 },
      { k: 'd', x: 1.4, z: 80 },
      { k: 'h', x: -1.2, z: 87 },
    ],
  },
  {
    n: 9,
    land: 'deep',
    name: 'The Old Workings',
    sub: 'Kentucky, under the furnace hill',
    ch: 'Chapter Nine, The Last Master',
    m: [94, 50],
    ways: { south: 'Climb back through the brick to Harrow Furnace', north: 'Go on through to the doctor\u2019s rooms' },
    shut: ['Look at where Samuel is standing', 'Keep on, baby. I\u2019m coming right back to you.'],
    now: 'The lamp has stopped going round. There are people sitting up in the beds, asking each other what year it is.',
    south: at(0, 112.6, PI),
    north: at(0.6, -66.4, 0),
    sure: { easter9: 1, pl_sarah: 1, pl_samuel: 1, pl_isaiah: 1, gate9: 1, dark9: 1, phase9: 4, ok9_0: 1, ok9_1: 1, ok9_2: 1 },
    stage: 'heart9',
    build: 'heart9',
    hour: 'night',
    mood: 'sorrow',
    papers: () => {
      const q = R().ward.cells.records;
      return [
        { id: 'isaiah9', at: { x: q.spot.x, y: q.y + 0.9, z: q.spot.z }, label: 'Read the file on top', learn: 'saltpeter' },
        { id: 'family9', at: { x: q.spot.x, y: q.y + 0.9, z: q.spot.z }, label: 'Read the two underneath' },
        { id: 'letter9', at: { x: R().parlor9.papers.x + 0.5, y: R().parlor9.papers.y, z: R().parlor9.papers.z }, label: 'Read the letter on the table', learn: 'freepapers' },
      ];
    },
    names: [
      {
        id: 'nine_barrels',
        k: 'look',
        name: 'Harry, called Barrels',
        by: 'The old workings, at the blind end past the hoist',
        label: 'Look at the scratches on the rock',
        at: at(16.6, 58.9),
        b: 'Somebody has cut it into the face with the corner of a pick, where the lamp would have hung.\n\nHARRY WAS SOLD FOR 9 BARRILS POWDER. HE MADE THE POWDER.\n\nThere are nine little barrels under it, drawn very round and careful, with the hoops on.\n\nIsaiah thinks about the hand that did it. It would have taken a week of dinners.',
      },
      {
        id: 'hoistboy',
        k: 'listen',
        name: 'Little Frank',
        by: 'The hoist, by the bell rope',
        who: 'A boy, very pleased with himself',
        t: 'One bell stop, two bells up, three bells down, and four is me saying good night to my brother. That\u2019s what four is.',
        at: at(3.0, 65.8),
        b: 'Nobody on the shift ever knew what four bells was for. They used to laugh about it.\n\nHe rang the hoist from the time he was eight. His brother worked the top. They were let to see each other on Sundays, but there was the rope, every night, at the end of the shift, and there was no rule about how many times you rang it.\n\nIsaiah rings it. Four.',
      },
      {
        id: 'eleven',
        k: 'root',
        name: 'Ansel, who found it',
        by: 'The big cavern, under the tall stones',
        calls: true,
        at: at(-9.6, -50.6),
        b: 'He was hired out to look for saltpeter and found eleven miles of cave instead. He went in with a lamp in his hat and a ball of twine and came out and drew it, all of it, on the back of a feed sack.\n\nThe man who had hired him had it printed. It says so along the bottom, with that man\u2019s name.\n\nIt was Ansel who heard something breathing, and went back up, and told them not to dig there.',
      },
    ],
    folk: [
      {
        cast: 'hollow_b' as CastName,
        who: 'Easter',
        from: 9,
        at: at(6.4, 30.6, 3.6),
        lines: [
          'I\u2019ve gone round and asked every one of them what they\u2019re called. It takes a while. They like to tell it twice.',
          'I can still feel where it was. Like a tooth that\u2019s been pulled. I keep putting my tongue there.',
          'My girl\u2019s twelve now. She was eleven. I\u2019ve missed a birthday, and I am going to be so angry about it, when I\u2019ve got the time.',
        ],
        gift: ['salve', 1],
      },
      {
        cast: 'viney',
        who: 'Viney',
        from: 9,
        at: at(1.6, -9.6, 2.4),
        lines: [
          'Four chairs. He\u2019d laid it for four. I\u2019ve got eleven sitting down to it in shifts.',
          'That\u2019s good china. I\u2019ve told them to put their elbows on the table.',
          'I came down when the fire went out. I said, somebody\u2019ll want feeding.',
        ],
      },
      {
        cast: 'ashcroft' as CastName,
        who: 'An old man',
        from: 9,
        at: at(0.4, -64.8, 0),
        clip: 'kneel_talk',
        lines: [
          'Is it morning? Somebody ought to have opened the curtains.',
          'I rang. I rang, and nobody came.',
          'There was a boy who made hinges. He was worth\u2026 I had it written down, what he was worth.',
        ],
      },
    ],
    foes: [
      { k: 'h', x: -5, z: 80 },
      { k: 'h', x: 5, z: 63 },
      { k: 'a', x: -12, z: 78.2 },
      { k: 'o', x: 0, z: 54, route: [[0, 54, 4], [2.6, 66, 3]] },
      { k: 'e', x: 8, z: -54 },
      { k: 'd', x: -10, z: -64 },
      { k: 'h', x: 11, z: -60 },
    ],
  },
  {
    n: 10,
    land: 'below',
    name: 'The Hole in the Hill',
    sub: 'Kentucky, under the furnace, and the bank below it',
    ch: 'Chapter Ten, Unbound',
    m: [89, 23],
    ways: { south: 'Climb back up to the old workings', north: 'Go over with Kit, to Daybreak' },
    now: 'The works are gone and there is a pond coming where they stood. What is left is brick, and the river, and it is quiet all the way down.',
    south: at(0, 107, PI),
    north: at(-4, -38, 0),
    sure: { wv10: 4, j_spirits: 1, j_iron: 1, j_salt: 1, dosed10: 1, loose10: 1, st10: 4, turn10: 5, t_culvert: 1 },
    stage: 'river10',
    build: 'run10',
    hour: 'dusk',
    mood: 'sorrow',
    papers: () => [{ id: 'desk10', at: p3(R().desk10), label: 'Read what is on the desk', learn: 'healers' }],
    names: [
      {
        id: 'hetty10',
        k: 'look',
        name: 'Hetty Bright',
        by: 'The glass ward, on the inside of the glass',
        label: 'Look at the marks on the glass',
        at: at(-5.2, 74.5),
        b: 'It has been done with a ring, or a tooth. It is on the inside.\n\nHETTY BRIGHT. I AM STILL IN HERE. I AM DOING MY TIMES TABLE.\n\nShe got as far as seven nines. She has put sixty-three. It is right.\n\nIsaiah reads it through twice, and then he says it out loud, because it seems to him that somebody should tell her.',
      },
      {
        id: 'marcus10',
        k: 'listen',
        name: 'Marcus, at the wheel',
        by: 'The wheel house, by the winch',
        who: 'A man, out of breath',
        t: 'I count it five to lift her. Going down I count it slow, and if there\u2019s somebody in the water, I lose count.',
        at: at(6.6, 34.4),
        b: 'He worked the grate for three years. What they were done with went out under it into the river, at night, and he was the one who had to turn the wheel.\n\nSometimes it took him a long time to get it down again. He told them it stuck.\n\nThere is a woman in Ripley who came up on the Ohio side one March, half drowned, and never knew why the thing had stayed open.',
      },
      {
        id: 'rosetta10',
        k: 'root',
        name: 'Rosetta',
        by: 'The vault, against the east wall',
        calls: true,
        at: at(8.2, 17.0),
        b: 'The last of it let go of her when the rest did, but nobody had come to say so.\n\nShe asks who won. Isaiah thinks about it. He says he did not know it was that sort of thing.\n\n\u201cIt was,\u201d says Rosetta. \u201cI want it down that we did.\u201d',
      },
    ],
    folk: [
      {
        cast: 'ruth',
        who: 'Ruth Bell',
        from: 10,
        at: at(-1.6, -31.4, 0.2),
        clip: 'hold_k',
        lines: ['You\u2019re meant to be in Canada.', 'I come down here to count. It\u2019s a good place for it. Nobody shouts.', 'There were eleven of these. I\u2019ve got a list, and I\u2019ve got Solomon, and I\u2019ve got a great deal of ammunition.'],
        gift: ['shell', 5],
      },
      {
        cast: 'kit',
        who: 'Kit Marrow',
        from: 10,
        at: at(-4.4, -40.6, 0.2),
        lines: ['She\u2019s a good boat. She doesn\u2019t mind which way she\u2019s pointed.', 'I\u2019ve been over eleven times this month, and I never once went over to stay. I like it in the middle.'],
      },
    ],
    foes: [
      { k: 'h', x: 4.6, z: 97 },
      { k: 'h', x: 0, z: 66 },
      { k: 'a', x: -7.6, z: 42 },
      { k: 'h', x: 4.4, z: 11 },
      { k: 'o', x: 7, z: -26, route: [[7, -26, 4], [2, -30, 3]] },
    ],
  },
  {
    n: 11,
    land: 'daybreak',
    name: 'Daybreak',
    sub: 'Canada West',
    ch: 'Epilogue, A Name of His Own',
    m: [58, 4],
    ways: { south: 'Go back over the river' },
    shut: ['Look up the road', 'That goes on to the lake. It\u2019ll be there tomorrow.'],
    now: 'Nobody is looking for him here. There is work on the bench and his name is over the door.',
    south: at(-46, 5.4, 1.5),
    north: at(48, 1.6, -1.5),
    sure: { sh11: 3, sarah11: 1, board11: 1, paint11: 1, sg11: 4, hung11: 1, rang11: 1 },
    stage: 'town11',
    build: 'town11',
    hour: 'gold',
    mood: 'sanctuary',
    papers: () => [
      { id: 'ruth11', at: p3(R().bench11), label: 'Read Ruth\u2019s letter', learn: 'shadd' },
      { id: 'copy11', at: { x: R().desk11.x, y: R().desk11.top, z: R().desk11.z - 0.7 }, label: 'Read his copybook', learn: 'newnames' },
    ],
    names: [
      {
        id: 'jubal11',
        k: 'look',
        name: 'Jubal Cole, again',
        by: 'The mill, chalked on a stack of planks',
        label: 'Look at the chalk on the planks',
        at: at(-41.2, 41.4),
        b: 'It is only a tally, for the sawn boards, and who has had them.\n\nTULLY 14. SCHOOL 30. IDA M. 1 DOOR.\nJ. COLE 6, FOR A COAT CUPBOARD.\n\nIsaiah stands there with his hand flat on the wood. He is thinking about a coat on a rail in Mercy Landing, tight across the back, with a scrap of paper pinned inside the collar.\n\nGabriel says yes, he knows him. Big fellow. Particular about his clothes.',
      },
      {
        id: 'esther11',
        k: 'look',
        name: 'Esther, wholly unaltered',
        by: 'The school, in the register',
        label: 'Look in the school register',
        at: at(8.6, -49.0),
        b: 'Fifty-three children, and at the back, in the same good hand, the evening class.\n\nESTHER, no other name, about 41. Has her letters. Reads very fast and argues.\n\nThere was an Esther in the doctor\u2019s ledger. Six weeks under treatment and wholly unaltered, and then one night she had not been there.\n\nMiss Shaw says she never mentions it. She did say once that some people tried to change her mind about something, and she had found it was no trouble to keep it.',
      },
      {
        id: 'sam11',
        k: 'look',
        name: 'Samuel Freeman, his mark',
        by: 'The shop, low down on the door post',
        label: 'Look at the door post',
        at: at(-1.0, -0.7),
        b: 'Five lines, cut with a nail, one above another, and a date by each of them.\n\nThe first is from November. The last is from Sunday. There is an inch and a quarter between them.\n\nThe bottom one says NO. 31, very small, and it has been crossed out, and over it, going the right way round, it says SAMUEL.',
      },
    ],
    folk: [
      {
        cast: 'sarah',
        who: 'Sarah',
        from: 11,
        at: () => ({ ...R().h11_own.at(-0.6, 5.6), yaw: 0.2 }),
        lines: ['You went back down there. I can smell it on your coat. Did you find who you were looking for?', 'I\u2019ve had nine through this morning, and one of them was a goat.', 'Come in when it gets dark. Or don\u2019t. I just like saying it.'],
        gift: ['salve', 1],
      },
      {
        cast: 'samuel',
        who: 'Samuel',
        from: 11,
        at: at(1.6, 1.4, 0.2),
        clip: 'stand_k',
        lines: ['I did the S. Look. It\u2019s going the right way.', 'Did you see Miss Ruth? Did she say how many?', 'I made a hook! It\u2019s got a bend in it that isn\u2019t meant to be there. You can have it.'],
      },
      { cast: 'hiram', who: 'Hiram Tully', from: 11, at: at(21, 1.6, -1.4), lines: ['Morning, Mr. Freeman. That share\u2019s cutting like a boat.', 'I read your sign to my wife. I did it twice. I can\u2019t read, but I know what it says.'] },
      { cast: 'amelia', who: 'Miss Shaw', from: 11, at: at(8.7, -36.4, 0.2), lines: ['Your boy has corrected my arithmetic. He was very kind about it.', 'The evening class is Tuesdays. I only mention it.'] },
      { cast: 'ida', who: 'Ida', from: 11, at: () => ({ ...R().h11_ida.at(1.4, 6.6), yaw: 0.4 }), lines: ['The corn\u2019s this high. I go out and look at it. I\u2019ve told it to hurry.', 'I\u2019ve left the door off the latch since April.'] },
      { cast: 'june', who: 'June', from: 11, at: () => ({ ...R().h11_ruby.at(6.2, 1.6), yaw: 0.8 }), clip: 'stand_k', lines: ['Theo knows seven songs now. I taught him three. So really they\u2019re mine.', 'You can sit down if you want. It\u2019s allowed.'] },
      { cast: 'gabriel', who: 'Gabriel', from: 11, at: at(-37.8, 41.4, 2.7), lines: ['I put a gate up for somebody Friday and he asked me which side the lock goes. I said, it doesn\u2019t.', 'That cherry came up well.'] },
    ],
    foes: [],
  },
];
export const place = (n: number) => PLACES[n - 1];
export const NAMES = PLACES.flatMap((p) => p.names);
/** there is nothing after the last of it but the road */
export const NEXT = null as null | { name: string; sub: string; ch: string; m: [number, number] };
void FERRY;

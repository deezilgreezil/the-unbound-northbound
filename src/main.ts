import { FINS } from './actors/finish';
import { soak } from './actors/drawn';
import * as T from 'three';
import { G, newStats, runLater } from './game/ctx';
import { Stage, TIERS } from './render/stage';
import { loadAtlas, loadMaterials, shared } from './render/materials';
import { assets } from './core/assets';
import { World } from './world/world';
import { Widow, loadWidow } from './actors/widow';
import { Character, loadCastThree } from './actors/character';
import { Npc } from './actors/npc';
import { standOn } from './world/lands';
import { buildLayout } from './world/layout';
import { shelter } from './world/shelter';
import { loadCast } from './actors/character';
import { Player } from './actors/player';
import { CameraRig } from './actors/camera';
import { Input } from './input/input';
import { TouchLayer } from './input/touch';
import { sound } from './audio/audio';
import { Inventory } from './game/inventory';
import { Pursuit } from './game/pursuit';
import { Sense } from './game/sense';
import { Interacts } from './game/interact';
import { Stones } from './game/stones';
import { Air } from './render/air';
import { CineRunner } from './game/cinematic';
import { chapterEight, chapterFive, chapterFour, chapterNine, chapterSeven, chapterSix, chapterTen, epilogue, chapterThree, chapterTwo, load, makeChapters, newGame, resume, toOne, travel } from './game/chapters';
import * as roadlib from './game/road';
import { Ui } from './ui/ui';
import { Icons } from './ui/icons';
import { Wheel } from './ui/wheel';
import { titleSet, titleTick } from './game/scenes';
import { bus } from './core/events';
import { isTouch, settings } from './core/settings';
import { damp } from './core/math';
import { debugText } from './core/debug';
const $ = (id: string) => document.getElementById(id)!;
const boot = $('boot'),
  msg = $('bootmsg');
const canvas = $('view') as HTMLCanvasElement;
Object.assign(G, {
  mode: 'boot',
  time: 0,
  dt: 0,
  slow: 1,
  slowT: 0,
  hitstop: 0,
  mercy: 1,
  debug: false,
  enemies: [],
  npcs: [],
  boss: null,
  stats: newStats(),
});
const breathe = () =>
  new Promise<void>((r) => {
    let d = false;
    const f = () => {
      if (!d) {
        d = true;
        r();
      }
    };
    requestAnimationFrame(() => setTimeout(f, 0));
    setTimeout(f, 60);
  });
async function start() {
  const bar = boot.querySelector('.p i') as HTMLElement;
  const st = (G.stage = new Stage(canvas));
  G.scene = st.scene;
  const q = TIERS[st.tier];
  assets.lean = st.tier === 'low' ? 2 : isTouch ? 1 : 0;
  assets.aniso = Math.min(4, st.r.capabilities.getMaxAnisotropy());
  let want = 74;
  assets.onProgress = () => {
    want = Math.max(want, assets.total);
    bar.style.width = Math.min(92, (assets.done / want) * 92) + '%';
  };
  G.input = new Input(canvas);
  G.ui = new Ui();
  G.touch = new TouchLayer(G.input, $('ui'));
  $('ui').insertBefore(G.touch.root, G.ui.hud.nextSibling);
  G.wheel = new Wheel($('ui'));
  const [mats, props, tools, guns, works, ct, cm] = await Promise.all([
    loadMaterials(q.normals),
    loadAtlas('props'),
    loadAtlas('tools'),
    loadAtlas('guns'),
    loadAtlas('works'),
    assets.loadTex('world/cards.webp', true, false, true),
    assets.json('world/cards.json'),
    loadCast(),
    sound.load(),
  ]);
  msg.textContent = 'Raising the quarters';
  await breathe();
  const W = (G.world = new World(st.scene, mats, { props, tools, guns, works }, st.fx, st.rain, q.lights));
  buildLayout(W);
  shelter(W, 'ashcroft');
  W.cards = { tex: ct, map: cm };
  W.dens = q.dens;
  bar.style.width = '95%';
  await breathe();
  msg.textContent = 'Growing the wood';
  W.view = q.view;
  W.finish(W.cards, W.dens);
  bar.style.width = '98%';
  await breathe();
  G.inv = new Inventory();
  G.pursuit = new Pursuit();
  G.cam = new CameraRig();
  G.player = new Player();
  G.use = new Interacts();
  G.stones = new Stones();
  G.air = new Air(G.stage.tier);
  G.sense = new Sense();
  G.cine = new CineRunner();
  makeChapters();
  G.ui.icons = new Icons();
  G.ui.icons.all();
  sound.occl = (x, y, z) => !W.col.clear(st.cam.position.x, st.cam.position.y, st.cam.position.z, x, y, z, 'sight');
  st.fx.gore = settings.gore;
  bus.on('settings', () => {
    st.fx.gore = settings.gore;
  });
  msg.textContent = 'Waiting on the rain';
  toTitle();
  st.r.compile(st.scene, st.cam);
  await breathe();
  bar.style.width = '100%';
  boot.classList.add('out');
  setTimeout(() => boot.remove(), 900);
  bus.emit('fade', { to: 1, d: 1.5 });
  (window as any).ready = true;
  last = performance.now();
  requestAnimationFrame(loop);
}
function toTitle() {
  toOne();
  G.ch.stage = 'open';
  titleSet();
  G.stage.sky.u.clear.value = 0.25;
  G.ui.title();
  sound.stopLoops();
  sound.music('title');
  titleT = 0;
  bus.emit('sub', null);
  bus.emit('objective', '');
  G.stage.rain.u.amount.value = 1;
}
let titleT = 0,
  last = 0,
  skipT = 0,
  scene: any = null;
bus.on('quit', () => {
  bus.emit('fade', { to: 0, d: 0 });
  toTitle();
  bus.emit('fade', { to: 1, d: 1.2 });
});
for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => sound.unlock(), { passive: true });
/** one fixed-ish simulation step; also what the automated tests drive */
export function step(dt: number) {
  G.time += dt;
  G.dt = dt;
  runLater();
  G.input.poll(dt);
  const I = G.input;
  G.wheel?.update();
  if (G.mode === 'play') {
    if (I.hit.has('pause')) {
      G.ui.pause();
      return;
    }
    if (I.hit.has('inventory')) {
      G.ui.satchel();
      return;
    }
    if (I.hit.has('journal')) {
      G.ui.journal();
      return;
    }
    if (I.hit.has('map')) {
      G.ui.map();
      return;
    }
  } else if (G.ui.open) {
    G.ui.nav(dt);
  }
  if (G.mode === 'cine') {
    const h =
      I.down.has('interact') || I.down.has('dodge') || I.down.has('pause') || I.down.has('ok');
    // (the press that began the scene is not a wish to miss it)
    if (G.cine.gen !== scene) ((scene = G.cine.gen), (skipT = -99));
    skipT = h ? (skipT < -1 ? -99 : skipT + dt) : 0;
    if (skipT > 0.9) {
      skipT = 0;
      G.cine.skip();
    }
  }
  const run = G.mode === 'play' || G.mode === 'cine' || G.mode === 'dead';
  let s = dt;
  if (G.hitstop > 0) {
    G.hitstop -= dt;
    s = dt * 0.05;
  } else if (G.slowT > 0) {
    G.slowT -= dt;
    s = dt * G.slow;
  }
  if (run) {
    G.player.ch.g.visible = !G.cine.out.includes(G.player.ch.g);
    if (G.mode === 'cine') G.cine.update(s);
    if (G.mode === 'play') {
      G.pursuit.visibility();
      G.use.update(s);
    }
    G.player.update(s);
    for (const e of G.enemies) e.update(s);
    G.boss?.update(s);
    for (const n of G.npcs) n.update(s);
    G.pursuit.update(s);
    G.ch.update(s);
    G.sense.update(s);
    G.stones.update(s);
    G.stats.time += G.mode === 'play' ? dt : 0;
    G.touch.show(I.device === 'touch' && G.mode === 'play' && !G.ui.open);
    I.ui = G.mode !== 'play';
  } else if (G.mode === 'end') G.ch.update(dt);
  shared.player.value.copy(G.player.pos);
  if (G.mode === 'title') {
    titleT += dt;
    titleTick(dt);
    const a = Math.sin(titleT * 0.09);
    const c = G.stage.cam,
      y = G.world.floorAt(-14, 112),
      q = [-12.2, 1.45, 114.5, -15.4, 1.36, 114.45, 45];
    c.position.set(q[0] + a * 0.16, y + q[1], q[2] - a * 0.1);
    c.lookAt(q[3], y + q[4], q[5]);
    c.fov = q[6];
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  } else if (run) G.cam.update(dt);
  G.ui.update(dt);
}
const fr = new T.Frustum(),
  fm = new T.Matrix4(),
  sp = new T.Sphere();
/** skinned figures are culled by hand: a generous sphere, kept while close so their shadows stay */
function cull(c: T.PerspectiveCamera) {
  fr.setFromProjectionMatrix(fm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  const f = (g: T.Object3D, r: number) => {
    sp.center.copy(g.position);
    sp.center.y += 1;
    sp.radius = r;
    const d = sp.center.distanceTo(c.position);
    return d < 60 && (d < 4 || fr.intersectsSphere(sp));
  };
  const far = (ch: Character) => {
    const d = ch.g.position.distanceTo(c.position) * (c.fov / 60);
    ch.detail(d < 3.4 ? 0 : d < 9.5 ? 1 : 2);
  };
  for (const e of G.enemies) {
    e.ch.g.visible = f((e.pos as any) && e.ch.g, 1.6);
    // nobody is ever seen from inside
    if (G.mode === 'play' && !G.cam.first && e.alive && Math.hypot(e.pos.x - c.position.x, e.pos.z - c.position.z) < 0.42 && Math.abs(c.position.y - e.pos.y - 0.9) < 0.95 && !(G.player as any).fin) e.ch.g.visible = false;
    far(e.ch);
  }
  for (const n of G.npcs) far(n.ch);
  far(G.player.ch);
  for (const n of G.npcs) if (!n.hidden) n.ch.g.visible = !G.cine.out.includes(n.ch.g) && f(n.ch.g, 1.5);
}
export function draw(dt: number) {
  const S = G.stage,
    c = S.cam;
  G.world.update(G.mode === 'pause' ? 0 : dt, G.player.pos.x, G.player.pos.z, c.position);
  cull(c);
  const g = S.post.grade.uniforms;
  g.hurt.value = damp(g.hurt.value, G.mode === 'title' ? 0 : G.player.hurtK, 8, dt);
  g.hunted.value = damp(g.hunted.value, G.pursuit.level >= 5 ? 1 : G.pursuit.level >= 3 ? 0.4 : 0, 1.5, dt);
  g.aim.value = G.cam.aimK;
  g.desat.value = damp(g.desat.value, G.mode === 'dead' ? 0.1 : 0.88, 2, dt);
  const f = G.mode === 'cine' && G.cam.cine ? G.cam.cine.l : G.mode === 'title' ? new T.Vector3(-14.5, 0, 113) : G.player.pos;
  if (G.mode !== 'title' && G.mode !== 'boot') G.air.update(G.mode === 'pause' ? 0 : Math.min(dt, 0.05), c.position);
  S.frame(G.mode === 'pause' ? 0.0001 : dt, f);
  g.exposure.value *= G.mode === 'play' ? G.air.eyes : 1;
  G.air.paint(G.mode === 'pause' ? 0 : dt);
  S.render();
  const fw = new T.Vector3();
  c.getWorldDirection(fw);
  sound.update(c.position, fw.x, fw.z);
  sound.score?.update(dt);
  if (G.debug) G.ui.el.dbg.textContent = debugText();
}
let acc = 0;
function loop(t: number) {
  requestAnimationFrame(loop);
  const ms = Math.min(250, t - last);
  last = t;
  if (document.hidden || G.stage.lost) return;
  if ((window as any).__manual) return;
  G.stage.govern(ms);
  acc = Math.min(acc + ms / 1000, 0.1);
  const n = Math.max(1, Math.min(4, Math.round(acc / (1 / 60))));
  const d = acc / n;
  for (let i = 0; i < n; i++) step(d);
  acc = 0;
  draw(ms / 1000);
}
addEventListener('keydown', (e) => {
  if (e.code === 'F3' || e.code === 'Backquote') {
    G.debug = !G.debug;
    G.ui.el.dbg.style.display = G.debug ? 'block' : 'none';
    e.preventDefault();
  }
});
if (/[?&]debug/.test(location.search)) {
  G.debug = true;
  setTimeout(() => (G.ui.el.dbg.style.display = 'block'), 500);
}
(window as any).game = { FINS, soak, roadlib, travel, resume, chapterEight, chapterTen, epilogue, chapterFive, chapterFour, chapterNine, chapterSeven, chapterSix, chapterThree, chapterTwo, load, newGame, standOn, Widow, loadWidow, loadCastThree, Character, Npc, G, step, draw, settings, sound, T };
start().catch((e) => {
  console.error(e);
  msg.textContent =
    'The download was interrupted. ' +
    (assets.failed[0] ? 'Missing: ' + assets.failed[0].split('/').pop() : String(e?.message || e).slice(0, 140));
  const b = document.createElement('button');
  b.textContent = 'Try again';
  b.onclick = () => location.reload();
  boot.append(b);
});

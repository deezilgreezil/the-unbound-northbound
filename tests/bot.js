// Runs inside the page. Plays the chapter through the same Input object a person uses: stick, look and buttons only.
window.bot = (() => {
  const { G } = game;
  const wrap = (a) => {
    a = (a + Math.PI) % (Math.PI * 2);
    return a < 0 ? a + Math.PI : a - Math.PI;
  };
  const log = [];
  const DT = 1 / 30;
  let t = 0;
  const stat = { grabs: 0, dodges: 0 };
  const say = (m) => log.push(`${t.toFixed(0)}s ${m}`);
  let tick = 0,
    guardFor = 0;
  const press = (...a) => a;
  const send = (o) => {
    if (window.bot?.halt && t > window.bot.halt) throw new Error('halt');
    G.input.script = { mx: 0, my: 0, lx: 0, ly: 0, down: [], ...o };
    game.step(DT);
    t += DT;
    tick++;
  };
  const lookAt = (x, y, z, k = 0.35) => {
    const c = G.cam.pos,
      d = Math.hypot(x - c.x, z - c.z);
    const yaw = Math.atan2(x - c.x, z - c.z),
      pitch = Math.atan2(y - c.y, d);
    return { lx: -wrap(yaw - G.cam.yaw) * k, ly: -(pitch - G.cam.pitch) * k };
  };
  const foes = () => {
    const L = G.enemies.filter((e) => e.alive && !e.hiddenFoe && e.act !== 'taken');
    if (G.boss?.active && G.boss.alive) L.push(G.boss);
    return L.map((e) => ({ e, d: Math.hypot(e.pos.x - G.player.pos.x, e.pos.z - G.player.pos.z) })).sort((a, b) => a.d - b.d);
  };
  const alt = () => tick % 4 < 2; // press and release, like a thumb
  function fight(adds) {
    const p = G.player;
    if (p.act === 'grab') {
      send({ down: alt() ? ['interact'] : [] });
      return true;
    }
    const L = foes()
      .filter((f) => !adds || !f.e.isBoss)
      .filter(
        (f) =>
          // not through a shut door: a blow does not go through it either
          (f.d < 2.4 && G.world.col.clear(G.player.pos.x, G.player.pos.y + 1.1, G.player.pos.z, f.e.pos.x, f.e.pos.y + 1.1, f.e.pos.z, 'solid')) ||
          (f.d >= 2.4 && !bot.los) ||
          G.world.col.clear(G.player.pos.x, G.player.pos.y + 1.5, G.player.pos.z, f.e.pos.x, f.e.pos.y + 1.3, f.e.pos.z, 'sight'),
      )
      .filter((f) => ['engaged', 'hunting'].includes(f.e.alert) || f.e.isBoss || f.d < 2.4);
    if (!L.length) return false;
    const { e, d } = L[0];
    if (d > (e.name === 'Overseer' ? 21 : 16) && !e.isBoss) return false;
    const c = e.chest(new game.T.Vector3());
    const a = lookAt(c.x, c.y, c.z, 0.5);
    const soon = L.map((f) => f.e).find((f) => f.tellT > 0 && f.tellT < 0.2);
    if (guardFor > 0) {
      guardFor--;
      send({ ...a, down: ['aim'] });
      return true;
    }
    if (soon && tick % 5 === 0 && Math.random() < (bot.skill ?? 0.6)) {
      if (!soon.tellRed && p.weapon.kind === 'melee' && Math.random() < 0.6) {
        stat.guards = (stat.guards || 0) + 1;
        guardFor = 7;
        send({ ...a, down: ['aim'] });
      } else if (p.stam > 20) {
        stat.dodges++;
        send({ ...a, mx: Math.random() < 0.5 ? 1 : -1, my: -0.3, down: ['dodge'] });
      } else send(a);
      return true;
    }
    if (p.hp < 45 && (G.inv.has('salve') || (p.bleeding && G.inv.has('cloth')) || G.inv.has('bread')) && d > 4 && !p.over) {
      send({ ...a, my: -1, down: alt() ? ['heal'] : [] });
      return true;
    }
    const melee = d < 2.6 || !gunReady();
    if (melee) {
      if (G.player.weapon.kind === 'gun' && d < 2.4 && tick % 12 === 0) G.player.cycle;
      const far = d > 1.7;
      send({
        ...a,
        my: far ? 1 : 0,
        down: !far && alt() ? [e.kneeling ? 'heavy' : tick % 40 < 8 ? 'heavy' : 'melee'] : far && d > 4 ? ['sprint'] : [],
      });
      return true;
    }
    return shoot(e, d);
  }
  function shoot(e, d) {
    const c = e.chest(new game.T.Vector3());
    const a = lookAt(c.x, c.y, c.z, 0.5);
    const err = Math.hypot(a.lx, a.ly);
    const dry =
      G.player.weapon.kind === 'gun' &&
      G.player.mag() === 0 &&
      !G.inv.count(G.player.weapon.id === 'revolver' ? 'ball' : 'shell');
    if (G.player.weapon.kind !== 'gun' || dry) {
      const s = G.inv.s.quick.findIndex(
        (q) =>
          (q === 'revolver' || q === 'shotgun') && (G.inv.s.mags[q] > 0 || G.inv.count(q === 'revolver' ? 'ball' : 'shell') > 0),
      );
      send({ ...a, down: alt() ? ['slot' + (s + 1)] : [] });
      return true;
    }
    if (G.player.mag() === 0) {
      send({ ...a, my: -0.6, down: alt() ? ['reload'] : [] });
      return true;
    }
    send({ ...a, down: err < 0.02 && d < 20 && alt() ? ['aim', 'fire'] : ['aim'] });
    return true;
  }
  const gunReady = () =>
    ['revolver', 'shotgun'].some(
      (q) => G.inv.has(q) && (G.inv.s.mags[q] > 0 || G.inv.count(q === 'revolver' ? 'ball' : 'shell') > 0),
    );
  function menus() {
    if (G.mode === 'dead' || !G.player.alive) {
      say('DIED at ' + G.ch.stage + ' ' + G.player.pos.x.toFixed(0) + ',' + G.player.pos.z.toFixed(0));
      bot.deaths++;
      G.ui.close();
      G.ch.retry();
      if (G.mode !== 'cine') G.mode = 'play';
      bot.reloaded = true;
      return true;
    }
    if (G.mode === 'pause' || G.ui.open) {
      if (G.ui.open === 'choice') {
        const b = [...document.querySelectorAll('.choicep button')][bot.choice ?? 0];
        say('choice: ' + b.querySelector('b').textContent);
        b.click();
        return true;
      }
      send({ down: [] });
      send({ down: ['back'] });
      return true;
    }
    if (G.mode === 'cine') {
      send({});
      return true;
    }
    return false;
  }
  /** walk there with stick and camera, fighting what gets in the way */
  function go(x, z, o = {}) {
    const lim = t + (o.limit || 90);
    let path = null,
      pt = 0,
      last = [0, 0, t];
    while (t < lim) {
      if (G.boss?.active && G.boss.alive && !o.boss) return false;
      if (menus()) continue;
      if (bot.reloaded) return false;
      const p = G.player;
      if (o.hold?.()) {
        send({});
        last = [p.pos.x, p.pos.z, t];
        continue;
      }
      const d = Math.hypot(x - p.pos.x, z - p.pos.z);
      if (d < (o.r ?? 0.7)) return true;
      if (!o.blind && fight()) {
        path = null;
        continue;
      }
      if (!path || t > pt) {
        path = G.world.nav.path(p.pos.x, p.pos.z, x, z, 20000);
        pt = t + 1.5;
        if (!path) {
          say(`no path to ${x},${z}`);
          return false;
        }
      }
      while (path.length > 1 && Math.hypot(path[0][0] - p.pos.x, path[0][1] - p.pos.z) < 0.6) path.shift();
      const n = path[0];
      const yaw = Math.atan2(n[0] - p.pos.x, n[1] - p.pos.z);
      const e = wrap(yaw - G.cam.yaw);
      if (Math.hypot(p.pos.x - last[0], p.pos.z - last[1]) > 0.5) last = [p.pos.x, p.pos.z, t];
      else if (t - last[2] > 6) {
        say(`STUCK near ${p.pos.x.toFixed(1)},${p.pos.z.toFixed(1)} act ${p.act} to ${x},${z}`);
        bot.stuck++;
        return false;
      }
      const c = Math.cos(e),
        s = Math.sin(e);
      send({
        lx: -e * 0.25,
        ly: (G.cam.pitch + 0.08) * 0.2,
        mx: -s,
        my: c,
        down: o.sneak ? [] : p.stam > 25 && o.run !== false ? ['sprint'] : [],
      });
    }
    say(`timeout to ${x},${z} at ${G.player.pos.x.toFixed(1)},${G.player.pos.z.toFixed(1)}`);
    return false;
  }
  /** a spot to stand that can actually see the thing */
  function stand(q) {
    const W = G.world;
    let b = [q.x, q.z],
      bs = 1e9;
    for (let r = 0.5; r <= q.r * 0.85; r += 0.25)
      for (let k = 0; k < 16; k++) {
        const x = q.x + Math.sin(k * 0.3927) * r,
          z = q.z + Math.cos(k * 0.3927) * r;
        if (!W.nav.ok(x, z) || !W.col.clear(x, W.floorAt(x, z) + 1.5, z, q.x, q.y + 0.25, q.z, 'sight')) continue;
        const s = r + Math.hypot(x - G.player.pos.x, z - G.player.pos.z) * 0.02;
        if (s < bs) {
          bs = s;
          b = [x, z];
        }
      }
    return b;
  }
  function use(id, o = {}) {
    const u = () => G.use.list.find((q) => q.id === id);
    let q = u();
    if (!q) {
      if (!o.opt) say('missing ' + id);
      return false;
    }
    const c = stand(q);
    if (!go(c[0], c[1], { r: id.startsWith('d_') || id === 'smoke' || id === 'gindoor' ? 0.95 : 0.45, ...o })) {
      if (Math.hypot(q.x - G.player.pos.x, q.z - G.player.pos.z) > q.r) return false;
    }
    for (let i = 0; i < 90; i++) {
      if (menus()) return true;
      if (fight()) continue;
      q = u();
      if (!q) return true;
      const a = lookAt(q.x, q.y, q.z, 0.4);
      const want = G.use.cur?.id === id;
      send({ ...a, my: !want && i > 25 && i % 20 < 6 ? 0.5 : 0, down: want && alt() ? ['interact'] : [] });
      if (want && G.input.hit.has('interact')) {
        if (G.ui.open === 'barter') return true;
        for (let k = 0; k < 8; k++) if (!menus()) send({});
        return true;
      }
    }
    if (!o.opt)
      say(
        'could not use ' +
          id +
          ' cur ' +
          G.use.cur?.id +
          ' ' +
          [
            G.mode,
            G.player.act,
            Math.hypot(q.x - G.player.pos.x, q.z - G.player.pos.z).toFixed(2),
            G.player.pos.y.toFixed(2),
            G.enemies
              .filter((e) => e.alive && e.alert === 'engaged')
              .map((e) => e.id + '@' + e.pos.x.toFixed(1) + ',' + e.pos.z.toFixed(1)),
          ].join(),
      );
    return false;
  }
  const wait = (s) => {
    const e = t + s;
    while (t < e) if (!menus() && !fight()) send({});
  };
  const until = (f, s, idle) => {
    const e = t + s;
    while (t < e) {
      if (f()) return true;
      if (menus()) continue;
      if (bot.reloaded) return false;
      const q = t;
      if (idle) idle();
      else if (!fight()) send({});
      if (t === q) send({});
    }
    return f();
  };
  const self = {
    gunReady,
    shoot,
    fightAdds: () => fight(true),
    log,
    go,
    use,
    wait,
    until,
    fight,
    menus,
    send,
    foes,
    say,
    stat,
    deaths: 0,
    stuck: 0,
    choice: 0,
    reloaded: false,
    time: () => t,
    lookAt,
    alt,
  };
  return self;
})();
window.play = {
  // the prologue, by hand: the iron, the walk home, the main house, the empty cabin
  pro() {
    const g = G(),
      F = g.ch.flags,
      k = F.pro || 0,
      past = () => g.ch.stage !== 'pro' || (g.ch.flags.pro || 0) !== k;
    if (g.mode !== 'play') bot.until(() => g.mode === 'play', 40);
    if (k === 0) {
      bot.use('p_bar', { opt: true });
      bot.wait(1.2);
      for (let i = 0; i < 6 && g.ch.pro.pumps < 3; i++) {
        bot.use('p_bellows', { opt: true });
        bot.wait(1.4);
      }
      bot.use('p_anvil', { opt: true });
      bot.until(
        () => g.ch.flags.starMade,
        40,
        () => {
          const b = g.ch.beat;
          bot.send({ down: b && Math.abs(b.t - 1) < 0.06 ? ['interact'] : [] });
        },
      );
      bot.wait(1);
      bot.use('p_give');
    } else if (k === 1) bot.use('p_home');
    else if (k === 2) {
      bot.go(-9.5, 82.5);
      const o = g.world.ref.oh;
      bot.go(o.x - o.hx - 5, o.z, { limit: 60 });
    } else {
      bot.use('p_shawl', { opt: true });
      bot.use('p_lesson');
    }
    bot.until(past, 80);
    if (past()) bot.say('prologue part ' + k + ' done');
    return g.ch.stage !== 'pro';
  },
  // one function per stretch, each safe to repeat after a reload
  fight() {
    bot.until(() => G().ch.stage !== 'fight', 60);
    return G().ch.stage !== 'fight';
  },
  forge() {
    const g = G();
    bot.use('sdoor');
    if (!g.inv.has('punch')) {
      for (let i = 0; i < 6 && g.ch.heat < 1; i++) {
        bot.use('bellows');
        bot.wait(1.4);
      }
      bot.use('anvil');
      bot.until(
        () => g.inv.has('punch'),
        40,
        () => {
          const b = g.ch.beat;
          bot.send({ down: b && Math.abs(b.t - 1) < 0.06 ? ['interact'] : [] });
        },
      );
    }
    bot.wait(0.8);
    bot.use('sdoor');
    return bot.until(() => g.ch.stage === 'yard' && g.mode === 'play', 40);
  },
  yard(o) {
    const g = G();
    for (const id of [
      'd_q1',
      'loot:q1_salve',
      'd_q3',
      'loot:q3_knife',
      'loot:q3_cloth',
      'loot:w_hatchet',
      'd_crib',
      'loot:c_gear',
      'loot:c_lead',
      'loot:c_iron',
    ])
      if (!id.startsWith('d_') || !g.world.ref['door_' + id.slice(2)].open) bot.use(id, { opt: true });
    const F = g.ch.flags;
    if (!F.ledger) {
      if (!g.world.ref.door_ohb.open) bot.use('d_ohb');
      for (const id of ['loot:o_key', 'daybook', 'loot:o_salve']) bot.use(id, { opt: true });
      if (!g.world.ref.door_office.open) bot.use('d_office');
      for (const id of ['desk', 'loot:o_rev', 'loot:o_ball', 'shelf']) bot.use(id, { opt: true });
      bot.wait(0.6);
      bot.use('shelf');
      bot.until(() => F.ledger, 6);
      bot.wait(1.4);
    }
    if (F.ledger && !F.moses) {
      const o = g.world.ref.oh;
      bot.go(o.x + o.hx + 2.4, o.z);
      bot.until(() => g.ch.flags.moses && g.mode === 'play', 60);
    }
    if (F.moses && !F.smoke) {
      bot.use('smoke');
      bot.until(() => F.moses === 'with' || F.moses === 'ahead', 70);
    }
    if (F.moses !== 'with' && F.moses !== 'ahead') return false;
    if (!g.inv.has('gear') && !F.gear) return false;
    bot.use('drum');
    bot.wait(2);
    return g.ch.stage === 'gate' || g.ch.stage === 'field';
  },
  gate() {
    const g = G();
    bot.until(
      () => g.ch.flags.gate,
      120,
      () => {
        if (bot.fight()) return;
        const D = g.world.ref.drum;
        if (g.ch.helper()) return bot.send({});
        if (Math.hypot(D.x - g.player.pos.x, D.z - g.player.pos.z) > 1.7) bot.go(D.x, D.z + 0.8, { r: 0.5, limit: 8 });
        else bot.send({ ...bot.lookAt(D.x, D.y, D.z, 0.3), down: ['interact'] });
      },
    );
    bot.go(0, 22);
    return g.ch.stage === 'field';
  },
  field() {
    const g = G();
    bot.go(3, 8);
    bot.go(4.5, -4);
    bot.go(0, -23.5);
    bot.wait(0.3);
    return g.ch.stage === 'forest';
  },
  forest() {
    const g = G();
    if (!g.ch.flags.star) {
      bot.go(-20, -84.5);
      bot.wait(1);
      if (!g.ch.flags.pot) bot.use('pot');
      for (const l of ['loot:h_salve', 'loot:h_shell', 'loot:h_ball']) bot.use(l, { opt: true });
      bot.go(-17, -87.5);
      const P = { x: 0, y: 0.518, z: -0.855 };
      bot.until(
        () => g.ch.flags.star,
        30,
        () => {
          if (bot.fight()) return;
          const c = g.cam.pos;
          bot.send(bot.lookAt(c.x + P.x * 100, c.y + P.y * 100, c.z + P.z * 100, 0.2));
        },
      );
      if (!g.ch.flags.star) return false;
    }
    bot.go(2, -108);
    bot.go(4, -120);
    bot.use('gindoor');
    bot.wait(0.5);
    return g.ch.stage === 'gin' || g.ch.stage === 'boss';
  },
  gin() {
    const g = G();
    for (const l of ['loot:g_ball', 'loot:g_shell', 'loot:g_salve']) {
      if (g.ch.stage !== 'gin') break;
      bot.use(l, { opt: true, limit: 20 });
    }
    if (g.ch.stage === 'gin') bot.go(4, -131.5, { limit: 20 });
    bot.wait(1);
    return g.ch.stage === 'boss';
  },
  boss() {
    const g = G();
    const R = g.world.ref;
    let hold = 0;
    bot.until(
      () => !g.boss || !g.boss.alive,
      420,
      () => {
        const b = g.boss,
          p = g.player;
        if (!b?.active) return bot.send({});
        const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z);
        const hot = R.barnFire.find((f) => f.s.on && Math.hypot(f.x - p.pos.x, f.z - p.pos.z) < 1.5);
        if (hot && p.act === 'none') {
          const pt = (g.world.nav.path(p.pos.x, p.pos.z, 4, -134) || []).find(
            (n) => Math.hypot(n[0] - p.pos.x, n[1] - p.pos.z) > 0.8,
          ) || [4, -134];
          const y = Math.atan2(pt[0] - p.pos.x, pt[1] - p.pos.z) - g.cam.yaw;
          return bot.send({ mx: -Math.sin(y), my: Math.cos(y) });
        }
        if (
          p.act === 'grab' ||
          (!b.kneeling &&
            b.act !== 'charge' &&
            g.enemies.some((e) => e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 3.4))
        ) {
          if (bot.fightAdds()) return;
        }
        // answer what he does the way a person would: raise the haft at a pale glint, step out of a red one, then hit back
        if (hold > 0) {
          hold--;
          return bot.send({ ...bot.lookAt(b.pos.x, 1.4, b.pos.z, 0.4), down: ['aim'] });
        }
        if (b.act === 'lash' && b.tellT > 0 && b.tellT < 0.24 && p.act === 'none' && Math.random() < 0.35)
          return bot.send({ ...bot.lookAt(b.pos.x, 1.4, b.pos.z, 0.4), mx: Math.random() < 0.5 ? 1 : -1, down: ['dodge'] });
        if (b.tellT > 0 && b.tellT < 0.2 && b.act !== 'wind' && d < 4 && !b.kneeling && Math.random() < 0.8) {
          if (!b.tellRed && p.weapon.kind === 'melee') {
            hold = 7;
            return bot.send({ ...bot.lookAt(b.pos.x, 1.4, b.pos.z, 0.4), down: ['aim'] });
          }
          if (p.stam > 20) return bot.send({ ...bot.lookAt(b.pos.x, 1.4, b.pos.z, 0.3), my: -1, down: ['dodge'] });
        }
        if ((b.act === 'flinch' || (b.fallen && b.cd > 0.5 && b.act === 'idle')) && d < 3.4 && !b.kneeling)
          return bot.send({ ...bot.lookAt(b.pos.x, 1.4, b.pos.z, 0.4), my: d > 1.8 ? 1 : 0, down: bot.alt() ? ['melee'] : [] });
        if (p.hp < 50 && d > 5 && !p.over && (g.inv.has('salve') || g.inv.has('cloth')))
          return bot.send({ down: bot.alt() ? ['heal'] : [] });
        if (b.fallen) {
          const L = R.press.lever;
          if (
            Math.hypot(b.pos.x - R.press.x, b.pos.z - R.press.z) < 1.5 &&
            !R.press.drop &&
            Math.hypot(L.x - p.pos.x, L.z - p.pos.z) < 1.5
          )
            return bot.send({ ...bot.lookAt(L.x, L.z ? 1 : 1, L.z, 0.4), down: bot.alt() ? ['interact'] : [] });
          if (b.act === 'charge' && d < 4 && p.act === 'none' && p.stam > 20 && Math.random() < 0.3)
            return bot.send({ mx: Math.random() < 0.5 ? 1 : -1, down: ['dodge'] });
        }
        if (
          b.kneeling &&
          d > 1.9 &&
          bot.gunReady() &&
          !g.enemies.some((e) => e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 4)
        )
          return bot.shoot(b, d);
        if (b.kneeling) {
          if (d > 2) {
            const y = Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z) - g.cam.yaw;
            return bot.send({
              ...bot.lookAt(b.pos.x, b.pos.y + 1, b.pos.z, 0.4),
              mx: -Math.sin(y),
              my: Math.cos(y),
              down: ['sprint'],
            });
          }
          return bot.send({ ...bot.lookAt(b.pos.x, b.pos.y + 1, b.pos.z, 0.4), down: bot.alt() ? ['heavy'] : [] });
        } // stand with a post behind and let it charge
        let best = null,
          bs = 1e9;
        for (const q of R.posts) {
          const vx = q.x - b.pos.x,
            vz = q.z - b.pos.z,
            l = Math.hypot(vx, vz);
          if (l < 5) continue;
          const x = q.x + (vx / l) * 1.5,
            z = q.z + (vz / l) * 1.5;
          if (!g.world.nav.ok(x, z)) continue;
          const s = Math.hypot(x - p.pos.x, z - p.pos.z);
          if (s < bs) {
            bs = s;
            best = [x, z];
          }
        }
        if (b.fallen) {
          const vx = R.press.x - b.pos.x,
            vz = R.press.z - b.pos.z,
            l = Math.hypot(vx, vz) || 1;
          best = [R.press.lever.x + 0.2, R.press.lever.z + 0.7];
          bs = 9;
        }
        if (b.act === 'charge' && d < 3.2 && p.act === 'none' && p.stam > 18)
          return bot.send({ ...bot.lookAt(b.pos.x, 1.3, b.pos.z, 0.4), mx: 1, my: 0, down: ['dodge'] });
        if (best && Math.hypot(best[0] - p.pos.x, best[1] - p.pos.z) > 0.7) {
          const pa = g.world.nav.path(p.pos.x, p.pos.z, best[0], best[1]) || [best];
          const n = pa[0];
          const y = Math.atan2(n[0] - p.pos.x, n[1] - p.pos.z) - g.cam.yaw;
          return bot.send({
            ...bot.lookAt(b.pos.x, 1.4, b.pos.z, 0.25),
            mx: -Math.sin(y),
            my: Math.cos(y),
            down: p.stam > 30 ? ['sprint'] : [],
          });
        }
        return bot.send(bot.lookAt(b.pos.x, 1.4, b.pos.z, 0.3));
      },
    );
    return bot.until(
      () => g.ch.stage === 'end',
      90,
      () => bot.send({}),
    );
  },
  // ---- chapter two
  trail(o) {
    const g = G();
    bot.until(() => g.mode === 'play', 90);
    if (o.quiet) {
      for (const [x, z] of [
        [3, 96],
        [14, 88],
        [21, 77],
        [19, 65],
        [11, 56],
      ])
        bot.go(x, z, { limit: 40, run: false });
    } else {
      bot.go(-3, 88);
      bot.go(-10, 72);
      bot.go(-18, 68);
      bot.until(() => !bot.foes().some((f) => f.d < 22), 60);
      for (const l of ['loot:2c_shell', 'loot:2c_ball', 'loot:2c_salve', 'notice']) bot.use(l, { opt: true });
    }
    bot.go(3, 47);
    bot.wait(0.5);
    return g.ch.stage === 'walk';
  },
  walk(o) {
    const g = G();
    bot.go(4.6, 43.5);
    bot.until(() => g.ch.flags.voice, 40);
    bot.wait(2);
    if (o.lured && !g.ch.flags.lured) {
      bot.go(14, 35);
      bot.wait(12);
    }
    bot.go(-3, 25);
    bot.go(1, 14.5);
    return g.ch.stage === 'docks';
  },
  docks() {
    const g = G();
    bot.go(1.5, 3);
    for (const l of ['loot:2n_cloth', 'loot:2n_iron', 'loot:2h_salve', 'loot:2h_ball']) bot.use(l, { opt: true });
    bot.go(1.5, -17.4);
    bot.use('logbook');
    bot.wait(1);
    bot.until(() => g.ch.stage !== 'docks', 6);
    return g.ch.stage !== 'docks';
  },
  wagon() {
    const g = G(),
      w = g.world.ref.wagon;
    bot.go(19, -8);
    bot.go(28, -11);
    bot.until(
      () => g.ch.dead.has('wg_1') && g.ch.dead.has('wg_2'),
      60,
      () => {
        if (!bot.fight()) {
          const e = g.enemies.find((q) => q.alive && q.id.startsWith('wg_'));
          if (e) bot.go(e.pos.x, e.pos.z, { limit: 4, r: 1.5 });
        }
      },
    );
    bot.use('manifest', { opt: true });
    bot.go(w.at.x, w.at.z, { r: 1 });
    bot.use('lock');
    bot.until(() => g.ch.stage === 'mend' && g.mode === 'play', 120);
    return g.ch.stage === 'mend';
  },
  mend() {
    const g = G(),
      F = g.ch.flags;
    if (!F.stove) bot.use('stove');
    bot.wait(1.4);
    if (!F.pin) {
      bot.use('pinforge');
      bot.until(
        () => F.pin,
        40,
        () => {
          const b = g.ch.beat;
          bot.send({ down: b && Math.abs(b.t - 1) < 0.06 ? ['interact'] : [] });
        },
      );
    }
    bot.until(() => g.ch.stage !== 'mend', 16);
    return g.ch.stage === 'heads';
  },
  heads() {
    const g = G(),
      R = g.world.ref;
    bot.go(1.5, -24);
    bot.go(2, -35);
    R.heads.forEach((h, i) => {
      if (g.ch.flags['head' + i]) return;
      bot.go(h.x + (i ? -1.1 : 1.1), h.z + 0.6, { r: 0.6 });
      bot.until(
        () => g.ch.flags['head' + i],
        40,
        () => {
          if (bot.fight()) return;
          const d = Math.hypot(h.x - g.player.pos.x, h.z - g.player.pos.z);
          bot.send({
            ...bot.lookAt(h.x, h.y + 0.9, h.z, 0.4),
            my: d > 1.35 ? 1 : 0,
            down: d < 1.7 && bot.alt() ? ['heavy'] : [],
          });
        },
      );
      bot.wait(4);
    });
    if (!g.ch.flags.head0 || !g.ch.flags.head1) return false;
    bot.go(0, -47.6);
    bot.use('board');
    return g.ch.stage !== 'heads';
  },
  cross() {
    bot.until(() => G().ch.stage !== 'cross', 90);
    return G().ch.stage !== 'cross';
  },
  widow() {
    const g = G(),
      C = { x: 0.9, z: -78 };
    const move = (x, z, look, down = []) => {
      const p = g.player,
        y = Math.atan2(x - p.pos.x, z - p.pos.z) - g.cam.yaw;
      bot.send({ ...look, mx: -Math.sin(y), my: Math.cos(y), down });
    };
    let hold = 0;
    bot.until(
      () => g.ch.stage !== 'widow',
      420,
      () => {
        const b = g.boss,
          p = g.player;
        if (!b) return bot.send({});
        const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z),
          m = b.mouth(new game.T.Vector3()),
          look = b.act === 'under' || b.act === 'ram' ? {} : bot.lookAt(m.x, 1, m.z, 0.4);
        if (hold > 0) {
          hold--;
          return bot.send({ ...look, down: ['aim'] });
        }
        if (b.beaten) {
          const u = g.use.list.find((q) => q.id === 'fire');
          if (Math.hypot(u.x - p.pos.x, u.z - p.pos.z) > 2) return move(u.x - 0.6, u.z - 0.8, bot.lookAt(u.x, 1, u.z, 0.4));
          return bot.send({ ...bot.lookAt(u.x, u.y, u.z, 0.4), down: g.use.cur?.id === 'fire' && bot.alt() ? ['interact'] : [] });
        }
        if (
          p.act === 'grab' ||
          g.enemies.some((e) => e.alive && !e.hiddenFoe && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 3.4)
        )
          if (bot.fightAdds()) return;
        if (b.act === 'down' && b.stun - b.actT > 0.3) {
          if (d > 1.95) return move(b.pos.x, b.pos.z, look, ['sprint']);
          return bot.send({ ...look, down: bot.alt() ? [bot.time() % 3 < 1 ? 'heavy' : 'melee'] : [] });
        }
        if (b.tellT > 0 && b.tellT < 0.2 && p.act === 'none' && Math.random() < 0.55) {
          if (!b.tellRed && p.weapon.kind === 'melee') {
            hold = 8;
            return bot.send({ ...look, down: ['aim'] });
          }
          if (p.stam > 20) return bot.send({ ...look, mx: Math.random() < 0.5 ? 1 : -1, down: ['dodge'] });
        }
        if (b.act === 'heave') {
          if (d < 2 && b.actT > 1) return bot.send({ ...look, down: bot.alt() ? ['melee'] : [] });
        }
        if (p.hp < 50 && !p.over && (g.inv.has('salve') || g.inv.has('cloth')))
          return bot.send({ down: bot.alt() ? ['heal'] : [] });
        if (Math.hypot(C.x - p.pos.x, C.z - p.pos.z) > 1.2) return move(C.x, C.z, look);
        return bot.send(look);
      },
    );
    return g.ch.stage !== 'widow';
  },
  far() {
    bot.until(() => G().ch.stage === 'end', 200);
    return G().ch.stage === 'end';
  },
  // ---- chapter three
  hungry() {
    const g = G();
    bot.until(() => g.mode === 'play', 90);
    for (const id of ['persimmon', 'rabbit', 'seep']) if (!g.ch.flags[id]) bot.use(id, { opt: true });
    bot.go(-0.4, 87.6);
    bot.until(() => g.ch.stage !== 'hungry' && g.mode === 'play', 90);
    return g.ch.stage !== 'hungry';
  },
  stars(o) {
    const g = G(),
      F = g.ch.flags;
    if (!F.star3) {
      bot.go(4, 60);
      const P = { x: 0, y: 0.518, z: -0.855 };
      bot.until(
        () => F.star3,
        30,
        () => {
          if (bot.fight()) return;
          const c = g.cam.pos;
          bot.send(bot.lookAt(c.x + P.x * 100, c.y + P.y * 100, c.z + P.z * 100, 0.2));
        },
      );
    }
    if (o.wander)
      for (const [x, z] of [
        [-20, 47.4],
        [24, 50],
        [-15, 27],
        [-6, 11],
        [24, 9],
      ]) {
        const q = g.world.nav.nearest(x, z) || [x, z];
        bot.go(q[0], q[1], { r: 2 });
      }
    bot.go(3, 38);
    bot.go(10, 12);
    bot.go(2, -16);
    const c = bot.choice;
    bot.choice = o.wrong && !bot.said ? 1 : 0;
    bot.said = 1;
    bot.use('knock');
    bot.until(() => g.ch.stage === 'lodge' && g.mode === 'play', 80);
    bot.choice = c;
    return g.ch.stage === 'lodge';
  },
  lodge(o) {
    const g = G();
    for (const id of ['pot', 'talk_hester', 'talk_ruby', 'talk_caleb', 'talk_amos']) {
      if (!o.quick) bot.use(id, { opt: true });
      bot.until(() => !g.ch.bg, 20);
    }
    bot.use('sleep');
    bot.until(() => g.ch.stage === 'night' && g.mode === 'play', 40);
    return g.ch.stage !== 'lodge';
  },
  night() {
    const g = G();
    bot.until(() => g.mode === 'play', 40);
    bot.until(
      () => g.ch.stage !== 'night' && g.mode === 'play',
      220,
      () => {
        const c = g.ch.crew.caleb,
          p = g.player,
          d = Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z),
          last = !c.goal;
        if (g.mode !== 'play') return bot.send({});
        if (!last && d < 8.5) return bot.send({ ...bot.lookAt(c.pos.x, 1.2, c.pos.z, 0.3) });
        const n = (g.world.nav.path(p.pos.x, p.pos.z, c.pos.x, c.pos.z) || []).find(
          (q) => Math.hypot(q[0] - p.pos.x, q[1] - p.pos.z) > 0.3,
        );
        if (!n) return bot.send({});
        const y = Math.atan2(n[0] - p.pos.x, n[1] - p.pos.z) - g.cam.yaw;
        bot.send({
          lx: -Math.atan2(Math.sin(y), Math.cos(y)) * 0.2,
          mx: -Math.sin(y) * 0.6,
          my: Math.cos(y) * 0.6,
          down: !p.crouching && bot.alt() ? ['crouch'] : [],
        });
      },
    );
    return g.ch.stage !== 'night';
  },
  camp(o) {
    const g = G(),
      F = g.ch.flags;
    bot.until(() => g.mode === 'play', 60);
    if (!F.desk && !o.breaks) bot.use('desk');
    bot.until(() => g.mode === 'play', 10);
    for (const id of ['girl', 'men']) {
      if (F['pen_' + id]) continue;
      bot.use('pen_' + id);
      bot.until(() => F['pen_' + id] && g.mode === 'play', 40);
    }
    bot.until(() => !bot.foes().some((f) => ['engaged', 'hunting'].includes(f.e.alert) && f.d < 20), 40);
    for (const l of ['loot:3c_salve', 'loot:3r_salve', 'loot:3r_ball']) bot.use(l, { opt: true });
    if (!F.pen_girl || !F.pen_men) return false;
    bot.go(0, -109);
    bot.until(() => g.ch.stage === 'hunt', 6);
    return g.ch.stage === 'hunt';
  },
  hunt() {
    const g = G(),
      R = g.world.ref;
    const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    let hold = 0;
    const move = (q, near, down = [], look) => {
      const p = g.player,
        d = D(q, p.pos);
      if (d < near) return bot.send({ ...bot.lookAt(q.x, (q.y || 0) + 1.2, q.z, 0.4), down });
      const n = (g.world.nav.path(p.pos.x, p.pos.z, q.x, q.z) || []).find(
        (c) => Math.hypot(c[0] - p.pos.x, c[1] - p.pos.z) > 0.6,
      ) || [q.x, q.z];
      const y = Math.atan2(n[0] - p.pos.x, n[1] - p.pos.z) - g.cam.yaw;
      bot.send({
        ...(look || bot.lookAt(q.x, 1.2, q.z, 0.3)),
        mx: -Math.sin(y),
        my: Math.cos(y),
        down: d > 4 && p.stam > 30 ? ['sprint'] : [],
      });
    };
    bot.until(
      () => g.ch.stage !== 'hunt',
      420,
      () => {
        const b = g.boss,
          p = g.player;
        if (!b?.active || g.mode !== 'play') return bot.send({});
        const d = D(b.pos, p.pos),
          look = bot.lookAt(b.pos.x, b.pos.y + 1.2, b.pos.z, 0.4);
        if (p.act === 'grab') return bot.send({ down: bot.alt() ? ['interact'] : [] });
        if (hold > 0) {
          hold--;
          return bot.send({ ...look, down: ['aim'] });
        }
        if (b.tellT > 0 && b.tellT < 0.22 && p.act === 'none' && Math.random() < (bot.skill ?? 0.6)) {
          if (!b.tellRed && d < 4) {
            hold = 7;
            return bot.send({ ...look, down: ['aim'] });
          }
          if (p.stam > 20) return bot.send({ ...look, mx: Math.random() < 0.5 ? 1 : -1, down: ['dodge'] });
        }
        if (p.hp < 50 && !p.over && d > 4 && (g.inv.has('salve') || g.inv.has('cloth')))
          return bot.send({ down: bot.alt() ? ['heal'] : [] });
        const hit = bot.alt() ? [bot.time() % 3 < 1 ? 'heavy' : 'melee'] : [];
        if (b.form === 'man' && b.at === 'perch') {
          const s = R.stand.posts.find((q) => q.hp > 0);
          if (s) return move(s, 1.45, hit);
        }
        if (b.kneeling || b.beaten || b.form === 'man') return move(b.pos, 1.5, hit);
        const i = R.gongs.filter((q) => q.ready <= 0).sort((a, c) => D(a, p.pos) - D(c, p.pos))[0];
        if (i) return move({ x: i.x, y: i.y, z: i.z }, 1.35, bot.alt() ? ['melee'] : []);
        if (d < 2) return bot.send({ ...look, down: hit });
        return bot.send(look);
      },
    );
    return g.ch.stage !== 'hunt';
  },
  dawn() {
    bot.until(() => G().ch.stage === 'end', 200);
    return G().ch.stage === 'end';
  },
  // ---- chapter four
  lane() {
    const g = G();
    bot.until(() => g.mode === 'play', 60);
    bot.go(0, 44, { r: 2 });
    bot.go(0, 24.6);
    bot.until(() => g.ch.stage === 'rest' && g.mode === 'play', 90);
    return g.ch.stage !== 'lane';
  },
  rest(o) {
    const g = G();
    bot.until(() => g.mode === 'play', 120);
    if (!g.ch.flags.forge4) bot.use('forge4');
    if (o.mend) (g.ui.open && g.ui.close(), (g.inv.s.dur.hammer = 100));
    bot.until(() => g.mode === 'play', 5);
    for (const id of o.quick
      ? ['eat', 'split', 'talk_june']
      : ['eat', 'split', 'boards4', 'talk_june', 'talk_caleb', 'talk_gabriel', 'talk_amos', 'talk_esther', 'talk_moses']) {
      bot.use(id, { opt: true });
      bot.until(() => !g.ch.bg && g.mode === 'play', 40);
    }
    bot.use('talk_ruth');
    bot.until(() => g.ch.stage === 'ledgers' && g.mode === 'play', 60);
    return g.ch.stage !== 'rest';
  },
  ledgers() {
    const g = G();
    bot.until(() => g.mode === 'play', 60);
    for (const id of ['bills', 'cert', 'roll', 'county']) if (!g.ch.flags['lk_' + id]) bot.use('look_' + id);
    bot.until(() => g.mode === 'play', 10);
    bot.use('askruth');
    bot.until(() => g.ch.stage === 'ready' && g.mode === 'play', 160);
    return g.ch.stage !== 'ledgers';
  },
  ready(o) {
    const g = G(),
      F = g.ch.flags;
    bot.until(() => g.mode === 'play', 30);
    for (const j of o.jobs || ['bell', 'west', 'east', 'steel']) {
      if (F['j_' + j]) continue;
      bot.use(j === 'west' || j === 'east' ? `job_${j}_in` : 'job_' + j);
      bot.until(() => F['j_' + j], 14);
    }
    bot.until(() => g.ch.stage === 'siege' && g.mode === 'play', 90);
    return g.ch.stage !== 'ready';
  },
  siege() {
    bot.los = true;
    const g = G(),
      F = g.ch.flags,
      B = g.world.ref.breach;
    const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    let n = -1;
    const walk = (x, z) => {
      const p = g.player,
        k = (g.world.nav.path(p.pos.x, p.pos.z, x, z, 9000) || []).find((c) => Math.hypot(c[0] - p.pos.x, c[1] - p.pos.z) > 0.5);
      if (!k) return bot.send({});
      const y = Math.atan2(k[0] - p.pos.x, k[1] - p.pos.z) - g.cam.yaw;
      bot.send({
        lx: -Math.atan2(Math.sin(y), Math.cos(y)) * 0.25,
        ly: (g.cam.pitch + 0.08) * 0.2,
        mx: -Math.sin(y),
        my: Math.cos(y),
        down: [],
      });
    };
    bot.until(
      () => g.ch.stage !== 'siege',
      420,
      () => {
        if (g.mode !== 'play') return bot.send({});
        const p = g.player,
          inn = g.enemies.filter((e) => e.alive && Math.abs(e.pos.x) < 4.8 && Math.abs(e.pos.z) < 7.4),
          b = B.find((q) => q.broken) || B.find((q) => q.hp < q.max * 0.6);
        if ((F.below || 0) !== n) {
          n = F.below || 0;
          bot.say(
            `family ${n + 1} hp ${Math.round(p.hp)} doors ${B.map((q) => (q.broken ? 'X' : Math.round(q.hp)))} ball ${g.inv.count('ball')}`,
          );
        }
        if (p.act !== 'none' && p.act !== 'grab' && p.act !== 'attack') return bot.send({});
        if (inn.length > 1 && F.j_bell && g.ch.bellT <= 0) {
          if (D(p.pos, g.world.ref.rope) > 1.2) return walk(g.world.ref.rope.x, g.world.ref.rope.z - 0.6);
          return bot.send({
            ...bot.lookAt(g.world.ref.rope.x, g.world.ref.rope.y, g.world.ref.rope.z, 0.4),
            down: bot.alt() ? ['interact'] : [],
          });
        }
        if (bot.fight()) return;
        if (inn.length) return walk(inn[0].pos.x, inn[0].pos.z);
        if (b) {
          if (D(p.pos, b.in) > 0.9) return walk(b.in.x, b.in.z);
          return bot.send({
            ...bot.lookAt(b.x, b.y + 1, b.z, 0.4),
            down: bot.alt() && g.use.cur?.id === 'nail_' + b.id ? ['interact'] : [],
          });
        }
        const near = g.enemies.filter((e) => e.alive).sort((a, c) => D(a.pos, p.pos) - D(c.pos, p.pos))[0];
        if (near && F.below > 3) return walk(near.pos.x, near.pos.z);
        if (D(p.pos, { x: 0, z: 2 }) > 1.5) return walk(0, 2);
        bot.send({});
      },
    );
    return g.ch.stage !== 'siege';
  },
  yoke() {
    bot.los = false;
    const g = G();
    const J = {};
    let last = '',
      side = 1;
    bot.until(
      () => g.ch.stage !== 'yoke',
      bot.cap || 420,
      () => {
        const b = g.boss,
          p = g.player;
        if (!b?.active || g.mode !== 'play') return bot.send({});
        const dx = b.pos.x - p.pos.x,
          dz = b.pos.z - p.pos.z,
          d = Math.hypot(dx, dz),
          look = bot.lookAt(b.pos.x, 1.4, b.pos.z, 0.4);
        if (b.act !== last) {
          if (bot.trace)
            bot.say(
              `${b.act} d${d.toFixed(1)} b${b.pos.x.toFixed(0)},${b.pos.z.toFixed(0)} me${p.pos.x.toFixed(0)},${p.pos.z.toFixed(0)} hp${Math.round(p.hp)} ${Math.round(b.hp)}`,
            );
          if (b.act === 'jam') J.jam = (J.jam || 0) + 1;
          if (b.act === 'break' || b.act === 'spent') bot.say(`${b.act} hp ${Math.round(p.hp)} jams ${J.jam}`);
          last = b.act;
          side = Math.random() < 0.5 ? 1 : -1;
        }
        const to = (x, z, run) => {
          const y = Math.atan2(x - p.pos.x, z - p.pos.z) - g.cam.yaw;
          return { ...look, mx: -Math.sin(y), my: Math.cos(y), down: run ? ['sprint'] : [] };
        };
        if (p.pos.z < 8.3 && Math.abs(p.pos.x) < 4.6 && d > 2.6)
          return bot.send(Math.abs(p.pos.x) > 0.5 && p.pos.z < 6.4 ? to(0, 5.6) : to(0, 10.4, true));
        if (b.act === 'spent') {
          if (d > 2) return bot.send(to(b.pos.x, b.pos.z));
          return bot.send({ ...look, down: bot.alt() ? ['interact'] : [] });
        }
        const add = g.enemies.find((e) => e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 3);
        if (add && !b.kneeling && b.act !== 'charge' && b.act !== 'paw') return bot.fightAdds() || bot.send(look);
        if (b.kneeling)
          return bot.send(
            d > 1.35
              ? to(b.pos.x, b.pos.z, d > 3)
              : { ...look, down: bot.alt() ? [Math.floor(bot.time()) % 3 ? 'melee' : 'heavy'] : [] },
          );
        if (b.act === 'charge' && d < 6 && p.act === 'none')
          return bot.send({ ...look, mx: side, down: p.stam > 20 ? ['dodge'] : [] });
        if (b.act === 'sweep' && b.tellT > 0 && b.tellT < 0.22 && d < 4 && p.act === 'none')
          return bot.send({ ...look, my: -1, down: ['dodge'] });
        if (p.hp < 50 && !p.over && d > 5 && (g.inv.has('salve') || g.inv.has('cloth')))
          return bot.send({ down: bot.alt() ? ['heal'] : [] });
        // put a wall behind him and them in front
        if (b.act === 'skid' && d < 6)
          return bot.send(d > 1.5 ? to(b.pos.x, b.pos.z, true) : { ...look, down: bot.alt() ? ['melee'] : [] });
        // stand between them and something that will not move
        if (b.act !== 'charge' && b.act !== 'paw') {
          const W = g.world.ref.well,
            O = [
              [-3.3, 23.4],
              [3.3, 23.4],
              [-9.6, 16.4],
              [3.8, 13.2],
              [W.x, W.z],
              [Math.max(-3.4, Math.min(3.4, b.pos.x)), 7.6],
            ]
              .map(([x, z]) => {
                const a = b.pos.x - x,
                  c = b.pos.z - z,
                  l = Math.hypot(a, c) || 1;
                return {
                  x: x + (a / l) * 1.7,
                  z: z + (c / l) * 1.7,
                  l,
                  w: Math.hypot(x - p.pos.x, z - p.pos.z) + (l < 6 ? 30 : 0),
                };
              })
              .sort((q, r) => q.w - r.w);
          if (Math.hypot(O[0].x - p.pos.x, O[0].z - p.pos.z) > 0.4) return bot.send(to(O[0].x, O[0].z, p.stam > 35));
        }
        bot.send(look);
      },
    );
    return g.ch.stage !== 'yoke';
  },
  wake() {
    const g = G();
    bot.until(() => g.mode === 'play', 120);
    bot.go(-20, -46, { r: 1.5 });
    bot.go(-32.5, -45.6, { r: 1.5 });
    bot.until(() => g.ch.stage === 'end', 120);
    return g.ch.stage === 'end';
  },
  // ---- chapter five
  gate5(o) {
    const g = G(),
      R = g.world.ref;
    bot.until(() => g.mode === 'play', 90);
    const w = { run: !!o.hurry };
    bot.go(2.4, 52, w);
    if (!g.ch.flags.passed) bot.use('pass', w);
    bot.until(() => !g.ch.bg && g.mode === 'play', 30);
    for (const id of o.quick ? [] : ['lk5_board', 'lk5_assure', 'lk5_shoes', 'lk5_suits', 'lk5_block']) {
      bot.use(id, { opt: true, ...w });
      if (g.ch.stopBy) bot.use('pass', w);
      bot.until(() => g.mode === 'play', 5);
    }
    for (let i = 0; i < 4 && g.ch.stage === 'gate5'; i++) {
      if (g.ch.stopBy) bot.use('pass', w);
      bot.go(R.anvil5.x + 1.4, R.anvil5.z + 0.8, w);
      bot.until(() => g.ch.stage === 'smith5' && g.mode === 'play', 60);
    }
    return g.ch.stage !== 'gate5';
  },
  smith5() {
    const g = G(),
      F = g.ch.flags,
      w = { run: false };
    bot.until(() => g.mode === 'play', 30);
    for (let i = 0; i < 6 && (F.lock5 || 0) < 4; i++) {
      const k = F.lock5 || 0;
      bot.use('lock5', w);
      bot.until(() => (F.lock5 || 0) > k, 12);
    }
    for (let i = 0; i < 4 && g.ch.stage === 'smith5'; i++) {
      if (g.ch.stopBy) bot.use('pass', w);
      bot.use('sidedoor', w);
      bot.until(() => g.ch.stage === 'house5' && g.mode === 'play', 80);
    }
    return g.ch.stage !== 'smith5';
  },
  house5() {
    const g = G(),
      F = g.ch.flags;
    bot.los = true;
    bot.until(() => g.mode === 'play', 20);
    bot.use('lk5_card', { opt: true });
    if (!F.armed) bot.use('stash');
    bot.until(() => F.armed, 10);
    bot.use('loot:5h_ball', { opt: true });
    bot.use('longdoor');
    bot.until(() => g.ch.stage === 'cells', 8);
    return g.ch.stage !== 'house5';
  },
  cells() {
    const g = G();
    bot.until(() => g.mode === 'play', 20);
    for (const id of ['lk5_lots', 'wick3', 'wick8']) bot.use(id, { opt: true });
    bot.use('six');
    bot.until(() => g.ch.stage === 'mirrors' && g.mode === 'play', 260);
    return g.ch.stage !== 'cells';
  },
  mirrors() {
    bot.los = false;
    const g = G(),
      M = g.world.ref.hall.mirrors,
      J = { look: 0 };
    let last = '',
      side = 1,
      hold = 0;
    bot.until(
      () => g.ch.stage !== 'mirrors',
      bot.cap || 420,
      () => {
        const b = g.boss,
          p = g.player;
        if (!b?.active || g.mode !== 'play') return bot.send({});
        const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z),
          look = bot.lookAt(b.pos.x, 1.5 + b.lift, b.pos.z, 0.4);
        if (b.act !== last) {
          if (bot.trace) bot.say(`${b.act} ph${b.phase} d${d.toFixed(1)} hp${Math.round(p.hp)} ${Math.round(b.hp)}`);
          if (b.act === 'look') J.look++;
          if (b.act === 'change' || b.act === 'spent')
            bot.say(`${b.act} ph${b.phase} hp ${Math.round(p.hp)} looks ${J.look} glasses ${M.filter((m) => !m.broken).length}`);
          last = b.act;
          side = Math.random() < 0.5 ? 1 : -1;
        }
        const to = (x, z, run) => {
          const y = Math.atan2(x - p.pos.x, z - p.pos.z) - g.cam.yaw;
          return { ...look, mx: -Math.sin(y), my: Math.cos(y), down: run ? ['sprint'] : [] };
        };
        if (hold > 0) {
          hold--;
          return bot.send({ ...look, down: ['aim'] });
        }
        if (b.kneeling || b.act === 'reel')
          return bot.send(
            d > 1.5
              ? to(b.pos.x, b.pos.z, d > 3)
              : { ...look, down: bot.alt() ? [Math.floor(bot.time()) % 3 ? 'melee' : 'heavy'] : [] },
          );
        if (b.tellT > 0 && b.tellT < 0.2 && p.act === 'none' && d < 6 && Math.random() < (bot.skill ?? 0.6) * 0.5) {
          if (!b.tellRed && d < 3 && Math.random() < 0.5) {
            hold = 7;
            return bot.send({ ...look, down: ['aim'] });
          }
          if (p.stam > 20) return bot.send({ ...look, mx: side, down: ['dodge'] });
        }
        if (p.hp < 50 && !p.over && d > 3.6 && (g.inv.has('salve') || g.inv.has('cloth')))
          return bot.send({ down: bot.alt() ? ['heal'] : [] });
        const m = M.filter((q) => !q.open).sort(
          (a, c) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(c.x - p.pos.x, c.z - p.pos.z),
        )[0];
        if (m && !bot.nomirror) {
          if (Math.hypot(m.at.x - p.pos.x, m.at.z - p.pos.z) > 0.7) return bot.send(to(m.at.x, m.at.z, p.stam > 40));
          if (d < 7) return bot.send({ ...bot.lookAt(m.x, m.y + 1.4, m.z, 0.5), down: bot.alt() ? ['interact'] : [] });
          return bot.send(look);
        }
        if (d < 2.2) return bot.send({ ...look, down: bot.alt() ? [Math.floor(bot.time()) % 4 ? 'melee' : 'heavy'] : [] });
        return bot.send(to(b.pos.x, b.pos.z));
      },
    );
    return g.ch.stage !== 'mirrors';
  },
  unlock() {
    const g = G(),
      F = g.ch.flags,
      L = g.world.ref.long;
    bot.los = true;
    bot.until(() => g.mode === 'play', 90);
    for (let i = 0; i < 14 && g.ch.stage === 'unlock'; i++) {
      if (bot.reloaded) return false;
      const k = [3, 4, 2, 1].find((q) => !(g.ch.flags.freed || []).includes(q));
      if (k) {
        const n = (g.ch.flags.freed || []).length;
        bot.use('break' + k);
        bot.until(() => (g.ch.flags.freed || []).length > n, 5);
        bot.say(
          `room ${k} ${(g.ch.flags.freed || []).length} hp ${Math.round(g.player.hp)} foes ${g.enemies.filter((e) => e.alive).length}`,
        );
      } else {
        bot.go(L.x, L.z + 2, { limit: 6, r: 1.5 });
        bot.until(() => g.ch.flags.t_quiet, 12);
        if (g.ch.flags.t_quiet) {
          bot.use('five');
          bot.until(() => g.ch.stage === 'books' && g.mode === 'play', 60);
        }
      }
    }
    void F;
    return g.ch.stage !== 'unlock';
  },
  books() {
    const g = G(),
      F = g.ch.flags;
    bot.until(() => g.mode === 'play', 30);
    if (!F.l_letter) bot.use('lk5_letter', { opt: true });
    if (!F.l_safe) bot.use('lk5_safe');
    bot.until(() => g.mode === 'play', 5);
    if (F.names5 === undefined) bot.use('shelves');
    bot.until(() => F.names5 !== undefined && !g.ch.bg && g.mode === 'play', 40);
    bot.until(() => !g.enemies.some((e) => e.alive && ['engaged', 'hunting'].includes(e.alert)), 30);
    bot.use('burn5');
    bot.until(() => g.ch.stage === 'wharf', 8);
    return g.ch.stage !== 'books';
  },
  wharf() {
    const g = G(),
      L = g.world.ref.long;
    bot.until(() => g.mode === 'play', 10);
    bot.go(L.x, L.z - L.hz - 2.4, { r: 1 });
    bot.until(() => g.ch.stage === 'end', 120);
    return g.ch.stage === 'end';
  },
  ridge6() {
    const g = G();
    bot.until(() => g.mode === 'play', 120);
    bot.go(0, 23.5);
    bot.until(() => g.ch.stage === 'accord' && g.mode === 'play', 90);
    return g.ch.stage !== 'ridge6';
  },
  accord(o) {
    const g = G(),
      F = g.ch.flags;
    bot.until(() => g.mode === 'play', 20);
    if (!o.quick) for (const id of ['lk6_slate', 'lk6_graves', 'loot:6g_cloth']) bot.use(id, { opt: true });
    if (!F.l_waybill) bot.use('lk6_waybill');
    bot.use('lk6_boxes', { opt: true });
    if (!F.heard6) bot.use('bulk');
    bot.until(() => F.heard6 && g.mode === 'play', 90);
    const press = () => bot.send({ down: ['sense'] });
    if (!g.sense.on) press();
    bot.until(
      () => g.sense.root > 30,
      12,
      () => bot.send({}),
    );
    bot.say('sense root ' + Math.round(g.sense.root) + ' on ' + g.sense.on);
    if (g.sense.on) press();
    bot.until(() => g.ch.stage === 'night6' && g.mode === 'play', 260);
    return g.ch.stage !== 'accord';
  },
  night6() {
    const g = G(),
      hold = () => g.ch.hymn && (!g.ch.hymn.on || g.ch.hymn.left < 0.9);
    bot.until(() => g.mode === 'play', 20);
    if (!bot.dash && !bot.go(0, -13.4, { run: false, hold, limit: 200 })) return false;
    bot.say('crossed the green, sus ' + g.ch.sus.toFixed(2));
    const F = g.ch.flags;
    if (!F.moved6) bot.use('pulpit', { run: false, hold });
    bot.until(() => g.ch.flags.moved6, 6);
    for (const id of ['lk6_sermon', 'lk6_coven']) bot.use(id, { opt: true, run: false, hold });
    for (let i = 0; i < 6 && g.ch.stage === 'night6' && !bot.reloaded; i++) {
      bot.until(
        () => g.ch.hymn && g.ch.hymn.on && g.ch.hymn.left > 3 && g.ch.hymn.len - g.ch.hymn.left > 0.4,
        30,
        () => bot.send({}),
      );
      const n = g.world.ref.hatch.out.length;
      bot.use('pin', { run: false });
      bot.until(
        () => g.world.ref.hatch.out.length > n || g.ch.stage !== 'night6',
        4,
        () => bot.send({}),
      );
    }
    bot.until(() => g.ch.stage === 'under' && g.mode === 'play', 60);
    return g.ch.stage !== 'night6';
  },
  under(o) {
    const g = G(),
      F = g.ch.flags,
      C = g.world.ref.under.cells;
    bot.los = true;
    bot.until(() => g.mode === 'play', 20);
    if (!o.quick) {
      bot.use('loot:6u_salve', { opt: true });
      bot.go(0.4, -125.6, { limit: 60 });
      if (g.player.pos.z > -128 && !bot.fight()) {
        bot.send({ down: ['sense'] });
        bot.until(
          () => (g.ch.flags.echo6 || []).length > 0,
          5,
          () => bot.send({}),
        );
        if (g.sense.on) bot.send({ down: ['sense'] });
        bot.say('echoes ' + JSON.stringify(g.ch.flags.echo6 || []));
      }
    }
    bot.go(0, -134, { limit: 60 });
    bot.until(() => !g.enemies.some((e) => e.alive && ['engaged', 'hunting'].includes(e.alert)), 40);
    bot.use('loot:6u_ball', { opt: true });
    if (!o.quick) bot.use('lk6_keeper', { opt: true });
    if (!F.key6) {
      // the odd one out, unless he is asked to blunder
      const L = o.wrong ? [...C].sort((a, b) => (a.i === F.deacon) - (b.i === F.deacon)) : C.filter((c) => c.i === F.deacon);
      for (const c of L) {
        if (bot.reloaded) return false;
        if (!F['vd' + c.i]) bot.use('vd' + c.i);
        bot.until(() => g.ch.flags['vd' + c.i], 4);
        bot.wait(2);
        bot.until(() => !g.enemies.some((e) => e.alive && ['engaged', 'hunting'].includes(e.alert)), 40);
      }
      bot.until(() => g.ch.flags.key6, 6);
    }
    bot.use('bar6');
    bot.until(() => g.ch.stage === 'chamber', 8);
    return g.ch.stage !== 'under';
  },
  chamber() {
    const g = G();
    bot.los = false;
    bot.until(() => g.mode === 'play', 10);
    bot.go(0, -153.4, { limit: 20 });
    bot.until(() => g.ch.stage === 'shepherd' && g.mode === 'play', 300);
    return g.ch.stage !== 'chamber';
  },
  shepherd() {
    const g = G(),
      J = { snap: 0, grip: 0 };
    let last = '',
      side = 1,
      hold = 0,
      sl = 0;
    bot.until(
      () => g.ch.stage !== 'shepherd',
      bot.cap || 420,
      () => {
        const b = g.boss,
          p = g.player,
          s = g.sense;
        if (!b?.active || g.mode !== 'play') return bot.send({});
        const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z),
          look = bot.lookAt(b.pos.x, 1.5, b.pos.z, 0.4);
        if (b.act !== last) {
          if (bot.trace)
            bot.say(`${b.act} ph${b.phase} d${d.toFixed(1)} hp${Math.round(p.hp)} ${Math.round(b.hp)} root${Math.round(s.root)}`);
          if (b.act === 'open') J.snap++;
          if (b.act === 'change' || b.act === 'spent')
            bot.say(`${b.act} ph${b.phase} hp ${Math.round(p.hp)} snaps ${J.snap} held ${b.held().length} grips ${J.grip}`);
          last = b.act;
          side = Math.random() < 0.5 ? 1 : -1;
        }
        if (s.grip > 0 && !sl) J.grip++;
        sl = s.grip > 0;
        const to = (x, z, run, L = look) => {
          const y = Math.atan2(x - p.pos.x, z - p.pos.z) - g.cam.yaw;
          return { ...L, mx: -Math.sin(y), my: Math.cos(y), down: run ? ['sprint'] : [] };
        };
        if (hold > 0) {
          hold--;
          return bot.send({ ...look, down: ['aim'] });
        }
        if (b.tellT > 0 && b.tellT < 0.2 && p.act === 'none' && d < 7 && Math.random() < (bot.skill ?? 0.6) * 0.5) {
          if (!b.tellRed && d < 3 && Math.random() < 0.5) {
            hold = 7;
            return bot.send({ ...look, down: ['aim'] });
          }
          if (p.stam > 20) return bot.send({ ...look, mx: side, down: ['dodge'] });
        }
        const w = b.waveT * 7.2;
        if (
          b.waveT < 1.1 &&
          Math.abs(w - d) < 1.1 &&
          w < d &&
          p.act === 'none' &&
          p.stam > 20 &&
          Math.random() < (bot.skill ?? 0.6)
        )
          return bot.send({ ...look, mx: side, down: ['dodge'] });
        if (p.hp < 50 && !p.over && d > 3.6 && (g.inv.has('salve') || g.inv.has('cloth')))
          return bot.send({ down: bot.alt() ? ['heal'] : [] });
        // anybody sent to fetch him comes first when they are close
        const k = b.flock.filter((q) => !q.ring && !q.freed && Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < 2.2)[0];
        if (k && !b.kneeling) {
          bot.fight();
          return;
        }
        if (b.kneeling || (b.phase === 3 && !b.shielded))
          return bot.send(
            d > 1.5
              ? to(b.pos.x, b.pos.z, d > 3)
              : { ...look, down: bot.alt() ? [Math.floor(bot.time()) % 3 ? 'melee' : 'heavy'] : [] },
          );
        const v = b.voice;
        if (v && !bot.novoice) {
          // he has to listen before he knows which
          if (J.known !== v) {
            if (!s.on && s.can) return bot.send({ ...look, down: bot.alt() ? ['sense'] : [] });
            if (s.on && s.k > 0.6) J.known = v;
            return bot.send(look);
          }
          if (s.on) return bot.send({ ...look, down: bot.alt() ? ['sense'] : [] });
          const e = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z),
            L = bot.lookAt(v.pos.x, 1.3, v.pos.z, 0.5);
          if (e > 1.5) return bot.send(to(v.pos.x, v.pos.z, p.stam > 30, L));
          return bot.send({ ...L, down: bot.alt() ? ['melee'] : [] });
        }
        if (d < 2.2) return bot.send({ ...look, down: bot.alt() ? ['melee'] : [] });
        return bot.send(to(b.pos.x, b.pos.z));
      },
    );
    return g.ch.stage !== 'shepherd';
  },
  bluff7() {
    const g = G(),
      B = g.world.ref.barn7;
    bot.until(() => g.mode === 'play', 120);
    bot.go(2, 42, { run: false, limit: 160 });
    bot.until(() => !g.enemies.some((e) => e.alive && ['engaged', 'hunting', 'searching'].includes(e.alert)), 60);
    bot.go(B.x + 7, B.z, { run: false });
    bot.until(() => g.ch.stage === 'barn7' && g.mode === 'play', 140);
    return g.ch.stage !== 'bluff7';
  },
  barn7(o) {
    const g = G(),
      F = g.ch.flags,
      calm = () => bot.until(() => !g.enemies.some((e) => e.alive && ['engaged', 'hunting', 'searching'].includes(e.alert)), 60);
    bot.los = true;
    bot.until(() => g.mode === 'play', 20);
    if (!o.quick) for (const id of ['lk7_list', 'talk_kit', 'talk_june', 'lk7_bill']) bot.use(id, { opt: true });
    if (!F.key7) {
      bot.use('key7');
      calm();
    }
    if (!o.quick) for (const id of ['lk7_desk', 'loot:7s_ball', 'loot:7s_salve']) bot.use(id, { opt: true });
    calm();
    if (g.ch.flags.key7 && !g.ch.flags.box7) bot.use('box7');
    bot.until(() => g.ch.stage !== 'barn7' && g.mode === 'play', 90);
    return g.ch.stage !== 'barn7';
  },
  wharf7() {
    const g = G();
    bot.until(() => g.mode === 'play', 20);
    bot.use('chain7');
    bot.until(() => !g.enemies.some((e) => e.alive && ['engaged', 'hunting', 'searching'].includes(e.alert)), 60);
    if (g.ch.stage === 'wharf7' && g.mode === 'play') bot.use('chain7');
    bot.until(() => g.ch.stage === 'stand7' && g.mode === 'play', 260);
    bot.los = false;
    return g.ch.stage !== 'wharf7';
  },
  stand7() {
    const g = G();
    bot.until(() => g.mode === 'play', 40);
    bot.until(
      () => g.ch.flags.refused || g.ch.stage !== 'stand7',
      260,
      () => {
        if (g.mode !== 'play') return bot.send({});
        if (!bot.fight()) bot.send({});
      },
    );
    bot.until(() => g.mode === 'play' && (g.ch.flags.refused || g.ch.stage !== 'stand7'), 90);
    bot.say('refused ' + g.ch.flags.refused + ' hp ' + Math.round(g.player.hp));
    for (let i = 0; i < 8 && g.ch.stage === 'stand7' && !bot.reloaded; i++) {
      bot.use('haul7', { opt: true });
      bot.until(
        () => g.ch.stage !== 'stand7',
        14,
        () => {
          if (g.mode !== 'play') return bot.send({});
          const e = g.enemies.some((q) => q.alive && Math.hypot(q.pos.x - g.player.pos.x, q.pos.z - g.player.pos.z) < 3.4);
          if (e && bot.fight()) return;
          bot.send({ down: ['interact'] });
        },
      );
    }
    bot.until(() => g.ch.stage !== 'stand7' && g.mode === 'play', 60);
    return g.ch.stage !== 'stand7';
  },
  moses7() {
    const g = G();
    bot.until(() => g.mode === 'play', 60);
    bot.use('sit7');
    bot.until(() => g.ch.stage === 'drowned' && g.mode === 'play', 260);
    return g.ch.stage !== 'moses7';
  },
  drowned() {
    const g = G(),
      J = { pin: 0, held: 0, taken: 0, grip: 0 };
    let last = '',
      side = 1,
      hold = 0;
    bot.until(
      () => g.ch.stage !== 'drowned',
      bot.cap || 420,
      () => {
        const b = g.boss,
          p = g.player;
        if (!b?.active || g.mode !== 'play') return bot.send({});
        const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z),
          look = bot.lookAt(b.pos.x, 1.0, b.pos.z, 0.4);
        if (b.act !== last) {
          if (bot.trace) bot.say(`${b.act} ph${b.phase} hp${Math.round(p.hp)} ${Math.round(b.hp)} hull${Math.round(g.ch.hull)}`);
          if (b.act === 'pinned') J.pin++;
          if (b.act === 'grip') J.grip++;
          if (b.act === 'last')
            bot.say(
              `last hp ${Math.round(p.hp)} hull ${Math.round(g.ch.hull)} ferry ${g.ch.ferry.k.toFixed(2)} ${JSON.stringify(J)}`,
            );
          last = b.act;
          side = Math.random() < 0.5 ? 1 : -1;
        }
        const to = (x, z, run, L = look) => {
          const y = Math.atan2(x - p.pos.x, z - p.pos.z) - g.cam.yaw;
          return { ...L, mx: -Math.sin(y), my: Math.cos(y), down: run ? ['sprint'] : [] };
        };
        if (b.beaten)
          return d > 2.6 ? bot.send(to(b.pos.x, b.pos.z + 1, false)) : bot.send({ ...look, down: bot.alt() ? ['interact'] : [] });
        if (hold > 0) {
          hold--;
          return bot.send({ ...look, down: ['aim'] });
        }
        // most of the time he remembers to stand still for the voices
        if (b.act === 'call') return bot.send({ ...look, down: b.actT > 0.9 && !bot.deafen ? ['aim'] : [] });
        if (b.tellT > 0 && b.tellT < 0.22 && p.act === 'none' && Math.random() < (bot.skill ?? 0.6) * 0.5) {
          if (!b.tellRed && Math.random() < 0.5) {
            hold = 7;
            return bot.send({ ...look, down: ['aim'] });
          }
          if (p.stam > 20) return bot.send({ ...look, mx: side, down: ['dodge'] });
        }
        const near = g.enemies.some((q) => q.alive && Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < 2.6);
        const open = b.act === 'down' || b.act === 'pinned' || b.gripped || (b.act === 'slam' && b.tellT <= 0 && b.actT > 1.2);
        if (p.hp < 50 && !p.over && !open && (g.inv.has('salve') || g.inv.has('cloth')))
          return bot.send({ down: bot.alt() ? ['heal'] : [] });
        if (near && !b.gripped && bot.fight()) return;
        if (b.act === 'down' && !bot.nopin) {
          const A = g.world.ref.irons7.find((q) => q.up && Math.hypot(q.home.x - b.H.x, (q.home.z - b.H.z) * 0.62) < 1.8);
          if (A) {
            const e = Math.hypot(A.x - p.pos.x, A.z - p.pos.z);
            return e > 1.2 ? bot.send(to(A.x, A.z, true)) : bot.send({ ...look, down: bot.alt() ? ['interact'] : [] });
          }
        }
        if (open)
          return bot.send(
            d > b.radius + 0.9
              ? to(b.pos.x, b.pos.z, d > 3)
              : { ...look, down: bot.alt() ? [Math.floor(bot.time()) % 3 ? 'melee' : 'heavy'] : [] },
          );
        // otherwise wait under an iron for it to come down there
        const A = g.world.ref.irons7.find((q) => q.up);
        const x = A && !bot.nopin ? A.home.x : 13,
          z = A && !bot.nopin ? A.home.z + 2.2 : -30;
        if (Math.hypot(x - p.pos.x, z - p.pos.z) > 1) return bot.send(to(x, z));
        if (g.inv.gun && bot.alt()) return bot.send(look);
        return bot.send(look);
      },
    );
    bot.until(() => g.ch.stage === 'end', 200);
    return g.ch.stage === 'end';
  },
  // ---- Chapter Eight
  ridge8() {
    const g = G();
    bot.go(1, -79, { limit: 60 });
    bot.until(() => !g.enemies.some((e) => e.alive && ['engaged', 'hunting'].includes(e.alert)), 30);
    bot.go(0, -56, { limit: 60 });
    bot.until(() => g.ch.stage === 'bridge8' && g.mode === 'play', 90);
    return g.ch.stage !== 'ridge8';
  },
  bridge8() {
    const g = G(),
      F = g.ch.flags;
    if (!F.voice8) {
      bot.go(-0.7, -42, { run: false, limit: 60 });
      bot.go(-0.4, -34, { run: false, limit: 60 });
      bot.use('fire8', { run: false });
      bot.until(() => g.mode === 'play' && F.voice8, 120);
    }
    if (F.voice8) {
      const hot = () => g.enemies.some((e) => e.alive && !e.hiddenFoe && ['engaged', 'hunting'].includes(e.alert));
      for (let i = 0; i < 240 && hot(); i++) {
        const near = g.enemies.filter((e) => e.alive && e.dark && Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z) < 6).length;
        if (near && !g.sense.on && g.sense.can && !F.broke8) bot.send({ down: ['sense'] });
        else if (g.sense.on) bot.send({ down: g.use.cur?.id === 'break' && bot.alt() ? ['interact'] : [] });
        else if (!bot.menus() && !bot.fight()) bot.send({});
      }
      bot.until(() => !hot(), 60);
      bot.go(-9.8, -30.4, { limit: 40 });
      bot.go(-10.5, -17, { limit: 40 });
      bot.until(() => g.ch.stage !== 'bridge8', 6);
    }
    return g.ch.stage !== 'bridge8';
  },
  quart8() {
    const g = G(),
      calm = () => bot.until(() => !g.enemies.some((e) => e.alive && !e.hiddenFoe && ['engaged', 'hunting', 'searching'].includes(e.alert)), 60);
    const f = (k) => g.ch.flags[k];
    if (!f('bunk8')) {
      calm();
      bot.use('bar8');
      bot.until(() => f('hands8') !== undefined && g.mode === 'play', 200);
      bot.wait(1);
    }
    if (f('hands8') === undefined) bot.until(() => f('hands8') !== undefined && g.mode === 'play', 200);
    if (!f('wax8')) {
      calm();
      bot.use('wax8');
      bot.until(() => f('wax8') && g.mode === 'play', 60);
    }
    if (f('wax8') && !f('print8')) {
      calm();
      bot.use('lock8');
      bot.until(() => f('print8'), 5);
    }
    if (f('print8') && !f('key8')) {
      calm();
      for (let i = 0; i < 5 && !g.ch.hot8 && !f('key8'); i++) {
        bot.go(-3.9, 1.6, { r: 0.5, limit: 40 });
        for (let k = 0; k < 130 && !g.ch.hot8; k++) {
          if (bot.menus() || bot.fight()) continue;
          const q = g.world.ref.forge8;
          bot.send({ ...bot.lookAt(q.x, q.y, q.z, 0.4), down: g.use.cur?.id === 'heat8' ? ['interact'] : [] });
        }
      }
      for (let i = 0; i < 12 && !f('key8'); i++) {
        bot.use('beat8', { opt: true });
        bot.wait(0.8);
      }
      bot.until(() => f('key8'), 5);
    }
    if (f('key8')) {
      calm();
      bot.use('lock8');
      bot.until(() => g.ch.stage !== 'quart8', 6);
    }
    return g.ch.stage !== 'quart8';
  },
  pay8() {
    const g = G();
    bot.until(() => g.ch.stage !== 'pay8' && g.mode === 'play', 200);
    return g.ch.stage !== 'pay8';
  },
  iron8() {
    const g = G(),
      J = { tap: 0, hot: 0, off: 0, brk: 0 };
    if (!g.boss) {
      bot.go(2.5, 4.6, { limit: 60 });
      bot.go(2.4, 0.6, { limit: 20 });
      bot.until(() => g.boss?.active && g.mode === 'play', 60);
    }
    let last = '',
      side = 1,
      hold = 0,
      left = g.boss?.left ?? 6,
      hot = false;
    bot.until(
      () => g.ch.stage !== 'iron8',
      bot.cap || 420,
      () => {
        const b = g.boss,
          p = g.player,
          R = g.world.ref;
        if (!b || g.mode !== 'play') return bot.send({});
        const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z),
          look = bot.lookAt(b.pos.x, 1.3, b.pos.z, 0.4);
        if (b.soft && !hot) J.hot++;
        hot = b.soft;
        if (b.left !== left) (J.off++, (left = b.left), bot.say(`plates ${left} hp ${Math.round(p.hp)} ${JSON.stringify(J)}`));
        if (b.act !== last) {
          if (bot.trace) bot.say(`${b.act} ph${b.phase} d${d.toFixed(1)} hp${Math.round(p.hp)} ${Math.round(b.hp)} heat${b.heat.toFixed(2)}`);
          last = b.act;
          side = Math.random() < 0.5 ? 1 : -1;
        }
        const to = (x, z, run, L = look) => {
          const n = g.world.nav.path(p.pos.x, p.pos.z, x, z, 3000)?.[0] || [x, z];
          const y = Math.atan2(n[0] - p.pos.x, n[1] - p.pos.z) - g.cam.yaw;
          return { ...L, mx: -Math.sin(y), my: Math.cos(y), down: run ? ['sprint'] : [] };
        };
        if (b.act === 'spent') return d > 2 ? bot.send(to(b.pos.x, b.pos.z)) : bot.send({ ...look, down: bot.alt() ? ['interact'] : [] });
        if (hold > 0) {
          hold--;
          return bot.send({ ...look, down: ['aim'] });
        }
        if (b.tellT > 0 && b.tellT < 0.22 && p.act === 'none' && d < 8 && Math.random() < (bot.skill ?? 0.6) * 0.5) {
          if (!b.tellRed && Math.random() < 0.5) {
            hold = 7;
            return bot.send({ ...look, down: ['aim'] });
          }
          if (p.stam > 20) return bot.send({ ...look, mx: side, down: ['dodge'] });
        }
        if (p.hp < 50 && !p.over && d > 3 && (g.inv.has('salve') || g.inv.has('cloth'))) return bot.send({ down: bot.alt() ? ['heal'] : [] });
        const near = g.enemies.some((q) => q.alive && Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < 2.4);
        if (near && bot.fightAdds()) return;
        const strike = b.kneeling || b.soft || b.brittle > 0 || !b.left;
        if (strike)
          return bot.send(d > 1.9 ? to(b.pos.x, b.pos.z, d > 3) : { ...look, down: bot.alt() ? [Math.floor(bot.time()) % 3 ? 'heavy' : 'melee'] : [] });
        if (g.ch.tap < 0 && g.ch.fill <= 0) {
          const e = Math.hypot(1.6 - p.pos.x, -22.9 - p.pos.z);
          if (g.use.cur?.id === 'tap8' && p.act === 'none') {
            if (bot.alt()) J.tap++;
            return bot.send({ ...bot.lookAt(0.6, 0.8, -24, 0.4), down: bot.alt() ? ['interact'] : [] });
          }
          return bot.send(to(1.6, -22.9, e > 3, e < 1.5 ? bot.lookAt(0.6, 0.8, -24, 0.4) : look));
        }
        // keep the run of iron between the two of them
        const s = b.pos.x > 0 ? -1 : 1;
        const z = Math.max(-21, Math.min(-7, b.pos.z));
        if (g.ch.tap >= 0) return bot.send(to(s * 3.2, z + 1.5, true));
        return bot.send(Math.hypot(s * 5 - p.pos.x, -12 - p.pos.z) > 1.5 ? to(s * 5, -12, d < 3) : look);
      },
    );
    return g.ch.stage !== 'iron8';
  },
  boy8() {
    const g = G(),
      F = () => g.ch.flags;
    bot.until(() => g.mode === 'play', 100);
    if (!F().gate8) {
      bot.use('cage8');
      bot.until(() => F().gate8, 6);
    }
    if (!F().under8) {
      bot.use('under8');
      bot.until(() => F().under8 && g.mode === 'play', 10);
    }
    bot.go(0, 89.4, { run: false, limit: 40 });
    bot.until(() => g.ch.stage === 'end', 200);
    return g.ch.stage === 'end';
  },
  // ---- Chapter Nine
  drift9() {
    const g = G(),
      calm = () => bot.until(() => !g.enemies.some((e) => e.alive && !e.hiddenFoe && ['engaged', 'hunting', 'searching'].includes(e.alert)), 60);
    if (bot.wrong && !g.ch.flags.t_wrong0) {
      bot.go(12, 92.6, { limit: 40 });
      calm();
    }
    for (const [x, z] of [[0, 104], [-2, 92], [-4, 82], [0, 73], [3, 64], [0, 54], [0, 40]]) {
      if (g.ch.stage !== 'drift9') break;
      bot.go(x, z, { limit: 60 });
      calm();
    }
    bot.until(() => g.ch.stage !== 'drift9', 6);
    return g.ch.stage !== 'drift9';
  },
  ward9() {
    const g = G(),
      f = (k) => g.ch.flags[k],
      calm = () => bot.until(() => !g.enemies.some((e) => e.alive && !e.hiddenFoe && ['engaged', 'hunting', 'searching'].includes(e.alert)), 90);
    calm();
    if (!f('easter9')) {
      bot.use('easter9', { limit: 60 });
      bot.until(() => f('easter9') && g.mode === 'play', 120);
    }
    if (f('easter9') && !bot.nocall)
      for (const id of ['se0', 'se2', 'sw0', 'sw1', 'sw2']) {
        if (f('up_' + id)) continue;
        calm();
        const u = g.use.list.find((q) => q.id === 'held_' + id);
        bot.go(u.x, u.z, { r: 1.4, limit: 50 });
        for (let i = 0; i < 260 && !f('up_' + id); i++) {
          if (bot.menus() || bot.fight()) continue;
          const L = bot.lookAt(u.x, u.y, u.z, 0.4);
          if (!f('nm_' + id)) bot.send({ ...L, down: !g.sense.on && g.sense.can && bot.alt() ? ['sense'] : [] });
          else if (g.sense.on) bot.send({ ...L, down: bot.alt() ? ['sense'] : [] });
          else bot.send({ ...L, down: g.use.cur?.id === 'held_' + id ? ['interact'] : [], my: g.use.cur?.id === 'held_' + id ? 0 : 0.4 });
        }
        if (!f('up_' + id)) bot.say('left ' + id + ' cur ' + g.use.cur?.id);
      }
    if (!f('l_smith')) bot.use('lk9_smith', { opt: true });
    if (!f('l_family')) bot.use('lk9_family', { opt: true });
    for (const k of ['sarah', 'samuel', 'isaiah'])
      if (!f('pl_' + k)) {
        calm();
        bot.use('plate_' + k);
        bot.until(() => f('pl_' + k), 3);
      }
    calm();
    bot.use('hang9');
    bot.until(() => g.ch.stage !== 'ward9', 8);
    return g.ch.stage !== 'ward9';
  },
  parlor9() {
    const g = G(),
      F = () => g.ch.flags;
    bot.until(() => g.mode === 'play', 60);
    if (F().papers9 === undefined) {
      bot.go(0, -6.4, { limit: 40 });
      bot.until(() => F().papers9 !== undefined && g.mode === 'play', 260);
    }
    if (F().papers9 !== undefined) {
      bot.use('lk9_letter', { opt: true });
      bot.go(0, -26, { limit: 40 });
      bot.until(() => g.ch.stage !== 'parlor9', 5);
    }
    return g.ch.stage !== 'parlor9';
  },
  heart9() {
    const g = G(),
      F = () => g.ch.flags,
      J = { brk: 0, call: 0 };
    bot.until(() => g.mode === 'play', 60);
    if (!F().phase9) {
      bot.go(0, -40, { limit: 40 });
      bot.go(18, -56, { limit: 60 });
      bot.go(12, -62, { limit: 40 });
      bot.until(() => F().phase9 && g.mode === 'play', 200);
    }
    let last = '',
      side = 1,
      hold = 0,
      ph = 0;
    bot.until(
      () => g.ch.stage !== 'heart9' || F().phase9 === 4,
      bot.cap || 600,
      () => {
        const b = g.boss,
          p = g.player,
          R = g.world.ref;
        if (g.mode === 'pause') return bot.send({ down: bot.alt() ? ['back'] : [] });
        if (g.mode !== 'play') return bot.send({});
        if (F().phase9 !== ph) bot.say(`phase ${(ph = F().phase9)} hp ${Math.round(p.hp)} ${JSON.stringify(J)}`);
        const to = (x, z, run, L) => {
          const n = g.world.nav.path(p.pos.x, p.pos.z, x, z, 4000)?.[0] || [x, z],
            y = Math.atan2(n[0] - p.pos.x, n[1] - p.pos.z) - g.cam.yaw;
          return { ...(L || bot.lookAt(x, p.pos.y + 1.2, z, 0.3)), mx: -Math.sin(y), my: Math.cos(y), down: run ? ['sprint'] : [] };
        };
        if (F().phase9 === 1) {
          if (p.act === 'grab') return bot.send({ down: bot.alt() ? ['interact'] : [] });
          const id = g.use.cur?.id;
          if (id === 'liberate') {
            if (bot.alt()) J.call++;
            return bot.send({ down: ['interact'] });
          }
          if (id === 'break') return (J.brk++, bot.send({ down: bot.alt() ? ['interact'] : [] }));
          const K = g.enemies.filter((e) => e.alive && e.kneeling && e.nm).sort((a, c) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z))[0];
          if (K && !bot.nocall) return bot.send(to(K.pos.x, K.pos.z, true));
          const near = g.enemies.filter((e) => e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 6).length;
          if (!bot.nocall && near && !g.sense.on && g.sense.can && g.sense.root < 60) return bot.send({ down: bot.alt() ? ['sense'] : [] });
          if (g.sense.on && near) return bot.fight() || bot.send({});
          if (!bot.fight()) bot.send(Math.hypot(p.pos.x - 2, p.pos.z + 57) > 5 ? to(2, -57) : {});
          return;
        }
        if (!b?.active) return bot.send({});
        const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z),
          look = bot.lookAt(b.pos.x, b.pos.y + 1.6, b.pos.z, 0.4);
        if (b.act !== last) {
          if (bot.trace) bot.say(`${b.act} ph${b.phase} d${d.toFixed(1)} hp${Math.round(p.hp)} ${Math.round(b.body)} feed${b.feed} stood${b.stood}`);
          last = b.act;
          side = Math.random() < 0.5 ? 1 : -1;
        }
        if (hold > 0) return (hold--, bot.send({ ...look, down: ['aim'] }));
        if (b.phase === 3 && b.waveT < 2 && Math.abs(d - b.waveT * 11) < 3.2 && Math.random() < 0.8) return ((hold = 8), bot.send({ ...look, down: ['aim'] }));
        const sp = b.spikes.find((s) => s.t < 0.1 && Math.hypot(s.x - p.pos.x, s.z - p.pos.z) < s.ring.userData.r + 0.4);
        if (sp && p.stam > 15 && Math.random() < 0.7) return bot.send({ ...look, mx: side, down: sp.t > -0.45 && bot.alt() ? ['dodge'] : ['sprint'] });
        if (b.tellT > 0 && b.tellT < 0.22 && p.act === 'none' && d < (b.phase === 3 ? 9 : 5) && Math.random() < (bot.skill ?? 0.6) * 0.6) {
          if (!b.tellRed && Math.random() < 0.5) return ((hold = 7), bot.send({ ...look, down: ['aim'] }));
          if (p.stam > 20) return bot.send({ ...look, mx: side, down: ['dodge'] });
        }
        if (p.hp < 50 && !p.over && !b.kneeling && (g.inv.has('salve') || g.inv.has('cloth')) && d > 3) return bot.send({ down: bot.alt() ? ['heal'] : [] });
        const hit = () => (d > (b.phase === 3 ? 1.6 + 1.5 * (b.size / 3.9) : 1.8) ? bot.send(to(b.pos.x, b.pos.z, d > 3, look)) : bot.send({ ...look, down: bot.alt() ? [Math.floor(bot.time()) % 3 ? 'heavy' : 'melee'] : [] }));
        if (b.phase === 3) {
          if (b.kneeling || g.ch.lastUp >= 0) return hit();
          const I = Object.values(R.isles9)
            .filter((q) => !(F().stood9 || []).includes(q.id))
            .sort((a, c) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(c.x - p.pos.x, c.z - p.pos.z))[0];
          if (!I) return bot.send(look);
          if (g.use.cur?.id === 'isle9_' + I.id) return bot.send({ ...bot.lookAt(I.who.x, I.y + 1.2, I.who.z, 0.4), down: ['interact'] });
          return bot.send(to(I.front.x, I.front.z, true));
        }
        if (b.kneeling) return hit();
        const Q = R.heart9.feeders.filter((q) => q.m.visible).sort((a, c) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(c.x - p.pos.x, c.z - p.pos.z))[0];
        if (Q) {
          if (g.use.cur?.id?.startsWith('feed9') && p.act === 'none') return bot.send({ ...bot.lookAt(Q.x, Q.y + 1, Q.z, 0.4), down: bot.alt() ? ['interact'] : [] });
          return bot.send(to(Q.x, Q.z, true));
        }
        return hit();
      },
    );
    bot.until(() => g.mode === 'play', 60);
    if (F().phase9 === 4) {
      if (bot.wrong) for (let i = 0; i < 3; i++) (bot.use('away9', { opt: true }), bot.wait(1));
      bot.wait(3);
      bot.go(0, -67.6, { limit: 40 });
      bot.go(0, -69.6, { limit: 8, r: 0.5 });
      bot.until(() => g.ch.stage === 'end', 200);
    }
    return g.ch.stage === 'end';
  },
  // ---- Chapter Ten
  room10() {
    const g = G(),
      F = () => g.ch.flags,
      calm = () => bot.until(() => !g.enemies.some((e) => e.alive), 120);
    bot.until(() => g.mode === 'play', 160);
    bot.wait(5);
    for (const id of ['spirits', 'iron', 'salt'])
      if (!F()['j_' + id]) {
        calm();
        bot.use('jar_' + id, { limit: 60 });
        bot.until(() => F()['j_' + id], 3);
      }
    bot.until(() => (F().wv10 || 0) >= (game.settings.difficulty === 'story' ? 2 : game.settings.difficulty === 'harrowing' ? 4 : 3), 240);
    calm();
    if (!F().l_desk) bot.use('desk10', { opt: true });
    bot.use('give10', { limit: 40 });
    bot.until(() => g.ch.stage !== 'room10', 200);
    return g.ch.stage !== 'room10';
  },
  house10() {
    const g = G(),
      R = [1, 2, 1];
    bot.until(() => g.mode === 'play', 60);
    for (let i = 0; i < 12 && g.ch.stage === 'house10'; i++) {
      const k = g.ch.room,
        w = bot.wrong && i < 2 ? (R[k] + 1) % 3 : R[k];
      bot.use(`dr10_${k}_${w}`, { limit: 30 });
      bot.until(() => g.ch.stage !== 'house10' || (g.mode === 'play' && !g.ch.shut10), 200);
    }
    return g.ch.stage !== 'house10';
  },
  hand10() {
    const g = G(),
      F = () => g.ch.flags,
      hold = (id, done, lim) =>
        bot.until(done, lim, () => {
          const u = g.use.list.find((q) => q.id === id);
          if (g.mode !== 'play') return bot.send({});
          bot.send({ ...bot.lookAt(u.x, u.y, u.z, 0.4), down: g.use.cur?.id === id ? ['interact'] : [], my: g.use.cur?.id === id ? 0 : 0.6 });
        });
    bot.until(() => g.mode === 'play', 60);
    for (const u of g.use.list.filter((q) => q.id.startsWith('by10_'))) {
      const id = u.id.slice(5);
      if ((F().by10 || []).includes(id)) continue;
      bot.go(u.x, u.z, { r: 1.6, limit: 30, run: false });
      hold(u.id, () => (F().by10 || []).includes(id), 14);
    }
    bot.wait(4);
    bot.go(44.6, -200, { limit: 40, run: false });
    hold('wall10', () => g.ch.stage !== 'hand10' || g.mode !== 'play', 30);
    bot.until(() => g.ch.stage !== 'hand10', 200);
    return g.ch.stage !== 'hand10';
  },
  run10() {
    const g = G(),
      F = () => g.ch.flags,
      J = { cut: 0 };
    bot.until(() => g.mode === 'play', 100);
    const WAY = { 0: [0, 74], 1.5: [0, 44], 2.5: [-5.4, 20], 4: [0, -17] };
    let ph = -1,
      side = 1;
    bot.until(
      () => g.ch.stage !== 'run10',
      bot.cap || 500,
      () => {
        const b = g.boss,
          p = g.player,
          n = F().st10 || 0;
        if (g.mode !== 'play') return bot.send({});
        if (n !== ph) bot.say(`st ${(ph = n)} hp ${Math.round(p.hp)} tries ${F().tries10 || 0} t${Math.round(bot.time())}`);
        const to = (x, z, run, L) => {
          const q = g.world.nav.path(p.pos.x, p.pos.z, x, z, 4000)?.[0] || [x, z],
            y = Math.atan2(q[0] - p.pos.x, q[1] - p.pos.z) - g.cam.yaw;
          return { ...(L || bot.lookAt(x, p.pos.y + 1.2, z, 0.3)), mx: -Math.sin(y), my: Math.cos(y), down: run ? ['sprint'] : [] };
        };
        if (!b?.active) {
          const w = WAY[n];
          return bot.send(w ? to(w[0], w[1], true) : {});
        }
        const L = b.limbs.find((l) => (l.s === 'rise' || l.s === 'fall') && l.ring.visible && Math.hypot(l.to.x - p.pos.x, l.to.z - p.pos.z) < 1.9);
        if (L && p.stam > 15 && Math.random() < (bot.skill ?? 0.6) * 1.3) return bot.send({ mx: side, down: L.t > 0.75 && bot.alt() ? ['dodge'] : ['sprint'] });
        if (!L) side = Math.random() < 0.5 ? 1 : -1;
        const sw = b.limbs.find((l) => l.s === 'sweep');
        if (sw && sw.t > 0.85 && Math.random() < 0.15) return bot.send({ mx: side, down: bot.alt() ? ['dodge'] : [] });
        if (p.hp < 45 && !p.over && (g.inv.has('salve') || g.inv.has('cloth'))) return bot.send({ down: bot.alt() ? ['heal'] : [] });
        const grab = b.limbs.some((l) => l.s === 'grab');
        if (!b.hiddenFoe) {
          const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z),
            look = bot.lookAt(b.pos.x, b.pos.y + 0.8, b.pos.z, 0.4);
          if (n === 2 && !grab && d > 5 && g.use.cur?.id === 'winch10') return bot.send({ down: ['interact'] });
          if (d < 16) return d > 1.9 ? bot.send(to(b.pos.x, b.pos.z, true, look)) : bot.send({ ...look, down: bot.alt() ? [Math.floor(bot.time()) % 3 ? 'heavy' : 'melee'] : [] });
        }
        if (n === 2) {
          const q = g.world.ref.wheel10;
          if (g.use.cur?.id === 'winch10') return bot.send({ ...bot.lookAt(q.x, q.y, q.z, 0.4), down: ['interact'] });
          return bot.send(to(q.x, q.z, true));
        }
        bot.send({});
      },
    );
    return g.ch.stage !== 'run10';
  },
  river10() {
    const g = G();
    bot.until(() => g.mode === 'play', 100);
    for (const k of ['ruth', 'solomon', 'sarah']) (bot.use('tk10_' + k, { opt: true }), bot.wait(3));
    bot.go(-4, -38, { limit: 40 });
    bot.use('boat10', { limit: 20 });
    bot.until(() => g.ch.stage === 'end', 260);
    return g.ch.stage === 'end';
  },
  // ---- the epilogue
  shop11() {
    const g = G(),
      F = () => g.ch.flags;
    bot.until(() => g.mode === 'play', 160);
    bot.until(
      () => g.ch.stage !== 'shop11' || F().sh11 >= 3,
      160,
      () => {
        const s = F().sh11 || 0,
          id = s === 0 ? (g.ch.heat < 0.62 ? 'bellows11' : 'take11') : s === 1 ? 'strike11' : 'quench11',
          u = g.use.list.find((q) => q.id === id),
          p = g.player,
          d = Math.hypot(u.x - p.pos.x, u.z - p.pos.z),
          L = bot.lookAt(u.x, u.y, u.z, 0.4);
        if (g.mode !== 'play') return bot.send({});
        if (g.use.cur?.id === id) return bot.send({ ...L, down: id === 'bellows11' || bot.alt() ? ['interact'] : [] });
        const n = g.world.nav.path(p.pos.x, p.pos.z, u.x, u.z, 4000)?.[0] || [u.x, u.z],
          y = Math.atan2(n[0] - p.pos.x, n[1] - p.pos.z) - g.cam.yaw;
        bot.send({ ...L, ...(d > 0.8 ? { mx: -Math.sin(y) * 0.6, my: Math.cos(y) * 0.6 } : {}) });
      },
    );
    bot.until(() => g.ch.stage !== 'shop11', 200);
    return g.ch.stage !== 'shop11';
  },
  town11() {
    const g = G(),
      F = () => g.ch.flags;
    bot.until(() => g.mode === 'play', 60);
    bot.use('letter11', { opt: true });
    bot.use('copy11', { opt: true });
    if (!F().sarah11) {
      bot.use('porch11', { limit: 60 });
      bot.until(() => F().sarah11 && g.mode === 'play', 120);
    }
    if (!F().board11) (bot.use('board11', { limit: 120 }), bot.until(() => F().board11, 4));
    if (!F().paint11) (bot.use('paint11', { limit: 160 }), bot.until(() => F().paint11, 4));
    for (const k of ['theo', 'hiram', 'ruby', 'june']) bot.use('tk11_' + k, { opt: true });
    bot.go(1, 0.6, { limit: 120 });
    bot.until(() => g.ch.stage !== 'town11', 6);
    return g.ch.stage !== 'town11';
  },
  sign11() {
    const g = G();
    bot.until(() => g.mode === 'play', 60);
    const u = g.use.list.find((q) => q.id === 'letter11s');
    bot.go(u.x, u.z + 0.6, { r: 1.2, limit: 20 });
    bot.until(
      () => (g.ch.flags.sg11 || 0) >= 4,
      60,
      () => bot.send({ ...bot.lookAt(u.x, u.y, u.z, 0.4), down: g.use.cur?.id === 'letter11s' && bot.time() % 1.9 > 0.15 ? ['interact'] : [] }),
    );
    bot.wait(2);
    bot.use('hang11', { limit: 20 });
    bot.until(() => g.ch.stage !== 'sign11', 300);
    return g.ch.stage !== 'sign11';
  },
  table11() {
    const g = G();
    bot.until(() => g.ch.stage === 'end', 300);
    return g.ch.stage === 'end';
  },
};
function G() {
  return game.G;
}
/** play from wherever the game is until the end or a limit; returns a report */
window.playthrough = (opt = {}) => {
  const g = game.G;
  bot.choice = opt.choice ?? 0;
  const T = [];
  const lim = opt.limit || 3000;
  let tries = 0;
  while (g.ch.stage !== 'end' && bot.time() < lim && tries < (opt.tries || 40)) {
    const s = g.ch.stage;
    if (opt.until && s === opt.until) break;
    if (s === 'open') {
      bot.until(() => g.ch.stage !== 'open', 90);
      T.push(['open', bot.time()]);
      continue;
    }
    bot.reloaded = false;
    const ok = play[s](opt);
    if (g.ch.stage !== s) {
      T.push([s, Math.round(bot.time())]);
      tries = 0;
    } else {
      tries++;
      if (!ok && !bot.reloaded) bot.say(`stage ${s} incomplete, try ${tries}`);
    }
  }
  return {
    end: g.ch.stage,
    stages: T,
    seconds: Math.round(bot.time()),
    deaths: bot.deaths,
    stuck: bot.stuck,
    stats: { ...g.stats },
    hp: Math.round(g.player.hp),
    music: g.ch && window.game.sound.score ? window.game.sound.score.log.map((l) => l.cue) : null,
    log: bot.log,
  };
};

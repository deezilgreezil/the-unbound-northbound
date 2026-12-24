// Plays the chapter by itself: node tests/run.mjs '{"choice":0,"diff":"standard"}'   (start "npm run dev" first)
// choice: 0 together, 1 ahead, 2 left behind. diff: story, standard, harrowing.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const opt = JSON.parse(process.argv[2] || '{}');
const url = process.env.GAME_URL || 'http://127.0.0.1:5173/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => (window.__manual = true)); // the test turns the clock itself
await page.goto(url);
await page.waitForFunction('window.ready', null, { timeout: 90000 });
await page.evaluate(
  () =>
    (window.run = (s, dt = 1 / 30) => {
      for (let i = 0; i < Math.round(s / dt); i++) game.step(dt);
    }),
);
await page.evaluate(readFileSync(new URL('./bot.js', import.meta.url), 'utf8'));
await page.evaluate((d) => {
  game.settings.difficulty = d;
  game.G.ch.newGame();
  game.G.ui.close();
}, opt.diff || 'standard');
const end = Date.now() + (opt.ms || 180000);
let r;
do r = await page.evaluate((o) => playthrough({ ...o, limit: bot.time() + 20, tries: 6 }), opt);
while (r.end !== 'end' && Date.now() < end);
console.log(JSON.stringify({ reached: r.end, seconds: r.seconds, deaths: r.deaths, stuck: r.stuck, errors }));
console.log(r.log.join('\n'));
await browser.close();
process.exit(r.end === 'end' && !errors.length ? 0 : 1);

// Rules checks on the real page: the multiplier feats, a daily hunt that crosses midnight, Enter on
// the title's sub-pages, spear against crocodile dodges, and Soft Paws in dry weather. Exits 1 on failure.
//
//   node tools/auditcheck.mjs
//
// Serves the repo itself on a free port and drives Edge through playwright-core (C:\Users\ryan\tools\pw).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
const server = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root)) { s.writeHead(403); s.end(); return; }
  fs.readFile(f, (e, d) => {
    if (e) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    s.end(d);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { chromium } = await import(pathToFileURL('C:/Users/ryan/tools/pw/node_modules/playwright-core/index.mjs').href);
const b = await chromium.launch({ channel: 'msedge' });
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) failed++; };
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', (e) => check(false, 'page error: ' + e.stack));
  await p.addInitScript(() => {
    localStorage.setItem('pc2_settings', JSON.stringify({ cinematic: false }));
    // a clock the check can set, and a clipboard it can read
    const Real = Date;
    window.Date = class extends Real {
      constructor(...a) { super(...(a.length ? a : [window.fakeNow ?? Real.now()])); }
      static now() { return window.fakeNow ?? Real.now(); }
    };
    navigator.clipboard.writeText = async (t) => { window.copied = t; };
  });
  await p.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await p.waitForSelector('#btn-start', { state: 'visible' });
  const state = () => p.evaluate(() => window.__pc.state);
  const enter = async () => { await p.keyboard.press('Enter'); await p.waitForTimeout(300); };
  const blur = async () => { await p.waitForTimeout(100); await p.evaluate(() => document.activeElement?.blur()); };
  const toTitle = async () => { await p.reload(); await p.waitForSelector('#btn-start', { state: 'visible' }); };
  const play = async () => {
    await p.waitForFunction(() => window.__pc.state === 'perk');
    await p.keyboard.press('Digit1');
    await p.waitForFunction(() => window.__pc.state === 'playing');
  };

  // Enter with nothing focused
  for (const [btn, screen] of [['btn-how', 'how'], ['btn-settings', 'settings'], ['btn-feats', 'feats'], ['btn-journal', 'journal']]) {
    await p.click('#' + btn); await blur(); await enter();
    check(await state() === 'title' && await p.isVisible('#' + screen), `Enter on ${screen} stays there`);
    await p.focus(`#${screen} [data-back]`); await enter();
    check(await state() === 'title' && await p.isVisible('#btn-start'), `Enter on ${screen}'s Back returns to the title`);
    await toTitle();
  }
  await blur(); await enter();
  check(await state() !== 'title', 'Enter on the title itself starts a run');
  await toTitle();

  // multiplier feats: reached in a bump, then decayed before the feats are looked at
  await p.click('#btn-start'); await play();
  const feats = () => p.evaluate(() => JSON.parse(localStorage.getItem('pc2_feats') || '[]'));
  const reach = async (from, add) => {
    await p.evaluate(([from, add]) => { const g = window.__pc.game; g.mult = from; g.bump(add); }, [from, add]);
    await p.waitForTimeout(1200);
    return feats();
  };
  let f = await reach(2.5, 0.45);
  check(!f.includes('wild') && !f.includes('wilder'), 'x2.95 earns neither multiplier feat');
  f = await reach(2.7, 0.3);
  check(f.includes('wild') && !f.includes('wilder'), 'x3 earns Wild alone');
  f = await reach(3.8, 0.35);
  check(f.includes('wilder'), 'x4 earns Untamed');

  // dodges: a crocodile miss, then a spear miss
  const dodges = () => p.evaluate(() => ({ spear: window.__pc.game.stats.dodges, jaws: window.__pc.game.stats.jaws || 0 }));
  await p.evaluate(() => { const g = window.__pc.game, pl = g.player; g.deepT = 0; g.croc = { x: pl.x + 100, y: pl.y, state: 'snap', t: 0.33, face: 1, id: 1 }; });
  await p.waitForTimeout(500);
  let d = await dodges();
  check(d.jaws === 1 && d.spear === 0, `a crocodile miss is not a spear dodge (${JSON.stringify(d)})`);
  await p.evaluate(() => { const g = window.__pc.game, pl = g.player; g.spears.push({ x: pl.x + 25, y: pl.y, x0: pl.x + 80, y0: pl.y, tx: pl.x + 25, ty: pl.y, t: 1, dur: 1, hitDone: true }); });
  await p.waitForTimeout(500);
  d = await dodges();
  check(d.jaws === 1 && d.spear === 1, `a spear miss is (${JSON.stringify(d)})`);

  // a daily hunt that starts before midnight and ends after it
  await toTitle();
  await p.evaluate(() => { window.fakeNow = new window.Date(2030, 2, 1, 23, 59, 50).getTime(); });
  await p.click('#btn-daily'); await play();
  await p.evaluate(() => { window.fakeNow = new window.Date(2030, 2, 2, 0, 3).getTime(); window.__pc.game.score = 500; window.__pc.game.die('quit'); });
  await p.waitForSelector('#btn-share', { state: 'visible' });
  const keys = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('pc2_daily_')));
  check(keys.join() === 'pc2_daily_2030-03-01', `saved under the day it started (${keys})`);
  await p.click('#btn-share');
  const text = await p.evaluate(() => window.copied);
  check(/daily 2030-03-01\)/.test(text), 'shared with the day it started');
  await p.click('#btn-again'); await play();
  check(await p.evaluate(() => window.__pc.game.seed === [...'2030-03-02'].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) >>> 0), 'Hunt again takes the new day');

  // Soft Paws on dry ground: blank prints per 2000 readable ones, by rank
  const blank = await p.evaluate(async () => {
    const { Game } = await import('/js/game.js');
    const out = [];
    for (let rank = 0; rank <= 3; rank++) {
      const g = new Game(1, window.__pc.art, { play() {}, sting() {} }, { headless: true });
      if (rank) g.perks.softpaws = rank;
      g.world.typeAt = () => 0; // grass everywhere
      g.world.move = (e, dx, dy) => { e.x += dx; e.y += dy; };
      g.world.collide = () => false;
      const from = g.trail.length;
      while (g.trail.length - from < 2000) g.updatePlayer(1 / 30, { x: Math.sin(g.trail.length / 60), y: Math.cos(g.trail.length / 60) });
      out.push(g.trail.slice(from).filter((t) => t.s < 0.15).length);
    }
    return out;
  });
  check(blank[0] === 0 && blank[1] > 0 && blank[2] > blank[1] && blank[3] > blank[2], `Soft Paws leaves more blanks at each rank (${blank})`);
} finally {
  await b.close();
  server.close();
}
console.log(failed ? `${failed} failed` : 'all checks passed');
process.exit(failed ? 1 : 0);

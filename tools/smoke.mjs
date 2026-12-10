// Smoke test of the real page: load, skip the opening, start a run, let the bot play, pause and
// resume, open and close the map, start a second run, and report every console error, page error
// and failed request, plus draw and update cost. Exits 1 if anything went wrong.
//
//   node tools/smoke.mjs [seconds of play, default 30]
//
// Serves the repo itself on a free port and drives Edge through playwright-core (C:\Users\ryan\tools\pw).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const secs = +(process.argv[2] || 30);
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
const base = `http://127.0.0.1:${server.address().port}`;
const { chromium } = await import(pathToFileURL('C:/Users/ryan/tools/pw/node_modules/playwright-core/index.mjs').href);
const b = await chromium.launch({ channel: 'msedge', args: ['--autoplay-policy=no-user-gesture-required'] });
const problems = [];
let step = 'load';
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${step}] ${m.type()}: ${m.text()}`); });
  p.on('pageerror', (e) => problems.push(`[${step}] pageerror: ${e.stack || e.message}`));
  p.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) problems.push(`[${step}] http ${r.status()}: ${r.url()}`); });
  const t0 = Date.now();
  await p.goto(base + '/index.html');
  // the opening covers the title: wait for it, then skip it
  await p.waitForFunction(() => { const c = document.getElementById('cine'); return c && !c.classList.contains('hidden'); }, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  for (let i = 0; i < 4 && !(await p.isVisible('#btn-start')); i++) { await p.keyboard.press('Space'); await p.waitForTimeout(1200); }
  await p.waitForSelector('#btn-start', { state: 'visible', timeout: 30000 });
  console.log('title ready in', Date.now() - t0, 'ms');
  const installBot = () => p.evaluate(async () => {
    const { makeBot } = await import('/js/bot.js');
    const bot = makeBot(2);
    window.__pc.override = (g) => { if (g.perkChoices) { const o = g.offerPerks(1); if (o.length) g.takePerk(o[0].id); else g.perkChoices = 0; } return bot(g); };
  });
  const pickInstinct = async () => { for (let i = 0; i < 10; i++) { const st = await p.evaluate(() => window.__pc.state); if (st === 'playing') return; await p.keyboard.press('Enter'); await p.waitForTimeout(400); } };
  step = 'run1';
  await p.click('#btn-start');
  await installBot();
  await pickInstinct();
  await p.waitForTimeout(secs * 1000);
  step = 'pause';
  await p.keyboard.press('Escape'); await p.waitForTimeout(800);
  const paused = await p.evaluate(() => window.__pc.state);
  await p.keyboard.press('Escape'); await p.waitForTimeout(800);
  step = 'map';
  await p.keyboard.press('Tab'); await p.waitForTimeout(800);
  await p.keyboard.press('Tab'); await p.waitForTimeout(800);
  const s1 = await p.evaluate(() => ({ state: window.__pc.state, day: window.__pc.game?.day, score: window.__pc.game?.score }));
  console.log('run 1:', JSON.stringify(s1), 'state while paused:', paused);
  step = 'cost';
  const cost = await p.evaluate(() => { const R = window.__pc.renderer, g = window.__pc.game; const t0 = performance.now(); for (let i = 0; i < 60; i++) R.draw(g, 0.016, true); const t1 = performance.now(); return { draw: +((t1 - t0) / 60).toFixed(2) }; });
  console.log('draw ms', cost.draw);
  step = 'run2';
  await p.evaluate(() => window.__pc.startRun());
  await installBot();
  await pickInstinct();
  await p.waitForTimeout(8000);
  const s2 = await p.evaluate(() => ({ state: window.__pc.state, day: window.__pc.game?.day, score: window.__pc.game?.score }));
  console.log('run 2:', JSON.stringify(s2));
  if (!['playing', 'perk', 'dead'].includes(s2.state)) problems.push(`[run2] unexpected state ${s2.state}`);
} catch (e) {
  problems.push(`[${step}] harness: ${e.message}`);
} finally {
  await b.close();
  server.close();
}
console.log(problems.length ? `PROBLEMS (${problems.length}):\n` + problems.join('\n') : 'no console errors, page errors or failed requests');
process.exit(problems.length ? 1 : 0);

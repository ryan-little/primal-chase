import { chromium } from '../../../tools/pw/node_modules/playwright-core/index.mjs';
import { startRun, finish } from './startrun.mjs';
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.stack));
await p.addInitScript(() => { const s = JSON.parse(localStorage.getItem('pc2_settings') || '{}'); s.cinematic = false; localStorage.setItem('pc2_settings', JSON.stringify(s)); });
await p.goto('http://127.0.0.1:8791/index.html'); await p.waitForTimeout(1000);
await startRun(p, 1500);
const r = await p.evaluate(async () => {
  const g = window.__pc.game, pl = g.player;
  // a herd needs open land on both sides of the cat, and some maps start it beside deep water: move to open ground
  const W = g.world, ways = (x, y) => { let n = 0; for (let i = 0; i < 24; i++) { const c = Math.cos(i * 0.2618), s = Math.sin(i * 0.2618); if (g.overLand(x - c * 510, y - s * 510, x + c * 200, y + s * 200)) n++; } return n; };
  let spot = null;
  for (let r = 0; r < 6000 && !spot; r += 300) for (let a = 0; a < 6.28 && !spot; a += 0.8) {
    const x = pl.x + Math.cos(a) * r, y = pl.y + Math.sin(a) * r;
    W.prepare(x, y, 700, 9999);
    if (ways(x, y) >= 8) spot = [x, y];
  }
  if (!spot) return 'no open ground within 6000 px';
  pl.x = spot[0]; pl.y = spot[1]; pl.vx = pl.vy = 0;
  g.band.x = pl.x + 5000; g.hunters.forEach(h => h.x = pl.x + 5000); g.day = 2; g.clock = 0.3;
  for (let k = 0; k < 15 && !g.gnus.length; k++) { g.stampedeT = 0; await new Promise(r => setTimeout(r, 200)); }
  const n = g.gnus.length; if (!n) return 'no stampede';
  pl.iframes = 99; const prey0 = g.stats.prey;
  // wait for the herd to arrive, then pounce at the nearest gnu
  let killed = false, frames = [];
  let last = performance.now();
  for (let i = 0; i < 400 && !killed; i++) {
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now(); frames.push(now - last); last = now;
    const near = g.gnus.filter(q => !q.gone).sort((a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y))[0];
    if (near && g.stampedeWarn <= 1.2 && Math.hypot(near.x - pl.x, near.y - pl.y) < 60) {
      window.__pc.override = () => ({ x: (near.x - pl.x), y: (near.y - pl.y), pounce: true });
    }
    killed = g.stats.prey > prey0;
  }
  window.__pc.override = null;
  frames.sort((a, b) => a - b);
  return { gnus: n, killed, carcass: g.carcasses.some(c => c.kind === 'gnu'), kinds: g.stats.kinds, p95ms: Math.round(frames[Math.floor(frames.length * 0.95)]) };
});
console.log(JSON.stringify(r));
await p.screenshot({ path: 'tools/shots/fix/stampede.png' });
await finish(b, errs, [typeof r === 'string' ? r : !r.killed ? 'the pounce never killed a gnu' : !r.carcass && 'the kill left no carcass']);

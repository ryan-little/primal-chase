// Soft Paws balance: the same seeds and bot at ranks 0 to 3 with no other instincts, in the real
// weather and with the weather held clear. Prints how often the band loses the trail.
//
//   node tools/pawsim.mjs [seeds, default 16] [minutes per run, default 8]
//
// Serves the repo itself on a free port and drives Edge through playwright-core (C:\Users\ryan\tools\pw).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const seeds = +(process.argv[2] || 16), mins = +(process.argv[3] || 8);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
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
try {
  const p = await b.newPage();
  p.on('pageerror', (e) => { console.log('PAGEERR ' + e.stack); process.exitCode = 1; });
  await p.goto(`http://127.0.0.1:${server.address().port}/tools/sim.html`);
  await p.waitForFunction(() => window.ready);
  for (const dry of [false, true]) {
    console.log(dry ? '\nweather held clear' : 'real weather');
    console.log('rank  lost/min  broken/min  %searching  secs alive  day  score  runs differing from rank 0');
    let base = null;
    for (let rank = 0; rank <= 3; rank++) {
      const r = await p.evaluate(async ([rank, dry, seeds, mins]) => {
        const { buildArt } = await import('../js/art2/build.js');
        const { makeBot } = await import('./bot.js');
        const art = (window.pawArt ||= buildArt());
        const audio = { play() {}, sting() {} };
        const runs = [];
        for (let i = 0; i < seeds; i++) {
          let a = 5000 + i;
          Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
          // a fresh copy of game.js for every run: its id counter is module-wide and ids steer the chasers
          const { Game } = await import(`../js/game.js?run=${rank}-${dry}-${i}`);
          const g = new Game(1000 + i * 17, art, audio, { headless: true });
          if (rank) g.perks.softpaws = rank;
          if (dry) g.updateWeather = () => {};
          const bot = makeBot(2), dt = 1 / 30;
          let t = 0, lost = 0, search = 0, sum = 0;
          while (!g.over && t < mins * 60) {
            g.perkChoices = 0;
            g.update(dt, bot(g));
            for (const e of g.events) if (e.type === 'trailcold') lost++;
            g.events.length = 0;
            t += dt;
            if (g.band.mode === 'search') search += dt;
            sum += g.player.x + g.player.y + g.band.x + g.band.y;
          }
          runs.push({ t, lost, search, broken: g.stats.breaks, day: g.day, score: g.score, sig: [t.toFixed(2), g.score, sum.toFixed(1)].join() });
        }
        return runs;
      }, [rank, dry, seeds, mins]);
      base ||= r;
      const sum = (k) => r.reduce((s, x) => s + x[k], 0);
      const min = sum('t') / 60;
      console.log([rank, (sum('lost') / min).toFixed(2), (sum('broken') / min).toFixed(2), (100 * sum('search') / sum('t')).toFixed(1),
        (sum('t') / seeds).toFixed(0), (sum('day') / seeds).toFixed(2), (sum('score') / seeds).toFixed(0), r.filter((x, i) => x.sig !== base[i].sig).length + '/' + seeds]
        .map((v, i) => String(v).padEnd([6, 10, 12, 12, 12, 5, 7, 0][i])).join(''));
    }
  }
} finally {
  await b.close();
  server.close();
}

// Fingerprints everything the game generates (art, UI art, terrain, a fixed-seed bot simulation,
// and every synthesized sound), so a refactor can be checked for identical output.
//
//   node tools/fingerprint.mjs > before.json      (on the old commit)
//   node tools/fingerprint.mjs --diff before.json (on the new one: lists every key that changed)
//
// Serves the repo itself on a free port and drives Edge through playwright-core (C:\Users\ryan\tools\pw).
// Audio runs in Node: js/audio.js is copied to a temp module that also exports SFX, and Math.random is
// reseeded before each recipe so removing one sound never shifts another's hash.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const diffAt = process.argv.indexOf('--diff');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

function seeded(s) {
  let a = s >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const sha = (buf) => crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16);

async function audioPrints() {
  const src = fs.readFileSync(path.join(root, 'js/audio.js'), 'utf8') + '\nexport { SFX as __SFX };\n';
  const tmp = path.join(os.tmpdir(), `pc-audio-${process.pid}.mjs`);
  fs.writeFileSync(tmp, src);
  const realRandom = Math.random;
  try {
    const { __SFX: SFX } = await import(pathToFileURL(tmp).href);
    const out = {};
    for (const name of Object.keys(SFX).sort()) {
      const R = SFX[name];
      Math.random = seeded([...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
      const h = crypto.createHash('sha1');
      for (let i = 0; i < R.n; i++) {
        const d = R.fn(Math.min(48000, R.maxSr));
        for (const c of Array.isArray(d) ? d : [d]) h.update(Buffer.from(c.buffer, c.byteOffset, c.byteLength));
      }
      out[name] = h.digest('hex').slice(0, 16);
    }
    return out;
  } finally { Math.random = realRandom; fs.rmSync(tmp, { force: true }); }
}

async function browserPrints() {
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
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (res) => { if (res.status() >= 400 && !res.url().endsWith('/favicon.ico')) errors.push(res.status() + ' ' + res.url()); });
    await p.goto(`http://127.0.0.1:${server.address().port}/tools/fingerprint.html`);
    await p.waitForFunction(() => window.result, null, { timeout: 600000 });
    const r = await p.evaluate(() => window.result);
    if (errors.length) r.pageErrors = errors;
    return r;
  } finally { await b.close(); server.close(); }
}

const result = { ...(await browserPrints()), audio: await audioPrints() };
if (diffAt < 0) {
  console.log(JSON.stringify(result, null, 1));
} else {
  const before = JSON.parse(fs.readFileSync(process.argv[diffAt + 1], 'utf8'));
  const flat = (o, pre = '', acc = {}) => { for (const [k, v] of Object.entries(o || {})) { if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, pre + k + '.', acc); else acc[pre + k] = JSON.stringify(v); } return acc; };
  const A = flat(before), B = flat(result);
  const keys = [...new Set([...Object.keys(A), ...Object.keys(B)])].sort();
  let n = 0;
  for (const k of keys) if (A[k] !== B[k]) { n++; console.log(`${k}: ${A[k] ?? '(missing)'} -> ${B[k] ?? '(missing)'}`); }
  console.log(n ? `${n} of ${keys.length} fingerprints changed` : `all ${keys.length} fingerprints identical`);
}

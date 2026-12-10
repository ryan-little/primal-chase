// Tiny static server for the screenshot tools: node tools/serve.mjs [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = +(process.argv[2] || 8791);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
http.createServer((q, s) => {
  try {
    let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (f.endsWith(path.sep)) f = path.join(f, 'index.html');
    if (!f.startsWith(root + path.sep)) { s.writeHead(404); s.end(); return; }
    fs.stat(f, (e, st) => {
      if (e || !st.isFile()) { s.writeHead(404); s.end(); return; }
      const h = { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
      const n = st.size, m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '');
      let a = 0, b = n - 1, code = 200;
      if (m && (m[1] || m[2])) {
        if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(+m[2], n - 1); }
        else a = Math.max(0, n - +m[2]);
        if (a > b || a >= n) { s.writeHead(416, { 'content-range': `bytes */${n}` }); s.end(); return; }
        code = 206; h['content-range'] = `bytes ${a}-${b}/${n}`;
      }
      h['content-length'] = n ? b - a + 1 : 0;
      s.writeHead(code, h);
      if (!n) { s.end(); return; }
      fs.createReadStream(f, { start: a, end: b }).on('error', () => s.destroy()).pipe(s);
    });
  } catch { s.writeHead(400); s.end(); }
}).listen(port, '127.0.0.1', () => console.log('serving', root, 'on', port));

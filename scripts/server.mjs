import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { build, publicFiles, root } from './build.mjs';

const port = Number(process.env.PORT || 4173);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.pdf': 'application/pdf',
  '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
let files = build();
let dirty = false;
fs.watch(path.join(root, 'src/site'), { recursive: true }, () => { dirty = true; });
for (const dir of ['.', 'reader']) {
  fs.watch(path.join(root, dir), (_, name) => {
    if (!name || publicFiles.includes(path.posix.join(dir, name))) dirty = true;
  });
}
http.createServer((req, res) => {
  try {
    if (dirty) {
      files = build();
      dirty = false;
    }
    const file = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1) || 'index.html';
    if (!files.has(file)) { res.writeHead(404).end(); return; }
    res.setHeader('Content-Type', types[path.extname(file).toLowerCase()] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    if (file === 'courses.json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('X-Course-Preview', '1');
    }
    const stream = fs.createReadStream(path.join(root, 'dist', file));
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  } catch (error) {
    console.error(error.message);
    res.writeHead(500).end('Preview build failed. See terminal.');
  }
}).listen(port, '127.0.0.1', function () {
  console.log('本地预览 http://127.0.0.1:' + this.address().port);
});

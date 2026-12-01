import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeIndex, pagePath, renderPage } from './render.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const publicFiles = ['index.html', 'style.css', 'static.js', 'paper-grain.svg', 'reader/media.js', 'reader/notes.css'];
const dist = path.join(root, 'dist');
const cache = path.join(root, '.preview/files.json');

function walk(base, sub = '') {
  const files = [];
  for (const entry of fs.readdirSync(path.join(base, sub), { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const file = path.posix.join(sub, entry.name);
    if (entry.isFile()) files.push(file);
    else if (entry.isDirectory()) files.push(...walk(base, file));
  }
  return files;
}

export function build() {
  const notesDir = path.join(root, 'src/site/notes');
  const assetsDir = path.join(root, 'src/site/img/user');
  const notes = walk(notesDir).filter(file => /\.md$/i.test(file)).sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true }));
  const assets = walk(assetsDir).filter(file => !/\.md$/i.test(file));
  const findNote = makeIndex(notes);
  const findAsset = makeIndex(assets);
  // A folder's eponymous note is its course landing page. Otherwise expose
  // individual notes so a newly published folder works without any setup.
  const courseItems = [];
  const courseChildren = new Map();
  const groups = Map.groupBy(notes, file => file.includes('/') ? file.split('/')[0] : '');
  for (const [folder, members] of groups) {
    const home = folder && members.find(file => file.toLowerCase() === (folder + '/' + folder + '.md').toLowerCase());
    if (home) courseChildren.set(home, members.filter(file => file !== home));
    for (const file of home ? [home] : members) {
      courseItems.push({ title: path.posix.parse(file).name, href: pagePath(file).split('/').map(encodeURIComponent).join('/'), action: '打开笔记 ↗' });
    }
  }
  const folders = Map.groupBy(notes, file => path.posix.dirname(file));
  const files = new Set();
  function destination(file) {
    files.add(file);
    const target = path.join(dist, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    return target;
  }
  for (const siblings of folders.values()) {
    for (const [i, file] of siblings.entries()) {
      const page = pagePath(file);
      const neighbors = [
        { file: siblings[i - 1], label: '上一篇' },
        { file: siblings[i + 1], label: '下一篇' },
      ].filter(neighbor => neighbor.file);
      const html = renderPage(fs.readFileSync(path.join(notesDir, file), 'utf8'), { file, page, findNote, findAsset, neighbors, courseChildren: courseChildren.get(file) });
      fs.writeFileSync(destination(page), html);
    }
  }
  for (const file of publicFiles) fs.copyFileSync(path.join(root, file), destination(file));
  const catalog = JSON.stringify(courseItems);
  fs.writeFileSync(destination('courses.json'), catalog);
  // Also include the catalog for a static site opened directly from dist/.
  const index = path.join(dist, 'index.html');
  fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace('<!-- course catalog -->',
    () => '<script id="course-catalog" type="application/json">' + catalog.replaceAll('<', '\\u003c') + '</script>'));
  for (const file of assets) fs.copyFileSync(path.join(assetsDir, file), destination('img/user/' + file));
  if (fs.existsSync(cache)) {
    for (const old of JSON.parse(fs.readFileSync(cache, 'utf8'))) {
      if (!files.has(old) && path.resolve(dist, old).startsWith(dist + path.sep)) {
        fs.rmSync(path.join(dist, old), { force: true });
      }
    }
  }
  fs.mkdirSync(path.dirname(cache), { recursive: true });
  fs.writeFileSync(cache, JSON.stringify([...files]));
  console.log(`已生成 ${notes.length} 篇笔记和 ${assets.length} 个附件 → dist/`);
  return files;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) build();

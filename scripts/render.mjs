import { posix as path } from 'node:path';
import MarkdownIt from './vendor/markdown-it.cjs';
import hljs from './vendor/highlight.js';
import sql from './vendor/highlight-sql.js';
import python from './vendor/highlight-python.js';
import cpp from './vendor/highlight-cpp.js';
import bash from './vendor/highlight-bash.js';
import javascript from './vendor/highlight-javascript.js';

for (const [name, language] of Object.entries({ sql, python, cpp, bash, javascript })) {
  hljs.registerLanguage(name, language);
}

const md = new MarkdownIt({ html: false, breaks: true });
const escape = md.utils.escapeHtml;
const imageFile = /\.(?:png|jpe?g|gif|webp|avif|svg|bmp)$/i;
export const pagePath = file => 'notes/' + file.replace(/\.md$/i, '.html');
const urlPath = value => value.split('/').map(encodeURIComponent).join('/');
const relative = (page, file) => urlPath(path.relative(path.dirname(page), file));

export function makeIndex(files) {
  const exact = new Set(files);
  const names = new Map();
  for (const file of files) {
    const name = path.basename(file);
    names.set(name, names.has(name) ? null : file);
  }
  return (name, currentFolder) => {
    const rooted = name.startsWith('/');
    const clean = name.replace(/^\/+/, '');
    const local = path.join(currentFolder, clean);
    if (!rooted && exact.has(local)) return local;
    if (exact.has(clean)) return clean;
    if (!rooted && !clean.includes('/')) return names.get(clean);
  };
}

function resolveTarget(value, env) {
  if (!value || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(value)) return;
  const [, raw, suffix] = /^([^?#]*)(.*)$/.exec(value);
  if (!raw) return;
  let file;
  try { file = decodeURIComponent(raw).replaceAll('\\', '/'); } catch { return; }
  const folder = path.dirname(env.file);
  const assetRoot = /^(?:\/?(?:src\/site\/)?img\/user\/)/;
  if (!assetRoot.test(file)) {
    const note = file.replace(/^(?:\/?(?:src\/site\/)?notes\/)/, '/');
    const found = env.findNote(/\.md$/i.test(note) ? note : note + '.md', folder);
    if (found) return { kind: 'note', href: relative(env.page, pagePath(found)) + suffix };
  }
  const asset = env.findAsset(file.replace(assetRoot, '/'), folder);
  if (!asset) return;
  const kind = imageFile.test(asset) ? 'image' : /\.pdf$/i.test(asset) ? 'pdf' : 'file';
  return { kind, href: relative(env.page, 'img/user/' + asset) + suffix };
}

md.inline.ruler.before('link', 'wiki', (state, silent) => {
  const match = /^(!?)\[\[([^\]\n]+)\]\]/.exec(state.src.slice(state.pos));
  if (!match) return false;
  if (!silent) {
    const token = state.push('wiki', '', 0);
    const [target, alias] = match[2].replaceAll('\\|', '|').split('|');
    token.meta = { target: target.trim(), alias, embed: Boolean(match[1]) };
  }
  state.pos += match[0].length;
  return true;
});

md.renderer.rules.wiki = (tokens, i, options, env) => {
  const { target, alias, embed } = tokens[i].meta;
  const item = resolveTarget(target, env);
  if (!item) return escape(alias || target);
  const href = escape(item.href);
  if (embed && item.kind === 'image') {
    const width = /^\d+$/.test(alias || '') ? ' width="' + alias + '"' : '';
    return '<img loading="lazy" src="' + href + '" alt="' + escape(path.basename(target)) + '"' + width + '>';
  }
  const pdf = item.kind === 'pdf';
  return '<a href="' + href + '"' + (pdf ? ' class="pdf-link" target="_blank" rel="noopener"' : '') + '>' +
    escape(alias || target) + (pdf ? ' · 打开 PDF' : '') + '</a>';
};

for (const [rule, attr] of [['link_open', 'href'], ['image', 'src']]) {
  const original = md.renderer.rules[rule];
  md.renderer.rules[rule] = (tokens, i, options, env, self) => {
    const token = tokens[i];
    const item = resolveTarget(token.attrGet(attr), env);
    if (item) token.attrSet(attr, item.href);
    if (item?.kind === 'pdf') {
      if (rule === 'image') return '<a class="pdf-link" href="' + escape(item.href) + '" target="_blank" rel="noopener">打开 PDF</a>';
      token.attrSet('class', 'pdf-link');
      token.attrSet('target', '_blank');
      token.attrSet('rel', 'noopener');
    }
    return original ? original(tokens, i, options, env, self) : self.renderToken(tokens, i, options);
  };
}

md.renderer.rules.fence = (tokens, i) => {
  const { info, content } = tokens[i];
  const lang = info.trim().split(/\s/)[0].toLowerCase();
  if (!hljs.getLanguage(lang)) return '<pre><code>' + escape(content) + '</code></pre>\n';
  return '<pre><code class="language-' + escape(lang) + '">' +
    hljs.highlight(content, { language: lang, ignoreIllegals: true }).value + '</code></pre>\n';
};

export function renderPage(source, env) {
  const body = source.replace(/^\uFEFF/, '').replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
  const tokens = md.parse(body, env);
  let title = path.basename(env.file).replace(/\.md$/i, '');
  const ids = new Set();
  for (const [i, token] of tokens.entries()) {
    if (token.type !== 'heading_open') continue;
    const text = tokens[i + 1].content;
    if (i === 0 && token.tag === 'h1') title = text;
    let id = text;
    for (let n = 2; ids.has(id); n++) id = text + '-' + n;
    ids.add(id);
    token.attrSet('id', id);
  }
  const html = md.renderer.render(tokens, md.options, env);
  const site = file => relative(env.page, file);
  const heading = tokens[0]?.tag === 'h1' ? '' : '<h1>' + escape(title) + '</h1>';
  const nav = (env.neighbors || []).map(({ file, label }) =>
    '<a href="' + relative(env.page, pagePath(file)) + '">' + label + '：' +
    escape(path.basename(file).replace(/\.md$/i, '')) + '</a>').join(' ');
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} · 情栀凉橙的小破站</title>
<link rel="stylesheet" href="${site('style.css')}"><link rel="stylesheet" href="${site('reader/notes.css')}">
<script defer src="${site('reader/media.js')}"></script></head>
<body><main class="note-page"><nav><a href="${site('index.html')}">← 返回终端</a></nav>
<article class="markdown-body">${heading}${html}</article>
${nav ? '<nav class="note-pagination" aria-label="同目录笔记">' + nav + '</nav>' : ''}
</main></body></html>\n`;
}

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

const md = new MarkdownIt({ html: true, breaks: true });
const escape = md.utils.escapeHtml;
const imageFile = /\.(?:png|jpe?g|gif|webp|avif|svg|bmp)$/i;
export const pagePath = file => 'notes/' + file.replace(/\.md$/i, '.html');
const urlPath = value => value.split('/').map(encodeURIComponent).join('/');
const relative = (page, file) => urlPath(path.relative(path.dirname(page), file));

function splitFrontmatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
  if (!match) return { metadata: {}, body: source };
  let metadata = {};
  const content = match[1].trim();
  if (content.startsWith('{')) {
    try { metadata = JSON.parse(content); } catch { metadata = {}; }
  } else {
    for (const key of ['created', 'updated', 'dg-pinned']) {
      const value = new RegExp('^' + key + ':\\s*[\\x22\\x27]?([^\\x22\\x27\\r\\n]+)', 'm').exec(content)?.[1]?.trim();
      if (value) metadata[key] = key === 'dg-pinned' ? value.toLowerCase() === 'true' : value;
    }
  }
  return { metadata, body: source.slice(match[0].length) };
}

function displayDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const fields = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

function embedLocalPdfs(body) {
  return body.replace(/<iframe\b([^>]*)>(?:[\s\S]*?)<\/iframe\s*>/gi, (iframe, attrs) => {
    const src = /\bsrc\s*=\s*(["'])(.*?)\1/i.exec(attrs)?.[2];
    if (!src || !/\.pdf(?:[?#]|$)/i.test(src)) return iframe;
    const title = /\btitle\s*=\s*(["'])(.*?)\1/i.exec(attrs)?.[2];
    return `![[${src}${title ? '|' + title : ''}]]`;
  });
}

md.block.ruler.before('fence', 'math_block', (state, startLine, endLine, silent) => {
  if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  const start = state.src.slice(state.bMarks[startLine] + state.tShift[startLine], state.eMarks[startLine]).trim();
  const closing = start === '$$' ? '$$' : start === '\\[' ? '\\]' : '';
  if (!closing) return false;
  let endLineIndex = startLine + 1;
  while (endLineIndex < endLine) {
    const line = state.src.slice(state.bMarks[endLineIndex] + state.tShift[endLineIndex], state.eMarks[endLineIndex]).trim();
    if (line === closing) break;
    endLineIndex++;
  }
  if (endLineIndex >= endLine || silent) return endLineIndex < endLine;
  const tex = [];
  for (let line = startLine + 1; line < endLineIndex; line++) {
    tex.push(state.src.slice(state.bMarks[line] + state.tShift[line], state.eMarks[line]));
  }
  const token = state.push('math_block', '', 0);
  token.block = true;
  token.map = [startLine, endLineIndex + 1];
  token.meta = { tex: tex.join('\n').trim() };
  state.line = endLineIndex + 1;
  return true;
}, { alt: ['paragraph', 'reference', 'blockquote', 'list'] });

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

md.inline.ruler.before('escape', 'math', (state, silent) => {
  const source = state.src.slice(state.pos);
  const opening = source.startsWith('$$') ? '$$'
    : source.startsWith('\\[') ? '\\['
    : source.startsWith('\\(') ? '\\('
    : source.startsWith('$') ? '$' : '';
  if (!opening) return false;
  const closing = opening === '$$' ? '$$' : opening === '\\[' ? '\\]' : opening === '\\(' ? '\\)' : '$';
  const start = state.pos + opening.length;
  const end = state.src.indexOf(closing, start);
  if (end < start || (opening.length === 1 && end === start)) return false;
  const tex = state.src.slice(start, end).trim();
  if (!tex || (opening.length === 1 && (/^\s/.test(state.src[start]) || /\s$/.test(state.src[end - 1])))) return false;
  if (!silent) {
    const token = state.push('math', '', 0);
    token.meta = { tex, display: opening === '$$' || opening === '\\[' };
  }
  state.pos = end + closing.length;
  return true;
});

md.renderer.rules.math = (tokens, i) => {
  const { tex, display } = tokens[i].meta;
  const content = escape(tex).replaceAll('"', '&quot;');
  return '<span class="math-render' + (display ? ' math-display' : '') + '" data-tex="' + content + '"></span>';
};

md.renderer.rules.math_block = (tokens, i) => {
  const content = escape(tokens[i].meta.tex).replaceAll('"', '&quot;');
  return '<div class="math-render math-display" data-tex="' + content + '"></div>\n';
};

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
  const { metadata: frontmatter, body: sourceBody } = splitFrontmatter(source.replace(/^\uFEFF/, ''));
  const metadata = { ...env.dates, ...frontmatter };
  const tokens = md.parse(embedLocalPdfs(sourceBody), env);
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
  const remaining = (env.courseChildren || []).filter(file => !html.includes('href="' + site(pagePath(file)) + '"'));
  const moreNotes = remaining.length ? '<nav aria-label="课程笔记"><ul>' + remaining.map(file =>
    '<li><a href="' + site(pagePath(file)) + '">' + escape(path.parse(file).name) + '</a></li>').join('') + '</ul></nav>' : '';
  const heading = tokens[0]?.tag === 'h1' ? '' : '<h1>' + escape(title) + '</h1>';
  const dates = [['created', 'created', '创建时间'], ['updated', 'updated', '修改时间']]
    .filter(([key]) => metadata[key])
    .map(([key, kind, label]) => {
      const date = displayDate(metadata[key]);
      return '<span class="note-date note-date-' + kind + '">' +
        '<span class="note-calendar" aria-hidden="true"></span><span>' + label + '</span><time datetime="' + escape(metadata[key]) + '">' + escape(date) + '</time></span>';
    })
    .join('');
  const noteMetadata = dates ? '<div class="note-metadata">' + dates + '</div>' : '';
  const article = tokens[0]?.tag === 'h1'
    ? html.replace('</h1>', '</h1>' + noteMetadata)
    : heading + noteMetadata + html;
  const pinned = metadata['dg-pinned'] === true;
  const nav = (pinned ? [] : env.neighbors || []).map(({ file, label }) =>
    '<a href="' + relative(env.page, pagePath(file)) + '">' + label + '：' +
    escape(path.basename(file).replace(/\.md$/i, '')) + '</a>').join(' ');
  const comments = pinned ? '' : '<section class="giscus-comments" aria-label="评论"><div id="giscus"></div></section>';
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} · 情栀凉橙的小破站</title>
<link rel="stylesheet" href="${site('style.css')}"><link rel="stylesheet" href="${site('reader/notes.css')}">
<script defer src="${site('reader/media.js')}"></script></head>
<body><main class="note-page"><nav><a href="${site('index.html')}">← 返回终端</a></nav>
<article class="markdown-body">${article}${moreNotes}</article>
${nav ? '<nav class="note-pagination" aria-label="同目录笔记">' + nav + '</nav>' : ''}
${comments}
</main></body></html>\n`;
}

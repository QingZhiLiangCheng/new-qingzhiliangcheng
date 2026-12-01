import test from 'node:test';
import assert from 'node:assert/strict';
import { makeIndex, renderPage } from '../scripts/render.mjs';

test('嵌套笔记能解析插件附件路径、同目录双链和 PDF', () => {
  const file = '数据库/第一讲.md';
  const env = {
    file, page: 'notes/数据库/第一讲.html',
    findNote: makeIndex([file, '数据库/索引.md', '算法/索引.md']),
    findAsset: makeIndex(['课程/图 1.png', '课程/讲义.pdf']),
  };
  const html = renderPage([
    '---', 'private: 隐藏元数据', '---', '# 第一讲', '',
    '[[索引|下一节]]', '', '![[课程/图 1.png|320]]', '',
    '![插图](/img/user/课程/图%201.png)', '', '[讲义](/img/user/课程/讲义.pdf)', '',
    '![[课程/讲义.pdf]]', '', '`[[索引]]`',
  ].join('\n'), env);
  assert.match(html, new RegExp('href="' + encodeURIComponent('索引') + '\\.html">下一节'));
  const image = '../../img/user/' + encodeURIComponent('课程') + '/' + encodeURIComponent('图 1.png');
  assert.equal(html.split('src="' + image + '"').length - 1, 2);
  assert.match(html, /width="320"/);
  assert.equal(html.split('class="pdf-link"').length - 1, 2);
  assert.ok(html.includes('<code>[[索引]]</code>'));
  assert.ok(!html.includes('隐藏元数据'));
});

test('笔记公式输出为可由 MathJax 排版的节点并保留代码中的定界符', () => {
  const env = { file: '数学.md', page: 'notes/数学.html', findNote: makeIndex([]), findAsset: makeIndex([]) };
  const html = renderPage([
    '行内公式 $x_i^2$ 和 \\(a+b\\)。',
    '',
    '$$',
    '\\sum_{i=1}^{n} x_i',
    '$$',
    '',
    '`$not-math$`',
  ].join('\n'), env);
  assert.match(html, /<span class="math-render" data-tex="x_i\^2"><\/span>/);
  assert.match(html, /<span class="math-render" data-tex="a\+b"><\/span>/);
  assert.ok(html.includes('<div class="math-render math-display" data-tex="\\sum_{i=1}^{n} x_i"></div>'));
  assert.ok(html.includes('<code>$not-math$</code>'));
});

test('本地 PDF iframe 转为内嵌预览，并显示 frontmatter 创建与修改时间', () => {
  const file = '数据库/第三讲.md';
  const env = {
    file, page: 'notes/数据库/第三讲.html',
    findNote: makeIndex([file]),
    findAsset: makeIndex(['accessory/03-storage1.pdf']),
  };
  const html = renderPage([
    '---',
    '{"created":"2025-01-22T09:02:22.430+08:00","updated":"2025-07-12T13:50:57.160+08:00"}',
    '---',
    '# 数据库存储',
    '',
    '<iframe src="/img/user/accessory/03-storage1.pdf" title="03-storage1.pdf"></iframe>',
    '',
    '<iframe width="100%" height="400" src="https://www.youtube.com/embed/DJ5u5HrbcMk" title="YouTube video player"></iframe>',
  ].join('\n'), env);
  assert.match(html, /class="note-metadata"/);
  assert.match(html, /创建时间/);
  assert.match(html, /修改时间/);
  assert.match(html, /href="\.\.\/\.\.\/img\/user\/accessory\/03-storage1\.pdf" class="pdf-link"/);
  assert.ok(html.includes('03-storage1.pdf · 打开 PDF'));
  assert.ok(html.includes('<iframe width="100%" height="400" src="https://www.youtube.com/embed/DJ5u5HrbcMk" title="YouTube video player"></iframe>'));
  assert.ok(!html.includes('&lt;iframe'));
});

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
    '![[课程/讲义.pdf]]', '', '`[[索引]]`', '', '<script>alert(1)</script>',
  ].join('\n'), env);
  assert.match(html, new RegExp('href="' + encodeURIComponent('索引') + '\\.html">下一节'));
  const image = '../../img/user/' + encodeURIComponent('课程') + '/' + encodeURIComponent('图 1.png');
  assert.equal(html.split('src="' + image + '"').length - 1, 2);
  assert.match(html, /width="320"/);
  assert.equal(html.split('class="pdf-link"').length - 1, 2);
  assert.ok(html.includes('<code>[[索引]]</code>'));
  assert.ok(!html.includes('隐藏元数据') && !html.includes('<script>alert'));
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

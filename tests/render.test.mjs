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

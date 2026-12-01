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
  assert.ok(html.includes('<span>创建时间</span><time datetime="2025-01-22T09:02:22.430+08:00">2025-01-22</time>'));
  assert.ok(html.includes('<span>修改时间</span><time datetime="2025-07-12T13:50:57.160+08:00">2025-07-12</time>'));
  assert.ok(html.includes('<time datetime="2025-01-22T09:02:22.430+08:00">2025-01-22</time>'));
  assert.match(html, /href="\.\.\/\.\.\/img\/user\/accessory\/03-storage1\.pdf" class="pdf-link"/);
  assert.ok(html.includes('03-storage1.pdf · 打开 PDF'));
  assert.ok(html.includes('<iframe width="100%" height="400" src="https://www.youtube.com/embed/DJ5u5HrbcMk" title="YouTube video player"></iframe>'));
  assert.ok(!html.includes('&lt;iframe'));
  assert.ok(html.includes('<section class="giscus-comments" aria-label="评论"><div id="giscus"></div></section>'));
  assert.ok(html.indexOf('class="note-pagination"') < html.indexOf('class="giscus-comments"'));
});

test('dg-pinned 页面不生成 Giscus 评论区', () => {
  const env = {
    file: '置顶.md', page: 'notes/置顶.html', findNote: makeIndex([]), findAsset: makeIndex([]),
    neighbors: [{ file: '上一篇.md', label: '上一篇' }, { file: '下一篇.md', label: '下一篇' }],
  };
  const html = renderPage(['---', 'dg-pinned: true', '---', '# 置顶'].join('\n'), env);
  assert.ok(!html.includes('id="giscus"'));
  assert.ok(!html.includes('class="note-pagination"'));
  assert.ok(!html.includes('上一篇：') && !html.includes('下一篇：'));
});

test('启用原始 HTML 并渲染没有 frontmatter 时间的文件时间', () => {
  const env = {
    file: '视频笔记.md', page: 'notes/视频笔记.html', findNote: makeIndex([]), findAsset: makeIndex([]),
    dates: { created: '2024-01-02T00:00:00.000Z', updated: '2025-03-04T00:00:00.000Z' },
  };
  const html = renderPage([
    '# 视频', '',
    '<video controls width="640"><source src="/img/user/demo.mp4" type="video/mp4"></video>',
    '',
    '<iframe src="https://player.bilibili.com/player.html?id=123" title="视频播放" allowfullscreen></iframe>',
  ].join('\n'), env);
  assert.ok(html.includes('<video controls width="640"><source src="/img/user/demo.mp4" type="video/mp4"></video>'));
  assert.ok(html.includes('<iframe src="https://player.bilibili.com/player.html?id=123" title="视频播放" allowfullscreen></iframe>'));
  assert.ok(html.includes('<time datetime="2024-01-02T00:00:00.000Z">2024-01-02</time>'));
  assert.ok(html.includes('<time datetime="2025-03-04T00:00:00.000Z">2025-03-04</time>'));
});

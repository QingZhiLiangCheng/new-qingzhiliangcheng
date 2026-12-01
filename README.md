# 写笔记与预览

使用 Node.js 22 或更新版本，在项目根目录运行 `npm run dev`。打开终端显示的本地网址，修改内容后刷新页面即可。

1. 将 Markdown 放在 `src/site/notes/`。例如 `src/site/notes/数据库/第一讲.md` 会生成 `notes/数据库/第一讲.html`。
2. 将配图、PDF 等附件放在 `src/site/img/user/`，保留插件生成的子目录。例如 `src/site/img/user/数据库/索引.png` 在笔记里可写成 `![索引](/img/user/数据库/索引.png)` 或 `![[数据库/索引.png|480]]`。有同名文件时请写出目录。
3. 在 `static.js` 顶部找到对应分类的 `items`，填写页面标题和生成的 HTML 地址。例如课程分类中可以添加下面一行。

```js
{ title: '数据库 · 第一讲', href: 'notes/数据库/第一讲.html', action: '打开笔记 ↗' },
```

笔记之间可以用 `[[第一讲|阅读第一讲]]` 或普通 Markdown 链接。带语言标记的代码块支持 SQL、Python、C++、Bash 和 JavaScript。PDF 可写成 `![[数据库/讲义.pdf]]`。示例源文件是 `src/site/notes/course.md`，对应首页现有的课程入口。

发布时运行 `npm run build`，将 `dist/` 的内容上传至静态托管。构建会将笔记目录中的每篇 Markdown 生成网页，首页展示哪些入口由 `items` 决定。

import { Shell, help } from './shell.js';
import { profile, courses, projects } from './data.js';

const shell = new Shell();
const output = document.querySelector('#output');
const input = document.querySelector('#command-input');
const screen = document.querySelector('#terminal-screen');
const completion = document.querySelector('#completion');
const cursor = document.querySelector('#block-cursor');
const cursorMeasure = document.querySelector('#cursor-measure');
let composing = false;
let historyIndex = 0, draft = '';
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const commandButton = (command, label = command) => `<button class="inline-command" data-command="${escape(command)}">${escape(label)}</button>`;
const prompt = path => `<span class="prompt"><span class="prompt-user">guest</span><span>@QingZhiLiangCheng:</span><span class="prompt-path">${escape(path)}</span><span class="prompt-symbol">$</span></span>`;
const heading = (title, meta = '') => `<div class="output-heading"><h2>${escape(title)}</h2><span>${escape(meta)}</span></div>`;
const noteURL = course => `notes.html?id=${encodeURIComponent(course.id)}`;

function welcome() {
  const section = document.createElement('section'); section.className = 'welcome';
  section.innerHTML = `<h1><span class="site-name">情栀<span class="site-orange">凉橙</span></span><span class="site-suffix">的小破站</span></h1>
<p class="welcome-meta"><strong>Personal Homepage</strong> <span>· Version 1.0.0 · Demo</span></p>
<p>${escape(profile.bio)}<br>${escape(profile.title)}</p>
<p class="welcome-links">[ ${commandButton('about', '关于我')} ] [ ${commandButton('courses', '课程笔记')} ] [ ${commandButton('projects', '项目')} ] [ ${commandButton('contact', '联系')} ]</p>
<p>输入 ${commandButton('help')} 查看命令，${commandButton('courses')} 阅读课程笔记，${commandButton('clear')} 清屏。</p>`;
  output.append(section);
}

function render(result) {
  if (result.kind === 'clear') { output.replaceChildren(); return; }
  const block = document.createElement('div'); block.className = 'result';
  switch (result.kind) {
    case 'text': case 'error': {
      if (!result.text) return;
      const pre = document.createElement('pre'); pre.className = 'text-output' + (result.kind === 'error' ? ' error' : ''); pre.textContent = result.text; block.append(pre); break;
    }
    case 'about': block.innerHTML = heading(`Hi, I'm ${profile.name}.`, 'ABOUT') + `<p>${escape(profile.bio)}</p><p class="muted">关注 ${escape(profile.interests)}<br>这个主页也是一个小实验：把个人网站变成可以探索的文件系统。</p><p>下一站：${commandButton('courses')} · ${commandButton('projects')} · ${commandButton('contact')}</p>`; break;
    case 'help': block.innerHTML = heading('Available commands', `${help.length} groups`) + `<p class="output-description">浏览器内的模拟 Shell · 只读虚拟文件系统 · 不执行本机命令</p><div class="help-grid">${help.map(([c,d]) => `<code>${escape(c)}</code><span>${escape(d)}</span>`).join('')}</div><p class="hint">Tab 补全 · ↑ ↓ 历史 · Ctrl+L 清屏 · Ctrl+C 取消输入<br>试试：${commandButton('cat about.txt | grep Systems')}</p>`; break;
    case 'courses': block.innerHTML = courses.map(c => `<div class="course-row"><span class="course-code">${escape(c.code)}</span><div><a class="course-title" href="${noteURL(c)}" target="_blank" rel="noopener noreferrer">${escape(c.homeNote.title)}</a><div class="course-subtitle">${escape(c.school)} <span class="status-divider">/</span> ${escape(c.tag)}</div></div><a href="${noteURL(c)}" target="_blank" rel="noopener noreferrer">打开笔记 ↗</a></div>`).join(''); break;
    case 'course': {
      const c = result.course;
      block.innerHTML = heading(c.homeNote.title) + `<p><a href="${noteURL(c)}" target="_blank" rel="noopener noreferrer">打开笔记主页 ↗</a></p><ol class="notes-list">${c.notes.map(n => `<li><a href="${noteURL(c)}&note=${encodeURIComponent(n.id)}" target="_blank" rel="noopener noreferrer">${escape(n.title)} ↗</a></li>`).join('')}</ol>`; break;
    }
    case 'projects': block.innerHTML = heading('Things I’m building.', 'PROJECTS / DEMO') + projects.map(p => `<div class="project-row"><span class="accent">↳ ${escape(p.name)}</span><p>${escape(p.description)}</p>${commandButton(p.command, '探索项目 →')}</div>`).join(''); break;
    case 'contact': {
      block.innerHTML = heading('Let’s connect.', 'CONTACT');
      if (profile.email || profile.github) {
        if (profile.email) { const a = document.createElement('a'); a.href = 'mailto:' + profile.email; a.textContent = profile.email; block.append(a, document.createElement('br')); }
        if (profile.github && /^https:\/\/github\.com\//.test(profile.github)) { const a = document.createElement('a'); a.href = profile.github; a.textContent = 'GitHub ↗'; a.target = '_blank'; a.rel = 'noopener noreferrer'; block.append(a); }
      } else block.innerHTML += '<p class="muted">联系方式尚未配置。<br>在 data.js 中填写 email 和 github，就会显示你的联系链接。</p>';
      break;
    }
    case 'theme': setTheme(result.theme || (document.body.classList.contains('light') ? 'dark' : 'light')); block.textContent = `theme → ${document.body.classList.contains('light') ? 'light' : 'dark'}`; break;
  }
  output.append(block);
}

function execute(line) {
  if (!line.trim()) return;
  const echo = document.createElement('div'); echo.className = 'command-echo'; echo.innerHTML = prompt(shell.displayPath()) + `<span>${escape(line)}</span>`; output.append(echo);
  render(shell.run(line)); input.value = ''; completion.textContent = ''; historyIndex = shell.history.length; draft = '';
  document.querySelector('#prompt-path').textContent = shell.displayPath();
  input.focus({ preventScroll: true });
  requestAnimationFrame(() => { screen.scrollTop = screen.scrollHeight; syncCursor(); });
}

function setTheme(theme) {
  document.body.classList.toggle('light', theme === 'light');
  document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#faf8f3' : '#1c1b20';
  try { localStorage.setItem('personal-shell-theme-v2', theme); } catch { /* Storage may be disabled. */ }
}
try { setTheme(localStorage.getItem('personal-shell-theme-v2') || 'light'); } catch { setTheme('light'); }
document.querySelector('#command-form').addEventListener('submit', event => { event.preventDefault(); execute(input.value); });
document.addEventListener('click', event => { const button = event.target.closest('[data-command]'); if (button) execute(button.dataset.command); });
screen.addEventListener('click', event => { if (event.target === screen && !window.getSelection().toString()) input.focus(); });
// Measure rendered glyphs rather than counting characters, so Chinese input and
// cursor movement within a command stay aligned with the actual text.
function syncCursor() {
  const start = input.selectionStart ?? input.value.length;
  const active = document.activeElement === input && !composing && start === input.selectionEnd;
  cursor.classList.toggle('visible', active);
  input.classList.toggle('composing', composing);
  if (!active) return;
  cursorMeasure.textContent = input.value.slice(0, start);
  const position = cursorMeasure.getBoundingClientRect().width;
  cursorMeasure.textContent = Array.from(input.value.slice(start))[0] || 'M';
  const width = cursorMeasure.getBoundingClientRect().width;
  const available = Math.max(0, input.clientWidth - width - 2);
  if (position - input.scrollLeft > available) input.scrollLeft = position - available;
  else if (position < input.scrollLeft) input.scrollLeft = position;
  // Some browsers clamp an input's scroll offset before its trailing padding.
  // Keep the complete block visible at the right edge in that case.
  const left = Math.min(position - input.scrollLeft, available);
  cursor.style.width = `${Math.max(width, 2)}px`;
  cursor.style.transform = `translateX(${left}px)`;
  cursor.classList.toggle('visible', left >= 0 && left < input.clientWidth);
}
const scheduleCursor = () => requestAnimationFrame(syncCursor);
for (const event of ['input', 'keyup', 'click', 'select', 'scroll', 'focus', 'blur']) input.addEventListener(event, scheduleCursor);
document.addEventListener('selectionchange', scheduleCursor);
input.addEventListener('compositionstart', () => { composing = true; syncCursor(); });
input.addEventListener('compositionend', () => { composing = false; scheduleCursor(); });
new ResizeObserver(scheduleCursor).observe(input);
document.fonts.ready.then(scheduleCursor);
input.addEventListener('input', () => { completion.textContent = ''; });
input.addEventListener('keydown', event => {
  if (event.isComposing) return;
  if (event.key === 'Tab' && !event.shiftKey) {
    event.preventDefault(); const matches = shell.complete(input.value);
    if (matches.length === 1) { input.value = matches[0]; completion.textContent = ''; }
    else completion.textContent = matches.length ? matches.map(m => m.slice(m.lastIndexOf(' ') + 1)).join('    ') : '没有匹配项';
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault(); if (historyIndex === shell.history.length) draft = input.value;
    historyIndex = Math.max(0, Math.min(shell.history.length, historyIndex + (event.key === 'ArrowUp' ? -1 : 1)));
    input.value = historyIndex === shell.history.length ? draft : shell.history[historyIndex];
    input.setSelectionRange(input.value.length, input.value.length);
  } else if (event.ctrlKey && event.key.toLowerCase() === 'l') {
    event.preventDefault(); output.replaceChildren(); completion.textContent = '';
  } else if (event.ctrlKey && event.key.toLowerCase() === 'c' && !window.getSelection().toString()) {
    event.preventDefault(); const line = document.createElement('div'); line.className = 'command-echo'; line.innerHTML = prompt(shell.displayPath()) + `<span>${escape(input.value)}^C</span>`; output.append(line); input.value = ''; completion.textContent = ''; historyIndex = shell.history.length; screen.scrollTop = screen.scrollHeight;
  }
  scheduleCursor();
});
welcome();
if (matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
scheduleCursor();

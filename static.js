const output = document.querySelector('#output');
const input = document.querySelector('#command-input');
const form = document.querySelector('#command-form');
const cursor = document.querySelector('#block-cursor');
const cursorMeasure = document.querySelector('#cursor-measure');
let composing = false;
const screen = document.querySelector('#terminal-screen');
const categoryLinks = document.querySelector('#category-links');
const defaultCategoryButton = document.querySelector('#default-category');
const history = [];
let historyIndex = 0;

// 手写入口优先显示。syncCourses 会补上笔记目录中的课程。
const categories = [
  {
    command: 'about',
    label: 'About',
    description: '关于我',
    heading: 'About',
    items: [
      // { title: 'About me', href: 'about.html' },
    ],
    order: [
      // 'about.html',
    ],
  },
  {
    command: 'courses',
    label: 'Courses',
    syncCourses: true,
    description: '看过的一些国内外课程',
    items: [],
    order: [
      // 按链接路径填写；新发现但未填写的课程会接在列表末尾。
      // 'notes/DataBase%20Systems/CMU%2015-445%EF%BC%9ADatabase%20Systems/index.html',
      // 'notes/CMU11785%20Introduction%20to%20Deep%20Learning/CMU11785%20Introduction%20to%20Deep%20Learning.html',
    ],
  },
  {
    command: 'lcu lessons',
    label: 'LCU lessons',
    description: '本科时聊城大学学校课程',
    items: [
      // { title: 'Lesson title', href: 'lessons/example.html', action: '打开笔记 ↗' },
    ],
    order: [
      // 'lessons/example.html',
    ],
  },
  {
    command: 'reflections',
    label: 'Reflections',
    description: '',
    items: [
      // { title: 'Reflection title', href: 'reflections/example.html' },
    ],
    order: [
      // 'reflections/example.html',
    ],
  },
];

const defaultCommand = 'courses';

function renderCategoryLinks() {
  categories.forEach((category) => {
    const wrapper = document.createElement('span');
    wrapper.className = 'category-link';
    wrapper.append(document.createTextNode('[ '));
    const button = document.createElement('button');
    button.className = 'inline-command';
    button.type = 'button';
    button.dataset.command = category.command;
    button.textContent = category.label;
    wrapper.append(button, document.createTextNode(' ]'));
    categoryLinks.append(wrapper);
  });
  const selected = categories.find(({ command }) => command.toLowerCase() === defaultCommand.toLowerCase());
  if (selected) {
    defaultCategoryButton.dataset.command = selected.command;
    defaultCategoryButton.textContent = selected.label;
  }
}

function makePrompt() {
  const prompt = document.createElement('span');
  prompt.className = 'prompt';
  prompt.innerHTML = '<span class="prompt-user">guest</span><span>@QingZhiLiangCheng:</span><span class="prompt-path">~</span><span class="prompt-symbol">$</span>';
  return prompt;
}

let courses = JSON.parse(document.getElementById('course-catalog')?.textContent || '[]');
let refreshing = false;
let pollTimer;

async function refreshCourses() {
  if (refreshing || location.protocol === 'file:') return;
  clearTimeout(pollTimer);
  if (!output.querySelector('[data-course-list]')) return;
  refreshing = true;
  let preview = false;
  try {
    const response = await fetch('courses.json', { cache: 'no-cache' });
    preview = response.headers.has('X-Course-Preview');
    if (!response.ok) return;
    const next = await response.json();
    if (JSON.stringify(next) !== JSON.stringify(courses)) {
      courses = next;
      for (const list of output.querySelectorAll('[data-course-list]')) {
        fillList(list, categories.find(category => category.command === list.dataset.courseList));
      }
    }
  } catch (error) {
    console.warn('课程目录暂时无法更新', error);
  } finally {
    refreshing = false;
    if (preview) pollTimer = setTimeout(refreshCourses, 2000);
  }
}

function renderList(category) {
  const result = document.createElement('div');
  result.className = 'result';
  if (category.heading) {
    const heading = document.createElement('div');
    heading.className = 'output-heading';
    const title = document.createElement('h2');
    title.textContent = category.heading;
    const label = document.createElement('span');
    label.textContent = category.label.toUpperCase();
    heading.append(title, label);
    result.append(heading);
  }

  const list = document.createElement('ul');
  list.className = 'link-list';
  if (category.syncCourses) list.dataset.courseList = category.command;
  fillList(list, category);
  result.append(list);
  return result;
}

function fillList(list, category) {
  const rows = document.createDocumentFragment();
  const written = new Set(category.items.map(item => new URL(item.href, document.baseURI).href));
  const discovered = category.syncCourses ? courses.filter(item => !written.has(new URL(item.href, document.baseURI).href)) : [];
  const order = new Map((category.order || []).map((href, index) => [new URL(href, document.baseURI).href, index]));
  const items = [...category.items, ...discovered].sort((a, b) =>
    (order.get(new URL(a.href, document.baseURI).href) ?? Infinity) -
    (order.get(new URL(b.href, document.baseURI).href) ?? Infinity));
  for (const item of items) {
    const row = document.createElement('li');
    const title = document.createElement('a');
    title.href = item.href;
    title.textContent = item.title;
    row.append(title);
    if (item.action && category.command !== 'courses') {
      const action = document.createElement('a');
      action.href = item.actionHref || item.href;
      action.textContent = item.action;
      row.append(action);
    }
    rows.append(row);
  }
  list.replaceChildren(rows);
}

function renderHelp() {
  const result = document.createElement('div');
  result.className = 'result help-grid';
  categories.forEach((category) => {
    const command = document.createElement('code');
    const description = document.createElement('span');
    command.textContent = category.command;
    description.textContent = category.description;
    result.append(command, description);
  });
  const clearCommand = document.createElement('code');
  const clearDescription = document.createElement('span');
  clearCommand.textContent = 'clear';
  clearDescription.textContent = '清空当前输出';
  result.append(clearCommand, clearDescription);
  return result;
}

function runCommand(raw) {
  const command = raw.trim();
  if (!command) return;
  const normalized = command.toLocaleLowerCase();
  history.push(command);
  historyIndex = history.length;
  if (normalized === 'clear' || normalized === 'cls') {
    output.replaceChildren();
    input.value = '';
    updateCursor();
    return;
  }

  const line = document.createElement('p');
  line.className = 'command-echo';
  const value = document.createElement('span');
  value.textContent = command;
  line.append(makePrompt(), value);
  output.append(line);

  const category = categories.find(({ command }) => command.toLowerCase() === normalized);
  if (category) {
    output.append(renderList(category));
    if (category.syncCourses) refreshCourses();
  } else if (normalized === 'help') {
    output.append(renderHelp());
  } else {
    const error = document.createElement('p');
    error.className = 'error';
    error.textContent = `${command}: command not found. 输入 help 查看可用命令。`;
    output.append(error);
  }

  input.value = '';
  input.focus({ preventScroll: true });
  requestAnimationFrame(() => {
    screen.scrollTop = screen.scrollHeight;
    updateCursor();
  });
}

function updateCursor() {
  const start = input.selectionStart ?? input.value.length;
  const collapsed = start === input.selectionEnd;
  const active = document.activeElement === input && !composing && collapsed;
  cursor.classList.toggle('visible', active || (document.activeElement !== input && input.value.length === 0));
  input.classList.toggle('composing', composing);
  input.classList.toggle('has-selection', !collapsed);
  if (!active) {
    cursor.style.transform = '';
    return;
  }
  cursorMeasure.textContent = input.value.slice(0, start);
  const position = cursorMeasure.getBoundingClientRect().width;
  cursorMeasure.textContent = Array.from(input.value.slice(start))[0] || 'M';
  const width = cursorMeasure.getBoundingClientRect().width;
  const available = Math.max(0, input.clientWidth - width - 2);
  if (position - input.scrollLeft > available) input.scrollLeft = position - available;
  else if (position < input.scrollLeft) input.scrollLeft = position;
  const left = Math.min(position - input.scrollLeft, available);
  cursor.style.width = `${Math.max(width, 2)}px`;
  cursor.style.transform = `translateX(${left}px)`;
  cursor.classList.toggle('visible', left >= 0 && left < input.clientWidth);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  runCommand(input.value);
});

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-command]');
  if (button) runCommand(button.dataset.command);
});

input.addEventListener('input', updateCursor);
input.addEventListener('focus', updateCursor);
input.addEventListener('blur', updateCursor);
for (const event of ['keyup', 'click', 'select', 'scroll']) input.addEventListener(event, updateCursor);
document.addEventListener('selectionchange', updateCursor);
input.addEventListener('compositionstart', () => { composing = true; updateCursor(); });
input.addEventListener('compositionend', () => { composing = false; requestAnimationFrame(updateCursor); });
input.addEventListener('keydown', (event) => {
  if (event.isComposing) return;
  if (event.key === 'ArrowUp' && history.length) {
    event.preventDefault();
    historyIndex = Math.max(0, historyIndex - 1);
    input.value = history[historyIndex] || '';
  } else if (event.key === 'ArrowDown' && history.length) {
    event.preventDefault();
    historyIndex = Math.min(history.length, historyIndex + 1);
    input.value = history[historyIndex] || '';
  } else if (event.ctrlKey && event.key.toLowerCase() === 'l') {
    event.preventDefault();
    output.replaceChildren();
  }
  updateCursor();
});

output.addEventListener('click', (event) => {
  if (!event.target.closest('a') && !window.getSelection().toString()) input.focus();
});

renderCategoryLinks();
updateCursor();

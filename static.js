const output = document.querySelector('#output');
const input = document.querySelector('#command-input');
const form = document.querySelector('#command-form');
const prompt = form.querySelector('.prompt');
const cursor = document.querySelector('#block-cursor');
const cursorMeasure = document.createElement('div');
cursorMeasure.className = 'cursor-measure';
cursorMeasure.setAttribute('aria-hidden', 'true');
document.body.append(cursorMeasure);
let composing = false;
const screen = document.querySelector('#terminal-screen');
const categoryLinks = document.querySelector('#category-links');
const defaultCategoryButton = document.querySelector('#default-category');
const history = [];
let historyIndex = 0;

// 目录入口从笔记目录自动生成，order 控制各命令的展示顺序。
const categories = [
  {
    command: 'about',
    label: 'About',
    description: '关于我',
    heading: 'About',
    items: [
      // { title: 'About me', href: 'about.html' },
    ],
    // 在这里按 title 填写显示顺序；未列出的条目接在后面。
    order: [
      // 'about.html',
    ],
  },
  {
    command: 'courses',
    label: 'Courses',
    syncCourses: true,
    orderOnly: true,
    description: '看过的一些国内外课程',
    items: [],
    // 只显示这里列出的课程，并按此顺序排列。
    order: [
        'CSAPP Computer-System-A-Program-Perspective',
        'CMU 15-445：Database Systems',
        'CMU 15-721 Advanced Database Systems',
        'Linear Algebra',
        '考研线性代数',
        'NJU OS Operating System Design and Implementation',
        'Computer Networking A Top-Down Approach',
        '西电车向泉老师计算机组成原理',
        'CMU11785 Introduction to Deep Learning',
    ],
  },
  {
    command: 'lcu lessons',
    label: 'LCU lessons',
    syncCourses: true,
    orderOnly: true,
    description: '本科时聊城大学学校课程',
    items: [],
    // 只显示这里列出的课程，并按此顺序排列。
    order: [
      'CPP',
      'LCU算法设计与分析',
      'LCU DataStructure',
      'LCU Java',
      'LCU Web',
      'LCU Database System',
      'LCU 软件测试',
      'LCU Operating System',
      'LCU principles of computer composition',
      'LCU Computer Networking',
      'LCU软件设计和体系结构',
      'LCU项目管理',
      'LCU需求工程',
    ],
  },
  {
    command: 'projects',
    label: 'Projects',
    orderOnly: true,
    description: '个人项目',
    heading: 'Projects',
    items: [
      // { title: 'Project title', href: 'projects/example.html' },
    ],
    // 只显示这里列出的项目，并按此顺序排列。
    order: [
      // 'Project title',
    ],
  },
  {
    command: 'reflections',
    label: 'Reflections',
    orderOnly: true,
    description: '记录一些周记、总结、随笔以及奇怪的想法',
    items: [
      // { title: 'Reflection title', href: 'reflections/example.html' },
    ],
    // 在这里按 title 填写显示顺序；未列出的条目接在后面。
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
  const written = new Set(category.items.filter(item => item.href).map(item => new URL(item.href, document.baseURI).href));
  const discovered = category.syncCourses ? courses.filter(item => !written.has(new URL(item.href, document.baseURI).href)) : [];
  const order = new Map((category.order || []).map((title, index) => [title, index]));
  const items = [...category.items, ...discovered]
    .filter(item => !category.orderOnly || order.has(item.title))
    .sort((a, b) =>
    (order.get(a.title) ?? Infinity) - (order.get(b.title) ?? Infinity));
  for (const item of items) {
    const row = document.createElement('li');
    const title = document.createElement(item.href ? 'a' : 'span');
    if (item.href) title.href = item.href;
    else title.className = 'link-title';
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
  input.style.textIndent = `${prompt.getBoundingClientRect().width}px`;
  input.style.height = 'auto';
  input.style.height = `${input.scrollHeight}px`;
  input.classList.toggle('composing', composing);

  const start = input.selectionStart ?? input.value.length;
  const collapsed = start === input.selectionEnd;
  cursor.classList.toggle('visible', !composing && collapsed);
  if (!cursor.classList.contains('visible')) return;

  const style = getComputedStyle(input);
  for (const property of ['font', 'lineHeight', 'letterSpacing', 'wordSpacing', 'padding', 'textIndent', 'tabSize']) {
    cursorMeasure.style[property] = style[property];
  }
  cursorMeasure.style.width = `${input.clientWidth}px`;
  cursorMeasure.replaceChildren(document.createTextNode(input.value.slice(0, start)));
  const marker = document.createElement('span');
  marker.textContent = Array.from(input.value.slice(start))[0] || ' ';
  cursorMeasure.append(marker);
  const markerRect = marker.getBoundingClientRect();
  const measureRect = cursorMeasure.getBoundingClientRect();
  cursor.style.left = `${markerRect.left - measureRect.left}px`;
  cursor.style.top = `${markerRect.top - measureRect.top}px`;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  runCommand(input.value);
});

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-command]');
  if (button) runCommand(button.dataset.command);

  
  if (event.target.closest('a, button, input, textarea, select') || window.getSelection().toString()) return;
  input.focus({ preventScroll: true });

});

input.addEventListener('input', updateCursor);
window.addEventListener('resize', updateCursor);
input.addEventListener('focus', updateCursor);
input.addEventListener('blur', updateCursor);
for (const event of ['keyup', 'click', 'select', 'scroll']) input.addEventListener(event, updateCursor);
document.addEventListener('selectionchange', updateCursor);
input.addEventListener('compositionstart', () => { composing = true; updateCursor(); });
input.addEventListener('compositionend', () => { composing = false; requestAnimationFrame(updateCursor); });
input.addEventListener('keydown', (event) => {
  if (event.isComposing) return;
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  } else if (event.key === 'ArrowUp' && history.length) {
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

renderCategoryLinks();
updateCursor();

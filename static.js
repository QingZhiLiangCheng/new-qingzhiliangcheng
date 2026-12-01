const output = document.querySelector('#output');
const input = document.querySelector('#command-input');
const form = document.querySelector('#command-form');
const cursor = document.querySelector('#block-cursor');
const screen = document.querySelector('#terminal-screen');
const categoryLinks = document.querySelector('#category-links');
const defaultCategoryButton = document.querySelector('#default-category');
const history = [];
let historyIndex = 0;

// 在这里填写分类名称、命令和列表内容。页面只显示这些手写数据。
const categories = [
  {
    command: 'about',
    label: 'About',
    description: '关于我',
    heading: 'About',
    items: [
      // { title: 'About me', href: 'about.html' },
    ],
  },
  {
    command: 'courses',
    label: 'Courses',
    description: '看过的一些国内外课程',
    items: [
       { title: 'Course title', href: 'notes/course.html' },
    ],
  },
  {
    command: 'lcu lessons',
    label: 'LCU lessons',
    description: '本科时聊城大学学校课程',
    items: [
      // { title: 'Lesson title', href: 'lessons/example.html', action: '打开笔记 ↗' },
    ],
  },
  {
    command: 'reflections',
    label: 'Reflections',
    description: '',
    items: [
      // { title: 'Reflection title', href: 'reflections/example.html' },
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
  for (const item of category.items) {
    const row = document.createElement('li');
    const title = document.createElement('a');
    title.href = item.href;
    title.textContent = item.title;
    row.append(title);
    if (item.action) {
      const action = document.createElement('a');
      action.href = item.actionHref || item.href;
      action.textContent = item.action;
      row.append(action);
    }
    list.append(row);
  }
  result.append(list);
  return result;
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
  cursor.classList.toggle('visible', document.activeElement !== input && input.value.length === 0);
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

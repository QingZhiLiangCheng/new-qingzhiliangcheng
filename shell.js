import { profile, courses } from './data.js';

export const HOME = '/home/guest';
export const commands = ['help','about','whoami','courses','projects','contact','ls','cd','pwd','cat','tree','echo','date','uname','history','clear','theme','open','neofetch','grep','head','tail','wc'];
export const help = [
  ['about / whoami', '关于我 / 当前访客'], ['courses [笔记目录]', 'Obsidian 已发布笔记'], ['projects / contact', '项目与联系方式'],
  ['ls [-la] [目录]', '列出虚拟目录'], ['cd [目录] / pwd', '切换目录 / 当前路径'], ['cat <文件>', '阅读虚拟文件'], ['tree [目录]', '查看目录树'],
  ['echo <文字>', '输出文字，支持引号'], ['grep / head / tail / wc', '筛选、截取和统计文本；支持管道'], ['open <课程 ID>', '显示课程笔记链接'],
  ['history / clear', '历史命令 / 清屏'], ['theme [dark|light]', '切换明暗主题'], ['date / uname / neofetch', '时间 / 模拟系统信息'],
];

export function tokenize(input) {
  const tokens = []; let word = '', quote = '', escaped = false, started = false;
  for (const char of input) {
    if (escaped) { word += char; escaped = false; started = true; continue; }
    if (char === '\\' && quote !== "'") { escaped = true; started = true; continue; }
    if (quote) { if (char === quote) quote = ''; else word += char; continue; }
    if (char === '"' || char === "'") { quote = char; started = true; }
    else if (char === '|') { if (started) tokens.push(word); tokens.push({ pipe: true }); word = ''; started = false; }
    else if (';&<>'.includes(char)) throw new Error('暂不支持重定向或复合命令；可以用 | 连接文本命令。');
    else if (/\s/.test(char)) { if (started) tokens.push(word); word = ''; started = false; }
    else { word += char; started = true; }
  }
  if (quote || escaped) throw new Error('引号或转义尚未结束，请补全命令。');
  if (started) tokens.push(word);
  return tokens;
}

export class Shell {
  constructor() {
    this.cwd = HOME; this.history = [];
    this.files = new Map([
      ['/', null], ['/home', null], [HOME, null], [HOME + '/courses', null], [HOME + '/projects', null],
      [HOME + '/about.txt', `${profile.name}\n${profile.title}\n\n${profile.bio}\n\nInterests: ${profile.interests}\n\n这是个人主页 demo，资料可在 data.js 中替换。`],
      [HOME + '/README.md', '# 情栀凉橙\n\n输入 courses 查看已发布的 Obsidian 笔记。\n输入 help 查看命令，使用 Tab 补全。'],
      [HOME + '/.welcome', 'Stay curious. Keep building.'],
      [HOME + '/projects/personal-shell.md', '# personal-shell\n一个可交互的终端主页。\n支持目录、课程笔记、命令历史、补全与明暗主题。'],
    ]);
    for (const course of courses) {
      this.files.set(`${HOME}/courses/${course.id}`, null);
      this.files.set(`${HOME}/courses/${course.id}/README.md`, `# ${course.name}\n\n${course.notes.map(n => `${n.filename || `${n.id}.md`} — ${n.title}`).join('\n')}`);
      this.files.set(`${HOME}/courses/${course.id}/course-home.md`, course.homeNote.body);
      if (course.imported) for (const note of course.notes) this.files.set(`${HOME}/courses/${course.id}/${note.filename || `${note.id}.md`}`, note.body);
    }
  }
  displayPath(path = this.cwd) { return path === HOME ? '~' : path.startsWith(HOME + '/') ? '~' + path.slice(HOME.length) : path; }
  resolve(path = '.') {
    if (path === '~' || path.startsWith('~/')) path = HOME + path.slice(1);
    const parts = (path.startsWith('/') ? path : this.cwd + '/' + path).split('/');
    const result = [];
    for (const part of parts) { if (!part || part === '.') continue; if (part === '..') result.pop(); else result.push(part); }
    return '/' + result.join('/');
  }
  children(path) {
    const prefix = path === '/' ? '/' : path + '/';
    return [...this.files.keys()].filter(key => key.startsWith(prefix) && key !== path && !key.slice(prefix.length).includes('/')).sort();
  }
  check(path) { if (!this.files.has(path)) throw new Error(`${this.displayPath(path)}: 没有这个文件或目录`); }
  read(path) { const full = this.resolve(path); this.check(full); if (this.files.get(full) === null) throw new Error(`${path}: 是一个目录`); return this.files.get(full); }
  run(line) {
    if (!line.trim()) return { kind: 'text', text: '' };
    this.history.push(line);
    try {
      const tokens = tokenize(line); const groups = [[]];
      for (const token of tokens) { if (token?.pipe) groups.push([]); else groups.at(-1).push(token); }
      if (groups.some(g => !g.length)) throw new Error('管道两侧都需要命令。');
      if (groups.length > 1 && groups.some(g => !['cat','ls','pwd','echo','grep','head','tail','wc','history','tree','whoami','uname','date'].includes(g[0]))) throw new Error('管道支持文本命令，例如：cat about.txt | grep Systems');
      let result;
      for (const group of groups) result = this.execute(group, result?.text);
      return result;
    } catch (error) { return { kind: 'error', text: error.message }; }
  }
  execute([cmd, ...args], stdin) {
    const text = value => ({ kind: 'text', text: value });
    switch (cmd) {
      case 'help': return { kind: 'help' };
      case 'about': return { kind: 'about' };
      case 'whoami': return text('guest — 欢迎来访。输入 about 了解这个主页。');
      case 'contact': return { kind: 'contact' };
      case 'projects': return { kind: 'projects' };
      case 'courses': case 'open': {
        if (!args.length && cmd === 'courses') return { kind: 'courses' };
        const course = courses.find(c => c.id === args[0] || c.code.toLowerCase() === args[0]?.toLowerCase());
        if (!course) throw new Error(`找不到课程。可用 ID：${courses.map(c => c.id).join(', ')}`);
        return { kind: 'course', course };
      }
      case 'clear': return { kind: 'clear' };
      case 'theme': if (args[0] && !['light','dark'].includes(args[0])) throw new Error('用法：theme [light|dark]'); return { kind: 'theme', theme: args[0] };
      case 'pwd': return text(this.cwd);
      case 'cd': {
        if (args.length > 1) throw new Error('cd: 参数过多');
        const path = this.resolve(args[0] || '~'); this.check(path);
        if (this.files.get(path) !== null) throw new Error(`${args[0]}: 不是目录`);
        this.cwd = path; return text('');
      }
      case 'ls': {
        const flags = args.filter(a => a.startsWith('-')).join('');
        if (flags.replace(/[-la]/g, '')) throw new Error('ls: 支持 -l、-a、-la');
        const paths = args.filter(a => !a.startsWith('-'));
        if (paths.length > 1) throw new Error('用法：ls [-la] [目录]');
        const path = this.resolve(paths[0] || '.'); this.check(path);
        const entries = (this.files.get(path) === null ? this.children(path) : [path]).filter(p => flags.includes('a') || !p.split('/').at(-1).startsWith('.'));
        return text(entries.map(p => (flags.includes('l') ? (this.files.get(p) === null ? 'dr-xr-xr-x' : '-r--r--r--') + '  guest  ' : '') + p.split('/').at(-1) + (this.files.get(p) === null ? '/' : '')).join(flags.includes('l') ? '\n' : '    '));
      }
      case 'cat': if (!args.length) { if (stdin !== undefined) return text(stdin); throw new Error('用法：cat <文件>'); } return text(args.map(a => this.read(a)).join('\n'));
      case 'tree': {
        const path = this.resolve(args[0] || '.'); this.check(path); const lines = [this.displayPath(path)];
        const visit = (parent, prefix) => this.children(parent).filter(p => !p.split('/').at(-1).startsWith('.')).forEach((p, i, all) => { const last = i === all.length - 1; lines.push(prefix + (last ? '└── ' : '├── ') + p.split('/').at(-1) + (this.files.get(p) === null ? '/' : '')); if (this.files.get(p) === null) visit(p, prefix + (last ? '    ' : '│   ')); });
        visit(path, ''); return text(lines.join('\n'));
      }
      case 'echo': return text(args.join(' '));
      case 'history': return text(this.history.map((h, i) => `${String(i + 1).padStart(3)}  ${h}`).join('\n'));
      case 'date': return text(new Date().toLocaleString('zh-CN', { hour12: false }));
      case 'uname': return text('WebShell QingZhiLiangCheng 1.0.0 browser (simulated Linux environment)');
      case 'neofetch': return text('   .--.     guest@QingZhiLiangCheng\n  |o_o |    ─────────────────────\n  |:_/ |    OS: Personal Web Shell\n //   \\ \\   Theme: terminal\n(|     | )  Shell: web-shell 1.0\n/\'\\_   _/`\\  Home: ' + HOME + '\n\\___)=(___/  Mode: browser demo');
      case 'grep': {
        const insensitive = args[0] === '-i'; if (insensitive) args.shift();
        if (!args.length) throw new Error('用法：grep [-i] <文本> [文件]，支持管道输入');
        const pattern = args.shift(); const source = args.length ? args.map(a => this.read(a)).join('\n') : stdin;
        if (source === undefined) throw new Error('grep: 请提供文件或管道输入');
        return text(source.split('\n').filter(line => insensitive ? line.toLowerCase().includes(pattern.toLowerCase()) : line.includes(pattern)).join('\n'));
      }
      case 'head': case 'tail': {
        let count = 10;
        if (args[0] === '-n') { args.shift(); const countArg = args.shift(); if (!/^\d+$/.test(countArg || '')) throw new Error('行数需要是非负整数'); count = Number(countArg); }
        const source = args.length ? args.map(a => this.read(a)).join('\n') : stdin;
        if (source === undefined) throw new Error(`用法：${cmd} [-n 行数] <文件>`);
        const lines = source.split('\n'); return text((cmd === 'head' ? lines.slice(0, count) : count === 0 ? [] : lines.slice(-count)).join('\n'));
      }
      case 'wc': {
        const lineOnly = args[0] === '-l'; if (lineOnly) args.shift();
        const source = args.length ? args.map(a => this.read(a)).join('\n') : stdin;
        if (source === undefined) throw new Error('用法：wc [-l] <文件>');
        const lines = source ? source.split('\n').length - (source.endsWith('\n') ? 1 : 0) : 0;
        return text(lineOnly ? String(lines) : `${lines} lines  ${source.trim() ? source.trim().split(/\s+/).length : 0} words  ${new TextEncoder().encode(source).length} bytes`);
      }
      case 'sudo': return text('guest is not in the sudoers file. 不过，探索这个主页不需要 sudo :)');
      case 'rm': case 'touch': case 'mkdir': case 'mv': case 'cp': throw new Error('这是只读的个人主页 demo，暂不支持写入命令。');
      default: throw new Error(`${cmd}: command not found。输入 help 查看可用命令。`);
    }
  }
  complete(input) {
    if (!input.includes(' ')) return commands.filter(c => c.startsWith(input));
    const split = input.lastIndexOf(' '), prefix = input.slice(0, split + 1), part = input.slice(split + 1);
    if (/^(courses|open)\s/.test(input)) return courses.filter(c => c.id.startsWith(part)).map(c => prefix + c.id);
    const slash = part.lastIndexOf('/'), dir = slash >= 0 ? part.slice(0, slash + 1) : '', name = part.slice(slash + 1);
    return this.children(this.resolve(dir || '.')).filter(p => p.split('/').at(-1).startsWith(name)).map(p => prefix + dir + p.split('/').at(-1) + (this.files.get(p) === null ? '/' : ''));
  }
}

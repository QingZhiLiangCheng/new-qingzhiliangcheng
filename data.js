import { publishedNotes } from './content/published/notes.js';

// 在这里替换个人信息、课程链接和示例笔记。
export const profile = {
  name: '情栀凉橙',
  title: '学习、构建，保持好奇。',
  bio: '你好，欢迎来到我的数字角落。这里记录计算机科学的学习笔记、动手做的小项目，以及一些尚未完成的想法。',
  interests: 'Systems / Databases / Open source',
  email: '',
  github: '',
};

const collections = new Map();
for (const note of publishedNotes) {
  const id = note.collectionId || 'cmu15445';
  const collection = collections.get(id) || { id, title: note.collectionTitle || 'CMU 15-445：Database Systems', notes: [] };
  collection.notes.push(note);
  collections.set(id, collection);
}

const collectionRouteIds = new Map([...collections.values()].map(collection => [
  collection.id,
  collection.title === 'CMU 15-445：Database Systems' ? 'cmu15445' : collection.id,
]));

function withRoute(note) {
  const links = Object.fromEntries(Object.entries(note.links || {}).map(([target, linked]) => [
    target,
    { ...linked, routeId: collectionRouteIds.get(linked.collectionId) || linked.collectionId },
  ]));
  return { ...note, routeId: collectionRouteIds.get(note.collectionId) || note.collectionId, links };
}

export const courses = [...collections.values()].map(collection => {
  const homeNote = collection.notes.find(note => note.isHomepage) || {
    id: '__collection-home__', title: collection.title, body: `# ${collection.title}`,
    format: 'obsidian', isHomepage: true, generatedHome: true,
  };
  const routedHome = withRoute({ ...homeNote, collectionId: collection.id });
  const notes = collection.notes.filter(note => !note.isHomepage).map(withRoute);
  const id = collectionRouteIds.get(collection.id);
  return {
    id,
    collectionId: collection.id,
    code: collection.title === 'CMU 15-445：Database Systems' ? '15-445' : 'NOTES',
    name: homeNote.title || collection.title,
    school: collection.title === 'CMU 15-445：Database Systems' ? 'CMU' : 'Obsidian',
    tag: collection.title,
    imported: true,
    notes,
    homeNote: routedHome,
  };
});

export const projects = [
  { name: 'personal-shell', description: '你正在使用的终端式个人主页。原生 JavaScript，支持 Obsidian 笔记阅读。', command: 'tree' },
  { name: 'learning-notes', description: 'Obsidian 中标记为 dg-publish 的学习笔记', command: 'courses' },
];

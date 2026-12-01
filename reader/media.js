function element(tag, className, text = '') {
  const node = document.createElement(tag); node.className = className; node.textContent = text; return node;
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* Try the local fallback below. */ }
  }
  const active = document.activeElement;
  const selection = document.getSelection();
  const saved = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
  const field = element('textarea', 'copy-buffer', text);
  field.setAttribute('aria-hidden', 'true'); field.tabIndex = -1;
  document.body.append(field); field.select();
  let copied = false;
  try { copied = document.execCommand('copy'); } catch { copied = false; }
  field.remove();
  if (saved && selection) { selection.removeAllRanges(); selection.addRange(saved); }
  if (active?.isConnected) active.focus({ preventScroll: true });
  return copied;
}

function imageViewer() {
  const dialog = element('dialog', 'image-viewer');
  dialog.setAttribute('aria-label', '图片放大查看');
  const toolbar = element('div', 'image-toolbar');
  const title = element('span', 'image-viewer-title');
  const controls = element('div', 'image-controls');
  const stage = element('div', 'image-stage'); stage.tabIndex = 0; stage.setAttribute('aria-label', '放大图片，可滚动查看');
  const image = element('img', ''); image.draggable = false;
  const zoomLabel = element('span', 'zoom-label'); zoomLabel.setAttribute('aria-live', 'polite');
  let scale = 1, fit = true, previousFocus, previousOverflow;
  const apply = () => {
    if (!image.naturalWidth) return;
    if (fit) scale = Math.min(1, Math.max(100, stage.clientWidth - 32) / image.naturalWidth, Math.max(100, stage.clientHeight - 32) / image.naturalHeight);
    image.style.width = `${image.naturalWidth * scale}px`;
    image.style.height = `${image.naturalHeight * scale}px`;
    zoomLabel.textContent = `${Math.round(scale * 100)}%`;
    stage.classList.toggle('zoomed', !fit);
  };
  const button = (label, action, ariaLabel = label) => {
    const b = element('button', '', label); b.type = 'button'; b.setAttribute('aria-label', ariaLabel); b.addEventListener('click', action); controls.append(b); return b;
  };
  button('−', () => { fit = false; scale = Math.max(.1, scale / 1.25); apply(); }, '缩小图片');
  controls.append(zoomLabel);
  button('+', () => { fit = false; scale = Math.min(5, scale * 1.25); apply(); }, '放大图片');
  button('适应', () => { fit = true; apply(); }, '适应窗口');
  button('1:1', () => { fit = false; scale = 1; apply(); }, '查看原始尺寸');
  const close = button('关闭 ×', () => dialog.close(), '关闭图片预览');
  toolbar.append(title, controls); stage.append(image); dialog.append(toolbar, stage); document.body.append(dialog);
  image.addEventListener('load', apply);
  image.addEventListener('dblclick', () => { fit = !fit; if (!fit) scale = 1; apply(); });
  stage.addEventListener('wheel', event => {
    if (!image.naturalWidth) return;
    event.preventDefault();
    const previousScale = scale;
    const nextScale = Math.min(8, Math.max(.1, scale * Math.exp(-event.deltaY * .0015)));
    const rect = stage.getBoundingClientRect();
    const anchorX = event.clientX - rect.left + stage.scrollLeft;
    const anchorY = event.clientY - rect.top + stage.scrollTop;
    fit = false; scale = nextScale; apply();
    const ratio = nextScale / previousScale;
    stage.scrollLeft = anchorX * ratio - (event.clientX - rect.left);
    stage.scrollTop = anchorY * ratio - (event.clientY - rect.top);
    stage.classList.toggle('zoomed', scale > 1);
  }, { passive: false });
  let drag;
  stage.addEventListener('pointerdown', event => {
    if (fit || event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
    stage.classList.add('dragging');
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (!drag) return;
    stage.scrollLeft = drag.left - (event.clientX - drag.x);
    stage.scrollTop = drag.top - (event.clientY - drag.y);
  });
  const stopDragging = () => { drag = undefined; stage.classList.remove('dragging'); };
  stage.addEventListener('pointerup', stopDragging);
  stage.addEventListener('pointercancel', stopDragging);
  stage.addEventListener('lostpointercapture', stopDragging);
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { document.body.style.overflow = previousOverflow; previousFocus?.focus({ preventScroll: true }); });
  window.addEventListener('resize', () => { if (dialog.open && fit) apply(); });
  return source => {
    previousFocus = document.activeElement; previousOverflow = document.body.style.overflow;
    title.textContent = source.alt || '笔记图片'; image.alt = source.alt; image.src = source.currentSrc || source.src;
    fit = true; image.style.width = ''; image.style.height = '';
    dialog.showModal(); document.body.style.overflow = 'hidden'; apply(); close.focus();
  };
}

function enhanceNote(article) {
  let showImage;
  for (const image of article.querySelectorAll('img')) {
    // Keep the original size hints; CSS caps oversized screenshots.
    if (image.closest('a')) continue;
    const link = element('a', 'note-image-link');
    link.href = image.getAttribute('src'); link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `放大查看：${image.alt || '笔记图片'}`);
    image.replaceWith(link); link.append(image);
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); showImage ||= imageViewer(); showImage(image);
    });
  }
  for (const code of article.querySelectorAll('pre > code')) {
    const requested = [...code.classList].find(c => c.startsWith('language-'))?.slice(9).toLowerCase();
    const language = requested;
    // Never guess languages or execute code; unknown blocks remain plain text.
    code.classList.add('hljs');
    const pre = code.parentElement;
    const block = element('div', 'code-block');
    const label = element('span', 'code-language', language ? requested.toUpperCase() : 'TEXT');
    const header = element('div', 'code-label');
    const copy = element('button', 'copy-code', '复制'); copy.type = 'button';
    copy.setAttribute('aria-label', `复制${language ? requested.toUpperCase() : ''}代码`);
    copy.addEventListener('click', async () => {
      const source = code.textContent;
      const success = await copyText(source);
      copy.textContent = success ? '已复制' : '复制失败';
      copy.classList.toggle('copied', success);
      copy.setAttribute('aria-label', success ? '代码已复制' : '复制失败，请选择代码手动复制');
      if (copy.resetTimer) clearTimeout(copy.resetTimer);
      copy.resetTimer = setTimeout(() => {
        copy.textContent = '复制'; copy.classList.remove('copied');
        copy.setAttribute('aria-label', `复制${language ? requested.toUpperCase() : ''}代码`);
      }, 1800);
    });
    pre.replaceWith(block); block.append(header, pre); header.append(label, copy);
  }
}

async function renderMath(article) {
  const formulas = [...article.querySelectorAll('.math-render')];
  if (!formulas.length) return;
  window.MathJax = { startup: { typeset: false }, tex: { packages: { '[+]': ['ams'] } } };
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js';
  script.async = true;
  script.onload = async () => {
    await MathJax.startup.promise;
    for (const formula of formulas) {
      const display = formula.classList.contains('math-display');
      const rendered = await MathJax.tex2chtmlPromise(formula.dataset.tex, { display });
      formula.replaceChildren(rendered);
    }
  };
  script.onerror = () => formulas.forEach(formula => {
    formula.textContent = formula.dataset.tex;
    formula.classList.add('math-unavailable');
  });
  document.head.append(script);
}

const article = document.querySelector('.markdown-body');
enhanceNote(article);
renderMath(article);
for (const link of article.querySelectorAll('a.pdf-link')) {
  const preview = element('span', 'pdf-preview');
  const frame = element('iframe', 'pdf-frame');
  frame.src = link.href.split('#')[0] + '#view=FitH';
  frame.title = link.textContent;
  frame.loading = 'lazy';
  link.replaceWith(preview);
  preview.append(link, frame);
}

const giscusConfig = {
  repo: 'QingZhiLiangCheng/new-qingzhiliangcheng',
  repoId: 'R_kgDOWC4qog',
  category: 'General',
  categoryId: 'DIC_kwDOWC4qos4DMaYm',
};
const giscusTarget = document.querySelector('#giscus');
if (giscusTarget && giscusConfig.repoId && giscusConfig.categoryId) {
  const script = document.createElement('script');
  script.src = 'https://giscus.app/client.js';
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.dataset.repo = giscusConfig.repo;
  script.dataset.repoId = giscusConfig.repoId;
  script.dataset.category = giscusConfig.category;
  script.dataset.categoryId = giscusConfig.categoryId;
  script.dataset.mapping = 'pathname';
  script.dataset.strict = '0';
  script.dataset.reactionsEnabled = '1';
  script.dataset.emitMetadata = '0';
  script.dataset.inputPosition = 'top';
  script.dataset.theme = 'light';
  script.dataset.lang = 'zh-CN';
  giscusTarget.append(script);
} else {
  giscusTarget?.closest('.giscus-comments')?.remove();
}

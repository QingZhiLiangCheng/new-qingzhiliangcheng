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
const article = document.querySelector('.markdown-body');
enhanceNote(article);
for (const link of article.querySelectorAll('a.pdf-link')) {
  const preview = element('span', 'pdf-preview');
  const frame = element('iframe', 'pdf-frame');
  frame.src = link.href.split('#')[0] + '#view=FitH';
  frame.title = link.textContent;
  frame.loading = 'lazy';
  link.replaceWith(preview);
  preview.append(link, frame);
}

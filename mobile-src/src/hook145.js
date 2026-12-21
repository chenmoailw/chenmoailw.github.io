/* ==========================================================================
   1.45 行为改造钩子（由 build/transform.js 注入在主 IIFE 的 boot() 之前）
   仅追加 1.45 新行为，不删除 1.44 既有能力。
   ========================================================================== */

/* ---------- 0. 工具 ---------- */
function __m145Toast(msg, tone, dur) {
  try { if (typeof showToast === 'function') showToast(msg, tone || 'info', dur || 1800); } catch (e) {}
}
function __m145Clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function __m145SelRangeIn(el) {
  try {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0);
    if (!el || !el.contains(r.startContainer) || !el.contains(r.endContainer)) return null;
    return r;
  } catch (e) { return null; }
}
function __m145SetCaretEnd(el) {
  try {
    const r = document.createRange();
    r.selectNodeContents(el);
    r.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    savedRange = r.cloneRange();
  } catch (e) {}
}

/* ---------- 1. 正文删除键绝不回到标题编辑行 ---------- */
function __m145TitleBlock(editor) {
  if (!editor) return null;
  return editor.querySelector(':scope > .m-ed-title, :scope > [data-ed-title]');
}
function __m145BodyCaretAtProtectedStart() {
  const editor = $('#editorContent');
  const tb = __m145TitleBlock(editor);
  if (!editor || !tb) return false;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  if (!range.collapsed) return false;
  if (!editor.contains(range.startContainer)) return false;
  if (tb.contains(range.startContainer)) return false;
  /* 找到光标所在的正文顶层块 */
  let block = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
  while (block && block.parentElement && block.parentElement !== editor) block = block.parentElement;
  if (!block || block.parentElement !== editor || block === tb) {
    /* 光标直接落在 editor 顶层（少见的裸文本节点），只要前面只有标题就拦 */
    const pre = document.createRange();
    try {
      pre.setStartAfter(tb);
      pre.setEnd(range.startContainer, range.startOffset);
    } catch (e) { return false; }
    const frag = pre.cloneContents();
    const txt = String(frag.textContent || '').replace(/[\u200B\uFEFF\u00A0\s\u3000]/g, '');
    if (txt) return false;
    if (frag.querySelector && frag.querySelector('img,table,canvas,svg,[data-cloze],[data-flip]')) return false;
    return true;
  }
  if (!block.contains(range.startContainer)) return false;
  /* 是否顶到块首：块首→光标之间没有任何文字/抽背处/图片/表格 */
  const pre = document.createRange();
  try {
    pre.setStart(block, 0);
    pre.setEnd(range.startContainer, range.startOffset);
  } catch (e) { return false; }
  const frag = pre.cloneContents();
  const txt = String(frag.textContent || '').replace(/[\u200B\uFEFF\u00A0\s\u3000]/g, '');
  if (txt.length) return false;
  if (frag.querySelector && frag.querySelector('img,table,canvas,svg,[data-cloze],[data-flip]')) return false;
  /* 只有紧邻标题的第一条正文块才拦截；后面正文行的退格正常合并上一行 */
  let prev = block.previousElementSibling;
  while (prev && prev !== tb) {
    if (prev.nodeType === 1 && /^(DIV|P|LI|H1|H2|H3|H4|BLOCKQUOTE)$/.test(prev.tagName)) return false;
    prev = prev.previousElementSibling;
  }
  return prev === tb;
}
function __m145TitleCaretAtEndForForwardDelete() {
  const editor = $('#editorContent');
  const tb = __m145TitleBlock(editor);
  if (!editor || !tb) return false;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  if (!range.collapsed || !tb.contains(range.startContainer)) return false;
  const after = document.createRange();
  try {
    after.setStart(range.endContainer, range.endOffset);
    after.setEnd(tb, tb.childNodes.length);
  } catch (e) { return false; }
  const frag = after.cloneContents();
  const txt = String(frag.textContent || '').replace(/[\u200B\uFEFF\u00A0\s\u3000]/g, '');
  return !txt && !(frag.querySelector && frag.querySelector('img,table,canvas,svg,[data-cloze],[data-flip]'));
}
function __m145GuardDeletion(e, isBeforeInput) {
  const editor = $('#editorContent');
  if (!editor) return;
  const t = e.target;
  if (t && t.nodeType === 1 && editor.contains(t)) {
    if (isBeforeInput) {
      const it = String(e.inputType || '');
      if (/^delete/.test(it)) {
        if (/Backward|ContentBackward|WordBackward|SoftLineBreak/.test(it) || it === 'deleteContentBackward') {
          if (__m145BodyCaretAtProtectedStart()) { e.preventDefault(); return; }
        }
        if (/Forward|ContentForward|WordForward/.test(it)) {
          if (__m145TitleCaretAtEndForForwardDelete()) { e.preventDefault(); return; }
        }
      }
      return;
    }
    if (e.key === 'Backspace') {
      if (__m145BodyCaretAtProtectedStart()) {
        e.preventDefault(); e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      }
    } else if (e.key === 'Delete') {
      if (__m145TitleCaretAtEndForForwardDelete()) {
        e.preventDefault(); e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      }
    }
  }
}
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Backspace' && e.key !== 'Delete') return;
  __m145GuardDeletion(e, false);
}, true);
document.addEventListener('beforeinput', function (e) {
  __m145GuardDeletion(e, true);
}, true);

/* ---------- 2. 抽背处：行内流式包裹（新问题 2） ---------- */
__m139EnsureChipBlock = function (editor, chip) {
  const BLOCK_RE = /^(DIV|P|LI|H1|H2|H3|H4|BLOCKQUOTE)$/;
  let block = chip.parentElement;
  if (block && block !== editor && block.matches && block.matches('div,p,li,h1,h2,h3,h4,blockquote')) {
    return block;
  }
  if (!chip.parentNode) { editor.appendChild(chip); block = editor; }
  /* 找到 chip 在 editor 下的顶层节点 */
  let top = chip;
  while (top.parentElement && top.parentElement !== editor) top = top.parentElement;
  if (!top.parentElement) { editor.appendChild(top); }
  const d = document.createElement('div');
  d.className = 'm-ed-line';
  editor.insertBefore(d, top);
  /* 把 top 前后紧邻的同一行内节点（裸文本、span、br 等）一起收进这一行，
     不要把抽背处单独拆成一块导致后面的文字被挤到下一行 */
  const before = [];
  let p = top.previousSibling;
  while (p && !(p.nodeType === 1 && BLOCK_RE.test(p.tagName))) {
    before.unshift(p); p = p.previousSibling;
  }
  const after = [];
  let n = top.nextSibling;
  while (n && !(n.nodeType === 1 && BLOCK_RE.test(n.tagName))) {
    after.push(n); n = n.nextSibling;
  }
  before.forEach((x) => d.appendChild(x));
  d.appendChild(top);
  after.forEach((x) => d.appendChild(x));
  return d;
};
/* 标记挖空前先把裸文本节点归一成行块，避免选区直接落在 editor 顶层被拆成三行 */
(function () {
  const origMark = markSelectionAsChip;
  markSelectionAsChip = function (kind) {
    try {
      const editor = $('#editorContent');
      if (editor && !__m144Inline.chip) {
        /* 先归一，选区节点仍在，但会被包进 .m-ed-line；保存/恢复当前 range */
        const before = window.__m145SelRangeIn ? __m145SelRangeIn(editor) : null;
        const copy = before ? before.cloneRange() : null;
        normalizeEditorLines();
        if (copy) {
          try {
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(copy);
            savedRange = copy.cloneRange();
          } catch (e) {}
        }
      }
    } catch (e) {}
    return origMark.apply(this, arguments);
  };
})();

/* ---------- 3. 抽背处就地编辑：按钮、字体颜色、富文本答案 ---------- */
function __m145SanitizeChipHtml(html) {
  const raw = String(html == null ? '' : html);
  if (!raw) return '';
  const allowed = { SPAN: 1, FONT: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1, BR: 1, SUB: 1, SUP: 1 };
  const colorRe = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*[\d.]+\s*)?\)|[a-zA-Z]{3,20})$/;
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function walk(node) {
    let out = '';
    node.childNodes.forEach((ch) => {
      if (ch.nodeType === 3) { out += esc(ch.nodeValue || ''); return; }
      if (ch.nodeType !== 1) return;
      const tag = ch.tagName;
      if (tag === 'BR') { out += '<br>'; return; }
      if (!allowed[tag]) { out += walk(ch); return; }
      const inner = walk(ch);
      let color = '', bg = '';
      try {
        const st = ch.getAttribute('style') || '';
        const m = st.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
        if (m && colorRe.test(m[1].trim())) color = m[1].trim();
        const bm = st.match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/i);
        if (bm && colorRe.test(bm[1].trim())) bg = bm[1].trim();
      } catch (e) {}
      if (!color && ch.getAttribute && ch.getAttribute('color')) {
        const c = String(ch.getAttribute('color')).trim();
        if (colorRe.test(c)) color = c;
      }
      if (color || bg) {
        let style = '';
        if (color) style += 'color:' + color + ';';
        if (bg) style += 'background-color:' + bg + ';';
        out += '<span style="' + style + '">' + inner + '</span>';
      }
      else if (tag === 'B' || tag === 'STRONG') out += '<b>' + inner + '</b>';
      else if (tag === 'I' || tag === 'EM') out += '<i>' + inner + '</i>';
      else if (tag === 'U') out += '<u>' + inner + '</u>';
      else if (tag === 'S' || tag === 'STRIKE') out += '<s>' + inner + '</s>';
      else if (tag === 'SUB' || tag === 'SUP') out += '<' + tag.toLowerCase() + '>' + inner + '</' + tag.toLowerCase() + '>';
      else out += inner;
    });
    return out;
  }
  try {
    const tpl = document.createElement('template');
    tpl.innerHTML = raw;
    const clean = walk(tpl.content);
    /* 只有纯文本时不必存 html */
    if (!/<(span|b|strong|i|em|u|s|strike|sub|sup|br)\b/i.test(clean)) return '';
    return clean.slice(0, 2400);
  } catch (e) { return ''; }
}
const __m145OrigRenderChipInner = renderChipInner;
renderChipInner = function (chip, answer) {
  if (!chip) return;
  const rich = chip.getAttribute('data-answer-html');
  const kind = chip.getAttribute('data-flip-kind') || '';
  if (rich && kind !== 'image' && kind !== 'board') {
    const str = String(answer == null ? '' : answer);
    const multi = str.indexOf('\n') >= 0;
    const clean = __m145SanitizeChipHtml(rich);
    if (clean) {
      chip.classList.toggle('m-chip-multi', multi);
      chip.classList.toggle('m-chip-single', !multi);
      if (chip.hasAttribute('data-flip')) {
        chip.innerHTML = '<span class="flip-chip-icon"><svg class="icon"><use href="#i-flip"></use></svg></span><span class="flip-visible">翻面</span><span class="flip-hidden">' + clean + '</span>';
      } else {
        chip.innerHTML = '<span class="cloze-visible">空</span><span class="cloze-hidden">' + clean + '</span>';
      }
      return;
    }
    chip.removeAttribute('data-answer-html');
  }
  return __m145OrigRenderChipInner(chip, answer);
};

/* 输入法/按钮操作字体颜色时保留就地编辑态 */
let __m145InlineSel = null;
document.addEventListener('selectionchange', function () {
  try {
    if (!__m144Inline.chip) { __m145InlineSel = null; return; }
    const r = __m145SelRangeIn(__m144Inline.chip);
    if (r) __m145InlineSel = r.cloneRange();
  } catch (e) {}
}, true);
/* 色板点击不要抢走抽背处焦点/选区 */
['mousedown', 'pointerdown'].forEach(function (evName) {
  document.addEventListener(evName, function (e) {
    const t = e.target;
    if (!__m144Inline || !__m144Inline.chip) return;
    if (t && t.closest && (t.closest('#colorPopover') || t.closest('#colorBtn'))) {
      if (evName === 'mousedown') e.preventDefault();
      /* pointerdown 不 preventDefault，避免 iOS 吞掉 click */
    }
  }, true);
});
function __m145StripColorStyles(root) {
  if (!root) return;
  Array.from(root.querySelectorAll ? root.querySelectorAll('*') : []).forEach(function (el) {
    if (el.tagName === 'FONT') { el.removeAttribute('color'); el.style.color = ''; }
    if (el.style) {
      el.style.removeProperty('color');
      el.style.removeProperty('background-color');
      el.style.removeProperty('background');
      if (!el.getAttribute('style')) el.removeAttribute('style');
    }
  });
}
function __m145WrapFragmentStyle(frag, color, isBg) {
  const span = document.createElement('span');
  if (color) {
    if (isBg) span.style.backgroundColor = color;
    else span.style.color = color;
  }
  __m145StripColorStyles(frag);
  span.appendChild(frag);
  return span;
}
function __m145ApplyInlineChipColor(chip, command, value) {
  const isBg = command === 'hiliteColor' || command === 'backColor';
  const color = String(value == null ? '' : value).trim();
  if (!chip || !chip.isConnected) return;
  let r = __m145SelRangeIn(chip);
  if (!r && __m145InlineSel && chip.contains(__m145InlineSel.startContainer)) r = __m145InlineSel.cloneRange();
  if (!r) { r = document.createRange(); r.selectNodeContents(chip); }
  let inserted = null;
  try {
    if (r.collapsed) {
      const frag = document.createDocumentFragment();
      while (chip.firstChild) frag.appendChild(chip.firstChild);
      inserted = __m145WrapFragmentStyle(frag, color, isBg);
      chip.appendChild(inserted);
    } else {
      /* 保证选区完全在 chip 内（防止跨越 chip 结束位置） */
      const rr = document.createRange();
      rr.setStart(r.startContainer, r.startOffset);
      rr.setEnd(r.endContainer, r.endOffset);
      const frag = rr.extractContents();
      inserted = __m145WrapFragmentStyle(frag, color, isBg);
      rr.insertNode(inserted);
      /* 合并相邻纯文本节点，避免多次上色后碎片过多 */
      try { chip.normalize(); } catch (e) {}
    }
  } catch (e) {
    /* 兜底：整块上色 */
    try {
      const frag = document.createDocumentFragment();
      while (chip.firstChild) frag.appendChild(chip.firstChild);
      chip.appendChild(__m145WrapFragmentStyle(frag, color, isBg));
    } catch (err) {}
  }
  const sel = window.getSelection();
  try {
    const out = document.createRange();
    if (inserted && inserted.isConnected) {
      out.setStartAfter(inserted);
      out.collapse(true);
    } else {
      out.selectNodeContents(chip); out.collapse(false);
    }
    sel.removeAllRanges(); sel.addRange(out);
    __m145InlineSel = out.cloneRange();
    savedRange = out.cloneRange();
  } catch (e) {}
  try { if (saveTimer) { window.clearTimeout(saveTimer); saveTimer = null; } } catch (e) {}
  try { __m144ScheduleInlinePosition(); } catch (e) {}
}
const __m145OrigRunDocCommand = runDocCommand;
runDocCommand = function (command, value, useStyle) {
  const st = (typeof __m144Inline !== 'undefined') ? __m144Inline : null;
  const chip = st && st.chip && st.chip.isConnected ? st.chip : null;
  const inlineColor = chip && (command === 'foreColor' || command === 'hiliteColor');
  if (chip && inlineColor) {
    __m145ApplyInlineChipColor(chip, command, value);
    return;
  }
  return __m145OrigRunDocCommand.apply(this, arguments);
};

const __m145OrigInlineEditChip = __m144InlineEditChip;
__m144InlineEditChip = function (chip) {
  const ret = __m145OrigInlineEditChip.apply(this, arguments);
  try {
    if (__m144Inline.chip === chip) {
      const rich = chip.getAttribute('data-answer-html');
      if (rich) {
        const clean = __m145SanitizeChipHtml(rich);
        if (clean) chip.innerHTML = clean;
      }
      __m145SetCaretEnd(chip);
      __m145InlineSel = null;
      const r = __m145SelRangeIn(chip);
      if (r) __m145InlineSel = r.cloneRange();
    }
  } catch (e) {}
  return ret;
};
try { window.__yb141.editChip = __m144InlineEditChip; } catch (e) {}

__m144InlineSave = function () {
  const st = __m144Inline;
  const chip = st.chip;
  if (!chip || !chip.isConnected) { __m144InlineCleanup(); return; }
  const isFlip = st.kind === 'flip';
  const rawHtml = chip.innerHTML;
  let answer = String(chip.innerText || chip.textContent || '').replace(/\r/g, '');
  if (!isFlip) answer = answer.replace(/\s*\n\s*/g, ' ');
  answer = answer.replace(/\u00a0/g, ' ').trim();
  if (!answer) {
    __m145Toast(isFlip ? '翻面原文不能为空；如果不需要翻面，可以点“取消翻面”' : '答案不能为空；如果不需要挖空，可以点“取消挖空”', 'error');
    return;
  }
  const maxLength = isFlip ? 600 : 240;
  if (answer.length > maxLength) {
    __m145Toast((isFlip ? '翻面原文' : '答案') + '最多 ' + maxLength + ' 个字符', 'error');
    return;
  }
  chip.setAttribute('data-answer', answer);
  const rich = __m145SanitizeChipHtml(rawHtml);
  if (rich) chip.setAttribute('data-answer-html', rich);
  else chip.removeAttribute('data-answer-html');
  chip.classList.remove('m-chip-editing');
  chip.setAttribute('contenteditable', 'false');
  renderChipInner(chip, answer);
  __m144InlineCleanup();
  __m145InlineSel = null;
  try { chip.blur(); } catch (e) {}
  notifyEditorChange();
  __m145Toast(isFlip ? '翻面原文已更新' : '挖空答案已更新', 'success', 1700);
  try { scheduleNormalizeEditorLines(); } catch (e) {}
};
window.__yb145SanitizeChipHtml = __m145SanitizeChipHtml;

/* ---------- 4. 设置页系统提醒 + 移除应用内假通知 ---------- */
function __m145NotifyCfg() {
  const s = state && state.settings && typeof state.settings === 'object' ? state.settings : (state.settings = {});
  let n = s.notifications;
  if (!n || typeof n !== 'object') n = s.notifications = { enabled: true, time: '20:00' };
  if (typeof n.enabled !== 'boolean') n.enabled = true;
  if (!/^\d{2}:\d{2}$/.test(String(n.time || ''))) n.time = '20:00';
  return n;
}
function __m145DueToday() {
  let due = 0;
  try {
    if (window.__yb139 && typeof window.__yb139.dueCount === 'function') due = window.__yb139.dueCount();
    else if (window.__yb140 && typeof window.__yb140.dueCount === 'function') due = window.__yb140.dueCount();
  } catch (e) {}
  return Math.max(0, Number(due) || 0);
}
/* 1.47：最近一个未来到期日的知识点数量（今日为 0 时给系统提醒兜底，防止次日断档） */
function __m145UpcomingDue() {
  try {
    const today = todayKey();
    const units = typeof reviewableUnits === 'function' ? reviewableUnits() : [];
    let best = '', count = 0;
    for (let i = 0; i < units.length; i++) {
      const nr = units[i].nextReview;
      if (!nr || nr <= today) continue;
      if (!best || nr < best) { best = nr; count = 1; }
      else if (nr === best) count += 1;
    }
    return { due: count, date: best };
  } catch (e) { return { due: 0, date: '' }; }
}
let __m145LastPayload = null;
function __m145NotifyStatusText() {
  const native = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiNotify);
  if (!native) return '当前为网页预览环境：提醒设置会保存，系统定时通知需在 iOS 版生效。';
  const st = window.__yb147NotifyStatus || null;
  if (st && st.status === 'denied') return '系统通知权限被关闭了：请到 iPhone「设置 › 通知 › 医背」打开“允许通知”，再回来看这个开关。';
  const p = __m145LastPayload;
  const t = (st && st.time) || (p && p.time) || '20:00';
  if (p && p.enabled === false) return '已关闭每日提醒：系统不会安排通知。';
  if (p && p.dueToday > 0) return '系统定时通知已接入：每天 ' + t + ' 提醒你当日还有 ' + p.dueToday + ' 个知识点没背。';
  if (p && p.nextDue > 0) return '今日已清空：每天 ' + t + ' 仍会提醒；当天没有到期任务时，会改为提示最近 ' + (p.nextDate || '之后') + ' 的 ' + p.nextDue + ' 个到期知识点。';
  return '系统定时通知已接入：每天 ' + t + ' 提醒一次，今天全部背完时不会打扰。';
}
function __m147UpdateNotifyStatus() {
  try {
    const el = document.getElementById('m145NotifyStatus');
    if (el) el.textContent = __m145NotifyStatusText();
  } catch (e) {}
}
window.__m147UpdateNotifyStatus = __m147UpdateNotifyStatus;
function __m145SendSystemNotify() {
  let total = 0;
  try { total = typeof reviewableUnits === 'function' ? reviewableUnits().length : (state.units || []).length; } catch (e) {}
  const cfg = __m145NotifyCfg();
  const dueToday = __m145DueToday();
  const up = __m145UpcomingDue();
  /* 旧 1.45 壳只认 due：今日为 0 时用“最近未来到期日”的数量兜底，
     避免“当天清空 → 取消每日提醒 → 次日没有通知”的断档 */
  const remindDue = dueToday > 0 ? dueToday : up.due;
  const payload = {
    enabled: !!cfg.enabled, time: cfg.time,
    due: Math.max(0, Number(remindDue) || 0), total: Math.max(0, Number(total) || 0),
    dueToday: dueToday, nextDue: up.due, nextDate: up.date
  };
  __m145LastPayload = payload;
  try {
    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiNotify) {
      window.webkit.messageHandlers.yibeiNotify.postMessage(payload);
    }
  } catch (e) {}
  try { __m147UpdateNotifyStatus(); } catch (e) {}
  return payload;
}
try {
  window.__yb139 = window.__yb139 || {};
  window.__yb139.notifyDue = function () { return __m145SendSystemNotify(); };
  window.__yb140 = window.__yb140 || {};
  window.__yb140.notifyDue = function () { return __m145SendSystemNotify(); };
} catch (e) {}
function __m145NotifyCardHtml() {
  const cfg = __m145NotifyCfg();
  const native = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiNotify);
  return '<section class="settings-card m145-notify-card" id="m145NotifyCard">' +
    '<div class="settings-card-head"><h2>复习提醒</h2><p>每天到点由系统通知推送当日尚未复习的知识点数量；关闭后不再提醒。</p></div>' +
    '<div class="settings-body">' +
      '<div class="m145-notify-row">' +
        '<div class="m145-notify-copy"><strong>每日复习提醒</strong><span>默认每天 20:00，可自行修改时间</span></div>' +
        '<label class="switch m145-notify-switch">' +
          '<input type="checkbox" id="m145NotifyToggle" ' + (cfg.enabled ? 'checked' : '') + '>' +
          '<span class="switch-track" aria-hidden="true"></span>' +
        '</label>' +
      '</div>' +
      '<div class="m145-notify-row">' +
        '<div class="m145-notify-copy"><strong>提醒时间</strong><span>到点仅提醒一次，复习完成后自动取消</span></div>' +
        '<input class="m145-time-input" id="m145NotifyTime" type="time" value="' + cfg.time + '" ' + (cfg.enabled ? '' : 'disabled') + ' aria-label="每日提醒时间">' +
      '</div>' +
      '<div class="m145-notify-status" id="m145NotifyStatus">' + __m145NotifyStatusText() + '</div>' +
    '</div>' +
  '</section>';
}
const __m145OrigRenderSettings = renderSettings;
renderSettings = function () {
  const ret = __m145OrigRenderSettings.apply(this, arguments);
  try {
    const stage = $('#settingsStage');
    if (stage) {
      const col = stage.querySelector('.settings-layout > div');
      if (col && !stage.querySelector('#m145NotifyCard')) {
        const box = document.createElement('div');
        box.innerHTML = __m145NotifyCardHtml();
        col.insertBefore(box.firstElementChild, col.firstChild);
      }
    }
  } catch (e) {}
  return ret;
};
document.addEventListener('change', function (e) {
  const t = e.target;
  if (!t) return;
  if (t.id === 'm145NotifyToggle') {
    const cfg = __m145NotifyCfg();
    cfg.enabled = !!t.checked;
    saveState();
    const card = $('#m145NotifyCard');
    if (card) {
      const ti = card.querySelector('#m145NotifyTime');
      if (ti) ti.disabled = !cfg.enabled;
    }
    __m145SendSystemNotify();
    __m145Toast(cfg.enabled ? '已开启每日复习提醒（' + cfg.time + '）' : '已关闭每日复习提醒', 'success', 1800);
  } else if (t.id === 'm145NotifyTime') {
    const cfg = __m145NotifyCfg();
    const v = /^\d{2}:\d{2}$/.test(String(t.value || '')) ? String(t.value) : '20:00';
    cfg.time = v;
    saveState();
    __m145SendSystemNotify();
    __m145Toast('提醒时间已设为 ' + v, 'success', 1800);
  }
}, true);

/* ---------- 5. 冷启动开机图：通知原生壳隐藏/恢复状态栏 ---------- */
function __m145NotifySplash(visible) {
  try {
    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiSplash) {
      window.webkit.messageHandlers.yibeiSplash.postMessage({ visible: !!visible });
    }
  } catch (e) {}
}
try {
  const sp = document.getElementById('ybSplash');
  if (sp) {
    __m145NotifySplash(true);
    const obs = new MutationObserver(function () {
      if (!document.getElementById('ybSplash')) {
        __m145NotifySplash(false);
        obs.disconnect();
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
    window.setTimeout(function () {
      if (!document.getElementById('ybSplash')) { __m145NotifySplash(false); try { obs.disconnect(); } catch (e) {} }
    }, 4200);
  } else {
    __m145NotifySplash(false);
  }
} catch (e) { __m145NotifySplash(false); }

/* ---------- 6. 切页保留界面状态 + 柱状图滚动位置与选中日期 ---------- */
const __m145ViewScrollMem = {};
const __m145StatsMeta = { sig: '', chartLeft: 0 };
function __m145ViewEl(view) {
  return $('#view-' + view) || null;
}
function __m145CaptureViewScroll(view) {
  const root = __m145ViewEl(view);
  if (!root) return;
  const items = [];
  try {
    const list = [root].concat(Array.from(root.querySelectorAll('*')));
    list.forEach(function (el, idx) {
      if (!(el instanceof HTMLElement)) return;
      if (el.scrollTop > 1 || el.scrollLeft > 1) {
        let path = '';
        if (el.id) path = '#' + el.id;
        else if (el.classList && el.classList.length) path = '.' + Array.from(el.classList).join('.');
        else path = el.tagName;
        items.push({ idx: idx, path: path, top: el.scrollTop, left: el.scrollLeft });
      }
    });
  } catch (e) {}
  __m145ViewScrollMem[view] = items;
}
function __m145RestoreViewScroll(view) {
  const root = __m145ViewEl(view);
  if (!root) return;
  const items = __m145ViewScrollMem[view];
  if (!items || !items.length) return;
  const list = [root].concat(Array.from(root.querySelectorAll('*')));
  items.forEach(function (it) {
    let el = list[it.idx];
    try {
      if (el && it.path) {
        const found = root.querySelector(it.path);
        if (found && (found.scrollHeight > found.clientHeight || found.scrollWidth > found.clientWidth)) el = found;
      }
    } catch (e) {}
    if (!el || !(el instanceof HTMLElement)) return;
    if (it.top) el.scrollTop = it.top;
    if (it.left) el.scrollLeft = it.left;
  });
  const ch = root.querySelector('.bar-chart');
  if (ch && items.some(function (x) { return x.path && x.path.indexOf('bar-chart') >= 0; })) {
    const saved = items.filter(function (x) { return x.path && x.path.indexOf('bar-chart') >= 0; })[0];
    if (saved) ch.scrollLeft = saved.left;
  }
}
function __m145StatsSig() {
  try {
    const us = Array.isArray(state.units) ? state.units : [];
    let sig = 'n' + us.length + 'h' + (state.history ? state.history.length : 0);
    for (let i = 0; i < us.length; i++) {
      const u = us[i];
      sig += '|' + (u.id || '') + ':' + (u.nextReview || '') + ':' + (u.reviewCount || 0) + ':' + (u.lastResult || '') + ':' + (u.updatedAt || '');
      if (sig.length > 60000) { sig = sig.slice(0, 60000); break; }
    }
    return sig;
  } catch (e) { return String(Date.now()); }
}
const __m145OrigRenderStats = renderStats;
renderStats = function () {
  const stage = $('#statsStage');
  const sig = __m145StatsSig();
  /* 数据没变且已有内容：不重绘，柱状图位置、选中日期、展开状态原样保留 */
  if (stage && stage.children.length && __m145StatsMeta.sig === sig) {
    try { __m145RestoreViewScroll('stats'); } catch (e) {}
    return;
  }
  let chartLeft = 0, selectedDate = '', openDetail = '';
  try {
    const ch = stage && stage.querySelector('.bar-chart');
    if (ch) chartLeft = ch.scrollLeft || 0;
    const sel = stage && stage.querySelector('[data-chart-date].is-active,[data-chart-date].active,[data-chart-date][aria-pressed="true"],[data-date].is-active');
    if (sel) selectedDate = sel.getAttribute('data-chart-date') || sel.getAttribute('data-date') || '';
    const det = stage && stage.querySelector('.schedule-detail,.chart-detail,[data-chart-detail]');
    if (det && !det.hidden) openDetail = det.getAttribute('data-chart-detail') || 'open';
  } catch (e) {}
  const ret = __m145OrigRenderStats.apply(this, arguments);
  __m145StatsMeta.sig = sig;
  try {
    const root = $('#statsStage');
    if (root) {
      const ch = root.querySelector('.bar-chart');
      if (ch) { ch.scrollLeft = chartLeft; requestAnimationFrame(function () { try { ch.scrollLeft = chartLeft; } catch (e) {} }); }
      if (selectedDate) {
        const sel = root.querySelector('[data-chart-date="' + selectedDate + '"],[data-date="' + selectedDate + '"]');
        if (sel) { sel.classList.add('is-active'); sel.setAttribute('aria-pressed', 'true'); }
      }
      if (openDetail) {
        const det = root.querySelector('.schedule-detail,.chart-detail,[data-chart-detail]');
        if (det) { det.hidden = false; det.setAttribute('data-chart-detail', openDetail === 'open' ? 'open' : openDetail); }
      }
    }
    __m145RestoreViewScroll('stats');
  } catch (e) {}
  return ret;
};
/* 包一层 switchView：离页保存每个视图的所有滚动容器，回页后恢复 */
(function () {
  const origSwitch = switchView;
  switchView = function (view, options) {
    try { if (currentView && currentView !== view) __m145CaptureViewScroll(currentView); } catch (e) {}
    const p = origSwitch.apply(this, arguments);
    const finish = function () {
      try { __m145RestoreViewScroll(view || currentView); } catch (e) {}
    };
    if (p && typeof p.then === 'function') return p.then(function (r) { finish(); return r; });
    window.setTimeout(finish, 0);
    return p;
  };
  try { if (window.__yb142) window.__yb142.switchView = function (v, o) { return switchView(v, o); }; } catch (e) {}
})();
try {
  window.__yb145 = {
    viewScrollMem: __m145ViewScrollMem,
    sendNotify: __m145SendSystemNotify,
    notifyCfg: __m145NotifyCfg,
    sanitizeChipHtml: __m145SanitizeChipHtml
  };
} catch (e) {}

/* ---------- 7. 导航长按拖动果冻（取消双击刷新后由本模块接管长按） ---------- */
(function __m145SetupNavDrag() {
  const HOLD_MS = 300;
  const CANCEL_UP = 26;
  let timer = 0;
  let drag = null;
  let pendingStart = null;
  function navEl() { return document.querySelector('.main-nav'); }
  function btnAtPoint(x, y) {
    const nav = navEl();
    if (!nav) return null;
    const nr = nav.getBoundingClientRect();
    if (y < nr.top - CANCEL_UP || y > nr.bottom + 34) return null;
    if (x < nr.left - 8 || x > nr.right + 8) return null;
    const btns = Array.from(nav.querySelectorAll('.nav-btn'));
    for (let i = 0; i < btns.length; i++) {
      const r = btns[i].getBoundingClientRect();
      if (x >= r.left - 3 && x <= r.right + 3) return btns[i];
    }
    return null;
  }
  function clearHover() {
    document.querySelectorAll('.main-nav .nav-btn.m145-nav-hover').forEach(function (b) { b.classList.remove('m145-nav-hover'); });
  }
  function setHover(btn) {
    const cur = document.querySelector('.main-nav .nav-btn.m145-nav-hover');
    if (cur === btn) return;
    if (cur) cur.classList.remove('m145-nav-hover');
    if (btn) btn.classList.add('m145-nav-hover');
  }
  function endDragLoop(d) {
    if (d && d.raf) { cancelAnimationFrame(d.raf); d.raf = 0; }
  }
  function cancelPending() {
    if (timer) { clearTimeout(timer); timer = 0; }
    pendingStart = null;
  }
  function startDrag(touch) {
    const nav = navEl();
    if (!nav) return false;
    const S = __m144Nav;
    const activeKey = __m144NavActiveKey();
    const rect = activeKey ? __m144NavMeasure(activeKey) : null;
    if (!rect) return false;
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    S.pendingFinalKey = null;
    __m144NavSetBase(rect);
    S.targetKey = '__m145drag__';
    S.fromKey = activeKey;
    const nr = nav.getBoundingClientRect();
    const baseStretch = Math.max(0.88, Math.min(1.15, (S.baseW || rect.width) / (rect.width || 1)));
    const cx = __m145Clamp(touch.clientX - nr.left, 6 + S.baseW / 2, nr.width - 6 - S.baseW / 2);
    drag = {
      nav: nav, nr: nr, activeKey: activeKey, activeBtn: document.querySelector('.main-nav .nav-btn.active'),
      startX: touch.clientX, startY: touch.clientY,
      targetCX: cx, curCX: cx, targetClientX: touch.clientX, targetClientY: touch.clientY,
      vx: 0, lastX: touch.clientX, lastT: performance.now(),
      stretch: 1, targetStretch: 1, lift: 0,
      cancel: false, raf: 0, lastT: performance.now()
    };
    nav.classList.add('m145-nav-dragging');
    nav.classList.remove('m145-nav-cancel');
    const w = S.baseW;
    S.L = cx - w / 2; S.R = cx + w / 2; S.vL = 0; S.vR = 0;
    S.stretchCur = 1.0;
    __m144NavRender();
    setHover(btnAtPoint(touch.clientX, touch.clientY));
    try { if (navigator.vibrate) navigator.vibrate(6); } catch (e) {}
    function loop(now) {
      if (!drag) return;
      let dt = (now - drag.lastT) / 1000;
      drag.lastT = now;
      if (!(dt > 0)) dt = 1 / 60;
      if (dt > 0.05) dt = 0.05;
      const S2 = __m144Nav;
      if (!drag.cancel) {
        /* 速度衰减：停下时果冻自然回圆；移动越快拉得越长 */
        drag.vx *= Math.exp(-dt * 9);
        const sp = Math.abs(drag.vx);
        drag.targetStretch = 1 + Math.min(0.30, sp / 1050 * 0.30);
        if (sp < 26) drag.targetStretch = 1;
        drag.targetCX = __m145Clamp(drag.targetClientX - drag.nr.left, 6 + S2.baseW / 2, drag.nr.width - 6 - S2.baseW / 2);
      } else {
        drag.targetStretch = 0.90;
      }
      const ease = 1 - Math.exp(-dt * (drag.cancel ? 18 : 22));
      drag.curCX += (drag.targetCX - drag.curCX) * ease;
      drag.stretch += (drag.targetStretch - drag.stretch) * (1 - Math.exp(-dt * 16));
      drag.lift += ((drag.cancel ? -12 : 0) - drag.lift) * (1 - Math.exp(-dt * 18));
      const width = S2.baseW * __m145Clamp(drag.stretch, 0.86, 1.34);
      S2.L = drag.curCX - width / 2;
      S2.R = drag.curCX + width / 2;
      S2.vL = -drag.vx * 0.10;
      S2.vR = -drag.vx * 0.10;
      S2.stretchCur = drag.stretch;
      __m144NavRender();
      const pill = __m144NavGetPill();
      if (pill) pill.style.top = (S2.baseTop + drag.lift) + 'px';
      drag.raf = requestAnimationFrame(loop);
    }
    drag.raf = requestAnimationFrame(loop);
    return true;
  }
  function restoreHome(fromCancel) {
    const S = __m144Nav;
    const activeKey = __m144NavActiveKey();
    const rect = activeKey ? __m144NavMeasure(activeKey) : null;
    if (!rect) return;
    __m144NavSetBase(rect);
    S.pendingFinalKey = null;
    S.targetKey = '__m145home__';
    __m144NavApplyTarget(activeKey, rect, performance.now());
    /* 从当前拖动宽度/位置自然弹回，不强制拉伸 */
    S.stretchGoal = 1;
    S.stretchCur = drag ? drag.stretch : 1;
    S.fromKey = '__m145home__';
    S.kickOriginX = S.targetCX;
    __m144NavKickLoop();
  }
  function finishDrag(touch) {
    if (!drag) return;
    const d = drag;
    cancelPending();
    endDragLoop(d);
    const nav = d.nav;
    const S = __m144Nav;
    let targetBtn = null;
    if (touch && !d.cancel) {
      const cx = touch.clientX, cy = touch.clientY;
      const nr = nav.getBoundingClientRect();
      if (cy >= nr.top - CANCEL_UP && cy <= nr.bottom + 30) targetBtn = btnAtPoint(cx, cy);
    }
    const activeKey = __m144NavActiveKey();
    const pill = __m144NavGetPill();
    if (pill) pill.style.top = '';
    nav.classList.remove('m145-nav-dragging', 'm145-nav-cancel');
    clearHover();
    drag = null;
    /* 吞掉长按松手后浏览器可能补发的 click */
    try { window.__m145NavDragSuppressUntil = Date.now() + 520; } catch (e) {}
    if (!targetBtn) {
      restoreHome(true);
      return;
    }
    const targetKey = targetBtn.dataset.view || '';
    const isLibBack = targetKey === 'library' && document.body.classList.contains('m-nav-back');
    const isProfileBack = targetKey === 'profile' && currentView === 'settings';
    if (targetKey === activeKey && !isLibBack && !isProfileBack) {
      /* 长按当前键原地松手：不刷新，直接从拖动位置弹回当前键 */
      restoreHome(false);
      return;
    }
    /* 先清掉抑制标记，程序化 click 让原导航逻辑正常切页/返回；随后再抑制真实松手 click */
    window.__m145NavDragSuppressUntil = 0;
    try { targetBtn.click(); } catch (e) {}
    window.__m145NavDragSuppressUntil = Date.now() + 480;
    window.setTimeout(function () {
      const nowKey = __m144NavActiveKey();
      if (nowKey === activeKey && (!S.raf || S.targetKey === '__m145home__' || S.targetKey === '__m145drag__')) {
        if (S.targetKey === '__m145drag__' || !S.raf) restoreHome(false);
      }
    }, 90);
  }
  document.addEventListener('touchstart', function (e) {
    if (!window.matchMedia || !window.matchMedia('(max-width: 820px)').matches) return;
    const nav = e.target && e.target.closest ? e.target.closest('.main-nav') : null;
    if (!nav) return;
    if (__m144NavReduce.matches) return;
    const t = e.touches && e.touches[0];
    if (!t) return;
    if (drag) return;
    clearTimeout(timer);
    const sx = t.clientX, sy = t.clientY;
    pendingStart = { x: sx, y: sy };
    timer = window.setTimeout(function () {
      timer = 0;
      const ps = pendingStart;
      pendingStart = null;
      if (!drag && ps) {
        const btn = btnAtPoint(ps.x, ps.y);
        if (btn) startDrag({ clientX: ps.x, clientY: ps.y });
      }
    }, HOLD_MS);
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!drag) {
      if (timer && pendingStart) {
        const t = e.touches && e.touches[0];
        if (t && (Math.abs(t.clientX - pendingStart.x) > 10 || Math.abs(t.clientY - pendingStart.y) > 10)) {
          /* 未满 300ms 移出 10px：视为普通滑动，不进入长按拖拽 */
          cancelPending();
        }
      }
      return;
    }
    const t = e.touches && e.touches[0];
    if (!t) return;
    if (e.cancelable) e.preventDefault();
    const d = drag;
    const now = performance.now();
    const dt = Math.max(0.008, (now - d.lastT) / 1000);
    const instVx = (t.clientX - d.lastX) / dt;
    d.vx = d.vx * 0.55 + instVx * 0.45;
    d.lastX = t.clientX;
    d.lastT = now;
    d.targetClientX = t.clientX;
    d.targetClientY = t.clientY;
    const nr = d.nr;
    const outX = t.clientX < nr.left - 12 || t.clientX > nr.right + 12;
    const outUp = t.clientY < nr.top - CANCEL_UP;
    const outDown = t.clientY > nr.bottom + 30;
    const cancel = outX || outUp || outDown;
    if (cancel !== d.cancel) {
      d.cancel = cancel;
      d.nav.classList.toggle('m145-nav-cancel', cancel);
      if (cancel) setHover(null);
    }
    if (!cancel) {
      setHover(btnAtPoint(t.clientX, t.clientY));
      d.targetCX = __m145Clamp(t.clientX - nr.left, 6 + __m144Nav.baseW / 2, nr.width - 6 - __m144Nav.baseW / 2);
    }
  }, { capture: true, passive: false });
  function onEnd(e) {
    cancelPending();
    if (!drag) return;
    const t = e.changedTouches && e.changedTouches[0];
    if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
    finishDrag(t || null);
  }
  document.addEventListener('touchend', onEnd, { capture: true, passive: false });
  document.addEventListener('touchcancel', onEnd, { capture: true, passive: false });
})();
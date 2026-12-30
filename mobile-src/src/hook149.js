/* ==========================================================================
   医背 1.49–1.50 · 行为补丁（在 hook148.js 之后、boot() 之前注入）
   覆盖：工具栏取消选中 / 文字缩进 / 图片拍照与手动翻面 / 归纳夹改名 /
        唯一编号 / 翻面富文本换行 / 导航备忘图标 / 待办提醒 / 通知状态回传 /
        提前复习 / 学习指标 / 全局日夜切换
   ========================================================================== */
(function () {
  'use strict';
  if (window.__ybV149Booted) return;
  window.__ybV149Booted = true;
  document.body.classList.add('yb149');

  var APP_VER = '1.54';
  var INDENT_UNIT = '\u3000\u3000';           /* 每级 2 个全角空格 */
  var REMIND_KEY = 'yibei_v149_todo_reminders_v1';
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function toast(msg, type, ms) { try { showToast(msg, type || 'success', ms || 2200); } catch (e) {} }

  /* ======================================================================
     0. 版本号：页脚统一 1.50
     ====================================================================== */
  function bumpVersionText() {
    try { document.title = String(document.title || '').replace(/1\.48/g, APP_VER); } catch (e) {}
    $$('.foot-brand').forEach(function (el) { el.textContent = '医背 · V ' + APP_VER + ' · 为医学生而作'; });
    var foot = $('#profileFooter');
    if (foot) foot.textContent = '医背 · V ' + APP_VER + ' · 为医学生而作';
    $$('.version-pill').forEach(function (el) {
      if (/^\s*V\s*\d/i.test(el.textContent || '')) el.textContent = 'V ' + APP_VER;
    });
  }

  /* ======================================================================
     1. 知识点唯一编号（4 位大写字母数字，稳定且互不重复）
     ====================================================================== */
  var CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; /* 去掉 I/O/0/1，避免看错 */
  function hash32(str) {
    var h = 2166136261;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function codeFromId(id, salt) {
    var h1 = hash32(String(id) + '#yb149#' + String(salt || 0));
    var h2 = hash32(String(salt || 0) + '::' + String(id) + '::code');
    var n = h1;
    var out = '';
    for (var i = 0; i < 4; i++) {
      out += CODE_ALPHABET.charAt(n % CODE_ALPHABET.length);
      n = Math.floor(n / CODE_ALPHABET.length) || h2;
      if (i === 1) n = (h2 ^ (h1 >>> 3)) >>> 0;
    }
    return out;
  }
  function validCode(c) { return /^[A-HJ-NP-Z2-9]{4}$/.test(String(c || '')); }
  function ensureUnitCodes(units, trash, force) {
    var used = Object.create(null);
    var all = [];
    if (Array.isArray(units)) all = all.concat(units);
    if (Array.isArray(trash)) {
      trash.forEach(function (t) {
        if (t && Array.isArray(t.units)) all = all.concat(t.units);
        else if (t && t.id) all.push(t);
      });
    }
    /* 第一遍：保留已存在且不冲突的合法 code */
    all.forEach(function (u) {
      if (!u) return;
      if (!force && validCode(u.code) && !used[u.code]) used[u.code] = true;
      else if (force) delete u.code;
    });
    /* 第二遍：为缺失/冲突的分配 */
    all.forEach(function (u) {
      if (!u) return;
      if (validCode(u.code) && !(u.__v149Dup)) {
        /* 已在第一遍登记；若重复则在下面修正 */
      }
      if (!validCode(u.code) || used[u.code] !== true) {
        /* 可能被前面同 code 的占用了，检查是否就是自己登记的 */
      }
    });
    /* 更严格：重建 used，逐个确保唯一 */
    used = Object.create(null);
    all.forEach(function (u) {
      if (!u) return;
      var base = validCode(u.code) ? u.code : null;
      if (base && !used[base]) { used[base] = true; return; }
      var code = null;
      for (var salt = 0; salt < 200; salt++) {
        var c = codeFromId(u.id || (u.title + '#' + (u.createdAt || 0)), salt);
        if (!used[c]) { code = c; break; }
      }
      if (!code) {
        /* 极端兜底：按序号枚举 */
        for (var a = 0; a < CODE_ALPHABET.length && !code; a++) {
          for (var b = 0; b < CODE_ALPHABET.length && !code; b++) {
            var cand = 'Z' + CODE_ALPHABET[a] + CODE_ALPHABET[b] + String(all.indexOf(u) % 10);
            if (!used[cand]) code = cand;
          }
        }
      }
      u.code = code || 'Z999';
      used[u.code] = true;
    });
    return all;
  }
  function ensureStateCodes() {
    try { if (typeof state !== 'undefined' && state) ensureUnitCodes(state.units, state.trash); } catch (e) {}
  }
  function unitCodeOf(u) {
    if (!u) return '----';
    if (!validCode(u.code)) { try { ensureStateCodes(); } catch (e) {} }
    return validCode(u.code) ? u.code : (u.code || '----');
  }

  var __origLoadState = loadState;
  loadState = function () {
    var s = __origLoadState.apply(this, arguments);
    try { if (s) ensureUnitCodes(s.units, s.trash); } catch (e) {}
    return s;
  };
  var __origSaveState = saveState;
  saveState = function () {
    ensureStateCodes();
    return __origSaveState.apply(this, arguments);
  };

  /* ======================================================================
     2. 侧栏：唯一编号 + 归纳夹重命名按钮
     ====================================================================== */
  var RENAME_HTML =
    '<div class="v149-mask" id="v149RenameMask" hidden>' +
      '<div class="v149-sheet" role="dialog" aria-modal="true" aria-labelledby="v149RenameTitle">' +
        '<div class="v149-sheet-grip"></div>' +
        '<p class="v149-sheet-kicker">RENAME FOLDER</p>' +
        '<h3 class="v149-sheet-title" id="v149RenameTitle">重命名归纳夹</h3>' +
        '<p class="v149-sheet-sub">只改这一层的名字，夹内知识点和下级归纳夹不受影响。</p>' +
        '<input type="text" class="v149-rename-input" id="v149RenameInput" maxlength="30" autocomplete="off" placeholder="输入归纳夹名称">' +
        '<p class="v149-rename-err" id="v149RenameErr"></p>' +
        '<div class="v149-sheet-actions">' +
          '<button type="button" class="v149-btn" id="v149RenameCancel">取消</button>' +
          '<button type="button" class="v149-btn is-primary" id="v149RenameOk">保存名称</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  var renamingFolderId = null;
  function initRenameModal() {
    if ($('#v149RenameMask')) return;
    var wrap = document.createElement('div');
    wrap.innerHTML = RENAME_HTML;
    document.body.appendChild(wrap.firstChild);
    var mask = $('#v149RenameMask');
    var input = $('#v149RenameInput');
    var err = $('#v149RenameErr');
    function close() {
      renamingFolderId = null;
      mask.classList.remove('is-open');
      setTimeout(function () { if (!mask.classList.contains('is-open')) mask.hidden = true; }, 230);
    }
    function submit() {
      if (!renamingFolderId) return;
      var folder = (state.folders || []).find(function (f) { return f.id === renamingFolderId; });
      if (!folder) { err.textContent = '这个归纳夹已不存在'; return; }
      var name = String(input.value || '').trim().replace(/\s+/g, ' ');
      if (!name) { err.textContent = '名称不能为空'; input.focus(); return; }
      if (name.length > 30) { err.textContent = '名称最多 30 个字'; input.focus(); return; }
      var dup = (state.folders || []).some(function (f) {
        return f.id !== folder.id && (f.parentId || null) === (folder.parentId || null) && String(f.name || '').trim() === name;
      });
      if (dup) { err.textContent = '同一层里已经有同名归纳夹，换个名字吧'; input.focus(); return; }
      folder.name = name;
      saveState();
      close();
      try { renderSidebar(); } catch (e) {}
      try {
        var active = getUnit(activeUnitId);
        if (active) renderFolderSelect(active.folderId || '');
      } catch (e) {}
      toast('已改名为「' + name + '」', 'success', 2200);
    }
    $('#v149RenameCancel').addEventListener('click', close);
    $('#v149RenameOk').addEventListener('click', submit);
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
      if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    window.__v149CloseRename = close;
  }
  function openRenameFolder(folderId) {
    initRenameModal();
    var folder = (state.folders || []).find(function (f) { return f.id === folderId; });
    if (!folder) { toast('归纳夹不存在', 'info'); return; }
    renamingFolderId = folderId;
    var mask = $('#v149RenameMask');
    var input = $('#v149RenameInput');
    $('#v149RenameErr').textContent = '';
    $('#v149RenameTitle').textContent = '重命名归纳夹';
    input.value = folder.name || '';
    mask.hidden = false;
    requestAnimationFrame(function () { mask.classList.add('is-open'); });
    setTimeout(function () { try { input.focus(); input.select(); } catch (e) {} }, 80);
  }
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-v149-folder-rename]') : null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    openRenameFolder(btn.getAttribute('data-v149-folder-rename'));
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var btn = e.target && e.target.closest ? e.target.closest('[data-v149-folder-rename]') : null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    openRenameFolder(btn.getAttribute('data-v149-folder-rename'));
  }, true);

  var __origRenderSidebar = renderSidebar;
  renderSidebar = function () {
    var ret = __origRenderSidebar.apply(this, arguments);
    try {
      ensureStateCodes();
      var list = $('#unitList');
      if (list) {
        $$('.unit-item', list).forEach(function (item) {
          var u = getUnit(item.getAttribute('data-unit-id') || item.dataset.unitId);
          var idx = item.querySelector('.unit-index');
          if (u && idx) {
            idx.textContent = unitCodeOf(u);
            idx.setAttribute('title', '知识点编号 ' + unitCodeOf(u));
            idx.setAttribute('aria-label', '知识点编号 ' + unitCodeOf(u));
          }
        });
        /* 1.50：归纳夹列表里的编辑按钮已删除，只在“当前位置”卡片保留一个重命名入口 */
        $$('.folder-row', list).forEach(function (row) {
          row.classList.remove('has-v149-rename');
          if (row.classList.contains('folder-current')) return; /* 当前位置卡片上的唯一重命名入口保留 */
          $$('.v149-folder-rename', row).forEach(function (btn) { btn.remove(); });
        });
        /* 当前所在的归纳夹：也在顶部当前位置卡上提供重命名按钮 */
        var cur = $('#folderLocation .folder-current');
        if (cur && activeFolderId && !cur.querySelector('.v149-folder-rename')) {
          var cf = (state.folders || []).find(function (f) { return f.id === activeFolderId; });
          var cbtn = document.createElement('button');
          cbtn.type = 'button';
          cbtn.className = 'v149-folder-rename v149-folder-current-rename';
          cbtn.setAttribute('data-v149-folder-rename', activeFolderId);
          cbtn.setAttribute('aria-label', '重命名当前归纳夹：' + ((cf && cf.name) || ''));
          cbtn.title = '重命名当前归纳夹';
          cbtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 6.5l3 3"/></svg>';
          var cnt = cur.querySelector('.folder-current-count');
          if (cnt && cnt.parentNode === cur) cur.insertBefore(cbtn, cnt);
          else cur.appendChild(cbtn);
        }
      }
      syncOrbVisibility();
    } catch (e) {
      try { console.warn('[yibei149] renderSidebar decorate', e); } catch (e2) {}
    }
    return ret;
  };

  /* 编辑器里的序号 -> 唯一编号 */
  function patchOrderSeal() {
    var seal = $('#orderInput') ? $('#orderInput').closest('.order-seal') : null;
    if (!seal) return;
    var label = seal.querySelector('.order-label');
    if (label) label.textContent = 'ID';
    if (!seal.querySelector('.v149-unit-code')) {
      var span = document.createElement('span');
      span.className = 'v149-unit-code';
      span.id = 'v149UnitCode';
      span.textContent = '----';
      seal.appendChild(span);
    }
    updateOrderCodeLabel();
  }
  function updateOrderCodeLabel() {
    var el = $('#v149UnitCode');
    if (!el) return;
    var u = null;
    try { u = getUnit(activeUnitId); } catch (e) {}
    el.textContent = u ? unitCodeOf(u) : '----';
    el.setAttribute('title', u ? ('知识点唯一编号 ' + unitCodeOf(u)) : '保存后生成唯一编号');
  }
  var __origUpdateOrderControls = updateOrderControls;
  updateOrderControls = function () {
    var ret = __origUpdateOrderControls.apply(this, arguments);
    try { patchOrderSeal(); } catch (e) {}
    return ret;
  };
  var __origRenderEditor = renderEditor;
  renderEditor = function () {
    var ret = __origRenderEditor.apply(this, arguments);
    try { patchOrderSeal(); } catch (e) {}
    try { syncOrbVisibility(); } catch (e) {}
    return ret;
  };

  /* ======================================================================
     3. 工具栏：取消选中 / 高亮 / 列表 / 文字上下级（纯空格）
     ====================================================================== */
  function editorEl() { return $('#editorContent'); }
  function focusSelectionInEditor() {
    var ed = editorEl();
    if (!ed) return null;
    var r = restoreEditorRange();
    if (!r) {
      var sel = window.getSelection();
      r = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
    }
    return r && ed.contains(r.commonAncestorContainer) ? r : null;
  }
  function closestEditorBlock(node) {
    var ed = editorEl();
    if (!ed || !node) return null;
    var el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || !ed.contains(el)) return null;
    var b = el.closest('p,div,li,td,th,h1,h2,h3,h4,blockquote');
    while (b && b !== ed && !ed.contains(b)) b = b.parentElement;
    if (b && b !== ed && ed.contains(b)) return b;
    return ed;
  }
  function currentEditorSelectionRange() {
    var ed = editorEl();
    var sel = window.getSelection();
    if (!ed || !sel || !sel.rangeCount) return null;
    var r = sel.getRangeAt(0);
    if (!r) return null;
    return (ed.contains(r.startContainer) && ed.contains(r.endContainer)) ? r : null;
  }
  function queryState(cmd) { try { return document.queryCommandState(cmd); } catch (e) { return false; } }
  function selectionHasHighlight(r) {
    r = r || currentEditorSelectionRange();
    if (!r) return false;
    var ed = editorEl();
    function bgIsHighlight(el) {
      if (!el || el === ed || el === document.body || el === document.documentElement) return false;
      var bg = '';
      try { bg = getComputedStyle(el).backgroundColor || ''; } catch (e) {}
      var m = bg.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\)/i);
      if (!m) return false;
      var a = m[4] === undefined ? 1 : parseFloat(m[4]);
      var rr = +m[1], gg = +m[2], bb = +m[3];
      var isWhite = rr >= 250 && gg >= 250 && bb >= 250;
      return a > 0.05 && !isWhite;
    }
    function fromNode(n) {
      var el = n && n.nodeType === 1 ? n : (n && n.parentElement);
      while (el && el !== ed && el !== document.body) {
        if (bgIsHighlight(el)) return true;
        el = el.parentElement;
      }
      return false;
    }
    /* 真实用户拖选通常从文本节点开始；也可以整块选中（startContainer 是块元素，选中子节点在 startOffset） */
    var seeds = [r.startContainer, r.endContainer, r.commonAncestorContainer];
    if (r.startContainer && r.startContainer.nodeType === 1) seeds.push(r.startContainer.childNodes[r.startOffset]);
    if (r.endContainer && r.endContainer.nodeType === 1) seeds.push(r.endContainer.childNodes[Math.max(0, r.endOffset - 1)]);
    for (var i = 0; i < seeds.length; i++) { if (fromNode(seeds[i])) return true; }
    /* 最后再扫描选区覆盖的元素，处理跨节点选择 */
    try {
      var nodes = $$('span,mark,font', ed);
      for (var j = 0; j < nodes.length; j++) {
        var n = nodes[j];
        if (!bgIsHighlight(n)) continue;
        try { if (r.intersectsNode(n)) return true; } catch (e2) {}
      }
    } catch (e) {}
    return false;
  }
  function extraToolbarState() {
    /* 只读当前选区状态，绝不 focus/restore，避免选区变化时把用户刚选中的文字折回行首 */
    var curRange = currentEditorSelectionRange();
    if (!curRange) return;
    var map = [
      ['[data-cmd="bold"]', 'bold', '加粗'],
      ['[data-cmd="italic"]', 'italic', '斜体'],
      ['[data-cmd="underline"]', 'underline', '下划线'],
      ['[data-cmd="strikeThrough"]', 'strikeThrough', '删除线']
    ];
    map.forEach(function (it) {
      var b = $(it[0], $('#editorToolbar') || document);
      if (!b) return;
      var on = queryState(it[1]);
      b.classList.toggle('active', !!on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var hl = $('#highlightBtn');
    if (hl) {
      var hon = selectionHasHighlight();
      hl.classList.toggle('active', hon);
      hl.setAttribute('aria-pressed', hon ? 'true' : 'false');
    }
    var ul = $('#ulBtn'), ol = $('#olBtn');
    if (ul) { var uon = queryState('insertUnorderedList'); ul.classList.toggle('active', !!uon); ul.setAttribute('aria-pressed', uon ? 'true' : 'false'); }
    if (ol) { var oon = queryState('insertOrderedList'); ol.classList.toggle('active', !!oon); ol.setAttribute('aria-pressed', oon ? 'true' : 'false'); }
  }
  var __origUpdateToolbarState = updateToolbarState;
  updateToolbarState = function () {
    var ret = __origUpdateToolbarState.apply(this, arguments);
    try { extraToolbarState(); } catch (e) {}
    try { if (typeof syncIndentControls === 'function') syncIndentControls(); } catch (e) {}
    return ret;
  };
  document.addEventListener('selectionchange', function () {
    try { extraToolbarState(); } catch (e) {}
    try { if (typeof syncIndentControls === 'function') syncIndentControls(); } catch (e) {}
  });
  function isHighlightColor(el) {
    if (!el || el.nodeType !== 1) return false;
    var bg = '';
    try { bg = getComputedStyle(el).backgroundColor || ''; } catch (e) {}
    var m = bg.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\)/i);
    if (!m) return false;
    var a = m[4] === undefined ? 1 : parseFloat(m[4]);
    var rr = +m[1], gg = +m[2], bb = +m[3];
    return a > 0.05 && !(rr >= 250 && gg >= 250 && bb >= 250);
  }
  function clearHighlightRange(r) {
    /* 直接清掉选区覆盖元素上的高亮底色；无其它属性的高亮 span 顺手拆掉，避免残留空壳 */
    var ed = editorEl();
    if (!ed || !r) return;
    var nodes = $$('span,mark,font', ed).filter(function (n) {
      if (!isHighlightColor(n)) return false;
      try { return r.intersectsNode(n); } catch (e) { return false; }
    });
    nodes.sort(function (a, b) { return a.contains(b) ? -1 : (b.contains(a) ? 1 : 0); });
    nodes.forEach(function (n) {
      var tag = n.tagName.toLowerCase();
      if (tag === 'span') {
        try { n.style.removeProperty('background-color'); } catch (e) {}
        var styleLeft = (n.getAttribute('style') || '').trim();
        var otherAttrs = Array.prototype.slice.call(n.attributes).filter(function (a) { return a.name !== 'style'; });
        if (!styleLeft && !otherAttrs.length && n.parentNode) {
          while (n.firstChild) n.parentNode.insertBefore(n.firstChild, n);
          n.parentNode.removeChild(n);
        }
      } else {
        try { n.style.backgroundColor = 'transparent'; } catch (e2) {}
      }
    });
  }
  function stripHighlightFallback() {
    var r = focusSelectionInEditor();
    if (!r || r.collapsed) return;
    try {
      var sel = window.getSelection();
      var frag = r.extractContents();
      var wrap = document.createElement('span');
      wrap.style.backgroundColor = 'transparent';
      wrap.appendChild(frag);
      r.insertNode(wrap);
      sel.removeAllRanges();
      var nr = document.createRange();
      nr.selectNodeContents(wrap);
      sel.addRange(nr);
    } catch (e) {}
  }
  function toggleHighlight() {
    var r = focusSelectionInEditor();
    if (!r) return;
    var on = selectionHasHighlight();
    try { document.execCommand('styleWithCSS', false, true); } catch (e) {}
    if (on) {
      try { document.execCommand('hiliteColor', false, 'transparent'); } catch (e) {}
      if (selectionHasHighlight()) {
        try { document.execCommand('hiliteColor', false, 'inherit'); } catch (e) {}
      }
      if (selectionHasHighlight()) {
        var clearR = currentEditorSelectionRange() || r;
        try { clearHighlightRange(clearR); } catch (e) {}
      }
      if (selectionHasHighlight()) stripHighlightFallback();
      try { saveEditorSelection(); } catch (e) {}
    } else {
      try { document.execCommand('hiliteColor', false, '#f4e3a2'); } catch (e) {}
      if (!selectionHasHighlight()) runDocCommand('hiliteColor', '#f4e3a2');
    }
    try { saveEditorSelection(); } catch (e) {}
    notifyEditorChange();
    setTimeout(function () { try { updateToolbarState(); } catch (e) {} }, 0);
  }
  function toggleList(cmd) {
    var r = focusSelectionInEditor();
    if (!r) return;
    var on = queryState(cmd);
    runDocCommand(cmd);
    if (on && queryState(cmd)) {
      /* 极少数跨列表边界，再执行一次取消 */
      runDocCommand(cmd);
    }
    notifyEditorChange();
    setTimeout(function () { try { updateToolbarState(); } catch (e) {} }, 0);
  }
  function toggleInlineFormat(cmd) {
    var r = focusSelectionInEditor();
    if (!r) return;
    var on = queryState(cmd);
    runDocCommand(cmd);
    if (on && queryState(cmd)) {
      /* 浏览器没干净取消：用同语义样式兜底 */
      try {
        var sel = window.getSelection();
        if (sel && sel.rangeCount && !sel.getRangeAt(0).collapsed) {
          var frag = sel.getRangeAt(0).extractContents();
          var wrap = document.createElement('span');
          if (cmd === 'bold') wrap.style.fontWeight = '400';
          if (cmd === 'italic') wrap.style.fontStyle = 'normal';
          if (cmd === 'underline') wrap.style.textDecoration = 'none';
          if (cmd === 'strikeThrough') wrap.style.textDecoration = 'none';
          wrap.appendChild(frag);
          sel.getRangeAt(0).insertNode(wrap);
          var nr = document.createRange();
          nr.selectNodeContents(wrap);
          sel.removeAllRanges(); sel.addRange(nr);
        }
      } catch (e) {}
    }
    try { saveEditorSelection(); } catch (e) {}
    notifyEditorChange();
    setTimeout(function () { try { updateToolbarState(); } catch (e) {} }, 0);
  }

  /* —— 文字上下级（1.50）：最多 3 级，按钮控制，每行行首固定全角空格，不加框 —— */
  var MAX_INDENT_LEVEL = 2; /* 0=第1级，1=第2级，2=第3级（最深） */
  function isTitleLine(line) {
    return !!(line && (line.hasAttribute('data-ed-title') || line.classList.contains('m-ed-title')));
  }
  function topLineOf(node) {
    var ed = editorEl();
    if (!ed || !node) return null;
    var el = node.nodeType === 1 ? node : node.parentElement;
    while (el && el !== ed && el.parentElement !== ed) el = el.parentElement;
    if (!el || el === ed) return null;
    if (!/^(DIV|P|LI|H1|H2|H3|H4|BLOCKQUOTE)$/.test(el.tagName)) return null;
    if (el.tagName === 'LI') return null; /* 列表项保留原有列表缩进，不叠加层级 */
    return el;
  }
  function lineLeadTextNode(line, create) {
    if (!line) return null;
    var first = line.firstChild;
    if (first && first.nodeType === 3) return first;
    /* 空行：<div><br></div>，把行首前缀放在 <br> 前面 */
    if (first && first.nodeType === 1 && first.tagName === 'BR') {
      if (!create) return null;
      var tn = document.createTextNode('');
      line.insertBefore(tn, first);
      return tn;
    }
    /* 行首是内联元素（最近复习/翻面卡）：前缀放在最前面 */
    if (create) {
      var t2 = document.createTextNode('');
      line.insertBefore(t2, line.firstChild || null);
      return t2;
    }
    return null;
  }
  function getLineLevel(line) {
    if (!line) return 0;
    var tn = lineLeadTextNode(line, false);
    if (!tn) return 0;
    var v = String(tn.nodeValue || '');
    var n = 0;
    while (v.indexOf(INDENT_UNIT) === 0) { n++; v = v.slice(INDENT_UNIT.length); }
    if (n === 0) {
      var m = v.match(/^\u3000+/);
      if (m) n = Math.min(MAX_INDENT_LEVEL, Math.floor(m[0].length / 2));
    }
    return Math.min(MAX_INDENT_LEVEL, n);
  }
  function stripLineIndent(line) {
    var tn = lineLeadTextNode(line, false);
    if (!tn) return null;
    var v = String(tn.nodeValue || '');
    /* 清掉本功能生成的全角空格前缀；普通空格属于用户正文，不动 */
    var stripped = v.replace(/^(?:\u3000\u3000)+/, '').replace(/^\u3000\u3000?/, function (m) { return m.length === 2 ? '' : ''; });
    return { node: tn, before: v, after: stripped };
  }
  function setLineLevel(line, target) {
    if (!line || isTitleLine(line)) return { changed: false, delta: 0 };
    target = Math.max(0, Math.min(MAX_INDENT_LEVEL, target));
    var cur = getLineLevel(line);
    if (cur === target) return { changed: false, delta: 0 };
    var tn = lineLeadTextNode(line, true);
    var raw = String(tn.nodeValue || '');
    /* 把行首所有全角缩进统一成标准每级 2 个全角空格 */
    var body = raw.replace(/^(?:\u3000)+/, '');
    tn.nodeValue = INDENT_UNIT.repeat(target) + body;
    /* 空行现在有前缀文本节点，光标放在前缀后、<br> 前 */
    return { changed: true, delta: (target - cur) * INDENT_UNIT.length, node: tn };
  }
  function collectLinesInRange(r) {
    var ed = editorEl();
    if (!ed || !r) return [];
    var out = [];
    function push(line) {
      if (line && !isTitleLine(line) && out.indexOf(line) === -1) out.push(line);
    }
    if (r.collapsed) {
      push(topLineOf(r.startContainer));
      return out;
    }
    Array.prototype.forEach.call(ed.children, function (line) {
      if (!line || isTitleLine(line)) return;
      if (!/^(DIV|P|LI|H1|H2|H3|H4|BLOCKQUOTE)$/.test(line.tagName) || line.tagName === 'LI') return;
      var hit = false;
      try { hit = r.intersectsNode(line); } catch (e) { hit = false; }
      if (!hit) {
        try {
          var range = document.createRange();
          range.selectNodeContents(line);
          hit = r.compareBoundaryPoints(Range.END_TO_START, range) < 0 && r.compareBoundaryPoints(Range.START_TO_END, range) > 0;
        } catch (e2) {}
      }
      if (hit) push(line);
    });
    if (!out.length) push(topLineOf(r.startContainer));
    return out;
  }
  function selectedBlocksForIndent() {
    var ed = editorEl();
    if (!ed) return [];
    var r = focusSelectionInEditor();
    if (!r) return [];
    return collectLinesInRange(r);
  }
  function applyIndent(delta) {
    var ed = editorEl();
    if (!ed) return;
    var blocks = selectedBlocksForIndent();
    if (!blocks.length) {
      var r0 = currentEditorSelectionRange();
      if (r0 && topLineOf(r0.startContainer) && isTitleLine(topLineOf(r0.startContainer))) {
        toast('标题不能设置上下级，请把光标放到正文行', 'info', 1900);
      } else {
        toast('先把光标放到要调整的正文行', 'info', 1800);
      }
      return;
    }
    var changed = 0, blocked = 0, lastLine = null;
    blocks.forEach(function (line) {
      var cur = getLineLevel(line);
      var next = Math.max(0, Math.min(MAX_INDENT_LEVEL, cur + delta));
      if (next === cur) {
        if (delta > 0 && cur >= MAX_INDENT_LEVEL) blocked++;
        if (delta < 0 && cur <= 0) blocked++;
        return;
      }
      var res = setLineLevel(line, next);
      if (res.changed) { changed++; lastLine = line; }
    });
    if (!changed) {
      if (delta > 0 && blocked) toast('最多 3 级，这一行已经是最深一级（第 3 级）', 'info', 1900);
      else if (delta < 0 && blocked) toast('这一行已经是第 1 级（最顶层）', 'info', 1800);
      syncIndentControls();
      return;
    }
    try {
      ed.focus({ preventScroll: true });
      var targetLine = lastLine || blocks[blocks.length - 1];
      var tn = lineLeadTextNode(targetLine, true);
      var range = document.createRange();
      if (tn) {
        range.setStart(tn, (tn.nodeValue || '').length);
      } else {
        range.selectNodeContents(targetLine);
      }
      range.collapse(true);
      var sel = window.getSelection();
      sel.removeAllRanges(); sel.addRange(range);
      savedRange = range.cloneRange();
    } catch (e) {}
    notifyEditorChange();
    try { updateEditorStats(); } catch (e) {}
    setTimeout(function () { try { updateToolbarState(); syncIndentControls(); } catch (e) {} }, 0);
    syncIndentControls();
  }
  function syncIndentControls() {
    var btnI = $('#indentBtn'), btnO = $('#outdentBtn');
    if (!btnI || !btnO) return;
    var ed = editorEl();
    var lines = [];
    if (ed) {
      var r = null;
      try {
        var sel = window.getSelection();
        if (sel && sel.rangeCount && ed.contains(sel.getRangeAt(0).startContainer)) r = sel.getRangeAt(0);
        else if (savedRange && ed.contains(savedRange.startContainer)) r = savedRange;
      } catch (e) {}
      if (r) lines = collectLinesInRange(r);
    }
    if (!lines.length) {
      btnI.disabled = false; btnO.disabled = false;
      btnI.setAttribute('aria-disabled', 'false'); btnO.setAttribute('aria-disabled', 'false');
      return;
    }
    var levels = lines.map(getLineLevel);
    var minLv = Math.min.apply(null, levels);
    var maxLv = Math.max.apply(null, levels);
    btnI.disabled = maxLv >= MAX_INDENT_LEVEL;
    btnO.disabled = minLv <= 0;
    btnI.setAttribute('aria-disabled', btnI.disabled ? 'true' : 'false');
    btnO.setAttribute('aria-disabled', btnO.disabled ? 'true' : 'false');
    btnI.title = btnI.disabled ? '下一级（已到第 3 级，最深）' : '下一级：把当前行下降一级（最多 3 级）';
    btnO.title = btnO.disabled ? '上一级（已在第 1 级，最顶层）' : '上一级：把当前行退回上一级';
  }
  window.__yb149Indent = {
    maxLevel: MAX_INDENT_LEVEL,
    unit: INDENT_UNIT,
    getLevel: function (line) { return getLineLevel(line || (function () { var r = currentEditorSelectionRange(); return r ? topLineOf(r.startContainer) : null; })()); },
    getLines: function () { return selectedBlocksForIndent().map(function (l) { return { text: (l.textContent || '').slice(0, 40), level: getLineLevel(l) }; }); },
    setLevel: function (line, level) { return setLineLevel(line, level); },
    sync: syncIndentControls
  };

  document.addEventListener('click', function (e) {
    var tb = $('#editorToolbar');
    if (!tb || !e.target || !tb.contains(e.target)) return;
    var btn = e.target.closest ? e.target.closest('button') : null;
    if (!btn) return;
    var id = btn.id;
    var cmdBtn = btn.closest('[data-cmd]');
    var cmd = cmdBtn ? cmdBtn.getAttribute('data-cmd') : '';
    if (id === 'indentBtn' || id === 'outdentBtn') {
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      applyIndent(id === 'indentBtn' ? 1 : -1);
      return;
    }
    if (id === 'highlightBtn') {
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      toggleHighlight();
      return;
    }
    if (id === 'ulBtn' || id === 'olBtn') {
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      toggleList(id === 'ulBtn' ? 'insertUnorderedList' : 'insertOrderedList');
      return;
    }
    if (cmd && ['bold', 'italic', 'underline', 'strikeThrough'].indexOf(cmd) !== -1) {
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      toggleInlineFormat(cmd);
      return;
    }
  }, true);

  /* ======================================================================
     4. 翻面卡：富文本/换行保留 + 图片手动翻面
     ====================================================================== */
  function recoverRichFromHidden(chip) {
    if (!chip || chip.getAttribute('data-answer-html')) return;
    var hidden = chip.querySelector('.flip-hidden');
    if (!hidden) return;
    try {
      var clean = window.__yb145SanitizeChipHtml ? window.__yb145SanitizeChipHtml(hidden.innerHTML) : '';
      if (clean) chip.setAttribute('data-answer-html', clean);
    } catch (e) {}
  }
  function richIsMultiLine(answer, rich) {
    var a = String(answer || '');
    if (a.indexOf('\n') !== -1) return true;
    if (!rich) return false;
    if (/<br\b/i.test(rich)) return true;
    if (/<(div|p|li|blockquote|tr)\b/i.test(rich)) return true;
    return false;
  }
  var __origRenderChipInner = renderChipInner;
  renderChipInner = function (chip, answer) {
    var kind = '';
    try { kind = chip && chip.getAttribute ? (chip.getAttribute('data-flip-kind') || 'text') : ''; } catch (e) {}
    if (chip && chip.getAttribute && chip.hasAttribute('data-flip') && kind === 'text') recoverRichFromHidden(chip);
    var ret = __origRenderChipInner.apply(this, arguments);
    try {
      if (chip && chip.hasAttribute && chip.hasAttribute('data-flip')) {
        var rich = kind === 'text' ? String(chip.getAttribute('data-answer-html') || '') : '';
        var multi = kind === 'text' && richIsMultiLine(answer, rich);
        chip.classList.toggle('m-chip-multi', multi);
        chip.classList.toggle('m-chip-single', !multi);
      }
    } catch (e) {}
    return ret;
  };
  function richForFlip(fid, unit) {
    var ans = '';
    try {
      var wrap = $('.flip-wrap[data-fid="' + String(fid).replace(/"/g, '\\"') + '"]', $('#reviewStage') || document);
      if (wrap) ans = wrap.dataset.answer || '';
    } catch (e) {}
    var rich = '';
    if (unit && unit.html) {
      try {
        var tpl = document.createElement('template');
        tpl.innerHTML = sanitizeHtml(unit.html);
        var chips = $$('[data-flip][data-id]', tpl.content);
        var chip = chips.find(function (c) { return c.getAttribute('data-id') === fid; });
        if (chip) {
          if (chip.getAttribute('data-flip-kind') !== 'image' && chip.getAttribute('data-flip-kind') !== 'board') {
            rich = chip.getAttribute('data-answer-html') || '';
            if (!rich) {
              var h = chip.querySelector('.flip-hidden');
              if (h && window.__yb145SanitizeChipHtml) rich = window.__yb145SanitizeChipHtml(h.innerHTML) || '';
            }
            if (!ans) ans = chip.getAttribute('data-answer') || '';
          }
        }
      } catch (e) {}
    }
    if (!rich) rich = esc(ans).replace(/\n/g, '<br>');
    return { answer: ans, rich: rich };
  }
  var __origBuildReviewContent = buildReviewContent;
  buildReviewContent = function (unit) {
    var built = __origBuildReviewContent.apply(this, arguments);
    var isObj = built && typeof built === 'object';
    var html = isObj ? built.html : built;
    try {
      if (!unit) return built;
      var wrapTpl = document.createElement('template');
      wrapTpl.innerHTML = html;
      var map = {};
      if (unit.html) {
        var src = document.createElement('template');
        src.innerHTML = sanitizeHtml(unit.html);
        $$('[data-flip][data-id]', src.content).forEach(function (c) {
          var kind = c.getAttribute('data-flip-kind') || 'text';
          if (kind === 'image' || kind === 'board') return;
          var rich = c.getAttribute('data-answer-html') || '';
          if (!rich) {
            var h = c.querySelector('.flip-hidden');
            if (h && window.__yb145SanitizeChipHtml) rich = window.__yb145SanitizeChipHtml(h.innerHTML) || '';
          }
          if (!rich) rich = esc(c.getAttribute('data-answer') || '').replace(/[\r\n]+/g, '<br>');
          map[c.getAttribute('data-id')] = { rich: rich, answer: c.getAttribute('data-answer') || '' };
        });
      }
      $$('.flip-wrap', wrapTpl.content).forEach(function (w) {
        var fid = w.getAttribute('data-fid');
        var kind = w.getAttribute('data-flip-kind') || 'text';
        var info = map[fid];
        if (!info) return;
        if (kind === 'text') {
          w.setAttribute('data-answer-html', info.rich);
          if (!w.getAttribute('data-answer')) w.setAttribute('data-answer', info.answer);
          var ansEl = w.querySelector('.flip-answer');
          if (ansEl) ansEl.innerHTML = info.rich;
        }
      });
      var out = wrapTpl.innerHTML;
      if (isObj) { built.html = out; return built; }
      return out;
    } catch (e) {
      try { console.warn('[yibei149] decorate review content', e); } catch (e2) {}
      return built;
    }
  };
  var __origOpenFlipDialog = openFlipDialog;
  openFlipDialog = function (fid) {
    var ret = __origOpenFlipDialog.apply(this, arguments);
    try {
      var wrap = $('.flip-wrap[data-fid="' + String(fid).replace(/"/g, '\\"') + '"]', $('#reviewStage') || document);
      var kind = wrap ? (wrap.getAttribute('data-flip-kind') || 'text') : 'text';
      if (wrap && kind === 'text') {
        var ansEl = $('#flipDialogAnswer') || $('.flip-dialog-answer');
        var rich = wrap.getAttribute('data-answer-html') || '';
        if (!rich) rich = esc(wrap.dataset.answer || '').replace(/\n/g, '<br>');
        if (ansEl) {
          ansEl.classList.add('v149-rich-answer');
          ansEl.innerHTML = rich;
        }
      }
    } catch (e) {}
    return ret;
  };

  /* —— 图片：拍照 / 相册 两个入口，插入普通图片，不自动翻面 —— */
  function ensureImageInputs() {
    if ($('#v149CameraInput')) return;
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<input type="file" id="v149CameraInput" accept="image/*" capture="environment" hidden>' +
      '<input type="file" id="v149AlbumInput" accept="image/*" hidden>';
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
    $('#v149CameraInput').addEventListener('change', function (e) { onPickedImage(e.target); });
    $('#v149AlbumInput').addEventListener('change', function (e) { onPickedImage(e.target); });
  }
  function onPickedImage(input) {
    var file = input && input.files && input.files[0];
    input.value = '';
    if (!file) return;
    insertImagePlain(file);
  }
  window.__v154InsertImageBlob = function (b) { return insertImagePlain(b); };
  /* 1.55：不 focus 编辑器的块级图片插入——图片独占 <p>，下一行生成回车空行 <p><br></p> 供点击续写 */
  function blurEditorNoKeyboard155() {
    try {
      var ae = document.activeElement;
      if (ae && (ae.isContentEditable || /^(INPUT|TEXTAREA)$/.test(ae.tagName))) {
        if (typeof ae.blur === 'function') ae.blur();
      }
      var ed0 = editorEl();
      if (ed0 && document.activeElement === ed0) ed0.blur();
    } catch (e) {}
  }

  function setSavedEditorRange155(range) {
    try {
      if (range) savedRange = range.cloneRange();
    } catch (e) {}
  }

  function insertImageBlockNoFocus155(imgHtml) {
    var ed = editorEl();
    if (!ed) return false;
    var range = null;
    try {
      if (typeof savedRange !== 'undefined' && savedRange && savedRange.startContainer && ed.contains(savedRange.startContainer)) {
        range = savedRange.cloneRange();
      }
    } catch (e) {}
    if (!range) {
      try {
        var sel = window.getSelection();
        if (sel && sel.rangeCount) {
          var cr = sel.getRangeAt(0);
          if (ed.contains(cr.startContainer)) range = cr.cloneRange();
        }
      } catch (e2) {}
    }

    /* 用 <template> 解析保证 <p> 标签完整保留（避免 createContextualFragment 在 p 上下文里剥掉 p） */
    var tpl = document.createElement('template');
    tpl.innerHTML = '<p>' + imgHtml + '</p><p><br></p>';
    var nodes = Array.prototype.slice.call(tpl.content.childNodes).filter(function (n) { return n.nodeType === 1; });
    if (nodes.length < 2) {
      var pImgFallback = document.createElement('p');
      pImgFallback.innerHTML = imgHtml;
      var pNextFallback = document.createElement('p');
      pNextFallback.appendChild(document.createElement('br'));
      nodes = [pImgFallback, pNextFallback];
    }
    var pImg = nodes[0], pNext = nodes[nodes.length - 1];

    /* 定位当前光标所在的顶层块（editor 的直接子节点），把图片块放在该段落之后，绝不产生 p 套 p */
    var anchorBlock = null;
    var rootInsertBefore = null;
    if (range) {
      try {
        var sc = range.startContainer;
        if (sc === ed) {
          rootInsertBefore = ed.childNodes[range.startOffset] || null;
        } else {
          var cur = sc.nodeType === 1 ? sc : sc.parentNode;
          while (cur && cur.parentNode !== ed) cur = cur.parentNode;
          anchorBlock = cur || null;
        }
      } catch (e3) {}
    }

    if (anchorBlock && anchorBlock.parentNode === ed) {
      /* 若当前所在段本身是空白段（无图片无文字），直接用图片段替换它，避免多余空行越攒越多 */
      var isBlankP = !anchorBlock.textContent.trim() && !anchorBlock.querySelector('img,.flip-chip,table');
      if (isBlankP && /^(P|DIV)$/.test(anchorBlock.tagName)) {
        anchorBlock.parentNode.insertBefore(pImg, anchorBlock);
        anchorBlock.parentNode.insertBefore(pNext, anchorBlock.nextSibling);
        anchorBlock.remove();
      } else {
        /* 若紧跟的下一个兄弟也是空白回车段，复用它（或插在它前面），保持图片紧凑 */
        var nextSib = anchorBlock.nextSibling;
        anchorBlock.parentNode.insertBefore(pImg, nextSib);
        if (nextSib && /^(P|DIV)$/.test(nextSib.tagName) && !nextSib.textContent.trim() && !nextSib.querySelector('img,.flip-chip')) {
          anchorBlock.parentNode.insertBefore(pNext, nextSib.nextSibling);
          try { nextSib.remove(); } catch (e4) {}
        } else {
          anchorBlock.parentNode.insertBefore(pNext, pImg.nextSibling);
        }
      }
    } else {
      ed.insertBefore(pImg, rootInsertBefore);
      ed.insertBefore(pNext, pImg.nextSibling);
    }

    /* 光标记录到图片下方「回车符行」，但不聚焦编辑器，保持键盘收起 */
    try {
      var rNext = document.createRange();
      rNext.setStart(pNext, 0);
      rNext.collapse(true);
      setSavedEditorRange155(rNext);
      var selNow = window.getSelection();
      if (selNow) { try { selNow.removeAllRanges(); selNow.addRange(rNext); } catch (e5) {} }
    } catch (e6) {}
    blurEditorNoKeyboard155();
    return true;
  }

  async function insertImagePlain(file) {
    try {
      var unit = getUnit(activeUnitId);
      if (!unit) { toast('请先新建或选择一条知识点', 'info'); return; }
      /* 若用户还没点图片按钮就先拍了照，也兜底收起键盘 */
      blurEditorNoKeyboard155();
      toast('正在处理图片…', 'info', 1200);
      var imgHtml;
      if (window.__ybMedia154 && window.__ybStorage154 && window.__ybStorageMode154 !== 'localStorage-fallback') {
        var rec = await window.__ybMedia154.putImageBlob(file, { prefix: 'img', maxSide: 1600, quality: 0.80 });
        var tok = 'yibei-media:' + rec.id;
        imgHtml = '<img src="' + window.__ybMedia154.resolveUrl(tok, 'full') + '" data-media-id="' + rec.id + '" alt="知识点图片">';
      } else {
        var data = await prepareImageDataUrl(file);
        imgHtml = '<img src="' + escapeAttr(data) + '" alt="知识点图片">';
      }
      /* await 之后再次确认键盘未弹起（原生 present 返回时不抢焦点） */
      blurEditorNoKeyboard155();
      var inserted = insertImageBlockNoFocus155(imgHtml);
      if (!inserted) throw new Error('无法插入图片');
      if (window.__ybMedia154) window.__ybMedia154.hydrate(document.getElementById('editorContent'));
      try { updateEditorStats(); } catch (e) {}
      notifyEditorChange();
      toast('图片已插入；点下方空行可续写，点图片可放大或删除', 'success', 2400);
    } catch (err) {
      toast((err && err.message) || '图片插入失败', 'error', 3000);
    }
  }
  var imgSheetBuilt = false;
  function buildImageSheet() {
    if (imgSheetBuilt) return;
    imgSheetBuilt = true;
    var mask = document.createElement('div');
    mask.className = 'v149-mask';
    mask.id = 'v149ImgMask';
    mask.hidden = true;
    mask.innerHTML =
      '<div class="v149-sheet" role="dialog" aria-modal="true" aria-labelledby="v149ImgTitle">' +
        '<div class="v149-sheet-grip"></div>' +
        '<p class="v149-sheet-kicker">INSERT IMAGE</p>' +
        '<h3 class="v149-sheet-title" id="v149ImgTitle">插入图片</h3>' +
        '<p class="v149-sheet-sub">图片先以普通正文图插入，不自动翻面；需要遮挡记忆时，再点图片选择「设为翻面卡」。</p>' +
        '<button type="button" class="v149-img-choice" id="v149PickCamera">' +
          '<span class="v149-img-choice-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1-1.7h6.6l1 1.7h1.2A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.2"/></svg></span>' +
          '<span class="v149-img-choice-copy"><strong>拍照</strong><small>调起系统相机，拍完直接插入正文</small></span>' +
          '<span class="v149-img-choice-arrow">›</span>' +
        '</button>' +
        '<button type="button" class="v149-img-choice" id="v149PickAlbum">' +
          '<span class="v149-img-choice-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.6"/><circle cx="8.6" cy="10" r="1.5"/><path d="M5 17l4.7-4.4 3.2 3 2.4-2.1L19 17"/></svg></span>' +
          '<span class="v149-img-choice-copy"><strong>从相册选择</strong><small>选一张已有照片作为普通正文图</small></span>' +
          '<span class="v149-img-choice-arrow">›</span>' +
        '</button>' +
        '<div class="v149-sheet-actions"><button type="button" class="v149-btn" id="v149ImgCancel">取消</button></div>' +
      '</div>';
    document.body.appendChild(mask);
    function close() {
      mask.classList.remove('is-open');
      setTimeout(function () { if (!mask.classList.contains('is-open')) mask.hidden = true; }, 230);
    }
    /* 悬浮选项面板内所有按钮：按下不抢焦点不弹键盘 */
    mask.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && e.target.closest('.v149-sheet')) e.preventDefault();
    }, true);
    $('#v149ImgCancel').addEventListener('click', close);
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    $('#v149PickCamera').addEventListener('click', function () {
      blurEditorNoKeyboard155();
      close();
      /* 等待键盘收起与面板关闭落定后再拉起相机，避免 UIKit present 冲突 */
      setTimeout(function () {
        blurEditorNoKeyboard155();
        if (window.__v154TakePhoto) { window.__v154TakePhoto(); return; }
        var inp = $('#v149CameraInput'); if (inp) { inp.value = ''; inp.click(); }
      }, 200);
    });
    $('#v149PickAlbum').addEventListener('click', function () {
      /* file input click 必须在用户手势同步栈内触发，先同步 blur 收键盘再立即 click */
      blurEditorNoKeyboard155();
      close();
      var inp = $('#v149AlbumInput'); if (inp) { inp.value = ''; inp.click(); }
    });
    window.__v149CloseImgSheet = close;
  }
  openImagePicker = function () {
    if (!getUnit(activeUnitId)) { toast('请先新建或选择一条知识点', 'info'); return; }
    /* N4：先保存当前光标位置，再收起键盘，最后弹出图片选项面板（避免键盘遮挡选项） */
    try { if (typeof saveEditorSelection === 'function') saveEditorSelection(); } catch (e) {}
    blurEditorNoKeyboard155();
    ensureImageInputs();
    buildImageSheet();
    var mask = $('#v149ImgMask');
    mask.hidden = false;
    requestAnimationFrame(function () { mask.classList.add('is-open'); });
  };
  /* 测试/自动化可用的插入入口：普通图片 */
  window.__v149InsertImageFile = function (file) { return insertImagePlain(file); };

  /* 普通图片的“设为翻面卡”气泡 */
  function ensureImgBar() {
    if ($('#v149ImgBar')) return;
    var bar = document.createElement('div');
    bar.className = 'v149-img-bar';
    bar.id = 'v149ImgBar';
    bar.hidden = true;
    bar.innerHTML = '<span>普通图片</span><button type="button" class="v149-img-bar-primary" id="v149MakeFlip">设为翻面卡</button><button type="button" class="v149-img-bar-ghost" id="v149ImgBarClose">取消</button>';
    document.body.appendChild(bar);
    $('#v149ImgBarClose').addEventListener('click', function () { closeImgBar(); });
    $('#v149MakeFlip').addEventListener('click', function () {
      var img = window.__v149SelectedImg && window.__v149SelectedImg.isConnected ? window.__v149SelectedImg : null;
      if (!img) { closeImgBar(); return; }
      makeImageFlip(img);
      closeImgBar();
    });
    document.addEventListener('click', function (e) {
      var bar = $('#v149ImgBar');
      if (!bar || bar.hidden) return;
      if (bar.contains(e.target) || (e.target.closest && e.target.closest('#editorContent img'))) return;
      closeImgBar();
    });
  }
  var selectedPlainImg = null;
  function closeImgBar() {
    var bar = $('#v149ImgBar');
    if (bar) bar.hidden = true;
    if (selectedPlainImg) { selectedPlainImg.classList.remove('v149-img-selected'); selectedPlainImg = null; }
    window.__v149SelectedImg = null;
  }
  function openImgBar(img) {
    ensureImgBar();
    ensureImageInputs();
    if (selectedPlainImg && selectedPlainImg !== img) selectedPlainImg.classList.remove('v149-img-selected');
    selectedPlainImg = img;
    window.__v149SelectedImg = img;
    img.classList.add('v149-img-selected');
    var bar = $('#v149ImgBar');
    bar.hidden = false;
  }
  function makeImageFlip(img) {
    var mid = img.getAttribute('data-media-id') || '';
    var src = mid ? ('yibei-media:' + mid) : (img.getAttribute('src') || '');
    if (!src) return;
    var chip = document.createElement('span');
    chip.className = 'flip-chip flip-media';
    chip.setAttribute('contenteditable', 'false');
    chip.setAttribute('data-flip', '');
    chip.setAttribute('data-flip-kind', 'image');
    chip.setAttribute('data-id', genId('f'));
    chip.setAttribute('data-answer', '图片');
    chip.innerHTML = '<span class="flip-chip-icon"><svg class="icon"><use href="#i-image"></use></svg></span><span class="flip-visible">图片</span><span class="flip-hidden"><img src="' + escapeAttr(src) + '" ' + (mid ? ('data-media-id="' + escapeAttr(mid) + '" ') : '') + 'alt="' + escapeAttr(img.getAttribute('alt') || '知识点图片') + '"></span>';
    img.replaceWith(chip);
    if (typeof repairChipsIn === 'function' && editorEl()) { try { repairChipsIn(editorEl()); } catch (e) {} }
    try { updateEditorStats(); } catch (e) {}
    notifyEditorChange();
    toast('已设为图片翻面卡；再点图片可取消翻面', 'success', 2600);
  }
  function restoreImageFromFlip(chip) {
    var img = chip.querySelector('img');
    if (!img) { chip.remove(); return; }
    var plain = document.createElement('img');
    var mid = img.getAttribute('data-media-id') || chip.getAttribute('data-media-id') || '';
    if (mid) { plain.setAttribute('data-media-id', mid); plain.setAttribute('src', window.__ybMedia154.resolveUrl('yibei-media:' + mid, 'full')); if (window.__ybMedia154) window.__ybMedia154.hydrate(plain); }
    else plain.setAttribute('src', img.getAttribute('src') || '');
    plain.setAttribute('alt', img.getAttribute('alt') || '知识点图片');
    chip.replaceWith(plain);
    try { updateEditorStats(); } catch (e) {}
    notifyEditorChange();
    toast('已取消翻面，恢复为普通图片', 'success', 2200);
  }
  /* 图片翻面卡自己的轻量弹层 */
  function ensureImgChipPop() {
    if ($('#v149ImgChipPop')) return;
    var pop = document.createElement('div');
    pop.className = 'v149-img-chip-pop';
    pop.id = 'v149ImgChipPop';
    pop.hidden = true;
    pop.innerHTML = '<strong>图片翻面卡</strong><p>抽背时正面显示「图片」，点开后才显示图片内容。</p><div class="v149-pop-actions"><button type="button" class="is-danger" id="v149UnflipImg">取消翻面</button><button type="button" id="v149CloseImgPop">关闭</button></div>';
    document.body.appendChild(pop);
    $('#v149CloseImgPop').addEventListener('click', closeImgChipPop);
    $('#v149UnflipImg').addEventListener('click', function () {
      var chip = window.__v149ImgChip;
      if (chip && chip.isConnected) restoreImageFromFlip(chip);
      closeImgChipPop();
    });
    document.addEventListener('click', function (e) {
      var p = $('#v149ImgChipPop');
      if (!p || p.hidden) return;
      if (p.contains(e.target)) return;
      closeImgChipPop();
    });
  }
  function closeImgChipPop() { var p = $('#v149ImgChipPop'); if (p) p.hidden = true; window.__v149ImgChip = null; }
  function openImgChipPop(chip) {
    ensureImgChipPop();
    var pop = $('#v149ImgChipPop');
    window.__v149ImgChip = chip;
    pop.hidden = false;
    var rect = chip.getBoundingClientRect();
    var w = Math.min(300, window.innerWidth - 24);
    var left = Math.max(12, Math.min(window.innerWidth - w - 12, rect.left + rect.width / 2 - w / 2));
    var top = rect.bottom + 8;
    if (top + 140 > window.innerHeight) top = Math.max(12, rect.top - 140);
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }
  document.addEventListener('click', function (e) {
    if (window.__yb154ImgCapture) return;
    var ed = editorEl();
    if (!ed || !e.target || !ed.contains(e.target)) return;
    var target = e.target;
    var flip = target.closest ? target.closest('.flip-chip[data-flip]') : null;
    if (flip && (flip.getAttribute('data-flip-kind') === 'image')) {
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      closeImgBar();
      openImgChipPop(flip);
      return;
    }
    if (flip) return;
    var img = target.closest ? target.closest('img') : null;
    if (img && ed.contains(img)) {
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      closeImgChipPop();
      openImgBar(img);
    }
  }, true);
  /* 兼容旧的图片翻面卡点开弹层（若其他路径触发） */
  var __origOpenClozePopover = openClozePopover;
  openClozePopover = function (chip) {
    if (window.__yb154ImgCapture) return;
    if (chip && chip.getAttribute && chip.getAttribute('data-flip-kind') === 'image') {
      openImgChipPop(chip);
      return;
    }
    return __origOpenClozePopover.apply(this, arguments);
  };
  var __origUnsetCloze = unsetCloze;
  if (typeof __origUnsetCloze === 'function') {
    unsetCloze = function () {
      var chip = null;
      try { chip = currentClozeChip; } catch (e) {}
      if (chip && chip.getAttribute && chip.getAttribute('data-flip-kind') === 'image') {
        restoreImageFromFlip(chip);
        try { closeClozePopover(); } catch (e) {}
        return;
      }
      return __origUnsetCloze.apply(this, arguments);
    };
  }

  /* ======================================================================
     5. 复习档案：四项学习指标 + 排期表唯一编号
     ====================================================================== */
  function parseDateKey(key) {
    var m = String(key || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  function dayDiff(fromKey, toKey) {
    var a = parseDateKey(fromKey), b = parseDateKey(toKey);
    if (!a || !b) return 0;
    return Math.round((b - a) / 86400000);
  }
  function computeLearningStats() {
    var units = (state && state.units) || [];
    var history = (state && state.history) || [];
    var today = todayKey();
    var learned = [];
    units.forEach(function (u) {
      if (!u) return;
      var sched = null;
      try { sched = typeof normalizeSched === 'function' ? normalizeSched(u.sched, u) : (u.sched || null); } catch (e) { sched = u.sched || null; }
      if (sched && Number(sched.s) > 0 && (Number(sched.reps) > 0 || u.lastResult || Number(u.reviewCount) > 0)) {
        learned.push({ unit: u, s: Number(sched.s), last: sched.last || (u.lastResult && u.lastResult.date) || u.lastReview || '' });
      }
    });
    var meanS = 0, maxS = 0, retentionSum = 0, retentionN = 0;
    learned.forEach(function (it) {
      meanS += it.s;
      if (it.s > maxS) maxS = it.s;
      var elapsed = 0;
      if (it.last && parseDateKey(it.last)) elapsed = Math.max(0, dayDiff(it.last, today));
      var r = Math.pow(1 + 19 * elapsed / (81 * Math.max(it.s, 0.1)), -0.5);
      if (isFinite(r) && r > 0) { retentionSum += Math.max(0, Math.min(1, r)); retentionN++; }
    });
    meanS = learned.length ? meanS / learned.length : 0;
    var retention = retentionN ? retentionSum / retentionN : null;

    /* 按期复习率：同一知识点与上一次排期比较，早于/等于 nextReview 算按期 */
    var sortedHist = history.slice().filter(function (h) { return h && h.unitId; }).sort(function (a, b) {
      var da = String(a.date || ''), db = String(b.date || '');
      if (da !== db) return da.localeCompare(db);
      return (a.at || 0) - (b.at || 0);
    });
    var lastByUnit = Object.create(null);
    var onTime = 0, eligible = 0;
    sortedHist.forEach(function (h) {
      var prev = lastByUnit[h.unitId];
      if (prev) {
        eligible++;
        var due = prev.nextReview || prev.date || '';
        if (!due || String(h.date || '') <= String(due)) onTime++;
      }
      lastByUnit[h.unitId] = h;
    });
    var onTimeRate = eligible ? onTime / eligible : null;

    /* 连续学习天数：按有抽背记录的日期 */
    var dateSet = Object.create(null);
    history.forEach(function (h) { if (h && h.date) dateSet[h.date] = true; });
    var dates = Object.keys(dateSet).sort();
    var currentStreak = 0;
    if (dates.length) {
      var cursor = today;
      if (!dateSet[cursor]) cursor = addDaysKey(today, -1);
      while (dateSet[cursor]) { currentStreak++; cursor = addDaysKey(cursor, -1); }
    }
    var maxStreak = 0, run = 0, prevKey = '';
    dates.forEach(function (d) {
      if (prevKey && dayDiff(prevKey, d) === 1) run++; else run = 1;
      if (run > maxStreak) maxStreak = run;
      prevKey = d;
    });
    var active30 = 0;
    dates.forEach(function (d) {
      var diff = dayDiff(d, today);
      if (diff >= 0 && diff < 30) active30++;
    });
    return {
      learned: learned.length, meanS: meanS, maxS: maxS,
      retention: retention, retentionN: retentionN,
      onTime: onTime, eligible: eligible, onTimeRate: onTimeRate,
      currentStreak: currentStreak, maxStreak: maxStreak, active30: active30,
      total: units.length
    };
  }
  var __origRenderStats = renderStats;
  renderStats = function () {
    var ret = __origRenderStats.apply(this, arguments);
    try {
      ensureStateCodes();
      var m = computeLearningStats();
      var grid = $('#statsStage .stats-grid');
      if (grid) {
        var sVal = m.learned ? m.meanS.toFixed(1) + '<small>天</small>' : '—';
        var sFoot = m.learned ? (m.learned + ' 条已学 · 最高 ' + m.maxS.toFixed(1) + ' 天') : '完成抽背并评分后开始累计';
        var rVal = m.retention == null ? '—' : Math.round(m.retention * 100) + '<small>%</small>';
        var rFoot = m.retention == null ? '按 FSRS 稳定度与经过天数估算' : ('目标 90% · 按 ' + m.retentionN + ' 条已学估算');
        var pVal = m.onTimeRate == null ? '—' : Math.round(m.onTimeRate * 100) + '<small>%</small>';
        var pFoot = m.eligible ? (m.onTime + ' / ' + m.eligible + ' 次不晚于计划复习日') : '同一知识点完成 2 次抽背后再统计';
        var cFoot = '最长 ' + m.maxStreak + ' 天 · 近 30 天活跃 ' + m.active30 + ' 天';
        grid.innerHTML =
          '<div class="stat-card" title="已学知识点的平均记忆稳定度（FSRS·S，单位天）">' +
            '<div class="stat-card-top"><span class="stat-label">平均记忆稳定度</span><span class="stat-icon"><svg class="icon"><use href="#i-layers"></use></svg></span></div>' +
            '<div class="stat-value">' + sVal + '</div>' +
            '<div class="stat-foot">' + esc(sFoot) + '</div>' +
          '</div>' +
          '<div class="stat-card" title="按 FSRS 保持率公式估算当前平均记忆保持率">' +
            '<div class="stat-card-top"><span class="stat-label">预计记忆保持率</span><span class="stat-icon coral"><svg class="icon"><use href="#i-target"></use></svg></span></div>' +
            '<div class="stat-value">' + rVal + '</div>' +
            '<div class="stat-foot">' + esc(rFoot) + '</div>' +
          '</div>' +
          '<div class="stat-card" title="实际抽背日期不晚于上一次排期给出的下次复习日的比例">' +
            '<div class="stat-card-top"><span class="stat-label">按期复习率</span><span class="stat-icon gold"><svg class="icon"><use href="#i-seal"></use></svg></span></div>' +
            '<div class="stat-value">' + pVal + '</div>' +
            '<div class="stat-foot">' + esc(pFoot) + '</div>' +
          '</div>' +
          '<div class="stat-card" title="按历史抽背记录计算的连续学习天数">' +
            '<div class="stat-card-top"><span class="stat-label">连续学习天数</span><span class="stat-icon ink"><svg class="icon"><use href="#i-flame"></use></svg></span></div>' +
            '<div class="stat-value">' + m.currentStreak + '<small>天</small></div>' +
            '<div class="stat-foot">' + esc(cFoot) + '</div>' +
          '</div>';
      }
      /* 排期图例里的旧“今日待复习”与已替换的统计项同名，改为“今日到期”避免混淆 */
      $$('#statsStage span').forEach(function (sp) {
        if (String(sp.textContent || '').trim() !== '今日待复习') return;
        var dot = sp.querySelector('i');
        sp.textContent = '今日到期';
        if (dot) sp.insertBefore(dot, sp.firstChild);
      });
      /* 排期表：NO.xx -> 唯一编号 */
      var units = state.units.slice();
      var sorted = units.slice().sort(function (a, b) {
        var aDue = unitReviewItemCount(a) > 0 && a.nextReview <= todayKey();
        var bDue = unitReviewItemCount(b) > 0 && b.nextReview <= todayKey();
        if (aDue !== bDue) return aDue ? -1 : 1;
        return String(a.nextReview).localeCompare(String(b.nextReview)) || a.order - b.order;
      }).slice(0, 200);
      $$('#statsStage .schedule-ticker-row .schedule-row-copy > span').forEach(function (span, i) {
        var u = sorted[i];
        if (!u) return;
        var code = unitCodeOf(u);
        /* 1.51：排期表内部编号不对外展示，直接移除 NO.xx 段 */
        span.innerHTML = String(span.innerHTML).replace(/NO\.\d+\s*·?\s*/i, '').replace(/^\s*·\s*/, '');
      });
    } catch (e) {
      try { console.warn('[yibei149] stats', e); } catch (e2) {}
    }
    return ret;
  };

  /* ======================================================================
     6. 今日抽背：把「最近记录」按钮换成「提前复习」（复习明天到期内容）
     ====================================================================== */
  function getTomorrowUnits() {
    var key = addDaysKey(todayKey(), 1);
    try {
      return reviewableUnits().filter(function (u) {
        return u && u.nextReview === key && unitReviewItemCount(u) > 0;
      }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    } catch (e) { return []; }
  }
  function patchStartModeModal() {
    var root = $('#startModeModalRoot');
    if (!root) return;
    var recent = root.querySelector('[data-start-mode="recent"]');
    if (recent) {
      recent.setAttribute('data-start-mode', 'tomorrow');
      var title = recent.querySelector('.start-choice-title, strong');
      if (title) title.textContent = '提前复习';
      var sub = recent.querySelector('.start-choice-sub, small');
      if (sub) sub.textContent = '把明天到期的内容提前背一遍';
      var tag = recent.querySelector('.start-choice-tag, em, .start-choice-count');
      if (tag) { tag.textContent = '0 个'; tag.id = 'startTomorrowCount'; }
      var icoUse = recent.querySelector('.start-choice-icon use');
      if (icoUse) icoUse.setAttribute('href', '#i-calendar');
      recent.id = recent.id || 'startTomorrowBtn';
    }
    var tomorrow = root.querySelector('[data-start-mode="tomorrow"]');
    if (tomorrow && !tomorrow.querySelector('#startTomorrowCount')) {
      var t = tomorrow.querySelector('.start-choice-tag, em, .start-choice-count');
      if (t) t.id = 'startTomorrowCount';
    }
  }
  function syncTomorrowButton() {
    var root = $('#startModeModalRoot');
    if (!root) return;
    var btn = root.querySelector('[data-start-mode="tomorrow"]');
    if (!btn) return;
    var n = getTomorrowUnits().length;
    var count = btn.querySelector('#startTomorrowCount') || btn.querySelector('.start-choice-tag, em, .start-choice-count');
    if (count) count.textContent = n + ' 个';
    btn.disabled = n === 0;
    btn.setAttribute('aria-disabled', n === 0 ? 'true' : 'false');
  }
  var __origToggleStartModeMenu = toggleStartModeMenu;
  toggleStartModeMenu = function () {
    var ret = __origToggleStartModeMenu.apply(this, arguments);
    try { syncTomorrowButton(); } catch (e) {}
    return ret;
  };
  document.addEventListener('click', function (e) {
    var root = $('#startModeModalRoot');
    if (!root || !e.target || !root.contains(e.target)) return;
    var btn = e.target.closest ? e.target.closest('[data-start-mode="tomorrow"]') : null;
    if (!btn) return;
    e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    if (btn.disabled) { toast('明天没有到期的知识点', 'info', 1800); return; }
    var units = getTomorrowUnits();
    var ids = units.map(function (u) { return u.id; });
    try { hideStartModeMenu(); } catch (err) {}
    if (!ids.length) { toast('明天没有到期的知识点', 'info', 1800); return; }
    try { startReviewSession({ unitIds: ids, label: '提前复习' }); } catch (err) { toast('暂时无法开始提前复习', 'error'); }
  }, true);
  var __origRenderReviewLanding = renderReviewLanding;
  renderReviewLanding = function () {
    var ret = __origRenderReviewLanding.apply(this, arguments);
    try {
      var sub = $('#reviewStage .hero-sub');
      if (sub) {
        sub.textContent = String(sub.textContent || '')
          .replace(/不显示序号/g, '显示唯一编号')
          .replace(/会显示知识点标题，但不显示序号/g, '会显示标题与唯一编号，不显示排序序号');
      }
      $$('#reviewStage .landing-note, #reviewStage .hero-note').forEach(function (el) {
        if (el.innerHTML.indexOf('不显示序号') !== -1) el.innerHTML = el.innerHTML.replace(/不显示序号/g, '不显示排序序号，只显示唯一编号');
      });
      syncOrbVisibility();
    } catch (e) {}
    return ret;
  };

  /* ======================================================================
     7. 备忘待办：时间提醒（本地存储独立键，不碰 hook148 的 memo 数据）
     ====================================================================== */
  function readReminders() {
    try {
      var raw = localStorage.getItem(REMIND_KEY);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }
  function writeReminders(map) {
    try { localStorage.setItem(REMIND_KEY, JSON.stringify(map || {})); } catch (e) {}
  }
  function readMemoSafe() {
    try {
      if (window.__v148MemoApi154) {
        var mm = window.__v148MemoApi154.get();
        if (mm && typeof mm === 'object') return mm;
      }
      var raw = localStorage.getItem('yibei_v2_memo_v1');
      var obj = raw ? JSON.parse(raw) : null;
      return obj && typeof obj === 'object' ? obj : { todos: [] };
    } catch (e) { return { todos: [] }; }
  }
  function fmtRemind(ts) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var date = (d.getMonth() + 1) + '/' + d.getDate();
    var hm = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (d.getFullYear() !== now.getFullYear()) date = d.getFullYear() + '/' + date;
    return date + ' ' + hm;
  }
  var TZ_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.2"/><path d="M12 7.5v4.8l3 1.8"/></svg>';
  var todoObs = null;
  var lastTodoRemindSig = null;
  function decorateTodoList() {
    var list = $('#v2TodoList');
    if (!list) return;
    var reminders = readReminders();
    var memo = readMemoSafe();
    var todoMap = {};
    (memo.todos || []).forEach(function (t) { todoMap[t.id] = t; });
    $$('.v2-todo[data-v2-todo-id]', list).forEach(function (li) {
      var id = li.getAttribute('data-v2-todo-id');
      if (!id) return;
      var ts = Number(reminders[id]) || 0;
      var todo = todoMap[id];
      var done = li.classList.contains('is-done') || (todo && todo.done);
      var delBtn = li.querySelector('.v2-row-del');
      var btn = li.querySelector('.v149-todo-remind-btn');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'v149-todo-remind-btn';
        btn.setAttribute('data-v149-todo-remind', id);
        btn.innerHTML = TZ_ICON;
        if (delBtn && delBtn.parentNode === li) li.insertBefore(btn, delBtn);
        else li.appendChild(btn);
      }
      btn.classList.toggle('has-reminder', !!ts);
      btn.setAttribute('aria-label', ts ? ('修改待办提醒，当前 ' + fmtRemind(ts)) : '为这条待办设置提醒时间');
      btn.title = ts ? ('提醒：' + fmtRemind(ts)) : '设置提醒时间';
      var tag = li.querySelector('.v149-todo-remind-tag');
      if (ts) {
        if (!tag) {
          tag = document.createElement('span');
          tag.className = 'v149-todo-remind-tag';
          var txt = li.querySelector('.v2-todo-text');
          if (txt && txt.parentNode === li) txt.insertAdjacentElement('afterend', tag);
          else if (btn.parentNode === li) li.insertBefore(tag, btn);
          else li.appendChild(tag);
        }
        tag.textContent = fmtRemind(ts);
        tag.classList.toggle('is-overdue', !done && ts <= Date.now());
        tag.title = '提醒时间：' + new Date(ts).toLocaleString('zh-CN');
      } else if (tag) {
        tag.remove();
      }
    });
    /* 待办的完成 / 恢复 / 删除会改变生效提醒集合：签名变化时自动重排系统通知 */
    var sig = Object.keys(reminders).filter(function (id) {
      var t = todoMap[id];
      return t && !t.done && Number(reminders[id]) > 0;
    }).sort().map(function (id) { return id + ':' + reminders[id]; }).join('|');
    if (lastTodoRemindSig === null) lastTodoRemindSig = sig;
    else if (sig !== lastTodoRemindSig) {
      lastTodoRemindSig = sig;
      setTimeout(function () { lastTodoRemindSig = sig; rescheduleTodoNotifications(); }, 40);
    }
  }
  function observeTodoList() {
    var list = $('#v2TodoList');
    if (!list) return;
    if (todoObs) todoObs.disconnect();
    var scheduled = false;
    todoObs = new MutationObserver(function () {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(function () { scheduled = false; decorateTodoList(); });
    });
    todoObs.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    decorateTodoList();
  }

  /* 待办提醒弹层 */
  var remindEditId = null;
  function buildTodoRemindSheet() {
    if ($('#v149TodoRemindMask')) return;
    var mask = document.createElement('div');
    mask.className = 'v149-mask';
    mask.id = 'v149TodoRemindMask';
    mask.hidden = true;
    mask.innerHTML =
      '<div class="v149-sheet" role="dialog" aria-modal="true" aria-labelledby="v149TodoRemindTitle">' +
        '<div class="v149-sheet-grip"></div>' +
        '<p class="v149-sheet-kicker">TODO REMINDER</p>' +
        '<h3 class="v149-sheet-title" id="v149TodoRemindTitle">设置待办提醒</h3>' +
        '<p class="v149-todo-remind-text" id="v149TodoRemindText"></p>' +
        '<div class="v149-field-row">' +
          '<div class="v149-field"><label for="v149TodoDate">日期</label><input type="date" id="v149TodoDate"></div>' +
          '<div class="v149-field"><label for="v149TodoTime">时间</label><input type="time" id="v149TodoTime" step="60"></div>' +
        '</div>' +
        '<div class="v149-quick-row">' +
          '<button type="button" class="v149-quick" data-v149-quick="evening">今晚 20:00</button>' +
          '<button type="button" class="v149-quick" data-v149-quick="morning">明早 09:00</button>' +
          '<button type="button" class="v149-quick" data-v149-quick="hour">1 小时后</button>' +
          '<button type="button" class="v149-quick" data-v149-quick="clear">清除提醒</button>' +
        '</div>' +
        '<p class="v149-remind-hint" id="v149TodoRemindHint">到点后：网页版保持页面打开会用应用内提示/浏览器通知；iPhone IPA 由系统本地通知提醒（需允许通知权限）。</p>' +
        '<div class="v149-sheet-actions">' +
          '<button type="button" class="v149-btn" id="v149TodoRemindCancel">取消</button>' +
          '<button type="button" class="v149-btn is-primary" id="v149TodoRemindSave">保存提醒</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mask);
    function close() {
      remindEditId = null;
      mask.classList.remove('is-open');
      setTimeout(function () { if (!mask.classList.contains('is-open')) mask.hidden = true; }, 230);
    }
    window.__v149CloseTodoRemind = close;
    $('#v149TodoRemindCancel').addEventListener('click', close);
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    $$('[data-v149-quick]', mask).forEach(function (b) {
      b.addEventListener('click', function () {
        var mode = b.getAttribute('data-v149-quick');
        var d = new Date();
        if (mode === 'evening') {
          d.setHours(20, 0, 0, 0);
          if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
        } else if (mode === 'morning') {
          d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0);
        } else if (mode === 'hour') {
          d = new Date(Date.now() + 3600000); d.setSeconds(0, 0);
        } else if (mode === 'clear') {
          if (remindEditId) {
            var map = readReminders();
            delete map[remindEditId];
            writeReminders(map);
            close();
            decorateTodoList();
            rescheduleTodoNotifications();
            toast('已清除这条待办的提醒', 'info', 1800);
          }
          return;
        }
        $('#v149TodoDate').value = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
        $('#v149TodoTime').value = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      });
    });
    $('#v149TodoRemindSave').addEventListener('click', function () {
      if (!remindEditId) return;
      var dv = $('#v149TodoDate').value, tv = $('#v149TodoTime').value;
      if (!dv || !tv) { toast('请选择日期和时间', 'info'); return; }
      var dt = new Date(dv + 'T' + tv + ':00');
      if (isNaN(dt.getTime())) { toast('提醒时间格式不正确', 'error'); return; }
      if (dt.getTime() <= Date.now()) { toast('提醒时间需要晚于现在', 'info', 2000); return; }
      var map = readReminders();
      map[remindEditId] = dt.getTime();
      writeReminders(map);
      try {
        if (!window.webkit || !window.webkit.messageHandlers || !window.webkit.messageHandlers.yibeiTodoNotify) {
          if ('Notification' in window && Notification.permission === 'default') {
            try { Notification.requestPermission(); } catch (e) {}
          }
        }
      } catch (e) {}
      close();
      decorateTodoList();
      rescheduleTodoNotifications();
      toast('提醒已设在 ' + fmtRemind(dt.getTime()), 'success', 2400);
    });
  }
  function openTodoRemindSheet(todoId) {
    buildTodoRemindSheet();
    var memo = readMemoSafe();
    var todo = (memo.todos || []).find(function (t) { return t.id === todoId; });
    if (!todo) { toast('这条待办已不存在', 'info'); return; }
    remindEditId = todoId;
    var ts = Number(readReminders()[todoId]) || 0;
    var d = ts ? new Date(ts) : new Date(Date.now() + 3600000);
    d.setSeconds(0, 0);
    if (!ts) d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
    $('#v149TodoRemindText').textContent = todo.text || '';
    $('#v149TodoDate').value = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    $('#v149TodoTime').value = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    var mask = $('#v149TodoRemindMask');
    mask.hidden = false;
    requestAnimationFrame(function () { mask.classList.add('is-open'); });
  }
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-v149-todo-remind]') : null;
    if (!btn) return;
    e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    openTodoRemindSheet(btn.getAttribute('data-v149-todo-remind'));
  }, true);

  /* 待办提醒调度：iOS 原生桥一次性通知；网页版定时器 + 页面内/浏览器通知 */
  var todoTimers = {};
  var todoFired = Object.create(null);
  function clearTodoTimers() {
    Object.keys(todoTimers).forEach(function (k) { clearTimeout(todoTimers[k]); delete todoTimers[k]; });
  }
  function activeTodoReminders() {
    var reminders = readReminders();
    var memo = readMemoSafe();
    var now = Date.now();
    var items = [];
    (memo.todos || []).forEach(function (t) {
      if (!t || t.done) return;
      var ts = Number(reminders[t.id]) || 0;
      if (!ts || ts <= now) return;
      items.push({ id: t.id, text: String(t.text || '待办提醒').slice(0, 80), at: ts });
    });
    items.sort(function (a, b) { return a.at - b.at; });
    return items;
  }
  function dueTodoItems() {
    var reminders = readReminders();
    var memo = readMemoSafe();
    var now = Date.now();
    var items = [];
    (memo.todos || []).forEach(function (t) {
      if (!t || t.done) return;
      var ts = Number(reminders[t.id]) || 0;
      if (!ts || ts > now) return;
      items.push({ id: t.id, text: String(t.text || '待办事项已到期').slice(0, 80), at: ts });
    });
    /* 最早到期的排第一；原生灵动岛显示第一条，全部完成才关闭 */
    items.sort(function (a, b) { return a.at - b.at; });
    return items;
  }
  function sendNativeTodoNotify(items, due, liveOnly) {
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiTodoNotify) {
        window.webkit.messageHandlers.yibeiTodoNotify.postMessage({ items: items, due: due || [], liveOnly: !!liveOnly });
        return true;
      }
    } catch (e) {}
    return false;
  }
  function rescheduleTodoNotifications() {
    var items = activeTodoReminders();
    var due = dueTodoItems();
    /* 清理已删除/已完成待办的陈旧提醒 */
    var reminders = readReminders();
    var memo = readMemoSafe();
    var ids = {};
    (memo.todos || []).forEach(function (t) { ids[t.id] = true; });
    var dirty = false;
    Object.keys(reminders).forEach(function (id) {
      if (!ids[id]) { delete reminders[id]; dirty = true; }
    });
    if (dirty) writeReminders(reminders);
    sendNativeTodoNotify(items, due, false);
    clearTodoTimers();
    var nativeTodoBridge = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiTodoNotify);
    items.forEach(function (it) {
      if (todoFired[it.id] === it.at) return;
      var delay = it.at - Date.now();
      if (delay <= 0 || delay > 2147480000) return;
      todoTimers[it.id] = setTimeout(function () {
        todoFired[it.id] = it.at;
        if (nativeTodoBridge) {
          /* 只把“刚到期的待办”同步给原生灵动岛，不重排本地通知，避免取消同刻即将触发的系统通知 */
          sendNativeTodoNotify(activeTodoReminders(), dueTodoItems(), true);
          try { decorateTodoList(); } catch (e) {}
          return;
        }
        decorateTodoList();
        var msg = '待办提醒：' + it.text;
        toast(msg, 'info', 8000);
        try {
          if ('Notification' in window && Notification.permission === 'granted') {
            var n = new Notification('医背 · 待办提醒', { body: it.text, tag: 'yibei-todo-' + it.id });
            n.onclick = function () { try { window.focus(); switchView('memo'); } catch (e) {} n.close(); };
          }
        } catch (e) {}
      }, delay);
    });
  }
  window.__v149RescheduleTodo = rescheduleTodoNotifications;
  window.__v154SyncLive154 = function () { try { sendNativeTodoNotify(activeTodoReminders(), dueTodoItems(), true); } catch (e) {} };
  window.__v149ImgTools154 = { makeFlip: makeImageFlip, unflip: restoreImageFromFlip, closeBar: closeImgBar, closeChipPop: closeImgChipPop };
  /* 1.54：为「到点前 5 分钟」边界也设置前台唤醒计时器（原生端同样按 at-5min 过滤） */
  try {
    window.__v154LiveTimers = [];
    var __baseResched154 = rescheduleTodoNotifications;
    rescheduleTodoNotifications = function () {
      __baseResched154.apply(this, arguments);
      try {
        (window.__v154LiveTimers || []).forEach(function (t) { clearTimeout(t); });
        window.__v154LiveTimers = [];
        var itemsNow = activeTodoReminders();
        var nowTs = Date.now();
        itemsNow.forEach(function (it) {
          var fireAt = it.at - 5 * 60 * 1000;
          if (fireAt <= nowTs || fireAt - nowTs > 2147480000) return;
          var tid = setTimeout(function () {
            try { sendNativeTodoNotify(activeTodoReminders(), dueTodoItems(), true); } catch (e) {}
          }, Math.max(50, fireAt - nowTs + 300));
          window.__v154LiveTimers.push(tid);
        });
      } catch (e) {}
    };
  } catch (e) {}

  /* ======================================================================
     8. 复习提醒通知：未来 14 天一次性排期 + 权限状态回传 / 去系统设置
     ====================================================================== */
  window.__yb149NotifyStatus = null;
  window.__v149LastNotifyPayload = null;
  function buildNotifySchedule() {
    var today = todayKey();
    var days = [];
    var dueList = [];
    var total = 0;
    try {
      var all = reviewableUnits().filter(function (u) { return u && unitReviewItemCount(u) > 0; });
      total = all.length;
      dueList = all.filter(function (u) { return u.nextReview; });
    } catch (e) {}
    if (total <= 0) return days;
    /* 1.51：固定排未来 30 天；当日无到期也保留一条保底提醒（due=0） */
    for (var i = 0; i < 30; i++) {
      var key = addDaysKey(today, i);
      var n = dueList.filter(function (u) { return String(u.nextReview) <= key; }).length;
      days.push({ date: key, due: n });
    }
    return days;
  }
  function notifyTimeParts() {
    try {
      var v = String((state && state.settings && state.settings.notifyTime) || '20:00');
      var m = v.match(/^(\d{1,2}):(\d{2})$/);
      if (m) return { h: Math.max(0, Math.min(23, +m[1])), m: Math.max(0, Math.min(59, +m[2])), text: pad2(+m[1]) + ':' + pad2(+m[2]) };
    } catch (e) {}
    return { h: 20, m: 0, text: '20:00' };
  }
  function notifyEnabledNow() {
    try { return !state || !state.settings || state.settings.notifyEnabled !== false; } catch (e) { return true; }
  }
  function updateNotifyUI() {
    var el = $('#m145NotifyStatus');
    if (!el) return;
    var n = window.__yb149NotifyStatus;
    var payload = window.__v149LastNotifyPayload;
    var native = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiNotify);
    var enabled = notifyEnabledNow();
    var text = '';
    var tone = '';
    if (!enabled) {
      text = '复习提醒已关闭。打开开关后，系统会按到期量安排未来 30 天的本地通知。';
    } else if (!native) {
      text = '网页版不会在关闭页面后弹系统通知；iPhone IPA 版可排系统本地通知。';
      tone = 'warn';
    } else if (!n) {
      text = '正在向系统申请通知权限并排期…若未弹出授权提示，请点下方「允许通知」。';
      tone = 'warn';
    } else if (n.status === 'denied') {
      text = '系统通知权限被关闭了。请在 iPhone「设置 → 医背 → 通知」中允许通知，再回来打开提醒开关。';
      tone = 'warn';
    } else if (n.status === 'notDetermined') {
      text = '尚未授权系统通知。点下方「允许通知」完成授权后，才会在应用关闭时提醒。';
      tone = 'warn';
    } else if (n.status === 'authorized') {
      if (n.pending > 0 && payload && payload.nextDate) {
        text = '已排好系统本地通知：最近 ' + payload.nextDate + ' ' + payload.time + '，共 ' + n.pending + ' 天（权限正常）。';
      } else if (n.pending > 0) {
        text = '已排好 ' + n.pending + ' 个系统本地通知（权限正常）。';
      } else if (payload && payload.total > 0) {
        text = '系统通知已授权；当前未来 30 天没有排到期的知识点，有新复习安排时会自动写入。';
      } else {
        text = '系统通知已授权；目前还没有可抽背的知识点，设题并完成后会按到期日提醒。';
      }
    } else {
      text = '通知状态：' + (n.status || '未知') + '（已排 ' + (n.pending || 0) + ' 个）';
    }
    el.textContent = text;
    el.setAttribute('data-tone', tone);
    el.classList.toggle('is-warn', tone === 'warn');
    var actions = $('#v149NotifyActions');
    if (!actions) {
      var box = el.parentElement;
      if (box) {
        actions = document.createElement('div');
        actions.className = 'v149-notify-actions';
        actions.id = 'v149NotifyActions';
        box.appendChild(actions);
      }
    }
    if (actions) {
      var btns = '';
      if (enabled && native) {
        if (n && n.status === 'denied') {
          btns += '<button type="button" class="v149-notify-btn" data-v149-notify="settings">去 iPhone 设置开启</button>';
        } else if (!n || n.status === 'notDetermined') {
          btns += '<button type="button" class="v149-notify-btn" data-v149-notify="allow">允许通知</button>';
        }
        if (n && n.status === 'authorized') {
          btns += '<button type="button" class="v149-notify-btn" data-v149-notify="test">5 秒后测试通知</button>';
          btns += '<button type="button" class="v149-notify-btn" data-v149-notify="refresh">重新排期</button>';
        }
      }
      actions.innerHTML = btns;
      actions.hidden = !btns;
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-v149-notify]') : null;
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var act = b.getAttribute('data-v149-notify');
    if (act === 'settings') {
      try {
        if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiOpenSettings) {
          window.webkit.messageHandlers.yibeiOpenSettings.postMessage({ target: 'notifications' });
        } else toast('请在 iPhone 设置 → 医背 → 通知中开启', 'info', 2600);
      } catch (err) {}
    } else if (act === 'allow' || act === 'refresh') {
      window.__v149ForceRequestAuth = true;
      try { __m145SendSystemNotify(); } catch (err) {}
      setTimeout(function () { window.__v149ForceRequestAuth = false; }, 1200);
    } else if (act === 'test') {
      try {
        if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiNotifyTest) {
          window.webkit.messageHandlers.yibeiNotifyTest.postMessage({ seconds: 5 });
          toast('已安排 5 秒后测试通知，可锁屏或回到桌面查看', 'success', 3200);
        } else {
          toast('当前环境不支持系统测试通知（需 iPhone IPA 版）', 'info', 2600);
        }
      } catch (err) {}
    }
  }, true);
  window.__yb149ApplyNotifyStatus = function (st) {
    try {
      st = st || {};
      window.__yb149NotifyStatus = {
        status: st.status || 'unknown',
        pending: Number(st.pending) || 0,
        time: st.time || notifyTimeParts().text,
        at: Date.now()
      };
      updateNotifyUI();
    } catch (e) {}
  };
  var __origSendSystemNotify = __m145SendSystemNotify;
  __m145SendSystemNotify = function () {
    var tp = notifyTimeParts();
    var enabled = notifyEnabledNow();
    var days = enabled ? buildNotifySchedule() : [];
    var dueToday = 0, total = 0;
    try {
      dueToday = getDueUnits().length;
      total = reviewableUnits().filter(function (u) { return unitReviewItemCount(u) > 0; }).length;
    } catch (e) {}
    var payload = {
      enabled: enabled,
      time: tp.text,
      hour: tp.h,
      minute: tp.m,
      due: dueToday,
      dueToday: dueToday,
      total: total,
      schedule: days,
      nextDate: days.length ? days[0].date : '',
      nextDue: days.length ? days[0].due : 0,
      requestAuth: !!window.__v149ForceRequestAuth
    };
    window.__v149LastNotifyPayload = payload;
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiNotify) {
        window.webkit.messageHandlers.yibeiNotify.postMessage(payload);
      }
    } catch (e) {}
    updateNotifyUI();
    return payload;
  };
  var __origUpdateNotifyStatus = __m147UpdateNotifyStatus;
  __m147UpdateNotifyStatus = function () {
    var ret = __origUpdateNotifyStatus.apply(this, arguments);
    try { updateNotifyUI(); } catch (e) {}
    return ret;
  };
  var __origRenderSettings = renderSettings;
  renderSettings = function () {
    var ret = __origRenderSettings.apply(this, arguments);
    try { updateNotifyUI(); } catch (e) {}
    try { syncOrbVisibility(); } catch (e) {}
    return ret;
  };

  /* ======================================================================
     9. 导航：备忘录经典未选中图标 + 选中 3D 果冻图标
     ====================================================================== */
  var MEMO_JELLY_SVG =
    '<svg class="jelly-svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<ellipse cx="32" cy="55" rx="18" ry="5.2" fill="rgba(24,21,16,.20)"/>' +
      '<rect x="10" y="9" width="44" height="44" rx="15" fill="#8B7BD8" stroke="#181510" stroke-width="3"/>' +
      '<rect x="12.2" y="11.2" width="39.6" height="39.6" rx="12.8" fill="none" stroke="rgba(255,255,255,.42)" stroke-width="1.6"/>' +
      '<path d="M22 20h20a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H22a3 3 0 0 1-3-3V23a3 3 0 0 1 3-3z" fill="#FFF8E8" stroke="#181510" stroke-width="2.2"/>' +
      '<path d="M25 27h14M25 32.5h14M25 38h9" stroke="#6A5ACD" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M42.5 37.5l8.4-8.4 3.4 3.4-8.4 8.4-4.6 1.2z" fill="#FFD45A" stroke="#181510" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M49.2 30.8l3.4 3.4" stroke="#181510" stroke-width="1.7"/>' +
      '<path d="M13.8 18.8l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z" fill="#FFF3C4" stroke="#181510" stroke-width="1.5" stroke-linejoin="round"/>' +
    '</svg>';
  function augmentMemoIcon() {
    var btn = $('.main-nav .nav-btn[data-view="memo"]');
    if (!btn) return;
    var wrap = btn.querySelector('.nav-icon-wrap');
    if (!wrap) return;
    if (!wrap.querySelector('svg.icon')) {
      var icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('class', 'icon');
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = '<use href="#i-pen"></use>';
      wrap.insertBefore(icon, wrap.firstChild);
    }
    if (!wrap.querySelector('.m-jelly-ico[data-jelly="memo"]')) {
      var jelly = document.createElement('span');
      jelly.className = 'm-jelly-ico';
      jelly.setAttribute('data-jelly', 'memo');
      jelly.setAttribute('aria-hidden', 'true');
      jelly.innerHTML = MEMO_JELLY_SVG;
      wrap.appendChild(jelly);
    }
    try {
      var icons = typeof __m144JellyIcons !== 'undefined' ? __m144JellyIcons : null;
      if (icons && !icons.memo) icons.memo = MEMO_JELLY_SVG;
    } catch (e) {}
  }

  /* ======================================================================
     10. 全局日夜切换按钮：从备忘录标题区移到 body，只在五个主界面显示
     ====================================================================== */
  function syncOrbSkin() {
    try {
      var raw = localStorage.getItem('yibei_v147_style');
      var s = raw ? JSON.parse(raw) : {};
      var night = s && s.mode === 'night';
      document.body.dataset.v2Skin = night ? 'night' : 'day';
      var orb = $('#v2SkinOrb');
      if (orb) {
        orb.setAttribute('data-yb-orb-icon', night ? 'sun' : 'moon');
        orb.setAttribute('aria-label', night ? '切换到日间模式' : '切换到夜间模式');
        orb.setAttribute('title', night ? '日间模式' : '夜间模式');
      }
    } catch (e) {}
  }
  function syncOrbVisibility() {
    var orb = $('#v2SkinOrb');
    if (!orb) return;
    var show = true;
    try {
      if (typeof currentView === 'undefined' || ['library', 'review', 'stats', 'profile', 'memo'].indexOf(currentView) === -1) show = false;
      if (show && currentView === 'library') {
        var ws = $('#editorWorkspace');
        if (ws && !ws.hidden) show = false;
      }
      if (show && currentView === 'review' && reviewSession && reviewSession.current) show = false;
      if (show) {
        var openSheet = document.querySelector('.v2-mask.is-open, .modal-root:not([hidden])');
        if (openSheet) show = false;
      }
    } catch (e) {}
    orb.hidden = !show;
  }
  function setupGlobalOrb() {
    var orb = $('#v2SkinOrb');
    if (!orb) return;
    if (orb.parentElement !== document.body) {
      orb.classList.add('v149-global-orb');
      document.body.appendChild(orb);
    } else {
      orb.classList.add('v149-global-orb');
    }
    if (orb.dataset.v149Bound !== '1') {
      orb.dataset.v149Bound = '1';
      orb.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        try {
          if (window.__ybV148Debug && typeof window.__ybV148Debug.toggleMode === 'function') window.__ybV148Debug.toggleMode();
          else {
            var raw = localStorage.getItem('yibei_v147_style');
            var s = raw ? JSON.parse(raw) : {};
            s.mode = s.mode === 'night' ? 'day' : 'night';
            localStorage.setItem('yibei_v147_style', JSON.stringify(s));
            location.reload();
          }
        } catch (err) {}
        setTimeout(function () { syncOrbSkin(); syncOrbVisibility(); }, 30);
        setTimeout(function () { syncOrbSkin(); syncOrbVisibility(); }, 420);
      });
    }
    syncOrbSkin();
    syncOrbVisibility();
    try {
      var mo = new MutationObserver(function () {
        syncOrbSkin();
        syncOrbVisibility();
      });
      mo.observe(document.body, { attributes: true, attributeFilter: ['data-yb-mode', 'class'], subtree: false });
      var main = $('main') || document.body;
      var mo2 = new MutationObserver(function () { syncOrbVisibility(); });
      mo2.observe(main, { attributes: true, attributeFilter: ['hidden', 'class'], subtree: true });
    } catch (e) {}
    document.addEventListener('visibilitychange', function () { syncOrbVisibility(); syncOrbSkin(); });
    window.addEventListener('resize', function () { syncOrbVisibility(); });
  }
  __v154AfterView(function () {
    try { syncOrbVisibility(); } catch (e) {}
  });
  var __origRenderProfile = renderProfile;
  renderProfile = function () {
    var ret = __origRenderProfile.apply(this, arguments);
    try { bumpVersionText(); syncOrbVisibility(); } catch (e) {}
    return ret;
  };

  /* ======================================================================
     11. 启动初始化（boot 之后）
     ====================================================================== */
  function boot149() {
    try { bumpVersionText(); } catch (e) {}
    try {
      var imgBtn = $('#insertImageBtn');
      if (imgBtn) {
        imgBtn.title = '拍照或从相册添加普通图片，点图片可自行设为翻面卡';
        imgBtn.setAttribute('aria-label', '添加图片（拍照或从相册选择，默认不翻面）');
      }
    } catch (e) {}
    try { patchOrderSeal(); } catch (e) {}
    try { patchStartModeModal(); } catch (e) {}
    try { augmentMemoIcon(); } catch (e) {}
    try { ensureImageInputs(); } catch (e) {}
    try { setupGlobalOrb(); } catch (e) {}
    try { observeTodoList(); } catch (e) {}
    try { rescheduleTodoNotifications(); } catch (e) {}
    try { updateNotifyUI(); } catch (e) {}
    /* 稍后再次尝试：hook148 可能在下一拍重建 memo / 导航 */
    setTimeout(function () {
      try { bumpVersionText(); } catch (e) {}
      try { augmentMemoIcon(); } catch (e) {}
      try { observeTodoList(); } catch (e) {}
      try { setupGlobalOrb(); } catch (e) {}
      try { syncOrbSkin(); } catch (e) {}
      try { syncOrbVisibility(); } catch (e) {}
      try { rescheduleTodoNotifications(); } catch (e) {}
      try { if (typeof __m145SendSystemNotify === 'function') __m145SendSystemNotify(); } catch (e) {}
    }, 900);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        try { syncOrbSkin(); syncOrbVisibility(); } catch (e) {}
        try { rescheduleTodoNotifications(); } catch (e) {}
        try { if (typeof __m145SendSystemNotify === 'function') __m145SendSystemNotify(); } catch (e) {}
      }
    });
    window.addEventListener('pageshow', function () {
      try { syncOrbSkin(); } catch (e) {}
      try { rescheduleTodoNotifications(); } catch (e) {}
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot149);
  else setTimeout(boot149, 0);

  /* 调试 / 自动化出口 */
  window.__ybV149 = {
    version: APP_VER,
    indentUnit: INDENT_UNIT,
    maxIndentLevel: MAX_INDENT_LEVEL,
    ensureCodes: ensureStateCodes,
    codeOf: unitCodeOf,
    computeLearningStats: computeLearningStats,
    getTomorrowUnits: getTomorrowUnits,
    decorateTodos: decorateTodoList,
    dueTodos: dueTodoItems,
    rescheduleTodos: rescheduleTodoNotifications,
    makeImageFlip: makeImageFlip,
    restoreImageFromFlip: restoreImageFromFlip,
    syncOrb: syncOrbVisibility,
    toggleHighlight: toggleHighlight,
    applyIndent: applyIndent,
    notifyPayload: function () { return window.__v149LastNotifyPayload; },
    sendNotify: function () { return __m145SendSystemNotify(); },
    applyNotifyStatus: function (st) { return window.__yb149ApplyNotifyStatus(st); }
  };
})();
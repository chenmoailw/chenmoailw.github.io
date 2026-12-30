/* ==========================================================================
   医背 1.52 · 行为补丁（在 hook150.js 之后、boot() 之前注入）
   覆盖：
   1) 知识点编码隐藏，知识库替换为 24 枚主题自适应随机徽章，仅知识库显示
   2) 行首退格整级退回，回车继承已有 hook150 同级逻辑
   3) 正文图片点击放大（双指/双击缩放、拖拽、编辑页可转入翻面）
   4) 未设题知识点数量：知识库导航左上角 + 祖先归纳夹图标角标（递归、排除当前夹）
   6) 挖空跳过标点，只挖中文/英文/数字（标点、空格保留）
   7) 待办未完成数量角标：备忘录导航左上角
   8) 经典/手账备忘录选中果冻图标改成圆章 blob 一体造型
   9) 备忘录返回/删除按钮固定屏幕左上/右上角，不随键盘移动
   11) 极光/静笺/青岚导航专用图标层（形态由 theme151.css 接管）
   12) 字体颜色按钮 A 随当前文字颜色同步；色板/恢复默认/清除格式后同步
   14) 设置页灵动岛 Live Activity 开关 + 原生桥状态回传
   ========================================================================== */
(function () {
  'use strict';
  if (window.__ybV151Booted) return;
  window.__ybV151Booted = true;
  document.body.classList.add('yb151');

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  function editorEl() { return $('#editorContent'); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function isNativeBridge(name) {
    return !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers[name]);
  }

  /* ======================================================================
     1. 知识点徽章：24 枚（6 外形 × 4 配色），固定映射，仅知识库 display
     ====================================================================== */
  var BADGE_PALETTES = [
    { a: '#2aa88a', b: '#0d6657', ink: '#fff9e8', edge: '#0b473e' },
    { a: '#ff9a78', b: '#d44b31', ink: '#fffdf4', edge: '#8c2d1d' },
    { a: '#7f9cf5', b: '#3f55c8', ink: '#fffdf2', edge: '#24306f' },
    { a: '#f2c14e', b: '#b97c16', ink: '#4b3008', edge: '#7d520d' }
  ];
  var BADGE_SHAPES = [
    function () { return 'M16 3.2l9.4 3.6v8.7c0 6.2-4 10.2-9.4 12.8-5.4-2.6-9.4-6.6-9.4-12.8V6.8L16 3.2z'; },
    function () { return 'M16 2.9a13.1 13.1 0 1 1 0 26.2 13.1 13.1 0 0 1 0-26.2z'; },
    function () { return 'M16 2.8l11.4 6.6v13.2L16 29.2 4.6 22.6V9.4L16 2.8z'; },
    function () { return 'M8.8 4.2h14.4c2.5 0 4.5 2 4.5 4.5v14.6c0 2.5-2 4.5-4.5 4.5H8.8c-2.5 0-4.5-2-4.5-4.5V8.7c0-2.5 2-4.5 4.5-4.5z'; },
    function () { return 'M16 2.7l12.8 13.3L16 29.3 3.2 16 16 2.7z'; },
    function () { return 'M16 2.8c4.9 2.4 9.4 3.4 12.2 3.4.6 8.3-1.6 15.4-12.2 23-10.6-7.6-12.8-14.7-12.2-23C6.6 6.2 11.1 5.2 16 2.8z'; }
  ];
  var BADGE_GLYPHS = [
    '<path d="M9.6 12.4c2.2-.6 4.2-.3 6.4 1.2 2.2-1.5 4.2-1.8 6.4-1.2v8.5c-2.2-.5-4.2-.2-6.4 1.3-2.2-1.5-4.2-1.8-6.4-1.3v-8.5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M16 13.6v8.6" stroke="currentColor" stroke-width="1.7"/>',
    '<path d="M16 9.2l1.9 3.9 4.3.6-3.1 3 .8 4.3-3.9-2.1-3.9 2.1.8-4.3-3.1-3 4.3-.6z" fill="currentColor"/>',
    '<circle cx="16" cy="16" r="4.6" fill="none" stroke="currentColor" stroke-width="2.1"/><circle cx="16" cy="16" r="1.7" fill="currentColor"/>',
    '<path d="M11 16.2l3.3 3.3 6.6-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    '<path d="M12 18.6c1.2-4.6 5.5-6.7 8.4-6.2.6 3.2-.8 6.4-3.6 7.8-1.8.9-3.5.2-4.8-1.6z" fill="currentColor"/><path d="M13.5 19.6c1.2-2.2 2.8-3.8 5.1-4.7" stroke="var(--v151-badge-ink)" stroke-width="1.3" fill="none" stroke-linecap="round"/>',
    '<path d="M16 9.8v12.4M9.8 16h12.4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'
  ];
  function hashStr(s) {
    var h = 2166136261;
    s = String(s || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function badgeIndexFor(u) {
    var key = String((u && (u.code || u.id)) || 'unit');
    var h = hashStr(key);
    /* 确保相邻知识点更易错开外形 */
    var shape = h % 6;
    var pal = Math.floor(h / 7) % 4;
    return { idx: shape * 4 + pal, shape: shape, pal: pal };
  }
  function badgeSvgFor(u) {
    var b = badgeIndexFor(u);
    var pal = BADGE_PALETTES[b.pal];
    var uid = 'v151bg' + (u && u.code ? String(u.code).replace(/[^A-Za-z0-9]/g, '') : hashStr(u && u.id).toString(36)) + b.pal;
    var shapePath = BADGE_SHAPES[b.shape]();
    var glyph = BADGE_GLYPHS[b.shape % BADGE_GLYPHS.length];
    return '<svg class="v151-badge-svg" viewBox="0 0 32 32" aria-hidden="true" style="--v151-badge-ink:' + pal.ink + '">' +
      '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + pal.a + '"/><stop offset="1" stop-color="' + pal.b + '"/></linearGradient></defs>' +
      '<path d="' + shapePath + '" fill="url(#' + uid + ')" stroke="' + pal.edge + '" stroke-width="1.7" stroke-linejoin="round"/>' +
      '<path d="M9.4 8.2c2.5-1.9 5.4-2.7 8.4-2.4" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5" stroke-linecap="round"/>' +
      '<g style="color:' + pal.ink + '">' + glyph + '</g>' +
      '</svg>';
  }
  function decorateUnitBadges(root) {
    var list = root || $('#unitList');
    if (!list) return;
    $$('.unit-item', list).forEach(function (item) {
      var idx = item.querySelector('.unit-index');
      if (!idx) return;
      var u = null;
      try { u = getUnit(item.getAttribute('data-unit-id') || item.dataset.unitId); } catch (e) {}
      if (!u) return;
      var sig = (u.code || '') + ':' + (u.id || '');
      if (idx.getAttribute('data-v151-badge-sig') === sig && idx.querySelector('.v151-unit-badge')) return;
      var b = badgeIndexFor(u);
      idx.innerHTML = '<span class="v151-unit-badge" data-badge-index="' + b.idx + '" title="知识点徽章" aria-hidden="true">' + badgeSvgFor(u) + '</span>';
      idx.setAttribute('data-v151-badge-sig', sig);
      idx.removeAttribute('title');
      idx.setAttribute('aria-hidden', 'true');
    });
  }

  /* ======================================================================
     4. 未设题递归统计 + 导航/归纳夹角标
     ====================================================================== */
  function liveUnsetOf(u) {
    if (!u) return 0;
    try {
      if (u.id === activeUnitId) {
        var ed = editorEl(); var ws = $('#editorWorkspace');
        if (ed && ws && !ws.hidden) {
          var html = ed.innerHTML || '';
          try {
            if (typeof countBlanksInHtml === 'function' && typeof countFlipsInHtml === 'function') {
              return (countBlanksInHtml(html) === 0 && countFlipsInHtml(html) === 0) ? 1 : 0;
            }
          } catch (e2) {}
        }
      }
      return ((typeof unitBlankCount === 'function' ? unitBlankCount(u) : 0) === 0 &&
              (typeof unitFlipCount === 'function' ? unitFlipCount(u) : 0) === 0) ? 1 : 0;
    } catch (e) { return 0; }
  }
  function computeUnsetMap() {
    var direct = Object.create(null);
    var total = 0;
    var units = (state && state.units) || [];
    units.forEach(function (u) {
      if (!u) return;
      var n = liveUnsetOf(u);
      if (!n) return;
      total += n;
      var fid = u.folderId || '__root';
      direct[fid] = (direct[fid] || 0) + n;
    });
    var folders = (state && state.folders) || [];
    var memo = Object.create(null);
    function rec(id) {
      if (Object.prototype.hasOwnProperty.call(memo, id)) return memo[id];
      memo[id] = 0; /* 防环 */
      var n = direct[id] || 0;
      folders.forEach(function (f) {
        if (f && (f.parentId || null) === id) n += rec(f.id);
      });
      memo[id] = n;
      return n;
    }
    folders.forEach(function (f) { if (f) rec(f.id); });
    return { byFolder: memo, total: total };
  }
  function setBadge(el, n) {
    if (!el) return;
    var txt = n > 99 ? '99+' : String(n);
    if (el.textContent !== txt) el.textContent = txt;
    el.hidden = !(n > 0);
  }
  function decorateUnsetBadges() {
    try {
      var map = computeUnsetMap();
      var nav = $('.main-nav');
      if (nav) {
        var libWrap = nav.querySelector('.nav-btn[data-view="library"] .nav-icon-wrap');
        if (libWrap) {
          var nb = libWrap.querySelector('#navUnsetBadge');
          if (!nb) { nb = document.createElement('span'); nb.id = 'navUnsetBadge'; nb.className = 'v151-nav-badge v151-badge-unset'; nb.setAttribute('aria-label', '未设题知识点数量'); libWrap.appendChild(nb); }
          setBadge(nb, map.total);
        }
      }
      var list = $('#unitList');
      if (list) {
        $$('.folder-row[data-folder-row]', list).forEach(function (row) {
          if (row.classList.contains('folder-current')) return; /* 当前归纳夹卡片不显示 */
          var id = row.getAttribute('data-folder-row');
          var n = map.byFolder[id] || 0;
          var icon = row.querySelector('.folder-row-icon');
          if (!icon) return;
          var b = icon.querySelector('.v151-folder-badge');
          if (!b) {
            b = document.createElement('span');
            b.className = 'v151-folder-badge';
            b.setAttribute('aria-label', '该归纳夹内未设题知识点数量');
            icon.appendChild(b);
          }
          setBadge(b, n);
        });
      }
    } catch (e) { try { console.warn('[yibei151] unset badges', e); } catch (e2) {} }
  }
  var badgeRaf = 0;
  function scheduleBadges() {
    if (badgeRaf) return;
    badgeRaf = window.requestAnimationFrame(function () {
      badgeRaf = 0;
      decorateUnsetBadges();
    });
  }
  var __origRenderSidebar151 = renderSidebar;
  renderSidebar = function () {
    var ret = __origRenderSidebar151.apply(this, arguments);
    try { decorateUnitBadges(); decorateUnsetBadges(); } catch (e) {}
    return ret;
  };
  var __origRenderFolderPanel151 = renderFolderPanel;
  if (typeof renderFolderPanel === 'function') {
    renderFolderPanel = function () {
      var ret = __origRenderFolderPanel151.apply(this, arguments);
      try { decorateUnsetBadges(); } catch (e) {}
      return ret;
    };
  }
  var __origNotifyEditorChange151 = notifyEditorChange;
  notifyEditorChange = function () {
    var ret = __origNotifyEditorChange151.apply(this, arguments);
    scheduleBadges();
    return ret;
  };

  /* ======================================================================
     2. 行首退格：一次退回一整级（2 个全角空格）
     ====================================================================== */
  function lineOfNode(node) {
    var ed = editorEl();
    if (!ed || !node) return null;
    var el = node.nodeType === 1 ? node : node.parentElement;
    while (el && el !== ed && el.parentElement !== ed) el = el.parentElement;
    if (!el || el === ed) return null;
    if (!/^(DIV|P|LI|H1|H2|H3|H4|BLOCKQUOTE)$/.test(el.tagName) || el.tagName === 'LI') return null;
    if (el.hasAttribute('data-ed-title') || el.classList.contains('m-ed-title')) return null;
    return el;
  }
  function leadTextNode(line) {
    if (!line) return null;
    var first = line.firstChild;
    if (first && first.nodeType === 3) return first;
    return null;
  }
  var lastBackspaceHandled = 0;
  function tryOutdentAtLineStart() {
    var now = Date.now();
    if (now - lastBackspaceHandled < 35) return true; /* 防止 keydown + beforeinput 双触发 */
    var api = window.__yb149Indent;
    if (!api) return false;
    var ed = editorEl();
    if (!ed) return false;
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return false;
    var r = sel.getRangeAt(0);
    if (!r.collapsed || !ed.contains(r.startContainer)) return false;
    var line = lineOfNode(r.startContainer);
    if (!line) return false;
    var lv = api.getLevel(line);
    if (lv <= 0) return false;
    var tn = leadTextNode(line);
    if (!tn) return false;
    var unit = api.unit || '\u3000\u3000';
    var prefixLen = lv * unit.length;
    if (r.startContainer !== tn) return false;
    if (r.startOffset !== prefixLen && r.startOffset !== prefixLen - 1) return false;
    var res = api.setLevel(line, lv - 1);
    if (!res || !res.changed) return false;
    lastBackspaceHandled = now;
    try {
      var nr = document.createRange();
      var newLen = (lv - 1) * unit.length;
      nr.setStart(tn, Math.min(newLen, (tn.nodeValue || '').length));
      nr.collapse(true);
      sel.removeAllRanges(); sel.addRange(nr);
      try { if (window.__yb141 && window.__yb141.setSavedRange) window.__yb141.setSavedRange(nr); } catch (e) {}
      try { savedRange = nr.cloneRange(); } catch (e2) {}
    } catch (e3) {}
    try { notifyEditorChange(); } catch (e4) {}
    try { updateToolbarState(); } catch (e5) {}
    try { api.sync && api.sync(); } catch (e6) {}
    return true;
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Backspace' || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    var t = e.target;
    var ed = editorEl();
    if (!ed || !t || !(t === ed || ed.contains(t))) return;
    if (tryOutdentAtLineStart()) {
      e.preventDefault();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener('beforeinput', function (e) {
    if (e.inputType !== 'deleteContentBackward') return;
    var t = e.target;
    var ed = editorEl();
    if (!ed || !t || !(t === ed || ed.contains(t))) return;
    if (tryOutdentAtLineStart()) {
      e.preventDefault();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    }
  }, true);

  /* ======================================================================
     3. 图片点击放大层（双指缩放 / 双击 / 拖拽 / 关闭 / 编辑页转翻面）
     ====================================================================== */
  var iv = { el: null, img: null, origin: null, scale: 1, x: 0, y: 0, pointers: new Map(), pinch: null, drag: null, lastTap: 0, lastTapX: 0, lastTapY: 0, lastDblTapAt: 0, backdropTap: false, suppressClick: false };
  function ensureImageViewer() {
    if (iv.el) return iv.el;
    var wrap = document.createElement('div');
    wrap.id = 'v151ImgViewer';
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="v151-iv-backdrop"></div>' +
      '<div class="v151-iv-stage" id="v151IvStage"><img id="v151IvImg" src="" alt="" draggable="false"></div>' +
      '<div class="v151-iv-top"><button type="button" id="v151IvClose" aria-label="关闭图片预览">✕</button></div>' +
      '<div class="v151-iv-bar">' +
        '<span class="v151-iv-hint">双指缩放 · 双击放大/还原</span>' +
        '<button type="button" id="v151IvReset" class="v151-iv-btn" hidden>还原</button>' +
        '<button type="button" id="v151IvFlipBtn" class="v151-iv-btn is-primary" hidden>设为翻面卡</button>' +
      '</div>';
    document.body.appendChild(wrap);
    iv.el = wrap;
    iv.img = $('#v151IvImg', wrap);
    var stage = $('#v151IvStage', wrap);
    function applyTransform(animate) {
      if (!iv.img) return;
      if (animate) {
        iv.img.classList.add('is-animating');
        window.setTimeout(function () { if (iv.img) iv.img.classList.remove('is-animating'); }, 240);
      }
      iv.img.style.transform = 'translate3d(' + iv.x + 'px,' + iv.y + 'px,0) scale(' + iv.scale + ')';
      var reset = $('#v151IvReset', wrap);
      if (reset) reset.hidden = iv.scale <= 1.01;
    }
    function clampPan() {
      var s = iv.scale;
      if (s <= 1.01) { iv.x = 0; iv.y = 0; return; }
      var rect = stage.getBoundingClientRect();
      var maxX = Math.max(0, (rect.width * (s - 1)) / 2);
      var maxY = Math.max(0, (rect.height * (s - 1)) / 2);
      iv.x = Math.max(-maxX, Math.min(maxX, iv.x));
      iv.y = Math.max(-maxY, Math.min(maxY, iv.y));
    }
    function setScale(ns, animate) {
      ns = Math.max(1, Math.min(4, ns));
      if (iv.scale <= 1.01 && ns > 1) { iv.x = 0; iv.y = 0; }
      iv.scale = ns;
      clampPan();
      applyTransform(!!animate);
    }
    function close() {
      if (!iv.el) return;
      iv.el.classList.remove('is-open');
      iv.el.hidden = true;
      document.documentElement.classList.remove('v151-iv-open');
      iv.origin = null; iv.scale = 1; iv.x = 0; iv.y = 0; iv.pointers.clear(); iv.pinch = null; iv.drag = null; iv.backdropTap = false;
      if (iv.img) iv.img.removeAttribute('src');
    }
    function open(originImg, opts) {
      try { if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
      opts = opts || {};
      ensureImageViewer();
      iv.origin = originImg;
      iv.scale = 1; iv.x = 0; iv.y = 0; iv.pointers.clear(); iv.pinch = null; iv.drag = null; iv.backdropTap = false;
      iv.img.src = originImg.currentSrc || originImg.src || '';
      iv.img.alt = originImg.alt || '图片预览';
      iv.img.style.transform = 'translate3d(0,0,0) scale(1)';
      var flipBtn = $('#v151IvFlipBtn', iv.el);
      if (flipBtn) {
        flipBtn.hidden = !opts.editor;
        flipBtn.textContent = originImg.closest('[data-flip]') ? '管理翻面卡' : '设为翻面卡';
      }
      var reset = $('#v151IvReset', iv.el);
      if (reset) reset.hidden = true;
      iv.el.hidden = false;
      iv.el.classList.add('is-open');
      document.documentElement.classList.add('v151-iv-open');
    }
    $('#v151IvClose', wrap).addEventListener('click', close);
    wrap.querySelector('.v151-iv-backdrop').addEventListener('click', close);
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      var dir = e.deltaY < 0 ? 1 : -1;
      setScale(iv.scale + dir * 0.35, false);
    }, { passive: false });
    stage.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      iv.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (iv.pointers.size === 1) {
        iv.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: iv.x, oy: iv.y, moved: false };
        /* 记录按下是否落在空白背景（pointer capture 会把 click 目标改成 stage，不能靠 click.target 判断） */
        iv.backdropTap = (e.target === stage);
      } else if (iv.pointers.size === 2) {
        var pts = Array.from(iv.pointers.values());
        iv.pinch = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), scale: iv.scale };
        iv.drag = null;
      }
    });
    stage.addEventListener('pointermove', function (e) {
      if (!iv.pointers.has(e.pointerId)) return;
      iv.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (iv.pointers.size === 2 && iv.pinch) {
        var pts = Array.from(iv.pointers.values());
        var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (iv.pinch.dist > 2) setScale(iv.pinch.scale * (d / iv.pinch.dist), false);
        return;
      }
      if (iv.drag && iv.drag.id === e.pointerId) {
        var dx = e.clientX - iv.drag.x, dy = e.clientY - iv.drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) iv.drag.moved = true;
        if (iv.scale > 1.01) { iv.x = iv.drag.ox + dx; iv.y = iv.drag.oy + dy; clampPan(); applyTransform(false); }
      }
    });
    function endPointer(e) {
      var wasTap = false;
      var wasBackdrop = iv.backdropTap;
      if (iv.pointers.has(e.pointerId)) {
        var p = iv.pointers.get(e.pointerId);
        if (iv.drag && iv.drag.id === e.pointerId && !iv.drag.moved && e.type === 'pointerup') wasTap = true;
        iv.pointers.delete(e.pointerId);
      }
      if (iv.pointers.size < 2) iv.pinch = null;
      if (iv.pointers.size === 0) { iv.drag = null; iv.backdropTap = false; }
      if (wasTap) {
        /* 单击图片外空白背景：关闭预览；单击图片本身不关闭（便于双击放大） */
        if (wasBackdrop) { iv.lastTap = 0; close(); return; }
        var now = Date.now();
        if (now - iv.lastTap < 330 && Math.hypot(e.clientX - iv.lastTapX, e.clientY - iv.lastTapY) < 28) {
          iv.lastDblTapAt = Date.now();
          setScale(iv.scale > 1.01 ? 1 : 2.2, true);
          iv.lastTap = 0;
        } else {
          iv.lastTap = now; iv.lastTapX = e.clientX; iv.lastTapY = e.clientY;
        }
      }
    }
    stage.addEventListener('pointerup', endPointer);
    stage.addEventListener('pointercancel', endPointer);
    stage.addEventListener('dblclick', function (e) {
      e.preventDefault();
      /* 指针双击已处理时，浏览器随后派发的 dblclick 不重复翻转（否则桌面端会放大后立刻还原） */
      if (Date.now() - iv.lastDblTapAt < 120) return;
      setScale(iv.scale > 1.01 ? 1 : 2.2, true);
    });
    $('#v151IvReset', wrap).addEventListener('click', function () { setScale(1, true); });
    var flipBtn = $('#v151IvFlipBtn', wrap);
    flipBtn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var origin = iv.origin;
      close();
      if (origin && origin.isConnected) {
        iv.suppressClick = true;
        try { origin.click(); } catch (err) {}
        window.setTimeout(function () { iv.suppressClick = false; }, 60);
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && iv.el && !iv.el.hidden) { e.preventDefault(); close(); }
    });
    iv.open = open;
    iv.close = close;
    return wrap;
  }
  function openImageViewer(img, opts) {
    ensureImageViewer();
    if (iv.open) iv.open(img, opts);
  }
  window.addEventListener('click', function (e) {
    if (window.__yb154ImgCapture) return;
    if (iv.suppressClick) { return; }
    var t = e.target;
    if (!t || !t.closest) return;
    var img = t.closest('img');
    if (!img) return;
    if (img.id === 'v151IvImg' || img.closest('#v151ImgViewer')) return;
    if (img.closest('#v2DrawMask')) return;
    var ed = editorEl();
    var inEditor = !!(ed && ed.contains(img));
    var inReviewOrAnswer = !!img.closest('#reviewStage, #flipModalRoot .flip-front-text, #flipDialogAnswer, .v149-rich-answer, #flipModalRoot .flip-board-preview');
    if (!inEditor && !inReviewOrAnswer) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    openImageViewer(img, { editor: inEditor });
  }, true);

  /* ======================================================================
     6. 挖空跳过标点，只挖纯文字（中文/英文/数字），标点空格保留
     ====================================================================== */
  function isWordChar(ch) {
    if (!ch) return false;
    var code = ch.charCodeAt(0);
    if (code >= 48 && code <= 57) return true; /* 0-9 */
    if (code >= 65 && code <= 90) return true; /* A-Z */
    if (code >= 97 && code <= 122) return true; /* a-z */
    if (code >= 0x3400 && code <= 0x9fff) return true; /* CJK */
    if (code >= 0xf900 && code <= 0xfaff) return true;
    if (code >= 0x0370 && code <= 0x03ff) return true; /* 希腊 */
    if (code >= 0x00c0 && code <= 0x024f) return true; /* 拉丁扩展 */
    return false;
  }
  function absTextOffset(editor, container, offset) {
    try {
      var r = document.createRange();
      r.selectNodeContents(editor);
      r.setEnd(container, offset);
      return r.toString().length;
    } catch (e) { return -1; }
  }
  var __origMarkSelectionAsChip151 = markSelectionAsChip;
  markSelectionAsChip = function (kind) {
    kind = kind || 'cloze';
    if (kind !== 'cloze') return __origMarkSelectionAsChip151.apply(this, arguments);
    var editor = editorEl();
    var unit = getUnit(activeUnitId);
    if (!editor || !unit) { toast('请先新建或选择一条知识点', 'info'); return; }
    var range = null;
    try { range = restoreEditorRange(); } catch (e) {}
    if (!range || range.collapsed) {
      toast('先选中要挖空的文字，再点「挖空」', 'info', 2600);
      return;
    }
    var fragment = range.cloneContents();
    if (fragment.querySelector && fragment.querySelector('[data-cloze],[data-flip]')) {
      toast('选区里有已经挖空或翻面的内容，请分开处理', 'error');
      return;
    }
    if (typeof selectionLooksMultiline === 'function' && selectionLooksMultiline(range, fragment)) {
      toast('挖空需要保持在同一行或同一个单元格内', 'error', 3000);
      return;
    }
    var startAbs = absTextOffset(editor, range.startContainer, range.startOffset);
    var endAbs = absTextOffset(editor, range.endContainer, range.endOffset);
    if (startAbs < 0 || endAbs <= startAbs) {
      return __origMarkSelectionAsChip151.apply(this, arguments);
    }
    var walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, null);
    var segs = [];
    var acc = 0, node;
    while ((node = walker.nextNode())) {
      var txt = node.nodeValue || '';
      var len = txt.length;
      var ns = acc, ne = acc + len;
      acc = ne;
      if (ne <= startAbs || ns >= endAbs) continue;
      if (node.parentElement && node.parentElement.closest && node.parentElement.closest('[data-cloze],[data-flip]')) continue;
      var s = Math.max(0, startAbs - ns);
      var e = Math.min(len, endAbs - ns);
      if (e <= s) continue;
      var i = s;
      while (i < e) {
        while (i < e && !isWordChar(txt.charAt(i))) i++;
        var st = i;
        while (i < e && isWordChar(txt.charAt(i))) i++;
        if (i > st) segs.push({ node: node, start: st, end: i, text: txt.slice(st, i) });
      }
    }
    if (!segs.length) {
      toast('选区里没有可挖空的文字（标点、空格不会单独挖空）', 'info', 2600);
      return;
    }
    var totalLen = segs.reduce(function (n, s) { return n + s.text.length; }, 0);
    if (totalLen > 240) {
      toast('一次挖空最多 240 个字符，建议只标重点词', 'error', 2800);
      return;
    }
    var chips = [];
    try {
      for (var k = segs.length - 1; k >= 0; k--) {
        var seg = segs[k];
        var tn = seg.node;
        if (!tn || !tn.isConnected) continue;
        var mid = tn.splitText(seg.start);
        mid.splitText(seg.end - seg.start);
        var chip = document.createElement('span');
        chip.className = 'cloze-chip';
        chip.setAttribute('contenteditable', 'false');
        chip.setAttribute('data-cloze', '');
        chip.setAttribute('data-id', genId('c'));
        chip.setAttribute('data-answer', seg.text);
        renderChipInner(chip, seg.text);
        mid.parentNode.replaceChild(chip, mid);
        chips.unshift(chip);
      }
    } catch (err) {
      toast('这处选区无法设置，请换一段文字试试', 'error');
      return;
    }
    if (!chips.length) {
      toast('这处选区无法设置，请换一段文字试试', 'error');
      return;
    }
    var last = chips[chips.length - 1];
    var after = document.createRange();
    after.setStartAfter(last);
    after.collapse(true);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(after);
    try { savedRange = after.cloneRange(); } catch (e2) {}
    notifyEditorChange();
    try { updateToolbarState(); } catch (e3) {}
    var preview = chips.length === 1 ? ('「' + (segs[0].text.length > 18 ? segs[0].text.slice(0, 18) + '…' : segs[0].text) + '」') : (' ' + chips.length + ' 处文字');
    showToast('已挖空' + preview + (chips.length > 1 || totalLen !== (range.toString().trim().length) ? '（标点已保留）' : ''), 'success', 1900);
    window.setTimeout(function () { try { editor.focus({ preventScroll: true }); } catch (e4) {} }, 0);
  };

  /* 1.51：工具栏 / 待选确认统一走当前 markSelectionAsChip 链（含跳过标点与多段拆分） */
  try {
    if (window.__yb141 && typeof window.__yb141.baseMark === 'function') {
      var __origBaseMark151 = window.__yb141.baseMark;
      window.__yb141.baseMark = function (kind) {
        kind = kind || 'cloze';
        try {
          if (typeof __m144RangeInTitle === 'function' && __m144RangeInTitle(restoreEditorRange())) {
            if (typeof showToast === 'function') showToast('标题行不能设为' + (kind === 'flip' ? '翻面' : '挖空'), 'info', 2400);
            return;
          }
        } catch (e) {}
        try { markSelectionAsChip(kind); }
        catch (e2) { try { __origBaseMark151(kind); } catch (e3) {} }
      };
    }
  } catch (e) {}

  /* ======================================================================
     7 + 8 + 11. 导航：徽章、备忘录果冻重绘、三主题专属图标层
     ====================================================================== */
  var NAV_KEYS = ['library', 'review', 'stats', 'profile', 'memo'];
  var ART_PATHS = {
    folio: {
      library: '<path d="M6 8.8c3.4-.8 6.6-.3 10 1.8 3.4-2.1 6.6-2.6 10-1.8v14.2c-3.4-.7-6.6-.2-10 1.8-3.4-2-6.6-2.5-10-1.8V8.8Z"/><path d="M16 10.6v14.2"/><path d="M10.6 5.4h4.2v5.2l-2.1-1.5-2.1 1.5z" fill="var(--coral)" stroke="none"/>',
      review: '<rect x="7" y="6" width="18" height="20" rx="2.6"/><path d="M11 11h10M11 15h6.5"/><circle cx="20.2" cy="20" r="4.3" fill="var(--coral)" stroke="none"/><path d="M18.1 20.1l1.5 1.6 2.6-3" stroke="#fff" stroke-width="1.7" fill="none"/>',
      stats: '<path d="M8.5 6.5h13a2.5 2.5 0 0 1 2.5 2.5v14a2.5 2.5 0 0 1-2.5 2.5h-13"/><path d="M5.8 9.5c1.3-.8 2.7-.8 4 0v14c-1.3-.8-2.7-.8-4 0v-14Z"/><path d="M12 11.5h8M12 16h5.5M12 20.5h7"/>',
      profile: '<circle cx="16" cy="11.5" r="5"/><path d="M7 26c.8-5 4.2-7.5 9-7.5s8.2 2.5 9 7.5"/><rect x="21.5" y="4" width="5" height="5" rx="1" fill="var(--coral)" stroke="none" transform="rotate(8 24 6.5)"/>',
      memo: '<path d="M19.8 5.8l5.8 5.8-10.7 10.7-6.9 1.2 1.2-6.9z"/><path d="M17.5 8.2l5.8 5.8"/><path d="M5.5 25.5c2.4-1.2 4.8-1.2 7.2 0" stroke="var(--coral)"/>'
    },
    qinglan: {
      library: '<path d="M7.2 15.2c0-2.5 2-4.4 4.5-4.4 1.5-2.9 5.9-3.1 7.6-.6 2.8-.7 5.4 1.2 5.4 4 1.8.3 3 1.8 3 3.7 0 2.1-1.8 3.8-4 3.8H11.2c-2.3 0-4-1.6-4-3.8" fill="rgba(255,255,255,.42)"/><path d="M9.5 23.5c2.2 1.2 4.5 1.2 6.8 0s4.6-1.2 6.8 0"/>',
      review: '<circle cx="16" cy="15" r="8"/><circle cx="16" cy="15" r="3.1" fill="currentColor" stroke="none"/><path d="M5.5 25c2.3 1.3 4.7 1.3 7 0M19.5 25c2.3 1.3 4.7 1.3 7 0"/>',
      stats: '<path d="M9.5 23.5V15M16 23.5V9.5M22.5 23.5v-6.5" stroke-width="3.4"/><path d="M5.6 26.4c2 1 4 1 6 0s4-1 6 0 4 1 6 0" stroke-width="1.6"/>',
      profile: '<circle cx="16" cy="11.2" r="4.7" fill="rgba(255,255,255,.42)"/><path d="M7.6 25.6c1.2-4.8 4.4-7 8.4-7s7.2 2.2 8.4 7Z" fill="rgba(255,255,255,.48)"/><path d="M22.8 6.5c2 .2 3.4 1.3 4 3.1" stroke-width="1.6"/>',
      memo: '<path d="M9 9.6h11a3.2 3.2 0 0 1 0 6.4h-8a3.2 3.2 0 0 0 0 6.4h11"/><path d="M8.2 26c2.2-1 4.4-1 6.6 0" stroke-width="1.6"/>'
    },
    aurora: {
      library: '<path d="M7.2 9c3.1-.8 6-.3 8.8 1.7 2.8-2 5.7-2.5 8.8-1.7v13.8c-3.1-.8-6-.3-8.8 1.7-2.8-2-5.7-2.5-8.8-1.7V9Z"/><ellipse cx="16" cy="16.5" rx="13" ry="4.2" transform="rotate(-24 16 16.5)" stroke-width="1.15"/>',
      review: '<circle cx="16" cy="16" r="7.8"/><circle cx="16" cy="16" r="2.8"/><path d="M16 4.4v3.8M16 23.8v3.8M4.4 16h3.8M23.8 16h3.8" stroke-width="1.5"/><circle cx="16" cy="16" r="1.1" fill="currentColor" stroke="none"/>',
      stats: '<path d="M9 24V16M15 24V9M21 24V13M26.5 24V19" stroke-width="2"/><circle cx="9" cy="16" r="2.1" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="2.1" fill="currentColor" stroke="none"/><circle cx="21" cy="13" r="2.1" fill="currentColor" stroke="none"/><circle cx="26.5" cy="19" r="2.1" fill="currentColor" stroke="none"/>',
      profile: '<circle cx="16" cy="11.2" r="4.1"/><path d="M8.2 25.4c1-4.2 4-6.4 7.8-6.4s6.8 2.2 7.8 6.4"/><ellipse cx="16" cy="12.2" rx="13.2" ry="4" transform="rotate(-18 16 12.2)" stroke-width="1.15"/>',
      memo: '<path d="M20.2 5.8l6 6-10.6 10.6-5.2 1.1 1.1-5.2z"/><path d="M5.2 8.2l4.2 2M4.4 15.2h3.4M17.8 25.8l2-4.2" stroke-width="1.4"/>'
    }
  };
  function artSvg(theme, key) {
    var set = ART_PATHS[theme] || ART_PATHS.folio;
    var body = set[key] || set.library;
    var backup = theme === 'folio'
      ? '<path d="M19.5 7l-9 9 9 9"/>'
      : (theme === 'qinglan' ? '<path d="M20 8l-8 8 8 8" stroke-width="3"/><circle cx="9" cy="16" r="1.6" fill="currentColor" stroke="none"/>'
        : '<path d="M19.5 7l-8.5 9 8.5 9"/><circle cx="9" cy="16" r="1.8" fill="currentColor" stroke="none"/>');
    return '<span class="m151-nav-art" data-art="' + key + '" aria-hidden="true">' +
      '<svg class="m151-art-svg m151-art-main" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>' +
      '<svg class="m151-art-svg m151-art-back" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' + backup + '</svg>' +
      '</span>';
  }
  function currentThemeKey() {
    try {
      var b = document.body;
      if (b.dataset.ybPalette === 'qinglan') return 'qinglan';
      if (b.dataset.ybTheme === 'aurora') return 'aurora';
      if (b.dataset.ybTheme === 'folio') return 'folio';
    } catch (e) {}
    return '';
  }
  function augmentNavArt() {
    var nav = $('.main-nav');
    if (!nav) return;
    NAV_KEYS.forEach(function (key) {
      var btn = nav.querySelector('.nav-btn[data-view="' + key + '"]');
      if (!btn) return;
      var wrap = btn.querySelector('.nav-icon-wrap');
      if (!wrap) return;
      var cur = wrap.querySelector('.m151-nav-art');
      var theme = currentThemeKey() || 'folio';
      if (!cur) {
        wrap.insertAdjacentHTML('beforeend', artSvg(theme, key));
      } else if (cur.parentElement && cur.getAttribute('data-theme') !== theme) {
        /* 三个主题的路径略有差异；按当前主题刷新内容（只更新非隐藏主题） */
        if (theme === 'folio' || theme === 'qinglan' || theme === 'aurora') {
          cur.outerHTML = artSvg(theme, key);
        }
      }
      var art = wrap.querySelector('.m151-nav-art');
      if (art && (theme === 'folio' || theme === 'qinglan' || theme === 'aurora')) art.setAttribute('data-theme', theme);
    });
  }
  var MEMO_JELLY_BLOB_V151 =
    '<svg class="jelly-svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="jmemBody151" cx="32%" cy="22%" r="82%">' +
          '<stop offset="0" stop-color="#B7A8FF"/><stop offset=".36" stop-color="#7C6AD8"/>' +
          '<stop offset=".72" stop-color="#4E3EA8"/><stop offset="1" stop-color="#2B206C"/>' +
        '</radialGradient>' +
        '<linearGradient id="jmemPage151" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#FFFEF7"/><stop offset=".58" stop-color="#FFF0C2"/><stop offset="1" stop-color="#E4BE70"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<ellipse cx="32" cy="57.2" rx="21" ry="4.1" fill="#181510" opacity=".26"/>' +
      '<path d="M32 4.6 C47 4.6 59.6 15.2 59.6 30.4 C59.6 46.8 49 59.3 32.4 59.3 C15.8 59.3 4.5 49 4.5 32.2 C4.5 15.8 16.2 4.6 32 4.6Z" fill="url(#jmemBody151)" stroke="#181510" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M11.8 22.6 C14.8 13.4 22 8.4 30.8 8.2 C23.4 10.8 17.8 16.4 15.3 24.4 C14.4 27.4 10.8 25.8 11.8 22.6Z" fill="#fff" opacity=".52"/>' +
      '<ellipse cx="15.2" cy="30.8" rx="2" ry="3.4" fill="#fff" opacity=".32" transform="rotate(24 15.2 30.8)"/>' +
      '<path d="M16.4 49.2 C23.2 54.6 41.8 54.8 48.4 48.8" fill="none" stroke="#E8DEFF" stroke-width="1.8" stroke-linecap="round" opacity=".24"/>' +
      '<ellipse cx="32" cy="46.6" rx="17.5" ry="3.2" fill="#21174F" opacity=".42"/>' +
      '<path d="M18.4 17.8h21.6a4 4 0 0 1 4 4v17.4a4 4 0 0 1-4 4H18.4a4 4 0 0 1-4-4V21.8a4 4 0 0 1 4-4Z" fill="url(#jmemPage151)" stroke="#181510" stroke-width="2.3" stroke-linejoin="round"/>' +
      '<path d="M20.4 24.4h15.8M20.4 30h15.8M20.4 35.6h10.2" fill="none" stroke="#4E3EA8" stroke-width="2.1" stroke-linecap="round" opacity=".8"/>' +
      '<path d="M40.8 37.2l8.7-8.7 3.6 3.6-8.7 8.7-4.9 1.3z" fill="#FFD45A" stroke="#181510" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M47.8 30.2l3.6 3.6" stroke="#181510" stroke-width="1.6"/>' +
      '<path d="M48.8 12.4l1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z" fill="#FFF3C4" stroke="#181510" stroke-width="1.35" stroke-linejoin="round"/>' +
    '</svg>';
  function patchMemoJelly() {
    var jelly = $('.main-nav .nav-btn[data-view="memo"] .m-jelly-ico[data-jelly="memo"]');
    if (jelly && jelly.getAttribute('data-v151') !== '1') {
      jelly.innerHTML = MEMO_JELLY_BLOB_V151;
      jelly.setAttribute('data-v151', '1');
    }
    try {
      var icons = typeof __m144JellyIcons !== 'undefined' ? __m144JellyIcons : null;
      if (icons) icons.memo = MEMO_JELLY_BLOB_V151;
    } catch (e) {}
  }
  function memoPendingCount() {
    try {
      if (window.__v148MemoApi154) {
        var mm = window.__v148MemoApi154.get();
        return ((mm && mm.todos) || []).filter(function (t) { return t && !t.done; }).length;
      }
      var raw = localStorage.getItem('yibei_v2_memo_v1');
      if (!raw) return 0;
      var m = JSON.parse(raw);
      return ((m && m.todos) || []).filter(function (t) { return t && !t.done; }).length;
    } catch (e) { return 0; }
  }
  function syncMemoNavBadge() {
    var nav = $('.main-nav');
    if (!nav) return;
    var wrap = nav.querySelector('.nav-btn[data-view="memo"] .nav-icon-wrap');
    if (!wrap) return;
    var b = wrap.querySelector('#navMemoBadge');
    if (!b) {
      b = document.createElement('span');
      b.id = 'navMemoBadge';
      b.className = 'v151-nav-badge v151-badge-memo';
      b.setAttribute('aria-label', '未完成待办数量');
      wrap.appendChild(b);
    }
    setBadge(b, memoPendingCount());
  }
  function ensureNavExtras() {
    augmentNavArt();
    patchMemoJelly();
    syncMemoNavBadge();
    decorateUnsetBadges();
  }
  document.addEventListener('DOMContentLoaded', ensureNavExtras);
  window.addEventListener('load', ensureNavExtras);
  try {
    var navMo = new MutationObserver(function () {
      ensureNavExtras();
    });
    var navRoot = $('.main-nav');
    if (navRoot) navMo.observe(navRoot, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-yb-theme', 'data-yb-palette'] });
    var bodyMo = new MutationObserver(function () {
      try { augmentNavArt(); } catch (e) {}
      try { syncOrbColorBtn151(); } catch (e2) {}
    });
    bodyMo.observe(document.body, { attributes: true, attributeFilter: ['data-yb-theme', 'data-yb-palette', 'data-yb-mode'] });
  } catch (e) {}
  try {
    var memoViewMo = new MutationObserver(function () {
      if (memoViewMo._t) return;
      memoViewMo._t = window.setTimeout(function () { memoViewMo._t = 0; syncMemoNavBadge(); }, 60);
    });
    var mv = $('#view-memo');
    if (mv) memoViewMo.observe(mv, { childList: true, subtree: true });
  } catch (e) {}
  window.addEventListener('yb-memo-changed-154', function () { try { syncMemoNavBadge(); } catch (e) {} });
  window.addEventListener('storage', function (e) {
    if (e && e.key === 'yibei_v2_memo_v1') syncMemoNavBadge();
  });

  /* ======================================================================
     9. 备忘录返回/删除按钮固定到屏幕左上/右上角（代理按钮，不随键盘移动）
     ====================================================================== */
  var noteFloat = null;
  function ensureNoteFloat() {
    if (noteFloat) return noteFloat;
    var mask = $('#v2NoteMask');
    if (!mask) return null;
    var srcClose = mask.querySelector('[data-v2-note-close]');
    var srcDel = mask.querySelector('[data-v2-note-delete]');
    if (!srcClose || !srcDel) return null;
    var bar = document.createElement('div');
    bar.id = 'v151NoteFloat';
    bar.className = 'v151-note-float';
    bar.hidden = true;
    bar.innerHTML =
      '<button type="button" class="v2-round-btn v151-note-close" id="v151NoteClose" aria-label="收起备忘"></button>' +
      '<span class="v151-note-date" id="v151NoteDate"></span>' +
      '<button type="button" class="v2-round-btn v2-round-danger v151-note-del" id="v151NoteDel" aria-label="删除这条备忘"></button>';
    document.body.appendChild(bar);
    $('#v151NoteClose', bar).innerHTML = srcClose.innerHTML || '‹';
    $('#v151NoteDel', bar).innerHTML = srcDel.innerHTML || '🗑';
    $('#v151NoteClose', bar).addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      try { srcClose.click(); } catch (err) {}
    });
    $('#v151NoteDel', bar).addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      try { srcDel.click(); } catch (err) {}
    });
    noteFloat = bar;
    function sync() {
      var mk = $('#v2NoteMask');
      var show = !!(mk && !mk.hidden && mk.classList.contains('is-open'));
      bar.hidden = !show;
      if (show) {
        var d = $('#v2NoteDate');
        var dt = $('#v151NoteDate');
        if (dt && d) dt.textContent = d.textContent || '';
        syncVisualViewportTop();
      }
    }
    try {
      var mo = new MutationObserver(sync);
      mo.observe(mask, { attributes: true, attributeFilter: ['class', 'hidden'] });
      var dateEl = $('#v2NoteDate');
      if (dateEl) mo.observe(dateEl, { childList: true, characterData: true, subtree: true });
    } catch (e) {}
    sync();
    return bar;
  }
  function syncVisualViewportTop() {
    try {
      var vv = window.visualViewport;
      var top = vv ? Math.max(0, vv.offsetTop || 0) : 0;
      document.documentElement.style.setProperty('--v151-vv-top', top + 'px');
    } catch (e) {}
  }
  try {
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncVisualViewportTop);
      window.visualViewport.addEventListener('scroll', syncVisualViewportTop);
    }
    window.addEventListener('scroll', syncVisualViewportTop, { passive: true });
    window.addEventListener('resize', syncVisualViewportTop);
  } catch (e) {}
  document.addEventListener('DOMContentLoaded', ensureNoteFloat);
  __v154AfterView(function () {
    window.requestAnimationFrame(function () {
      try { ensureNavExtras(); ensureNoteFloat(); } catch (e) {}
    });
  });

  /* ======================================================================
     12. 字体颜色按钮 A 随文字颜色同步
     ====================================================================== */
  function setColorBtnColor(color) {
    var btn = $('#colorBtn');
    if (!btn || !color) return;
    var spanEl = btn.querySelector('span');
    var bar = btn.querySelector('i');
    if (spanEl) spanEl.style.setProperty('color', color, 'important');
    if (bar) bar.style.setProperty('background', color, 'important');
    btn.setAttribute('data-v151-color', color);
  }
  function currentTextColor() {
    var ed = editorEl();
    var sel = window.getSelection();
    if (!ed || !sel || !sel.rangeCount) return '';
    var r = sel.getRangeAt(0);
    if (!ed.contains(r.startContainer)) return '';
    var node = r.startContainer;
    var el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return '';
    if (el === ed) {
      var ch = ed.childNodes[Math.min(r.startOffset, ed.childNodes.length - 1)] || ed.firstChild;
      if (ch) el = ch.nodeType === 1 ? ch : ch.parentElement;
    }
    if (!el || !ed.contains(el)) return '';
    try {
      var c = window.getComputedStyle(el).color;
      if (c) return c;
    } catch (e) {}
    return '';
  }
  function syncColorBtnFromSelection() {
    var c = currentTextColor();
    if (c) setColorBtnColor(c);
  }
  function syncOrbColorBtn151() {
    if (!$('#colorBtn')) return;
    if (!$('#colorBtn').getAttribute('data-v151-color')) {
      var c = currentTextColor();
      setColorBtnColor(c || '#1f302e');
    } else {
      var c2 = currentTextColor();
      if (c2) setColorBtnColor(c2);
    }
  }
  var __origRunDocCommand151 = runDocCommand;
  runDocCommand = function (command, value, useStyle) {
    var ret = __origRunDocCommand151.apply(this, arguments);
    if (command === 'foreColor') {
      if (value) setColorBtnColor(String(value));
      window.setTimeout(syncColorBtnFromSelection, 0);
      window.setTimeout(syncColorBtnFromSelection, 60);
    } else if (command === 'removeFormat' || command === 'clearFormat' || command === 'unlink') {
      window.setTimeout(syncColorBtnFromSelection, 0);
      window.setTimeout(syncColorBtnFromSelection, 60);
    }
    return ret;
  };
  document.addEventListener('selectionchange', function () {
    if (!editorEl()) return;
    window.setTimeout(syncColorBtnFromSelection, 0);
  });
  document.addEventListener('focusin', function (e) {
    var ed = editorEl();
    if (ed && e.target && (e.target === ed || ed.contains(e.target))) window.setTimeout(syncColorBtnFromSelection, 0);
  });
  try { setColorBtnColor('#1f302e'); } catch (e) {}

  /* ======================================================================
     14. 设置页灵动岛显示（Live Activity）开关
     ====================================================================== */
  var liveState = { supported: !!isNativeBridge('yibeiLiveActivity'), enabled: false, active: false, mode: '', todoText: '', dueCount: 0, message: '', error: false };
  function liveCfgEnabled() {
    try { return !!(state && state.settings && state.settings.liveActivityEnabled); } catch (e) { return false; }
  }
  function liveCardHtml() {
    return '<section class="settings-card v151-live-card" id="v151LiveCard">' +
      '<div class="settings-card-head"><h2>灵动岛显示</h2><p>在 iPhone（iOS 16.2 及以上）灵动岛显示到期待办：待办到期后显示标题与到期时间，完成该待办后自动关闭；支持系统最大化/最小化形态。</p></div>' +
      '<div class="settings-body">' +
        '<div class="m145-notify-row">' +
          '<div class="m145-notify-copy"><strong>待办到期显示到灵动岛</strong><span>开启后无到期待办时显示医背图标；有待办到期时切为待办内容</span></div>' +
          '<label class="switch m145-notify-switch"><input type="checkbox" id="v151LiveToggle"><span class="switch-track" aria-hidden="true"></span></label>' +
        '</div>' +
        '<div class="v151-live-status" id="v151LiveStatus">正在检查设备支持…</div>' +
        '<div class="v151-live-actions" id="v151LiveActions"></div>' +
      '</div>' +
    '</section>';
  }
  function updateLiveCard() {
    var card = $('#v151LiveCard');
    if (!card) return;
    var toggle = $('#v151LiveToggle');
    var status = $('#v151LiveStatus');
    var actions = $('#v151LiveActions');
    var native = !!isNativeBridge('yibeiLiveActivity');
    liveState.supported = native && liveState.supported !== false;
    var want = liveCfgEnabled();
    if (toggle) {
      if (document.activeElement !== toggle) toggle.checked = want;
      toggle.disabled = !native || liveState.supported === false;
    }
    var text = '';
    var tone = '';
    if (!native) {
      text = '网页端无法显示灵动岛；请使用 iPhone IPA 版（iOS 16.2 及以上）并在设置中开启。';
      tone = 'warn';
    } else if (liveState.supported === false) {
      text = liveState.message || '当前设备或系统不支持实时活动（需要 iPhone + iOS 16.2 及以上）。';
      tone = 'warn';
    } else if (want) {
      if (liveState.active) {
        if (liveState.mode === 'todo' && liveState.todoText) {
          text = '灵动岛正在显示到期待办：' + liveState.todoText + (liveState.dueCount > 1 ? '（另有 ' + (liveState.dueCount - 1) + ' 项已到期）' : '');
        } else text = '灵动岛正在显示医背应用图标（实时活动已启动）。';
      } else if (liveState.message) {
        text = liveState.message;
        tone = liveState.error ? 'warn' : '';
      } else text = '正在请求灵动岛实时活动…若未出现，请确认系统设置允许「实时活动」。';
    } else {
      text = liveState.message || '已关闭灵动岛显示；开启后，到期待办会显示在灵动岛，完成后自动关闭。';
    }
    if (status) { status.textContent = text; status.setAttribute('data-tone', tone); status.classList.toggle('is-warn', tone === 'warn'); }
    if (actions) {
      actions.innerHTML = '';
      if (native && liveState.supported !== false && want && !liveState.active) {
        var btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'v149-notify-btn'; btn.textContent = '重试启动';
        btn.addEventListener('click', function () { postLiveState(true, true); });
        actions.appendChild(btn);
      }
    }
  }
  function postLiveState(enabled, forceRequest) {
    if (!isNativeBridge('yibeiLiveActivity')) { updateLiveCard(); return; }
    try {
      window.webkit.messageHandlers.yibeiLiveActivity.postMessage({ enabled: !!enabled, request: forceRequest !== false });
    } catch (e) {}
    updateLiveCard();
  }
  function ensureLiveCard() {
    var stage = $('#settingsStage');
    if (!stage) return;
    var col = stage.querySelector('.settings-layout > div');
    if (!col) return;
    if (!$('#v151LiveCard')) {
      var tmp = document.createElement('div');
      tmp.innerHTML = liveCardHtml();
      var card = tmp.firstElementChild;
      var anchor = $('#m145NotifyCard');
      if (anchor && anchor.parentNode === col) col.insertBefore(card, anchor.nextSibling);
      else col.insertBefore(card, col.firstChild);
    }
    updateLiveCard();
  }
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || t.id !== 'v151LiveToggle') return;
    if (!isNativeBridge('yibeiLiveActivity')) { t.checked = false; updateLiveCard(); return; }
    try {
      state.settings = state.settings || {};
      state.settings.liveActivityEnabled = !!t.checked;
      saveState();
    } catch (err) {}
    liveState.enabled = !!t.checked;
    liveState.message = '';
    liveState.error = false;
    liveState.mode = '';
    liveState.todoText = '';
    liveState.dueCount = 0;
    postLiveState(!!t.checked, true);
    /* 开关变化后立即把当前到期待办同步给原生，避免开启时先显示图标再等下一次拍 */
    try { if (window.__v149RescheduleTodo) window.__v149RescheduleTodo(); } catch (e) {}
    if (typeof toast === 'function') toast(t.checked ? '正在开启灵动岛显示…' : '已关闭灵动岛显示', 'success', 1800);
  }, true);
  window.__yb151ApplyLiveState = function (st) {
    st = st || {};
    liveState.supported = st.supported !== false;
    liveState.enabled = !!st.enabled;
    liveState.active = !!st.active;
    liveState.mode = st.mode || '';
    liveState.todoText = st.todoText || '';
    liveState.dueCount = Number(st.dueCount) || 0;
    liveState.message = st.message || '';
    liveState.error = st.error === true;
    updateLiveCard();
    /* 仅真正错误时提示；待办完成后的正常关闭不弹 toast */
    if (liveState.error && liveState.message && typeof toast === 'function') toast(liveState.message, 'info', 2600);
  };
  var __origRenderSettings151 = renderSettings;
  renderSettings = function () {
    var ret = __origRenderSettings151.apply(this, arguments);
    try { ensureLiveCard(); } catch (e) {}
    return ret;
  };
  try {
    var lv = $('#v151LiveCard');
    if (lv) updateLiveCard();
    window.setTimeout(function () {
      try {
        if (isNativeBridge('yibeiLiveActivity')) postLiveState(liveCfgEnabled(), false);
        else updateLiveCard();
      } catch (e) {}
    }, 700);
  } catch (e) {}

  /* ====================== 5. 测试通知结果 toast ====================== */
  window.__yb151TestNotifyResult = function (res) {
    res = res || {};
    if (res.ok) {
      if (typeof toast === 'function') toast('测试通知已安排：5 秒后系统会推送一条本地通知。可锁屏或回到桌面查看。', 'success', 3600);
      try {
        if (isNativeBridge('yibeiNotify')) {
          window.setTimeout(function () { try { __m145SendSystemNotify(); } catch (e) {} }, 400);
        }
      } catch (e) {}
    } else if (typeof toast === 'function') {
      toast(res.message || '无法发送测试通知，请先在 iPhone 设置中允许医背通知。', 'error', 3000);
    }
  };

  /* ====================== 调试接口 ====================== */
  try {
    window.__ybV151 = {
      version: '1.54',
      badges: { indexFor: badgeIndexFor, svgFor: badgeSvgFor },
      unsetMap: computeUnsetMap,
      refresh: function () { ensureNavExtras(); scheduleBadges(); try { ensureLiveCard(); } catch (e) {} },
      openImage: function (imgArg, optsArg) { var img = imgArg || $('#editorContent img'); if (img) openImageViewer(img, optsArg || { editor: true }); },
      markCloze: markSelectionAsChip,
      live: liveState,
      testNotify: function () { window.__yb151TestNotifyResult({ ok: true }); }
    };
  } catch (e) {}
})();
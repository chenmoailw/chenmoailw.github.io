/* ==========================================================================
   医背 1.57 · 抽背图片 / 备忘录光标与键盘 / 医学功能区 / 剂量分段尺
   注入顺序：hook154 → hook155 → hook156 → hook157（主 IIFE 内、boot 之前）
   ========================================================================== */
(function __ybHook157Init() {
  'use strict';
  if (window.__ybV157Booted) return;
  window.__ybV157Booted = true;

  var DRUG_KEY = 'yibei_v157_med_library_v1';
  var SCALE_KEY = 'yibei_v157_dose_scale_v1';
  function byId(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v, fallback) {
    var n = Number(v);
    return Number.isFinite(n) ? n : (fallback == null ? 0 : fallback);
  }
  function fmt(n, digits) {
    var d = digits == null ? 2 : digits;
    var s = Number(n).toFixed(d);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  }
  function toast157(text, type) {
    try { if (typeof showToast === 'function') showToast(text, type || 'info', 2200); else if (typeof toast === 'function') toast(text, type || 'info', 2200); } catch (e) {}
  }
  function viewport157() {
    var vv = window.visualViewport;
    var top = vv ? vv.offsetTop : 0;
    var height = vv ? vv.height : (window.innerHeight || document.documentElement.clientHeight || 874);
    return { top: top, bottom: top + height, height: height };
  }
  function readJson157(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var val = JSON.parse(raw);
      return val == null ? fallback : val;
    } catch (e) { return fallback; }
  }
  function writeJson157(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { toast157('设置已保留在本次页面，但浏览器未能持久保存', 'error'); return false; }
  }

  /* ======================================================================
     1. 抽背图片：媒体令牌水合、翻面后显示、预览内单击退出 + 双指缩放
     ====================================================================== */
  function hydrateReviewImages157(root) {
    var scope = root || byId('reviewStage');
    if (!scope || !scope.querySelectorAll) return;
    var imgs = scope.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var src = img.getAttribute('src') || '';
      if (!img.getAttribute('data-media-id') && src.indexOf('yibei-media:') === 0) {
        img.setAttribute('data-media-id', src.slice(12));
      }
    }
    try { if (window.__ybMedia154 && window.__ybMedia154.hydrate) window.__ybMedia154.hydrate(scope); } catch (e) {}
  }

  /* buildReviewContent 只复制 src（缩略图或临时 blob:），把源 unit 图片的 data-media-id 补回翻面节点 */
  function tokenIdFromImg157(img) {
    if (!img || !img.getAttribute) return '';
    var id = img.getAttribute('data-media-id');
    if (id) return id;
    var src = img.getAttribute('src') || '';
    return src.indexOf('yibei-media:') === 0 ? src.slice(12) : '';
  }
  if (typeof renderReviewUnit === 'function') {
    var __baseRenderReviewUnit157 = renderReviewUnit;
    renderReviewUnit = function () {
      var r = __baseRenderReviewUnit157.apply(this, arguments);
      try { hydrateReviewImages157(byId('reviewStage')); } catch (e) {}
      return r;
    };
  }

  if (typeof buildReviewContent === 'function') {
    var __baseBuildReviewContent157 = buildReviewContent;
    buildReviewContent = function (unit) {
      var built = __baseBuildReviewContent157.apply(this, arguments);
      try {
        if (built && typeof built.html === 'string' && built.html.indexOf('image-flip') >= 0) {
          var srcMids = [];
          if (unit && unit.html) {
            var st = document.createElement('template'); st.innerHTML = unit.html;
            Array.from(st.content.querySelectorAll('[data-flip-kind="image"]')).forEach(function (chip) {
              var im = chip.tagName === 'IMG' ? chip : chip.querySelector('img');
              srcMids.push(tokenIdFromImg157(im));
            });
          }
          var tpl = document.createElement('template'); tpl.innerHTML = built.html;
          var imgWraps = Array.from(tpl.content.querySelectorAll('.flip-wrap.image-flip'));
          imgWraps.forEach(function (wrap, k) {
            var th = wrap.querySelector('.review-flip-image');
            var mid = tokenIdFromImg157(th) || srcMids[k] || '';
            if (mid) {
              wrap.setAttribute('data-flip-media-id', mid);
              var ansEl = wrap.querySelector('.flip-answer');
              if (!th && ansEl) {
                ansEl.textContent = '';
                th = document.createElement('img');
                th.className = 'review-flip-image';
                th.alt = '知识点图片';
                ansEl.appendChild(th);
              }
              if (th) { th.setAttribute('data-media-id', mid); th.setAttribute('src', 'yibei-media:' + mid); }
            }
          });
          built.html = tpl.innerHTML;
        }
      } catch (e) {}
      return built;
    };
  }

  if (typeof openFlipDialog === 'function') {
    var __baseOpenFlipDialog157 = openFlipDialog;
    openFlipDialog = function (fid) {
      var ret = __baseOpenFlipDialog157.apply(this, arguments);
      var fillFull = function () {
        var answer = byId('flipDialogAnswer');
        hydrateReviewImages157(byId('reviewStage'));
        if (answer) {
          var wrap = document.querySelector('#reviewContent .flip-wrap[data-fid="' + (window.CSS && CSS.escape ? CSS.escape(String(fid)) : String(fid)) + '"]');
          var mid = wrap ? (wrap.getAttribute('data-flip-media-id') || tokenIdFromImg157(wrap.querySelector('.review-flip-image'))) : '';
          if (!mid) {
            var existing = answer.querySelector('img');
            mid = tokenIdFromImg157(existing);
          }
          if (mid && wrap) {
            wrap.setAttribute('data-flip-media-id', mid);
            if (!answer.getAttribute('data-yb157-full-mid') || answer.getAttribute('data-yb157-full-mid') !== mid) {
              answer.setAttribute('data-yb157-full-mid', mid);
              answer.innerHTML = '<img class="flip-dialog-image yb157-flip-full" data-media-id="' + esc(mid) + '" src="yibei-media:' + esc(mid) + '" alt="知识点图片">';
            }
          }
          hydrateReviewImages157(answer);
          answer.classList.add('yb157-flip-image-ready');
        }
      };
      fillFull();
      window.setTimeout(fillFull, 390);
      window.setTimeout(fillFull, 860);
      return ret;
    };
  }
  try {
    var reviewObserver157 = new MutationObserver(function () { hydrateReviewImages157(byId('reviewStage')); });
    var reviewStage157 = byId('reviewStage');
    if (reviewStage157) reviewObserver157.observe(reviewStage157, { childList: true, subtree: true });
  } catch (e) {}

  /* 1.51 已提供双指缩放与拖动。本层只补充“单击图片退出”，并排除双指手势后的合成 click。 */
  var viewerGesture157 = { count: 0, multi: false, moved: false, x: 0, y: 0, suppressUntil: 0 };
  document.addEventListener('pointerdown', function (e) {
    var viewer = e.target && e.target.closest ? e.target.closest('#v151ImgViewer') : null;
    if (!viewer) return;
    viewerGesture157.count += 1;
    if (viewerGesture157.count > 1) viewerGesture157.multi = true;
    if (viewerGesture157.count === 1) {
      viewerGesture157.x = e.clientX; viewerGesture157.y = e.clientY;
      viewerGesture157.moved = false;
    }
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (!viewerGesture157.count) return;
    if (Math.abs(e.clientX - viewerGesture157.x) + Math.abs(e.clientY - viewerGesture157.y) > 10) viewerGesture157.moved = true;
  }, true);
  function endViewerPointer157() {
    if (!viewerGesture157.count) return;
    viewerGesture157.count = Math.max(0, viewerGesture157.count - 1);
    if (!viewerGesture157.count && viewerGesture157.multi) {
      viewerGesture157.suppressUntil = Date.now() + 500;
      viewerGesture157.multi = false;
    }
  }
  document.addEventListener('pointerup', endViewerPointer157, true);
  document.addEventListener('pointercancel', endViewerPointer157, true);
  /* 接管抽背区图片单击打开大图查看器（hook154 已让位且只接管编辑器图片） */
  window.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var img = t.closest('#flipDialogAnswer img, #reviewStage .review-flip-image');
    if (!img) return;
    var curViewer = byId('v151ImgViewer');
    if (curViewer && !curViewer.hidden) return;
    e.preventDefault(); e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    if (!(window.__ybV151 && window.__ybV151.openImage)) return;
    var wrap = img.closest('.flip-wrap');
    var mid = img.getAttribute('data-media-id') || (wrap && wrap.getAttribute('data-flip-media-id')) || tokenIdFromImg157(img);
    window.__ybV151.openImage(img, { editor: false });
    var ivImg = byId('v151IvImg');
    if (mid && ivImg && window.__ybMedia154 && window.__ybMedia154.urlForToken) {
      window.__ybMedia154.urlForToken('yibei-media:' + mid, 'full').then(function (u) {
        var v2 = byId('v151ImgViewer');
        if (u && v2 && !v2.hidden) ivImg.setAttribute('src', u);
      }).catch(function () {});
    }
  }, true);

  /* hook151 对 #v151IvStage 做 setPointerCapture 后 click.target 会变成 stage；用 pointerup 坐标精确判定图片单点退出 */
  var viewerClosedAt157 = 0;
  function closeViewerIfImageTap157(x, y, btnHit) {
    var viewer = byId('v151ImgViewer'), ivImg = byId('v151IvImg');
    if (!viewer || viewer.hidden || !ivImg) return false;
    if (Date.now() < viewerGesture157.suppressUntil || viewerGesture157.moved || viewerGesture157.multi) return false;
    var r = ivImg.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false;
    if (btnHit) return false;
    viewerClosedAt157 = Date.now();
    var close = byId('v151IvClose');
    if (close) close.click();
    return true;
  }
  document.addEventListener('pointerup', function (e) {
    var viewer = e.target && e.target.closest ? e.target.closest('#v151ImgViewer') : null;
    if (!viewer || viewer.hidden) return;
    /* endViewerPointer157 已在前面先注册执行；此处按抬起后的手势状态判断 */
    if (viewerGesture157.count !== 0 && e.pointerType !== 'mouse') {
      /* 多指尚未全部抬起时不关闭 */
      return;
    }
    var hit = document.elementFromPoint(e.clientX, e.clientY);
    var onBtn = !!(hit && hit.closest && hit.closest('button'));
    closeViewerIfImageTap157(e.clientX, e.clientY, onBtn);
  }, false);
  document.addEventListener('click', function (e) {
    if (Date.now() - viewerClosedAt157 < 400) return;
    var viewer = e.target && e.target.closest ? e.target.closest('#v151ImgViewer') : null;
    if (!viewer || viewer.hidden) return;
    if (Date.now() < viewerGesture157.suppressUntil || viewerGesture157.moved) return;
    var hit = e.target && e.target.closest && e.target.closest('button');
    closeViewerIfImageTap157(e.clientX, e.clientY, !!hit);
  }, true);
  /* hook151 的查看器 window 捕获监听先注册先执行；本层随后把查看器图片升级为原图 */
  window.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var img = t.closest('img');
    if (!img || img.closest('#v151ImgViewer')) return;
    if (!img.closest('#reviewStage') && !img.closest('#flipDialogAnswer')) return;
    var viewer = byId('v151ImgViewer'), ivImg = byId('v151IvImg');
    if (!viewer || viewer.hidden || !ivImg) return;
    var wrap = img.closest('.flip-wrap');
    var mid = (wrap && wrap.getAttribute('data-flip-media-id')) || tokenIdFromImg157(img);
    if (!mid || !window.__ybMedia154 || !window.__ybMedia154.urlForToken) return;
    window.__ybMedia154.urlForToken('yibei-media:' + mid, 'full').then(function (u) {
      if (u && !viewer.hidden && document.querySelector('#v151IvImg') === ivImg) ivImg.setAttribute('src', u);
    }).catch(function () {});
  }, true);

  /* ======================================================================
     2–3. 备忘录：单点切换选取键；光标／按钮只在将被键盘遮挡时上移
     ====================================================================== */
  var memo157 = { raf: 0, lastPos: -1, lastTapAt: 0, adjusting: false, pDown: null, ignoreClick: false };
  document.addEventListener('pointerdown', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('#v2NoteBody')) memo157.pDown = { x: e.clientX, y: e.clientY };
    else memo157.pDown = null;
  }, true);
  document.addEventListener('pointerup', function (e) {
    var t = e.target;
    if (!memo157.pDown || !t || !t.closest || !t.closest('#v2NoteBody')) return;
    var moved = Math.hypot(e.clientX - memo157.pDown.x, e.clientY - memo157.pDown.y);
    memo157.pDown = null;
    if (moved > 10) {
      memo157.ignoreClick = true;
      memo157.lastPos = -1;
      if (window.__v154MemoBarHide) window.__v154MemoBarHide();
      [35, 90].forEach(function (ms) {
        window.setTimeout(function () { if (memo157.ignoreClick && window.__v154MemoBarHide) window.__v154MemoBarHide(); }, ms);
      });
      window.setTimeout(function () { memo157.ignoreClick = false; }, 180);
    }
  }, true);
  function memoTa157() { return byId('v2NoteBody'); }
  function memoOpen157() {
    var mask = byId('v2NoteMask');
    return !!(mask && !mask.hidden && mask.classList.contains('is-open'));
  }
  function memoCaretPos157(ta, pos) {
    var cs = getComputedStyle(ta), rect = ta.getBoundingClientRect();
    var mirror = document.createElement('div');
    mirror.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;left:-9999px;top:0;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:break-word;box-sizing:border-box;';
    mirror.style.width = (ta.clientWidth || rect.width) + 'px';
    mirror.style.font = cs.font; mirror.style.fontSize = cs.fontSize; mirror.style.fontWeight = cs.fontWeight;
    mirror.style.lineHeight = cs.lineHeight; mirror.style.letterSpacing = cs.letterSpacing;
    mirror.style.padding = cs.padding; mirror.style.border = cs.border;
    mirror.textContent = ta.value.slice(0, pos);
    var marker = document.createElement('span'); marker.textContent = '\u200b|'; mirror.appendChild(marker);
    document.body.appendChild(mirror);
    var mr = marker.getBoundingClientRect(), base = mirror.getBoundingClientRect();
    var dx = mr.left - base.left, dy = mr.top - base.top;
    mirror.remove();
    var lh = parseFloat(cs.lineHeight);
    if (!Number.isFinite(lh) || lh <= 0) lh = (parseFloat(cs.fontSize) || 15) * 1.9;
    return { x: rect.left + dx - ta.scrollLeft, top: rect.top + dy - ta.scrollTop, bottom: rect.top + dy - ta.scrollTop + lh, lineHeight: lh };
  }
  function memoBarVisible157() {
    var bar = byId('v154MemoSelBar');
    return !!(bar && !bar.hidden && memoOpen157());
  }
  var memoBarApplying157 = false;
  function positionMemoBar157() {
    var ta = memoTa157(), bar = byId('v154MemoSelBar');
    if (!ta || !bar || bar.hidden || !memoOpen157()) return;
    if (memoBarApplying157) return;
    memoBarApplying157 = true;
    try {
      var selected = Math.max(0, (ta.selectionEnd || 0) - (ta.selectionStart || 0)) > 0;
      var pos = selected ? ta.selectionStart : (ta.selectionStart || 0);
      var p = memoCaretPos157(ta, pos);
      var vp = viewport157(), bh = bar.offsetHeight || 38, bw = bar.offsetWidth || 120;
      var maxTop = Math.min(vp.bottom - bh - 10, ta.getBoundingClientRect().bottom - bh - 4);
      var visibleBottom = maxTop + bh;
      var desiredBottom = p.bottom + 6 + bh + 8;
      if (desiredBottom > visibleBottom) {
        /* 只有按钮将落入键盘／遮挡区才滚动；本已可见时保持原位。 */
        ta.scrollTop += Math.ceil(desiredBottom - visibleBottom);
        p = memoCaretPos157(ta, pos);
      }
      var left = Math.max(8, Math.min(window.innerWidth - bw - 8, p.x - Math.min(26, bw * 0.22)));
      var top = Math.min(p.bottom + 6, maxTop);
      top = Math.max(vp.top + 8, top);
      bar.style.left = Math.round(left) + 'px';
      bar.style.top = Math.round(top) + 'px';
    } finally { memoBarApplying157 = false; }
  }
  function keepMemoCaret157() {
    var ta = memoTa157();
    if (!ta || !memoOpen157() || document.activeElement !== ta) return;
    if ((ta.selectionEnd || 0) !== (ta.selectionStart || 0)) { positionMemoBar157(); return; }
    var p = memoCaretPos157(ta, ta.selectionStart || 0);
    var vp = viewport157();
    var visibleBottom = Math.min(vp.bottom - 14, ta.getBoundingClientRect().bottom - 4);
    if (memoBarVisible157()) { positionMemoBar157(); return; }
    if (p.bottom + 8 > visibleBottom) {
      /* 触发条件仅为光标将沉进键盘：向上移一行，而非每次输入都滚动。 */
      ta.scrollTop += Math.ceil(p.bottom + 8 - visibleBottom + p.lineHeight);
    }
  }
  function scheduleMemo157() {
    if (memo157.raf) return;
    memo157.raf = requestAnimationFrame(function () {
      memo157.raf = 0;
      if (memoBarVisible157()) positionMemoBar157(); else keepMemoCaret157();
    });
  }
  window.__v154MemoBarRefresh = scheduleMemo157;

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var barBtn = t.closest('#v154MemoSelBar [data-v154-sel-act]');
    if (barBtn) {
      if (barBtn.getAttribute('data-v154-sel-act') === 'done') memo157.lastPos = -1;
      window.setTimeout(scheduleMemo157, 30);
      return;
    }
    var ta = t.closest('#v2NoteBody');
    if (!ta) {
      if (memoBarVisible157()) memo157.lastPos = -1;
      return;
    }
    if (memo157.ignoreClick) {
      if (window.__v154MemoBarHide) window.__v154MemoBarHide();
      return;
    }
    /* 允许 1.54 原 click 委托生成胶囊，本层随后只决定保留／切换位置／关闭。 */
    window.setTimeout(function () {
      if (!memoOpen157()) return;
      var start = ta.selectionStart || 0, end = ta.selectionEnd || 0;
      if (end > start) { memo157.lastPos = -1; positionMemoBar157(); return; }
      var same = memo157.lastPos === start && Date.now() - memo157.lastTapAt < 1600;
      if (same && memoBarVisible157()) {
        if (window.__v154MemoBarHide) window.__v154MemoBarHide();
        memo157.lastPos = -1;
      } else {
        memo157.lastPos = start;
        memo157.lastTapAt = Date.now();
        positionMemoBar157();
      }
      keepMemoCaret157();
    }, 32);
  }, true);
  document.addEventListener('keyup', function (e) {
    var ta = e.target && e.target.closest ? e.target.closest('#v2NoteBody') : null;
    if (!ta) return;
    /* 阻止旧 keyup 委托每次按键都自动弹出“选取”；输入仍走默认行为与保存逻辑。 */
    e.stopImmediatePropagation();
    scheduleMemo157();
  }, true);
  document.addEventListener('input', function (e) {
    var ta = e.target && e.target.closest ? e.target.closest('#v2NoteBody') : null;
    if (!ta) return;
    if (memoBarVisible157() && window.__v154MemoBarHide) window.__v154MemoBarHide();
    memo157.lastPos = -1;
    scheduleMemo157();
  }, true);
  document.addEventListener('selectionchange', function () {
    if (memoOpen157() && (memoBarVisible157() || document.activeElement === memoTa157())) scheduleMemo157();
  }, { passive: true });

  var maskApplying157 = false;
  function updateNoteSheet157() {
    var mask = byId('v2NoteMask');
    if (!mask || mask.hidden || maskApplying157) return;
    var sheet = mask.querySelector('.v2-note-sheet');
    if (!sheet) return;
    var vp = viewport157();
    var h = Math.max(260, Math.min((window.innerHeight || 874) * 0.88, vp.height));
    maskApplying157 = true;
    try {
      /* 关键：fixed 弹层默认 bottom:0 会落在 iOS 键盘后面，必须对齐 visualViewport */
      mask.style.top = Math.round(vp.top) + 'px';
      mask.style.bottom = 'auto';
      mask.style.height = Math.round(vp.height) + 'px';
      sheet.style.height = Math.round(h) + 'px';
      sheet.style.maxHeight = Math.round(h) + 'px';
    } finally { maskApplying157 = false; }
    scheduleMemo157();
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      updateNoteSheet157();
      updateModals157();
      layoutScalePopover157();
      window.setTimeout(layoutScalePopover157, 120);
      window.setTimeout(layoutScalePopover157, 340);
      scheduleEditorConfirm157();
      window.setTimeout(scheduleEditorConfirm157, 60);
    }, { passive: true });
    window.visualViewport.addEventListener('scroll', function () {
      if (memoBarVisible157()) scheduleMemo157();
      scheduleEditorConfirm157();
    }, { passive: true });
  }
  window.addEventListener('resize', function () {
    updateNoteSheet157(); updateModals157(); layoutScalePopover157();
    window.setTimeout(layoutScalePopover157, 300);
  }, { passive: true });
  document.addEventListener('focusin', function (e) {
    if (e.target && (e.target.id === 'v2NoteBody' || e.target.id === 'v2NoteTitle')) {
      updateNoteSheet157();
      window.setTimeout(updateNoteSheet157, 120);
      window.setTimeout(updateNoteSheet157, 340);
    }
    var field = e.target && e.target.closest ? e.target.closest('#yb157Tools input, #yb157Tools textarea, .yb157-modal input, .yb157-modal textarea, .yb157-modal select') : null;
    if (field) {
      [120, 340].forEach(function (delay) {
        window.setTimeout(function () {
          if (!field.isConnected) return;
          var vp = viewport157(), r = field.getBoundingClientRect();
          var scroller = field.closest('.yb157-dialog-body, .yb157-tools-main');
          if (!scroller) return;
          var targetBottom = r.bottom;
          var pop = byId('yb157ScalePopover');
          if (pop && !pop.hidden && field.id === 'yb157ScaleText') targetBottom = Math.max(targetBottom, pop.getBoundingClientRect().bottom);
          if (targetBottom > vp.bottom - 18) scroller.scrollTop += Math.ceil(targetBottom - (vp.bottom - 18) + 14);
          else if (r.top < vp.top + 76) scroller.scrollTop -= Math.ceil((vp.top + 76) - r.top);
          layoutScalePopover157();
        }, delay);
      });
    }
  }, true);

  /* ======================================================================
     6. 编辑器抽背确认键：选区变化与键盘升降后始终收在键盘上方
     ====================================================================== */
  var editorConfirmRaf157 = 0, editorConfirmApplying157 = false;
  function applyEditorConfirm157() {
    var btn = byId('mSelConfirm');
    if (!btn || btn.hidden || editorConfirmApplying157) return;
    editorConfirmApplying157 = true;
    try {
      var vp = viewport157(), bh = btn.offsetHeight || 36, bw = btn.offsetWidth || 86;
      var rect = null, sel = window.getSelection();
      if (sel && sel.rangeCount && !sel.isCollapsed) {
        var range = sel.getRangeAt(0);
        if (range && range.toString()) {
          var rects = range.getClientRects();
          for (var i = rects.length - 1; i >= 0; i--) { if (rects[i].width > 0 && rects[i].height > 0) { rect = rects[i]; break; } }
          if (!rect) { var b0 = range.getBoundingClientRect(); if (b0 && (b0.width || b0.height)) rect = b0; }
        }
      }
      if (rect) {
        var left = Math.max(8, Math.min(window.innerWidth - bw - 8, rect.left + (rect.width - bw) / 2));
        var top = (rect.bottom + 8 + bh <= vp.bottom - 10) ? (rect.bottom + 8) : (rect.top - bh - 8);
        top = Math.min(top, vp.bottom - bh - 10);
        top = Math.max(vp.top + 8, top);
        btn.style.position = 'fixed';
        btn.style.left = Math.round(left) + 'px';
        btn.style.top = Math.round(top) + 'px';
        btn.style.bottom = 'auto';
      } else {
        /* 选区暂时读不到时，至少保证按钮不沉入键盘或屏幕底部 */
        var cur = btn.getBoundingClientRect();
        if (cur && cur.height) {
          var top2 = Math.min(cur.top, vp.bottom - bh - 10);
          top2 = Math.max(vp.top + 8, top2);
          btn.style.top = Math.round(top2) + 'px';
          btn.style.bottom = 'auto';
        }
      }
    } finally { editorConfirmApplying157 = false; }
  }
  function scheduleEditorConfirm157() {
    if (editorConfirmRaf157) return;
    editorConfirmRaf157 = requestAnimationFrame(function () {
      editorConfirmRaf157 = 0;
      applyEditorConfirm157();
    });
  }
  /* 旧 positionSelConfirm 用 window.innerHeight 定位，MutationObserver 即时把它拉回键盘上方 */
  try {
    var watchObs157 = new MutationObserver(function () { bindObservers157(); });
    watchObs157.observe(document.body, { childList: true, subtree: true });
    var barBound157 = false, confirmBound157 = false, maskBound157 = false;
    var positionBound157 = false, memoBarBound157 = false;
    function bindObservers157() {
      var bar = byId('v154MemoSelBar');
      if (bar && (!barBound157 || bar !== barBound157)) {
        barBound157 = bar;
        new MutationObserver(function () { positionMemoBar157(); }).observe(bar, { attributes: true, attributeFilter: ['style', 'hidden'] });
      }
      var btn = byId('mSelConfirm');
      if (btn && (!confirmBound157 || btn !== confirmBound157)) {
        confirmBound157 = btn;
        new MutationObserver(function () { applyEditorConfirm157(); }).observe(btn, { attributes: true, attributeFilter: ['style', 'hidden', 'class'] });
      }
      var mask = byId('v2NoteMask');
      if (mask && mask !== maskBound157) {
        maskBound157 = mask;
        new MutationObserver(function () { if (!mask.hidden) updateNoteSheet157(); }).observe(mask, { attributes: true, attributeFilter: ['hidden', 'class'] });
      }
    }
    bindObservers157();
  } catch (e) {}
  try {
    if (window.__yb141UI && typeof window.__yb141UI.positionSelConfirm === 'function' && !window.__yb141UI.__yb157Wrapped) {
      var __origPSC157 = window.__yb141UI.positionSelConfirm;
      window.__yb141UI.positionSelConfirm = function () { var r = __origPSC157.apply(this, arguments); applyEditorConfirm157(); return r; };
      window.__yb141UI.__yb157Wrapped = true;
    }
  } catch (e) {}
  document.addEventListener('selectionchange', function () {
    scheduleEditorConfirm157();
    window.setTimeout(scheduleEditorConfirm157, 275);
  }, { passive: true });
  ['pointerup', 'touchend', 'keyup'].forEach(function (ev) {
    document.addEventListener(ev, function () {
      scheduleEditorConfirm157();
      window.setTimeout(scheduleEditorConfirm157, 285);
    }, true);
  });
  window.addEventListener('resize', scheduleEditorConfirm157, { passive: true });

  /* ======================================================================
     5 + 7. 复习档案「功能区」：儿童体重 / 药物换算 / 年龄体重剂量尺
     ====================================================================== */
  var drugs157 = readJson157(DRUG_KEY, []);
  if (!Array.isArray(drugs157)) drugs157 = [];
  drugs157 = drugs157.filter(function (d) {
    return d && d.id && d.name && num(d.spec) > 0 && num(d.low) > 0 && num(d.freq) > 0;
  }).map(function (d) {
    return { id: String(d.id), name: String(d.name).slice(0, 60), spec: num(d.spec), unit: String(d.unit || '包'), low: num(d.low), high: Math.max(num(d.low), num(d.high, num(d.low))), freq: Math.max(1, Math.round(num(d.freq, 1))) };
  });

  function calcWeight157(age, unit, birthWeight) {
    var a = Number(age), birth = Number(birthWeight == null || birthWeight === '' ? 3 : birthWeight);
    if (!Number.isFinite(a) || a < 0) return { ok: false, error: '请输入有效年龄' };
    if (unit === 'month') {
      if (a > 12) return { ok: false, error: '月龄模式支持 0–12 个月，超过请切换为岁' };
      if (!Number.isFinite(birth) || birth <= 0) return { ok: false, error: '请输入有效出生体重' };
      if (a <= 6) return { ok: true, kg: birth + a * 0.7, formula: fmt(birth) + '＋' + fmt(a) + '×0.7', ageText: fmt(a) + ' 个月' };
      return { ok: true, kg: 6 + a * 0.25, formula: '6＋' + fmt(a) + '×0.25', ageText: fmt(a) + ' 个月' };
    }
    if (a < 1 || a > 12) return { ok: false, error: '岁数模式支持 1–12 岁；不足 1 岁请切换为月龄' };
    if (a <= 6) return { ok: true, kg: a * 2 + 8, formula: fmt(a) + '×2＋8', ageText: fmt(a) + ' 岁' };
    return { ok: true, kg: (a * 7 - 5) / 2, formula: '（' + fmt(a) + '×7－5）÷2', ageText: fmt(a) + ' 岁' };
  }
  function calcDose157(drug, kg) {
    if (!drug || !(kg > 0)) return null;
    var dailyLow = kg * drug.low, dailyHigh = kg * drug.high;
    var eachLow = dailyLow / drug.freq, eachHigh = dailyHigh / drug.freq;
    return {
      dailyLow: dailyLow, dailyHigh: dailyHigh, eachLow: eachLow, eachHigh: eachHigh,
      ratioLow: eachLow / drug.spec, ratioHigh: eachHigh / drug.spec
    };
  }

  var weightUi157 = { unit: 'month', age: '6', birth: '3', result: null, drugId: '' };
  function selectedDrug157() {
    var id = weightUi157.drugId;
    return drugs157.find(function (d) { return d.id === id; }) || null;
  }
  function doseResultHtml157() {
    var result = weightUi157.result, drug = selectedDrug157();
    if (!result || !result.ok || !drug) return '';
    var d = calcDose157(drug, result.kg);
    if (!d) return '';
    return '<div class="yb157-dose-result">' +
      '<div class="yb157-result-kicker">已选药物 · ' + esc(drug.name) + '</div>' +
      '<strong>' + fmt(d.ratioLow) + (d.ratioHigh !== d.ratioLow ? '–' + fmt(d.ratioHigh) : '') + ' ' + esc(drug.unit) + '／次</strong>' +
      '<p>儿童剂量 ' + fmt(drug.low) + (drug.high !== drug.low ? '–' + fmt(drug.high) : '') + ' mg/kg/日；每日 ' + drug.freq + ' 次。</p>' +
      '<p>每日总量 ' + fmt(d.dailyLow) + (d.dailyHigh !== d.dailyLow ? '–' + fmt(d.dailyHigh) : '') + ' mg；每次 ' + fmt(d.eachLow) + (d.eachHigh !== d.eachLow ? '–' + fmt(d.eachHigh) : '') + ' mg。</p>' +
      '<p>换算：每次剂量 ÷ 每' + esc(drug.unit) + ' ' + fmt(drug.spec) + ' mg。请同时核对说明书最大剂量、年龄限制与医嘱。</p></div>';
  }
  function weightDialogHtml157() {
    var r = weightUi157.result;
    return '<div class="yb157-dialog-head"><div><span>FUNCTION 01</span><h2>儿童体重计算</h2></div><button type="button" class="yb157-icon-btn" data-yb157-close="weight" aria-label="关闭">×</button></div>' +
      '<div class="yb157-dialog-body">' +
        '<div class="yb157-seg" role="group" aria-label="年龄单位"><button type="button" data-yb157-age-unit="month" class="' + (weightUi157.unit === 'month' ? 'is-on' : '') + '">月龄</button><button type="button" data-yb157-age-unit="year" class="' + (weightUi157.unit === 'year' ? 'is-on' : '') + '">岁</button></div>' +
        '<label class="yb157-field"><span>儿童年龄</span><input id="yb157Age" type="number" inputmode="decimal" min="0" step="0.1" value="' + esc(weightUi157.age) + '" placeholder="输入数字"></label>' +
        (weightUi157.unit === 'month' ? '<label class="yb157-field"><span>出生体重（kg）</span><input id="yb157BirthWeight" type="number" inputmode="decimal" min="0.1" step="0.1" value="' + esc(weightUi157.birth) + '"></label>' : '') +
        '<button type="button" class="yb157-primary" data-yb157-action="calc-weight">计算标准体重</button>' +
        (r && r.ok ? '<div class="yb157-weight-result" aria-live="polite"><span>' + esc(r.ageText) + ' · 估算标准体重</span><strong>' + fmt(r.kg) + ' kg</strong><p>体重(kg)＝' + esc(r.formula) + '</p></div>' : (r && r.error ? '<p class="yb157-error" role="alert">' + esc(r.error) + '</p>' : '')) +
        '<button type="button" class="yb157-secondary" data-yb157-action="choose-drug">选择药物</button>' +
        doseResultHtml157() +
        '<p class="yb157-medical-note">仅用于教学与剂量换算核对，不替代处方。实际用药须遵医嘱并核对药品说明书。</p>' +
      '</div>';
  }
  function ensureDialog157(id, extraClass) {
    var root = byId(id);
    if (root) return root;
    root = document.createElement('div');
    root.id = id; root.className = 'yb157-modal ' + (extraClass || ''); root.hidden = true;
    root.innerHTML = '<div class="yb157-modal-backdrop" data-yb157-close="' + (id === 'yb157DrugDialog' ? 'drug' : 'weight') + '"></div><section class="yb157-dialog-card" role="dialog" aria-modal="true"></section>';
    document.body.appendChild(root);
    return root;
  }
  function renderWeightDialog157() {
    var root = ensureDialog157('yb157DrugWeightDialog');
    root.querySelector('.yb157-dialog-card').innerHTML = weightDialogHtml157();
    root.hidden = false;
    updateModals157();
  }
  function closeWeight157() { var r = byId('yb157DrugWeightDialog'); if (r) r.hidden = true; }
  function drugDialogHtml157() {
    var list = drugs157.length ? drugs157.map(function (d) {
      return '<button type="button" class="yb157-drug-option" data-yb157-drug-select="' + esc(d.id) + '"><span><strong>' + esc(d.name) + '</strong><small>' + fmt(d.spec) + ' mg／' + esc(d.unit) + ' · ' + fmt(d.low) + (d.high !== d.low ? '–' + fmt(d.high) : '') + ' mg/kg/日 · 每日' + d.freq + '次</small></span><b>选用</b></button>';
    }).join('') : '<p class="yb157-empty">还没有药物，请在下方录入第一种。</p>';
    return '<div class="yb157-dialog-head"><div><span>MEDICINE LIBRARY</span><h2>选择药物</h2></div><button type="button" class="yb157-icon-btn" data-yb157-close="drug" aria-label="关闭">×</button></div>' +
      '<div class="yb157-dialog-body"><div class="yb157-drug-list">' + list + '</div>' +
      '<div class="yb157-form-title">手动录入药物</div>' +
      '<label class="yb157-field"><span>药物名</span><input id="yb157DrugName" maxlength="60" placeholder="如：阿莫西林颗粒"></label>' +
      '<div class="yb157-form-grid"><label class="yb157-field"><span>标准含量（mg）</span><input id="yb157DrugSpec" type="number" inputmode="decimal" min="0" step="any" placeholder="250"></label><label class="yb157-field"><span>每单位</span><select id="yb157DrugUnit"><option>包</option><option>支</option><option>瓶</option><option>颗</option><option>片</option></select></label></div>' +
      '<div class="yb157-form-grid"><label class="yb157-field"><span>剂量下限 mg/kg/日</span><input id="yb157DrugLow" type="number" inputmode="decimal" min="0" step="any" placeholder="20"></label><label class="yb157-field"><span>剂量上限 mg/kg/日</span><input id="yb157DrugHigh" type="number" inputmode="decimal" min="0" step="any" placeholder="40"></label></div>' +
      '<label class="yb157-field"><span>每日服用次数</span><input id="yb157DrugFreq" type="number" inputmode="numeric" min="1" max="12" step="1" value="3"></label>' +
      '<button type="button" class="yb157-primary" data-yb157-action="save-drug">保存并选用</button>' +
      '<p class="yb157-medical-note">剂量按“每日总量 ÷ 每日次数”计算每次量，再除以每单位标准含量得到每次服用比例。</p></div>';
  }
  function openDrugDialog157() {
    var root = ensureDialog157('yb157DrugDialog', 'yb157-modal-nested');
    root.querySelector('.yb157-dialog-card').innerHTML = drugDialogHtml157();
    root.hidden = false;
    updateModals157();
  }
  function closeDrug157() { var r = byId('yb157DrugDialog'); if (r) r.hidden = true; }
  function saveDrug157() {
    var name = (byId('yb157DrugName') || {}).value || '';
    var spec = Number((byId('yb157DrugSpec') || {}).value);
    var low = Number((byId('yb157DrugLow') || {}).value);
    var highRaw = (byId('yb157DrugHigh') || {}).value;
    var high = highRaw === '' ? low : Number(highRaw);
    var freq = Number((byId('yb157DrugFreq') || {}).value);
    if (!name.trim() || !(spec > 0) || !(low > 0) || !(high >= low) || !(freq >= 1)) {
      toast157('请完整填写药名、标准含量、有效剂量范围与每日次数', 'error'); return;
    }
    var d = { id: 'drug_' + Date.now().toString(36), name: name.trim().slice(0, 60), spec: spec, unit: (byId('yb157DrugUnit') || {}).value || '包', low: low, high: high, freq: Math.min(12, Math.round(freq)) };
    drugs157.push(d); writeJson157(DRUG_KEY, drugs157);
    weightUi157.drugId = d.id;
    closeDrug157(); renderWeightDialog157();
    toast157('药物已保存并完成换算', 'success');
  }

  function defaultScale157(kind) {
    var vals = kind === 'age' ? [0, 1, 6, 12] : [0, 10, 20, 40];
    return { mode: 'segment', points: vals.map(function (v) { return { value: v, text: '' }; }), segments: vals.slice(1).map(function () { return ''; }) };
  }
  var scaleStore157 = readJson157(SCALE_KEY, null);
  if (!scaleStore157 || typeof scaleStore157 !== 'object') scaleStore157 = { age: defaultScale157('age'), weight: defaultScale157('weight') };
  ['age', 'weight'].forEach(function (kind) {
    var s = scaleStore157[kind];
    if (!s || !Array.isArray(s.points) || s.points.length < 2) scaleStore157[kind] = defaultScale157(kind);
    else {
      s.mode = s.mode === 'point' ? 'point' : 'segment';
      s.points = s.points.map(function (p) { return { value: num(p && p.value), text: String(p && p.text || '').slice(0, 300) }; });
      if (!Array.isArray(s.segments)) s.segments = [];
      while (s.segments.length < s.points.length - 1) s.segments.push('');
      s.segments = s.segments.slice(0, s.points.length - 1).map(function (x) { return String(x || '').slice(0, 300); });
    }
  });
  var scaleUi157 = { kind: 'age', title: '', pop: null };
  function currentScale157() { return scaleStore157[scaleUi157.kind]; }
  function scaleUnit157() { return scaleUi157.kind === 'age' ? '岁' : 'kg'; }
  function saveScale157() { writeJson157(SCALE_KEY, scaleStore157); }
  function scalePointLabel157(p) { return fmt(p.value) + ' ' + scaleUnit157(); }
  function scaleTrackHtml157() {
    var s = currentScale157(), pts = s.points, n = pts.length;
    var minW = n > 6 ? ((n - 1) * 76) + 'px' : '100%';
    var pad = '38px', span = 'calc(100% - 76px)';
    var pointsHtml = pts.map(function (p, i) {
      var r = n <= 1 ? 0.5 : (i / (n - 1));
      var leftCss = 'calc(' + pad + ' + ' + span + ' * ' + r.toFixed(5) + ')';
      var inner = '<i></i><strong data-yb157-point-label="' + i + '">' + esc(scalePointLabel157(p)) + '</strong>' + (p.text ? '<small>' + esc(p.text) + '</small>' : '');
      if (s.mode === 'point') return '<button type="button" class="yb157-scale-point" data-yb157-scale-point="' + i + '" style="left:' + leftCss + '" aria-label="编辑节点 ' + esc(scalePointLabel157(p)) + '">' + inner + '</button>';
      return '<span class="yb157-scale-point is-static" data-yb157-scale-static="1" style="left:' + leftCss + '">' + inner + '</span>';
    }).join('');
    var segHtml = s.segments.map(function (text, i) {
      var rL = i / (n - 1), wF = 1 / (n - 1);
      var leftCss = 'calc(' + pad + ' + ' + span + ' * ' + rL.toFixed(5) + ')';
      var widthCss = 'calc(' + span + ' * ' + wF.toFixed(5) + ')';
      var label = scalePointLabel157(pts[i]) + '–' + scalePointLabel157(pts[i + 1]);
      var inner = '<span class="yb157-segment-line"></span><strong data-yb157-seg-label="' + i + '">' + esc(label) + '</strong>' + (text ? '<small>' + esc(text) + '</small>' : '');
      var cls = 'yb157-scale-segment' + (text ? ' has-note' : '') + (s.mode === 'segment' ? '' : ' is-static');
      if (s.mode === 'segment') return '<button type="button" class="' + cls + '" data-yb157-scale-segment="' + i + '" style="left:' + leftCss + ';width:' + widthCss + '" aria-label="编辑区间 ' + esc(label) + '">' + inner + '</button>';
      return '<span class="' + cls + '" data-yb157-scale-static="1" style="left:' + leftCss + ';width:' + widthCss + '">' + inner + '</span>';
    }).join('');
    return '<div class="yb157-scale-scroll"><div class="yb157-scale-track" style="min-width:' + minW + '">' + segHtml + pointsHtml + '</div></div>';
  }
  function scaleEditorHtml157() {
    var s = currentScale157();
    var nodes = s.points.map(function (p, i) {
      return '<label class="yb157-node-field"><span>点 ' + (i + 1) + '</span><input type="number" inputmode="decimal" step="any" value="' + esc(p.value) + '" data-yb157-node-value="' + i + '" aria-label="节点 ' + (i + 1) + ' 数值"><b>' + scaleUnit157() + '</b></label>';
    }).join('');
    return '<div class="yb157-tool-subhead"><button type="button" class="yb157-back-text" data-yb157-action="tool-home">‹ 功能区</button><span>FUNCTION 02</span></div>' +
      '<h2 class="yb157-scale-title">年龄／体重剂量尺</h2><p class="yb157-tool-desc">节点值决定区间；提示内容可按点或按线段记录。端点只显示具体值，不显示范围。</p>' +
      '<label class="yb157-field"><span>标题／药物名（可选）</span><input id="yb157ScaleName" maxlength="60" value="' + esc(scaleUi157.title) + '" placeholder="如：某药儿童剂量"></label>' +
      '<div class="yb157-seg yb157-kind-seg"><button type="button" data-yb157-scale-kind="age" class="' + (scaleUi157.kind === 'age' ? 'is-on' : '') + '">年龄段</button><button type="button" data-yb157-scale-kind="weight" class="' + (scaleUi157.kind === 'weight' ? 'is-on' : '') + '">体重区间</button></div>' +
      '<div class="yb157-seg"><button type="button" data-yb157-scale-mode="point" class="' + (s.mode === 'point' ? 'is-on' : '') + '">按点提示</button><button type="button" data-yb157-scale-mode="segment" class="' + (s.mode === 'segment' ? 'is-on' : '') + '">按区间提示</button></div>' +
      '<p class="yb157-scale-rule">' + (s.mode === 'point' ? '当前只能点击具体节点；线段用于展示自动范围。' : '当前只能点击点与点之间的线段；节点不可点击，数值在下方修改。') + '</p>' +
      '<div class="yb157-scale-stage" id="yb157ScaleStage">' + scaleTrackHtml157() + '<div id="yb157ScalePopover" class="yb157-scale-popover" hidden></div></div>' +
      '<div class="yb157-node-head"><strong>节点设置</strong><span>修改后自动生成相邻区间</span></div><div class="yb157-node-grid">' + nodes + '</div>' +
      '<div class="yb157-node-actions"><button type="button" class="yb157-secondary" data-yb157-action="scale-add">添加节点</button><button type="button" class="yb157-quiet" data-yb157-action="scale-remove" ' + (s.points.length <= 2 ? 'disabled' : '') + '>减少末点</button></div>' +
      '<p class="yb157-medical-note">这里只记录剂量提示，不自动给出医疗建议；填入的内容请与处方或说明书核对。</p>';
  }
  function ensureTools157() {
    var root = byId('yb157Tools');
    if (root) return root;
    root = document.createElement('section'); root.id = 'yb157Tools'; root.className = 'yb157-tools'; root.hidden = true;
    root.setAttribute('aria-label', '医背功能区');
    root.innerHTML = '<header class="yb157-tools-header"><button type="button" class="yb157-icon-btn" data-yb157-action="close-tools" aria-label="返回复习档案">‹</button><div><span>YIBEI TOOLS</span><h1>功能区</h1></div><i></i></header><main class="yb157-tools-main" id="yb157ToolsMain"></main>';
    document.body.appendChild(root);
    return root;
  }
  function renderToolHome157() {
    var main = byId('yb157ToolsMain'); if (!main) return;
    main.innerHTML = '<p class="yb157-tools-lead">把常用换算与分段提示放在一处，少翻书，也少心算。</p>' +
      '<button type="button" class="yb157-tool-card" data-yb157-action="open-weight"><span class="yb157-tool-no">01</span><span><strong>儿童体重计算</strong><small>按月龄或年龄估算标准体重，并继续换算已保存药物的每次用量。</small></span><b>›</b></button>' +
      '<button type="button" class="yb157-tool-card" data-yb157-action="open-scale"><span class="yb157-tool-no">02</span><span><strong>年龄／体重剂量尺</strong><small>自由设置 n 个节点，按点或按区间记录不同剂量提示。</small></span><b>›</b></button>';
  }
  function renderScale157() {
    var main = byId('yb157ToolsMain'); if (!main) return;
    var st = main.scrollTop;
    scaleUi157.pop = null;
    main.innerHTML = scaleEditorHtml157();
    main.scrollTop = st;
  }
  function renderWeightDialogPreserving157() {
    renderWeightDialog157();
    var card = document.querySelector('#yb157DrugWeightDialog .yb157-dialog-body');
    updateModals157();
    if (card) card.scrollTop = card.scrollTop;
  }
  function updateModals157() {
    ['yb157DrugWeightDialog', 'yb157DrugDialog'].forEach(function (id) {
      var m = byId(id);
      if (!m || m.hidden) return;
      var vp = viewport157();
      m.style.top = Math.round(vp.top) + 'px';
      m.style.bottom = 'auto';
      m.style.boxSizing = 'border-box';
      m.style.height = Math.round(vp.height) + 'px';
      m.style.padding = '8px 12px';
      m.style.alignItems = 'center';
      var card = m.querySelector('.yb157-dialog-card');
      if (card) { card.style.maxHeight = Math.max(220, Math.round(vp.height - 16)) + 'px'; }
    });
  }
  function openTools157() {
    var root = ensureTools157(); renderToolHome157(); root.hidden = false;
    document.body.classList.add('yb157-tools-open');
  }
  function closeTools157() {
    var root = byId('yb157Tools'); if (root) root.hidden = true;
    document.body.classList.remove('yb157-tools-open');
    closeWeight157(); closeDrug157();
  }
  function layoutScalePopover157() {
    var pop = byId('yb157ScalePopover'), stg = byId('yb157ScaleStage'), main = byId('yb157ToolsMain');
    if (!pop || pop.hidden || !stg || !main || !scaleUi157.pop) return;
    var btnSel = scaleUi157.pop.type === 'point' ? '[data-yb157-scale-point="' + scaleUi157.pop.index + '"]' : '[data-yb157-scale-segment="' + scaleUi157.pop.index + '"]';
    var target = stg.querySelector(btnSel);
    if (!target) return;
    var vp = viewport157(), sr = stg.getBoundingClientRect(), tr = target.getBoundingClientRect();
    var pw = Math.min(256, stg.clientWidth - 16);
    pop.style.width = pw + 'px';
    var left = tr.left - sr.left + tr.width / 2 - pw / 2;
    left = Math.max(8, Math.min(stg.clientWidth - pw - 8, left));
    pop.style.left = Math.round(left) + 'px';
    var popH = pop.offsetHeight || 170;
    /* 优先放线段下方；若下方已被键盘或屏幕底边遮挡且上方放得下，则放线段上方，仍保持紧邻 */
    var belowFits = tr.bottom + 8 + popH <= vp.bottom - 12;
    var aboveFits = tr.top - popH - 8 >= vp.top + 108;
    if (!belowFits && aboveFits) pop.style.top = Math.round(tr.top - sr.top - popH - 8) + 'px';
    else pop.style.top = Math.round(tr.bottom - sr.top + 8) + 'px';
    var pr = pop.getBoundingClientRect(), bottomLimit = vp.bottom - 12, topLimit = vp.top + 108;
    if (pr.bottom > bottomLimit) main.scrollTop += Math.ceil(pr.bottom - bottomLimit);
    pr = pop.getBoundingClientRect();
    if (pr.top < topLimit) main.scrollTop -= Math.ceil(topLimit - pr.top);
  }
  function openScalePopover157(type, index, target) {
    var pop = byId('yb157ScalePopover'), stage = byId('yb157ScaleStage');
    if (!pop || !stage) return;
    var s = currentScale157(), isPoint = type === 'point';
    var label = isPoint ? scalePointLabel157(s.points[index]) : scalePointLabel157(s.points[index]) + '–' + scalePointLabel157(s.points[index + 1]);
    var text = isPoint ? s.points[index].text : s.segments[index];
    pop.innerHTML = '<div class="yb157-pop-head"><strong>' + esc(label) + '</strong><button type="button" data-yb157-action="scale-pop-close" aria-label="关闭提示">×</button></div><textarea id="yb157ScaleText" rows="2" maxlength="300" placeholder="输入该' + (isPoint ? '节点' : '区间') + '的剂量或提示">' + esc(text) + '</textarea><button type="button" class="yb157-primary" data-yb157-action="scale-pop-save">保存提示</button>';
    pop.hidden = false; scaleUi157.pop = { type: type, index: index };
    var sr = stage.getBoundingClientRect(), tr = target.getBoundingClientRect();
    var pw = Math.min(256, stage.clientWidth - 16);
    pop.style.width = pw + 'px';
    var left = tr.left - sr.left + tr.width / 2 - pw / 2;
    left = Math.max(8, Math.min(stage.clientWidth - pw - 8, left));
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(tr.bottom - sr.top + 8) + 'px';
    requestAnimationFrame(layoutScalePopover157);
    window.setTimeout(layoutScalePopover157, 120);
    window.setTimeout(layoutScalePopover157, 360);
  }
  function closeScalePopover157() { var p = byId('yb157ScalePopover'); if (p) p.hidden = true; scaleUi157.pop = null; }
  function saveScalePopover157() {
    var pop = scaleUi157.pop, area = byId('yb157ScaleText');
    if (!pop || !area) return;
    var s = currentScale157(), text = area.value.trim().slice(0, 300);
    if (pop.type === 'point') s.points[pop.index].text = text; else s.segments[pop.index] = text;
    saveScale157(); scaleUi157.pop = null; renderScale157();
  }

  function mountStatsEntry157() {
    var stage = byId('statsStage'); if (!stage) return;
    var btn = byId('yb157ToolsEntry');
    if (!btn) {
      btn = document.createElement('button'); btn.type = 'button'; btn.id = 'yb157ToolsEntry'; btn.className = 'yb157-tools-entry';
      btn.setAttribute('data-yb157-action', 'open-tools');
      btn.innerHTML = '<span class="yb157-entry-mark">＋</span><span><strong>功能区</strong><small>儿童体重 · 药物换算 · 剂量分段尺</small></span><b>进入</b>';
    }
    if (stage.firstChild !== btn) stage.insertBefore(btn, stage.firstChild);
  }
  if (typeof renderStats === 'function') {
    var __baseRenderStats157 = renderStats;
    renderStats = function () {
      var ret = __baseRenderStats157.apply(this, arguments);
      try { mountStatsEntry157(); } catch (e) {}
      return ret;
    };
  }
  if (typeof __v154AfterView === 'function') {
    __v154AfterView(function (prev, view) { if (view === 'stats') mountStatsEntry157(); else closeTools157(); });
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var ageUnit = t.closest('[data-yb157-age-unit]');
    if (ageUnit) {
      weightUi157.age = (byId('yb157Age') || {}).value || weightUi157.age;
      weightUi157.birth = (byId('yb157BirthWeight') || {}).value || weightUi157.birth;
      weightUi157.unit = ageUnit.getAttribute('data-yb157-age-unit');
      weightUi157.result = null; renderWeightDialog157(); return;
    }
    var drugSelect = t.closest('[data-yb157-drug-select]');
    if (drugSelect) {
      weightUi157.drugId = drugSelect.getAttribute('data-yb157-drug-select');
      closeDrug157(); renderWeightDialog157(); return;
    }
    var point = t.closest('[data-yb157-scale-point]');
    if (point && currentScale157().mode === 'point') { openScalePopover157('point', Number(point.getAttribute('data-yb157-scale-point')), point); return; }
    var segment = t.closest('[data-yb157-scale-segment]');
    if (segment && currentScale157().mode === 'segment') { openScalePopover157('segment', Number(segment.getAttribute('data-yb157-scale-segment')), segment); return; }
    var kind = t.closest('[data-yb157-scale-kind]');
    if (kind) { scaleUi157.title = (byId('yb157ScaleName') || {}).value || ''; scaleUi157.kind = kind.getAttribute('data-yb157-scale-kind'); scaleUi157.pop = null; renderScale157(); return; }
    var mode = t.closest('[data-yb157-scale-mode]');
    if (mode) { scaleUi157.title = (byId('yb157ScaleName') || {}).value || ''; currentScale157().mode = mode.getAttribute('data-yb157-scale-mode'); saveScale157(); renderScale157(); return; }
    var closer = t.closest('[data-yb157-close]');
    if (closer) {
      var what = closer.getAttribute('data-yb157-close');
      if (what === 'drug') closeDrug157(); else closeWeight157();
      return;
    }
    var actionEl = t.closest('[data-yb157-action]');
    if (!actionEl) return;
    var action = actionEl.getAttribute('data-yb157-action');
    if (action === 'open-tools') openTools157();
    else if (action === 'close-tools') closeTools157();
    else if (action === 'tool-home') renderToolHome157();
    else if (action === 'open-weight') renderWeightDialog157();
    else if (action === 'open-scale') renderScale157();
    else if (action === 'calc-weight') {
      weightUi157.age = (byId('yb157Age') || {}).value || '';
      weightUi157.birth = (byId('yb157BirthWeight') || {}).value || weightUi157.birth;
      weightUi157.result = calcWeight157(weightUi157.age, weightUi157.unit, weightUi157.birth);
      renderWeightDialog157();
    }
    else if (action === 'choose-drug') {
      if (!weightUi157.result || !weightUi157.result.ok) { toast157('请先计算标准体重', 'info'); return; }
      openDrugDialog157();
    }
    else if (action === 'save-drug') saveDrug157();
    else if (action === 'scale-add') {
      var s = currentScale157(), pts = s.points, last = pts[pts.length - 1].value;
      scaleUi157.title = (byId('yb157ScaleName') || {}).value || '';
      pts.push({ value: last + (scaleUi157.kind === 'age' ? 1 : 5), text: '' }); s.segments.push(''); saveScale157(); renderScale157();
    }
    else if (action === 'scale-remove') {
      var sr = currentScale157();
      if (sr.points.length > 2) { scaleUi157.title = (byId('yb157ScaleName') || {}).value || ''; sr.points.pop(); sr.segments.pop(); saveScale157(); renderScale157(); }
    }
    else if (action === 'scale-pop-close') closeScalePopover157();
    else if (action === 'scale-pop-save') saveScalePopover157();
  }, false);
  function syncNodeLabelsDom157(i) {
    var stg = byId('yb157ScaleStage'), s = currentScale157();
    if (!stg) return;
    var pl = stg.querySelector('[data-yb157-point-label="' + i + '"]');
    if (pl) pl.textContent = scalePointLabel157(s.points[i]);
    if (i - 1 >= 0) {
      var sl = stg.querySelector('[data-yb157-seg-label="' + (i - 1) + '"]');
      if (sl) sl.textContent = scalePointLabel157(s.points[i - 1]) + '–' + scalePointLabel157(s.points[i]);
    }
    if (i < s.points.length - 1) {
      var sr = stg.querySelector('[data-yb157-seg-label="' + i + '"]');
      if (sr) sr.textContent = scalePointLabel157(s.points[i]) + '–' + scalePointLabel157(s.points[i + 1]);
    }
  }
  document.addEventListener('input', function (e) {
    var input = e.target && e.target.closest ? e.target.closest('[data-yb157-node-value]') : null;
    if (!input) return;
    var raw = input.value;
    if (!raw || /[.\-]$/.test(raw)) return;
    var i = Number(input.getAttribute('data-yb157-node-value')), s = currentScale157(), val = Number(raw);
    var prev = i > 0 ? s.points[i - 1].value : -Infinity, next = i < s.points.length - 1 ? s.points[i + 1].value : Infinity;
    if (!Number.isFinite(val) || val <= prev || val >= next) return;
    s.points[i].value = val; saveScale157(); syncNodeLabelsDom157(i);
  }, false);
  document.addEventListener('change', function (e) {
    var input = e.target && e.target.closest ? e.target.closest('[data-yb157-node-value]') : null;
    if (input) {
      var i = Number(input.getAttribute('data-yb157-node-value')), s = currentScale157(), val = Number(input.value);
      var prev = i > 0 ? s.points[i - 1].value : -Infinity, next = i < s.points.length - 1 ? s.points[i + 1].value : Infinity;
      if (!Number.isFinite(val) || val <= prev || val >= next) { toast157('节点值需按从小到大排列', 'error'); renderScale157(); return; }
      scaleUi157.title = (byId('yb157ScaleName') || {}).value || '';
      s.points[i].value = val; saveScale157(); renderScale157(); return;
    }
    if (e.target && e.target.id === 'yb157ScaleName') scaleUi157.title = e.target.value;
  }, false);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (byId('yb157DrugDialog') && !byId('yb157DrugDialog').hidden) closeDrug157();
    else if (byId('yb157DrugWeightDialog') && !byId('yb157DrugWeightDialog').hidden) closeWeight157();
    else if (byId('yb157Tools') && !byId('yb157Tools').hidden) closeTools157();
  });

  window.__ybV157 = {
    version: '1.57',
    calcWeight: calcWeight157,
    calcDose: calcDose157,
    hydrateReviewImages: hydrateReviewImages157,
    positionMemoBar: positionMemoBar157,
    keepMemoCaret: keepMemoCaret157,
    scheduleEditorConfirm: scheduleEditorConfirm157,
    openTools: openTools157,
    closeTools: closeTools157,
    getDrugs: function () { return drugs157.slice(); },
    getScale: function () { return JSON.parse(JSON.stringify(scaleStore157)); },
    getWeightUi: function () { return JSON.parse(JSON.stringify(weightUi157)); },
    memoCaretPos: memoCaretPos157,
    applyEditorConfirm: applyEditorConfirm157,
    startReviewUnitIds: function (ids) { try { startReviewSession({ unitIds: ids, label: '知识点抽背' }); } catch (e) {} }
  };
  mountStatsEntry157();
})();

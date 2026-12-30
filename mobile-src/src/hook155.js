/* ==========================================================================
 * 医背 1.55 · 编辑器图片交互精修层（hook155.js）
 * 注入位置：hook154 之后、boot() 之前（主 IIFE 内，不包装 switchView、不新增轮询定时器）
 * 职责（对应 M01 知识点编辑器 CRUD 卡）：
 *   1. 单击图片任意部位不聚焦编辑器、不弹软键盘，弹紧邻悬浮组（放大/翻面/删除）；
 *   2. 图片禁止通过键盘 Backspace / Delete 删除，只能通过悬浮组「删除图片」按钮删除；
 *   3. 图片下一行回车符行（<p><br></p>）保持原生可点击续写（点该行拉起光标与键盘）；
 *   4. 长按图片不弹 iOS 系统默认复制/分享菜单，避免抢焦点弹键盘。
 * ========================================================================== */
(function () {
  'use strict';

  var lastToastAt = 0;
  function tipLockedImage() {
    var now = Date.now();
    if (now - lastToastAt < 2600) return;
    lastToastAt = now;
    try {
      if (typeof toast === 'function') toast('图片已防误删保护：请单击图片，在悬浮按钮中点「删除图片」', 'info', 2600);
    } catch (e) {}
  }

  function editorRoot() {
    return document.getElementById('editorContent');
  }

  function isEditorImg(node) {
    if (!node || node.nodeType !== 1) return null;
    var img = node.closest ? node.closest('#editorContent img') : null;
    if (!img) return null;
    if (img.closest('.modal-root, .v151-iv-backdrop, #v154IconGate')) return null;
    return img;
  }

  function blurActiveInput() {
    try {
      var ae = document.activeElement;
      if (ae && (ae.isContentEditable || /^(INPUT|TEXTAREA)$/.test(ae.tagName))) {
        if (ae.blur) ae.blur();
      }
    } catch (e) {}
  }

  function triggerImgBar(img, x, y) {
    var now = Date.now();
    if (now - (window.__ybLastImgBarTs || 0) < 140) return; /* 去重：hook154 click 或本层已弹 */
    window.__ybImgTapAt155 = now;
    window.__ybLastImgBarTs = now;
    blurActiveInput();
    if (typeof window.__ybShowImgBar155 === 'function') {
      try { window.__ybShowImgBar155(img, x, y); } catch (e) {}
    }
  }

  /* ------------------------------------------------------------------
   * 1. 阻止点图片时 contenteditable 获取焦点 / 移动光标（iOS 键盘弹起的源头）
   *    pointerdown 与 mousedown 都 preventDefault；再通过 pointerup 位移判断单击兜底弹悬浮组
   * ------------------------------------------------------------------ */
  var pressInfo = null;
  document.addEventListener('pointerdown', function (e) {
    if (e.button != null && e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('#v154ImgBar')) return; /* 悬浮组内部自带防冒泡 */
    var img = e.target ? isEditorImg(e.target) : null;
    if (!img) return;
    pressInfo = { img: img, x: e.clientX || 0, y: e.clientY || 0, t: Date.now(), id: e.pointerId };
    window.__ybImgTapAt155 = Date.now();
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    blurActiveInput();
  }, true);

  document.addEventListener('mousedown', function (e) {
    if (e.button != null && e.button !== 0) return;
    var img = e.target ? isEditorImg(e.target) : null;
    if (!img) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    blurActiveInput();
  }, true);

  document.addEventListener('touchstart', function (e) {
    var img = e.target ? isEditorImg(e.target) : null;
    if (!img || !e.touches || !e.touches.length) return;
    window.__ybImgTapAt155 = Date.now();
    if (e.cancelable && document.activeElement && (document.activeElement.isContentEditable || /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName))) {
      e.preventDefault();
    }
    blurActiveInput();
  }, { capture: true, passive: false });

  document.addEventListener('pointerup', function (e) {
    var info = pressInfo;
    pressInfo = null;
    var img = e.target ? isEditorImg(e.target) : null;
    if (!img && info && info.img && info.img.isConnected) {
      /* 有些 WebKit 在 preventDefault 后 pointerup target 变成 document，回退用命中点判断 */
      try { img = isEditorImg(document.elementFromPoint(e.clientX, e.clientY)); } catch (err) {}
    }
    if (!img) return;
    var x = e.clientX || 0, y = e.clientY || 0;
    if (info) {
      var moved = Math.hypot(x - info.x, y - info.y);
      var dt = Date.now() - info.t;
      if (moved > 12 || dt > 650) return; /* 滑动列表或长按，不当单击处理 */
    }
    window.__ybImgTapAt155 = Date.now();
    triggerImgBar(img, x, y);
  }, true);

  document.addEventListener('contextmenu', function (e) {
    var img = e.target ? isEditorImg(e.target) : null;
    if (!img) return;
    e.preventDefault();
    e.stopPropagation();
    triggerImgBar(img, e.clientX || window.innerWidth / 2, e.clientY || 120);
  }, true);

  /* ------------------------------------------------------------------
   * 2. 键盘删除保护：线性占位符模型精确判断本次删除区间是否包含 <img>
   *    同步监听 keydown（物理键盘）与 beforeinput（iOS 软键盘 deleteContentBackward / Forward）
   * ------------------------------------------------------------------ */
  function isProtectedAtom(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName === 'IMG') return true;
    if (el.classList && el.classList.contains('flip-chip') && el.getAttribute('data-flip-kind') === 'image') return true;
    if (el.classList && el.classList.contains('flip-chip') && el.querySelector('img')) return true;
    return false;
  }

  /* 折叠光标向左/右查找紧邻的可编辑位置内容（跳过空容器与文本空白边界） */
  function adjacentElementAtCaret(root, container, offset, dir) {
    /* 同元素内部直接看相邻 child */
    if (container.nodeType === 1) {
      var kids = container.childNodes;
      var idx = dir < 0 ? offset - 1 : offset;
      /* 若紧挨的是文本节点，看它是否已耗尽 */
      while (idx >= 0 && idx < kids.length) {
        var c = kids[idx];
        if (c.nodeType === 3) {
          var txt = c.nodeValue || '';
          if (txt.length > 0) return null; /* 挨着文字，删除的是文字 */
          idx += dir;
          continue;
        }
        if (c.nodeType === 1) {
          if (c.tagName === 'BR') return null; /* 挨着换行符，删除的是换行 */
          return c;
        }
        idx += dir;
      }
    }
    if (container.nodeType === 3) {
      var t = container.nodeValue || '';
      if (dir < 0 && offset > 0) return null; /* 文本中间向前删字 */
      if (dir > 0 && offset < t.length) return null; /* 文本中间向后删字 */
    }

    /* 从 container 的边界位置向上找上一个/下一个兄弟节点，并取其最靠内的叶子元素 */
    var node = container;
    while (node && node !== root) {
      var sib = dir < 0 ? node.previousSibling : node.nextSibling;
      if (sib) {
        var n = sib;
        while (n) {
          if (n.nodeType === 3) {
            var s = (n.nodeValue || '').trim();
            if (s.length > 0) return null; /* 相邻是文字内容 */
            n = dir < 0 ? n.previousSibling : n.nextSibling;
            continue;
          }
          if (n.nodeType === 1) {
            if (isProtectedAtom(n)) return n;
            if (n.tagName === 'BR') return null;
            /* 进入块级段落内部：段落合并不会立即删图（若段落内部全是 img 则由快照兜底保护） */
            if (isBlockElement(n)) return null;
            n = dir < 0 ? (n.lastChild || n.previousSibling) : (n.firstChild || n.nextSibling);
            continue;
          }
          break;
        }
      }
      node = node.parentNode;
    }
    return null;
  }

  function isBlockElement(el) {
    return el && el.nodeType === 1 && /^(P|DIV|H1|H2|H3|H4|BLOCKQUOTE|LI|TR|UL|OL|TABLE)$/i.test(el.tagName);
  }

  function selectionInEditor(root) {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    var r = sel.getRangeAt(0);
    if (!root.contains(r.commonAncestorContainer)) return null;
    return { sel: sel, range: r };
  }

  function wouldDeleteImageByWalk(root, dir) {
    var info = selectionInEditor(root);
    if (!info) return false;
    var r = info.range;
    if (!r.collapsed) {
      /* 非折叠选区：严格相交覆盖图片才拦截（只贴着边缘不算） */
      var imgs = root.querySelectorAll('img, .flip-chip');
      for (var i = 0; i < imgs.length; i++) {
        var el = imgs[i];
        if (!isProtectedAtom(el) && el.tagName !== 'IMG') continue;
        var nr = document.createRange();
        try {
          nr.selectNodeContents(el);
          /* el 完全位于选区内（或核心部分被选）即视为包含 */
          var startCmp = r.compareBoundaryPoints(Range.START_TO_START, nr);
          var endCmp = r.compareBoundaryPoints(Range.END_TO_END, nr);
          if (startCmp <= 0 && endCmp >= 0) return true;
        } catch (err) {}
      }
      return false;
    }
    var adj = adjacentElementAtCaret(root, r.startContainer, r.startOffset, dir === 'backward' ? -1 : 1);
    if (adj && isProtectedAtom(adj)) return true;
    /* 光标直接在图片的专属父段里（如 <p><img></p> 内 offset 1），紧邻即 img，上面已拦截 */
    return false;
  }

  var lastDeleteBiAt = 0;
  var snapshotBeforeDelete = '';
  var restoreGuardBusy = false;

  function imgTokenList(root) {
    var list = [];
    var imgs = root.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) {
      list.push(imgs[i].getAttribute('data-media-id') || imgs[i].getAttribute('src') || '');
    }
    return list.sort();
  }

  function blockAutoRestoreNow() {
    if (restoreGuardBusy || !snapshotBeforeDelete) return;
    if (Date.now() < (window.__ybAllowImgDeleteUntil || 0)) return;
    if (Date.now() - lastDeleteBiAt > 350) return;
    var root = editorRoot();
    if (!root) return;
    var beforeImgs = (snapshotBeforeDelete.match(/<img\b/gi) || []).length;
    var nowImgs = root.querySelectorAll('img').length;
    if (nowImgs < beforeImgs) {
      restoreGuardBusy = true;
      var prevFocus = document.activeElement;
      try {
        root.innerHTML = snapshotBeforeDelete;
        if (window.__ybMedia154) window.__ybMedia154.hydrate(root);
        if (typeof notifyEditorChange === 'function') notifyEditorChange();
        tipLockedImage();
      } catch (e) {}
      restoreGuardBusy = false;
      /* 恢复后把光标放回原图片之后的安全位置且不弹键盘 */
      try {
        var allImgs = root.querySelectorAll('img');
        if (allImgs.length) {
          var lastImg = allImgs[allImgs.length - 1];
          var pImg = lastImg.parentNode;
          var nextP = pImg && pImg.nextElementSibling;
          var rg = document.createRange();
          if (nextP) { rg.setStart(nextP, 0); } else if (pImg && pImg.parentNode) { rg.setStart(pImg.parentNode, Array.prototype.indexOf.call(pImg.parentNode.childNodes, pImg) + 1); }
          rg.collapse(true);
          var sel = window.getSelection();
          if (sel) { sel.removeAllRanges(); sel.addRange(rg); }
        }
      } catch (e2) {}
    }
  }

  document.addEventListener('keydown', function (e) {
    var key = e.key;
    var isBk = key === 'Backspace' || key === 'Delete' || (!key && (e.keyCode === 8 || e.keyCode === 46));
    if (!isBk) return;
    if (e.keyCode === 229) return;
    var root = editorRoot();
    if (!root) return;
    var ae = document.activeElement;
    var inEd = (ae === root) || (ae && root.contains(ae)) || !!selectionInEditor(root);
    if (!inEd) return;
    if (Date.now() < (window.__ybAllowImgDeleteUntil || 0)) return;
    /* 每次删除键按下都记录快照，作为软键盘/IME 绕过 keydown 或 beforeinput 时的最终兜底 */
    snapshotBeforeDelete = root.innerHTML;
    lastDeleteBiAt = Date.now();
    var backward = key !== 'Delete' && e.keyCode !== 46;
    if (wouldDeleteImageByWalk(root, backward ? 'backward' : 'forward')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      tipLockedImage();
      setTimeout(function () { blockAutoRestoreNow(); }, 60);
      setTimeout(function () { blockAutoRestoreNow(); }, 220);
      return;
    }
    setTimeout(function () { blockAutoRestoreNow(); }, 60);
    setTimeout(function () { blockAutoRestoreNow(); }, 220);
  }, true);

  document.addEventListener('beforeinput', function (e) {
    var type = e.inputType || '';
    if (type.indexOf('delete') !== 0) return;
    var root = editorRoot();
    if (!root) return;
    if (Date.now() < (window.__ybAllowImgDeleteUntil || 0)) return;
    snapshotBeforeDelete = root.innerHTML;
    lastDeleteBiAt = Date.now();
    var backward = type.indexOf('Forward') === -1;
    if (type === 'deleteByDrag' || type === 'deleteByCut') {
      e.preventDefault();
      e.stopImmediatePropagation();
      tipLockedImage();
      return;
    }
    if (wouldDeleteImageByWalk(root, backward ? 'backward' : 'forward')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      tipLockedImage();
      setTimeout(function () { blockAutoRestoreNow(); }, 60);
      setTimeout(function () { blockAutoRestoreNow(); }, 220);
      return;
    }
    setTimeout(function () { blockAutoRestoreNow(); }, 60);
    setTimeout(function () { blockAutoRestoreNow(); }, 220);
  }, true);

  /* 1.55 卸载/切后台轻量落盘：不 cloneNode、不修复 DOM、不重绘侧边栏，只序列化字符串并立即写 IndexedDB */
  window.__ybCommitLight155 = function () {
    try {
      if (typeof activeUnitId === 'undefined' || !activeUnitId) return false;
      if (typeof currentView !== 'undefined' && currentView !== 'library') return false;
      var ed = document.getElementById('editorContent');
      var u = (typeof getUnit === 'function') ? getUnit(activeUnitId) : null;
      if (u && ed) {
        var title = u.title || '';
        try { if (typeof __m144TitleText === 'function') title = __m144TitleText(); } catch (eT) {}
        var raw = '';
        try { raw = ed.innerHTML || ''; } catch (eH) {}
        var ser = window.__ybMedia154 ? window.__ybMedia154.serializeHtml(null, raw) : raw;
        if (ser !== u.html || title !== u.title) {
          u.html = ser;
          u.title = title;
          u.updatedAt = new Date().toISOString();
          try { if (typeof saveTimer !== 'undefined' && saveTimer) { window.clearTimeout(saveTimer); saveTimer = null; } } catch (eT2) {}
          try { currentEditorDirty = false; } catch (eD) {}
        }
      }
      if (window.__ybStorage154 && typeof window.__ybStorage154.flushNow === 'function') {
        window.__ybStorage154.flushNow();
        return true;
      }
    } catch (e) {}
    return false;
  };


  /* ======================================================================
     1.55 细节优化（不升版本号）：编辑/抽背态视口高度同步 + 禁止窗口级上下滚动
     只锁 window 外层滚动，内部 #editorContent / #reviewContent 正常独立滚动。
     ====================================================================== */
  (function initLayoutLock155() {
    var ticking = false;
    function isLockedScope() {
      var cls = document.body && document.body.classList;
      return !!(cls && (cls.contains('m-editor-open') || cls.contains('v154-review-session')));
    }
    function syncVvh() {
      ticking = false;
      try {
        /* 非键盘态用 innerHeight（不含橡皮筋抖动）；键盘态 mobile.js 会写 --m-vvh */
        var isKb = document.body && document.body.classList.contains('m-kb-open');
        if (!isKb) {
          var vh = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
          if (vh > 0) document.documentElement.style.setProperty('--yb155-vvh', Math.round(vh) + 'px');
        }
        if (isLockedScope() && (window.scrollY || window.pageYOffset || document.documentElement.scrollTop)) {
          window.scrollTo(0, 0);
          if (document.body && document.body.scrollTop) document.body.scrollTop = 0;
          if (document.documentElement && document.documentElement.scrollTop) document.documentElement.scrollTop = 0;
        }
      } catch (e) {}
    }
    function scheduleSync() {
      if (ticking) return;
      ticking = true;
      try { window.requestAnimationFrame(syncVvh); } catch (e) { window.setTimeout(syncVvh, 16); }
    }
    window.addEventListener('scroll', scheduleSync, { passive: true, capture: true });
    window.addEventListener('resize', scheduleSync, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', scheduleSync, { passive: true });
      window.visualViewport.addEventListener('scroll', scheduleSync, { passive: true });
    }
    /* 类切换或节点重绘后校准一次（MutationObserver 仅监听 body class，开销极小） */
    try {
      new MutationObserver(scheduleSync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    } catch (e) {}
    window.__ybLayoutLock155 = { sync: scheduleSync, isLocked: isLockedScope };
    scheduleSync();
  })();

  window.__ybHook155 = { version: '1.55', imgKeyboardGuard: true };
})();

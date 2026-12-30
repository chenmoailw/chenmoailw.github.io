/* ==========================================================================
 * 医背 1.54 · 总装行为层（hook154.js）
 * 注入位置：hook152 之后、boot() 之前（主 IIFE 内，拥有闭包访问权）。
 * 本文件只包含唯一一层 switchView 包装；其它 1.44–1.53 的 switchView 包装已全部移除，
 * 统一通过 __v154BeforeView / __v154AfterView 钩子执行。
 * ========================================================================== */
(function () {
  'use strict';

  var LS_MODE = 'yibei_v154_review_mode';
  function hasNative(name) {
    try {
      var present = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers[name]);
      if (!present) return false;
      if (window.__ybNativeShell && Array.isArray(window.__ybNativeShell.bridges)) {
        return window.__ybNativeShell.bridges.indexOf(name) !== -1;
      }
      return true;
    } catch (e) { return false; }
  }
  function isIosAppShell() {
    try {
      return !!(window.__ybNativeShell || hasNative('yibeiSave') || hasNative('yibeiStorage') || hasNative('yibeiNotify') || hasNative('yibeiDataBackup'));
    } catch (e) { return false; }
  }
  function postNative(name, payload) {
    try {
      if (!hasNative(name)) return false;
      var p = window.webkit.messageHandlers[name].postMessage(payload);
      if (p && typeof p.catch === 'function') p.catch(function (e) { console.warn('[hook154] native post err', name, e); });
      return true;
    } catch (e) { return false; }
  }
  function toast(msg, type, ms) {
    try { showToast(msg, type || 'info', ms || 2200); } catch (e) {}
  }
  function uid(p) { return (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function reducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  /* ======================================================================
     1. 抽背模式（普通 / 快速）+ 上一题 / 下一题 + 已答只读回顾
     ====================================================================== */
  var reviewMode154 = 'normal';
  try {
    var savedMode = localStorage.getItem(LS_MODE);
    if (savedMode === 'fast') reviewMode154 = 'fast';
  } catch (e) {}
  window.__v154GetReviewMode = function () { return reviewMode154; };
  document.body.classList.toggle('v154-fast-mode', reviewMode154 === 'fast');

  function snapsMap() {
    if (!reviewSession) return null;
    if (!reviewSession._snaps154) reviewSession._snaps154 = Object.create(null);
    return reviewSession._snaps154;
  }

  function captureCurrentSnapshot154() {
    if (!reviewSession || !reviewSession.current) return null;
    var current = reviewSession.current;
    var contentEl = document.getElementById('reviewContent');
    if (!contentEl) return null;
    var blanks = Object.create(null);
    Array.prototype.forEach.call(contentEl.querySelectorAll('.blank-wrap'), function (wrap) {
      var cid = wrap.dataset.cid;
      if (!cid) return;
      var input = wrap.querySelector('.blank-input');
      var reveal = wrap.querySelector('.blank-reveal');
      var status = wrap.classList.contains('answer-shown') ? 'answer-shown'
        : wrap.classList.contains('correct') ? 'correct'
        : wrap.classList.contains('wrong') ? 'wrong'
        : wrap.classList.contains('missing') ? 'missing' : '';
      blanks[cid] = { value: input ? input.value : '', status: status, revealHTML: reveal ? reveal.innerHTML : '' };
    });
    var flips = {};
    try {
      (current.flipRatings || new Map()).forEach(function (v, k) { flips[k] = v; });
    } catch (e) {}
    var counts = null;
    try { counts = computeAttemptCounts(); } catch (e) {}
    var snap = {
      finalized: !!current.finalized,
      blanks: blanks,
      flips: flips,
      correct: Array.from(current.correct || []),
      everWrong: Array.from(current.everWrong || []),
      unanswered: Array.from(current.unanswered || []),
      hintUsed: Array.from(current.hintUsed || []),
      hintCount: current.hintCount || 0,
      errorsCount: counts ? counts.errors : (current.errors || 0)
    };
    var map = snapsMap();
    if (map) map[reviewSession.index] = snap;
    return snap;
  }

  function restoreSnapshot154(snap) {
    if (!snap || !reviewSession || !reviewSession.current) return;
    var current = reviewSession.current;
    var contentEl = document.getElementById('reviewContent');
    if (!contentEl) return;
    current.correct = new Set(snap.correct || []);
    current.everWrong = new Set(snap.everWrong || []);
    current.unanswered = new Set(snap.unanswered || []);
    current.hintUsed = new Set(snap.hintUsed || []);
    current.hintCount = snap.hintCount || 0;
    try { current.flipRatings = new Map(Object.entries(snap.flips || {})); } catch (e) {}

    Array.prototype.forEach.call(contentEl.querySelectorAll('.blank-wrap'), function (wrap) {
      var cid = wrap.dataset.cid;
      var b = snap.blanks ? snap.blanks[cid] : null;
      if (!b) return;
      var input = wrap.querySelector('.blank-input');
      var mark = wrap.querySelector('.blank-mark');
      var reveal = wrap.querySelector('.blank-reveal');
      wrap.classList.remove('correct', 'wrong', 'missing', 'answer-shown', 'shake');
      if (b.status) wrap.classList.add(b.status);
      if (input) {
        input.value = b.value || '';
        if (snap.finalized || b.status === 'correct' || b.status === 'answer-shown') input.readOnly = true;
      }
      if (mark) {
        try {
          if (b.status === 'correct') mark.innerHTML = markIcon('check');
          else if (b.status === 'wrong' || b.status === 'answer-shown') mark.innerHTML = markIcon('x');
          else if (b.status === 'missing') mark.innerHTML = markIcon('miss');
          else mark.innerHTML = '';
        } catch (e) {}
      }
      if (reveal && b.status === 'answer-shown') reveal.innerHTML = b.revealHTML || '';
    });

    Array.prototype.forEach.call(contentEl.querySelectorAll('.flip-wrap'), function (wrap) {
      var fid = wrap.dataset.fid;
      var rating = snap.flips ? snap.flips[fid] : null;
      if (rating) {
        try { applyFlipRatingToWrap(wrap, rating); } catch (e) {}
      }
      if (snap.finalized) {
        Array.prototype.forEach.call(wrap.querySelectorAll('.flip-slot,.flip-reopen'), function (btn) { btn.disabled = true; });
      }
    });

    if (snap.finalized) {
      current.finalized = true;
      current.errors = snap.errorsCount || 0;
      contentEl.classList.add('finalized');
      Array.prototype.forEach.call(contentEl.querySelectorAll('.hint-bubble'), function (btn) { btn.hidden = true; });
      var res = document.getElementById('unitResult');
      if (res) { res.innerHTML = ''; res.hidden = true; res.classList.add('hidden'); }
      var acts = document.getElementById('reviewActions');
      if (acts) acts.setAttribute('hidden', '');
    }
    try { updateReviewProgress(); } catch (e) {}
    try { clearReviewTimers(); } catch (e) {}

    /* 只读回顾提示 */
    var oldTag = document.getElementById('v154ReadonlyTag');
    if (oldTag) oldTag.remove();
    var cardTop = document.querySelector('#reviewStage .recall-card-top');
    if (snap.finalized && cardTop) {
      var tag = document.createElement('span');
      tag.id = 'v154ReadonlyTag';
      tag.className = 'v154-ro-tag';
      tag.textContent = '已答回顾 · 只读';
      cardTop.appendChild(tag);
    }
    if (window.__ybMedia154) window.__ybMedia154.hydrate(document.getElementById('reviewStage'));
  }

  /* finalize 包装：记录快照 + 更新底部条（普通模式不拦截原逻辑） */
  var __origFinalize154 = finalizeCurrentUnit;
  finalizeCurrentUnit = function () {
    var r = __origFinalize154.apply(this, arguments);
    try { captureCurrentSnapshot154(); renderReviewBar154(); } catch (e) {}
    return r;
  };

  /* 快速模式：finalizeCurrentUnit 内部走快速分支后通过此回调更新按钮条 */
  window.__v154AfterFinalize = function () {
    try { renderReviewBar154(); } catch (e) {}
  };

  function renderReviewBar154() {
    var stage = document.getElementById('reviewStage');
    var active = !!(reviewSession && !reviewSession.summaryShown && reviewSession.current && currentView === 'review');
    var bCls = document.body.classList;
    if (bCls.contains('v154-review-session') !== active) bCls.toggle('v154-review-session', active);
    var wantFast = reviewMode154 === 'fast';
    if (bCls.contains('v154-fast-mode') !== wantFast) bCls.toggle('v154-fast-mode', wantFast);
    var bar = document.getElementById('v154ReviewBar');
    if (!active) {
      if (bar) bar.hidden = true;
      var oldModeBtn = document.getElementById('v154ModeBtn');
      if (oldModeBtn) oldModeBtn.remove();
      return;
    }
    if (!stage) return;
    /* 顶栏模式按钮 */
    var tools = stage.querySelector('.session-tools');
    if (tools) {
      var mb = document.getElementById('v154ModeBtn');
      if (!mb) {
        mb = document.createElement('button');
        mb.type = 'button';
        mb.id = 'v154ModeBtn';
        mb.className = 'v154-mode-btn';
        mb.setAttribute('data-v154-action', 'mode-dialog');
        tools.insertBefore(mb, tools.firstChild);
      }
      mb.innerHTML = '<span class="v154-mode-dot"></span><span>' + (reviewMode154 === 'fast' ? '快速' : '普通') + '</span>';
      mb.setAttribute('aria-label', '切换抽背模式，当前为' + (reviewMode154 === 'fast' ? '快速抽背' : '普通抽背'));
    }
    /* 1.56：上下题切换键原位替换「检查全部 / 结束本知识点」（固定常显在底部导航上方，theme156.css 布局），
       放进卡片底部固定操作区 #reviewActions 内（配合 theme155.css 静态布局），不再 fixed 悬浮压按钮。 */
    var acts = document.getElementById('reviewActions');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'v154ReviewBar';
      bar.className = 'v154-review-bar';
    }
    if (acts && bar.parentElement !== acts) {
      try { acts.appendChild(bar); } catch (e) {}
    } else if (!acts && bar.parentElement !== document.body) {
      try { document.body.appendChild(bar); } catch (e) {}
    }
    if (acts) {
      acts.hidden = false;
      try { acts.removeAttribute('hidden'); } catch (e) {}
    }
    var idx = reviewSession.index || 0;
    bar.hidden = false;
    bar.innerHTML =
      '<button type="button" class="v154-rb-btn v154-rb-prev" data-v154-action="prev-unit"' + (idx <= 0 ? ' disabled' : '') + ' aria-label="上一题">' +
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>上一题</button>' +
      '<span class="v154-rb-meta">' + (idx + 1) + ' / ' + reviewSession.queue.length + '</span>' +
      '<button type="button" class="v154-rb-btn v154-rb-next" data-v154-action="next-unit-154" aria-label="下一题">下一题' +
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>';

    bar.style.bottom = '';
    document.documentElement.style.setProperty('--v154-rb-space', '0px');
    try { if (window.__ybFixContrast156) window.__ybFixContrast156(bar); } catch (e) {}
  }

  function goPrevReview154() {
    if (!reviewSession || reviewSession.summaryShown || (reviewSession.index || 0) <= 0) return;
    captureCurrentSnapshot154();
    var target = (reviewSession.index || 0) - 1;
    try { clearReviewTimers(); } catch (e) {}
    try { hideResultFx(); } catch (e) {}
    try { closeFlipDialog(); } catch (e) {}
    loadReviewUnit(target);
    try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    renderReviewBar154();
  }

  function advanceAfterCurrent154() {
    if (!reviewSession || reviewSession.summaryShown) return;
    captureCurrentSnapshot154();
    try { clearReviewTimers(); } catch (e) {}
    nextUnit();
    try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { try { window.scrollTo(0, 0); } catch (e2) {} }
    renderReviewBar154();
  }

  function goNextReview154() {
    if (!reviewSession || reviewSession.summaryShown) return;
    var current = reviewSession.current;
    if (!current) return;
    if (current.finalized) {
      advanceAfterCurrent154();
      return;
    }
    var res = null;
    try { res = requestFinishUnit(); } catch (e) { return; }
    function afterFinish() {
      if (reviewSession && reviewSession.current && reviewSession.current.finalized) {
        advanceAfterCurrent154();
      }
      renderReviewBar154();
    }
    if (res && typeof res.then === 'function') {
      if (reviewSession && reviewSession.current && reviewSession.current.finalized) { afterFinish(); return; }
      res.then(afterFinish, function () { renderReviewBar154(); });
    } else {
      afterFinish();
    }
  }

  /* 模式弹窗 */
  function ensureModeDialog154() {
    var m = document.getElementById('v154ModeModal');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'v154ModeModal';
    m.className = 'v154-modal-backdrop';
    m.hidden = true;
    m.innerHTML = '<div class="v154-modal-card" role="dialog" aria-modal="true" aria-labelledby="v154ModeTitle">' +
      '<div class="v154-modal-head"><h3 id="v154ModeTitle">抽背模式</h3><button type="button" class="v154-x" data-v154-action="close-mode-dialog" aria-label="关闭">×</button></div>' +
      '<p class="v154-modal-sub">切换后立即生效，进度与已答记录保留。</p>' +
      '<div class="v154-mode-list">' +
        '<button type="button" class="v154-mode-card" data-v154-pick-mode="normal"><strong>普通抽背</strong><span>保留正确/错误反馈与 2 秒自动跳转，原抽背节奏。</span></button>' +
        '<button type="button" class="v154-mode-card" data-v154-pick-mode="fast"><strong>快速抽背</strong><span>无正确/错误动画，无 2 秒自动跳转；只手动点「下一题」推进。</span></button>' +
      '</div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', function (e) {
      if (e.target === m || (e.target.closest && e.target.closest('[data-v154-action="close-mode-dialog"]'))) { m.hidden = true; return; }
      var card = e.target.closest ? e.target.closest('[data-v154-pick-mode]') : null;
      if (!card) return;
      var v = card.getAttribute('data-v154-pick-mode');
      reviewMode154 = v === 'fast' ? 'fast' : 'normal';
      try { localStorage.setItem(LS_MODE, reviewMode154); } catch (e) {}
      m.hidden = true;
      document.body.classList.toggle('v154-fast-mode', reviewMode154 === 'fast');
      renderReviewBar154();
      toast(reviewMode154 === 'fast' ? '已切换为快速抽背：手动点下一题' : '已切换为普通抽背', 'success', 1800);
    });
    return m;
  }

  function openModeDialog154() {
    if (document.activeElement && document.activeElement.blur) { try { document.activeElement.blur(); } catch (e) {} }
    var m = ensureModeDialog154();
    Array.prototype.forEach.call(m.querySelectorAll('.v154-mode-card'), function (c) {
      var on = c.getAttribute('data-v154-pick-mode') === reviewMode154;
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    m.hidden = false;
  }

  /* 包 renderReviewUnit：渲染后恢复快照、挂模式按钮、媒体回填 */
  var __origRenderReviewUnit154 = renderReviewUnit;
  renderReviewUnit = function () {
    var r = __origRenderReviewUnit154.apply(this, arguments);
    try {
      if (reviewSession && reviewSession.current && !reviewSession.summaryShown) {
        var map = snapsMap();
        var snap = map && map[reviewSession.index];
        if (snap) restoreSnapshot154(snap);
        else {
          var oldTag = document.getElementById('v154ReadonlyTag'); if (oldTag) oldTag.remove();
        }
        if (window.__ybMedia154) window.__ybMedia154.hydrate(document.getElementById('reviewStage'));
      }
      renderReviewBar154();
    } catch (e) { console.warn('[hook154] renderReviewUnit post error', e); }
    return r;
  };

  /* startReviewSession / nextUnit / renderReviewSummary 时同步底部条显隐 */
  var __origRenderSummary154 = renderReviewSummary;
  renderReviewSummary = function () {
    var r = __origRenderSummary154.apply(this, arguments);
    try { renderReviewBar154(); } catch (e) {}
    return r;
  };

  /* ======================================================================
     2. 新建知识点强制先选图标（不拉键盘、不建空草稿、取消零残留）
     ====================================================================== */
  function ensureIconGateModal154() {
    var m = document.getElementById('v154IconGate');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'v154IconGate';
    m.className = 'v154-modal-backdrop v154-icon-gate';
    m.hidden = true;
    var keys = (window.__ybV152 && window.__ybV152.iconKeys) || ['capsule', 'book', 'brain', 'list', 'computer'];
    var labels = { capsule: '药物胶囊', book: '翻开的书', brain: '大脑线条', list: '清单', computer: '电脑' };
    var tiles = keys.map(function (k) {
      var svg = (window.__ybV152 && window.__ybV152.iconSvg) ? window.__ybV152.iconSvg(k) : '';
      return '<button type="button" class="v154-gate-tile" data-v154-gate-icon="' + k + '"><span class="v154-gate-art">' + svg + '</span><span>' + esc(labels[k] || (window.__ybV152 && window.__ybV152.iconLabel(k)) || k) + '</span></button>';
    }).join('');
    m.innerHTML = '<div class="v154-modal-card v154-icon-gate-card" role="dialog" aria-modal="true" aria-labelledby="v154IconGateTitle">' +
      '<div class="v154-modal-head"><h3 id="v154IconGateTitle">先选一个图标</h3><button type="button" class="v154-x" data-v154-gate-cancel aria-label="取消新建">×</button></div>' +
      '<p class="v154-modal-sub" id="v154IconGateSub">图标必选 · 基色跟随父归纳夹颜色 · 选定后开始编辑内容</p>' +
      '<div class="v154-gate-grid">' + tiles + '</div>' +
      '<button type="button" class="v154-gate-cancel-btn" data-v154-gate-cancel>取消新建</button>' +
    '</div>';
    document.body.appendChild(m);
    return m;
  }

  function openIconGate154(onPicked) {
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
    var m = ensureIconGateModal154();
    m.hidden = false;
    var done = false;
    function finish(val) {
      if (done) return;
      done = true;
      m.hidden = true;
      m.onclick = null;
      try { document.activeElement && document.activeElement.blur && document.activeElement.blur(); } catch (e) {}
      if (onPicked) onPicked(val);
    }
    m.onclick = function (e) {
      if (e.target === m || (e.target.closest && e.target.closest('[data-v154-gate-cancel]'))) { e.preventDefault(); finish(null); return; }
      var t = e.target.closest ? e.target.closest('[data-v154-gate-icon]') : null;
      if (t) { e.preventDefault(); finish(t.getAttribute('data-v154-gate-icon')); }
    };
    m.onpointerdown = function (e) { e.preventDefault(); }; /* 不抢焦点，不拉键盘 */
  }

  var __origCreateUnit154 = createUnit;
  var __insideIconCreate154 = false;
  createUnit = function () {
    if (__insideIconCreate154) {
      return __origCreateUnit154.apply(this, arguments);
    }
    if (!canAddUnitToActiveFolder()) {
      return __origCreateUnit154.apply(this, arguments);
    }
    var origArgs154 = arguments;
    openIconGate154(function (key) {
      if (!key) return;
      __insideIconCreate154 = true;
      try {
        __origCreateUnit154.apply(null, origArgs154);
        var u = activeUnitId && getUnit(activeUnitId);
        if (u) {
          u.icon = key;
          saveState();
          renderSidebar();
          if (window.__ybV152 && window.__ybV152.decorateUnits) window.__ybV152.decorateUnits();
          updateHeader();
        }
      } finally { __insideIconCreate154 = false; }
    });
  };

  /* 旧编辑弹窗里图标按钮也复用同一套（但不允许不选） */
  var editorIconBtnBound154 = false;

  /* ======================================================================
     3. 知识点图片：点击位置紧邻悬浮组（放大 / 翻面 / 删除）+ 不弹键盘放大
     ====================================================================== */
  window.__yb154ImgCapture = true; /* 让 hook151 的旧 window 捕获监听让位 */

  function hideImgBar154() {
    var b = document.getElementById('v154ImgBar');
    if (b) b.hidden = true;
  }

  function showImgBar154(imgEl, clientX, clientY) {
    window.__ybLastImgBarTs = Date.now();
    if (!imgEl || !document.getElementById('editorContent')?.contains(imgEl)) return;
    try { window.__v149ImgTools154 && window.__v149ImgTools154.closeBar(); window.__v149ImgTools154 && window.__v149ImgTools154.closeChipPop(); } catch (e) {}
    hideImgBar154();
    var chip = imgEl.closest('.flip-chip');
    var target = chip || imgEl;
    var bar = document.getElementById('v154ImgBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'v154ImgBar';
      bar.className = 'v154-img-bar';
      bar.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); }, true);
      document.body.appendChild(bar);
    }
    var isFlip = !!(chip && chip.getAttribute('data-flip-kind') === 'image');
    bar.innerHTML =
      '<button type="button" class="v154-ib-btn" data-v154-img-act="zoom">放大图片</button>' +
      '<button type="button" class="v154-ib-btn" data-v154-img-act="flip">' + (isFlip ? '取消翻面' : '设为翻面卡') + '</button>' +
      '<button type="button" class="v154-ib-btn danger" data-v154-img-act="del">删除图片</button>';
    bar.hidden = false;
    bar._ybTarget = target;
    bar._ybImg = imgEl;
    var bw = bar.offsetWidth || 236, bh = bar.offsetHeight || 38;
    var left = Math.round(clientX - bw / 2);
    left = Math.max(8, Math.min(window.innerWidth - bw - 8, left));
    var top = Math.round(clientY - bh - 12);
    if (top < 58) top = Math.round(clientY + 16);
    var vv = window.visualViewport;
    if (vv) {
      var maxTop = vv.offsetTop + vv.height - bh - 8;
      if (top > maxTop) top = Math.max(8, Math.round(maxTop));
    }
    bar.style.left = left + 'px';
    bar.style.top = Math.max(8, top) + 'px';
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    /* 图片悬浮组动作 */
    var ib = t.closest('#v154ImgBar');
    if (ib) {
      e.preventDefault(); e.stopPropagation();
      var btn = t.closest('[data-v154-img-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-v154-img-act');
      var target = ib._ybTarget, liveImg = ib._ybImg;
      hideImgBar154();
      if (!target || !target.isConnected) return;
      if (act === 'zoom') {
        var srcImg = liveImg && liveImg.isConnected ? liveImg : target.querySelector('img');
        if (!srcImg) return;
        var mid = srcImg.getAttribute('data-media-id') || '';
        try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
        var openNow = function () {
          try { window.__ybV151 && window.__ybV151.openImage(srcImg, { editor: false }); } catch (err) {}
        };
        if (mid && window.__ybMedia154) {
          window.__ybMedia154.urlForToken('yibei-media:' + mid, 'full').then(function (u) {
            if (u) srcImg.setAttribute('src', u);
            openNow();
          }).catch(openNow);
        } else openNow();
        return;
      }
      if (act === 'flip') {
        try {
          var tools = window.__v149ImgTools154;
          if (!tools) return;
          if (target.classList && target.classList.contains('flip-chip')) { tools.unflip(target); }
          else { tools.makeFlip(target); }
          commitCurrentUnit({ silent: true });
          notifyEditorChange();
          if (window.__ybMedia154) window.__ybMedia154.hydrate(document.getElementById('editorContent'));
        } catch (err) { toast('图片翻面切换失败', 'error', 2000); }
        return;
      }
      if (act === 'del') {
        var txt = target.classList && target.classList.contains('flip-chip') ? '删除这张图片翻面卡？' : '删除这张图片？';
        confirmDialog({ title: txt, message: '只移除当前知识点里的这一张图，其他知识点不受影响。', confirmText: '删除', danger: true }).then(function (ok) {
          if (!ok || !target.isConnected) return;
          var toRemove = target;
          window.__ybAllowImgDeleteUntil = Date.now() + 1500;
          try {
            var pel = (!chip && target.tagName === 'IMG') ? target.parentElement : null;
            if (pel && /^(P|DIV)$/.test(pel.tagName) && pel.children.length === 1 && !(pel.textContent || '').trim()) toRemove = pel;
          } catch (e0) {}
          toRemove.remove();
          commitCurrentUnit({ silent: true });
          notifyEditorChange();
          toast('图片已删除', 'success', 1400);
        });
      }
      return;
    }

    /* 编辑页内点击图片：拦截，弹紧邻悬浮组 */
    var hitImg = t.closest('#editorContent img');
    if (hitImg && document.getElementById('editorContent')) {
      /* 排除工具栏内按钮或弹窗里的图 */
      if (hitImg.closest('.modal-root, .v151-iv-backdrop, #v154IconGate')) return;
      e.preventDefault();
      e.stopPropagation();
      showImgBar154(hitImg, e.clientX || (window.innerWidth / 2), e.clientY || 120);
      return;
    }

    if (!t.closest('#v154ImgBar')) hideImgBar154();
  }, true);

  document.addEventListener('pointerdown', function (e) {
    var t = e.target;
    if (t && t.closest && (t.closest('#v154ImgBar') || t.closest('#editorContent img'))) return;
    hideImgBar154();
  }, true);
  window.addEventListener('scroll', function () {
    if (Date.now() - (window.__ybImgTapAt155 || 0) < 650) return;
    hideImgBar154();
  }, { passive: true, capture: true });
  window.__ybShowImgBar155 = showImgBar154;
  window.__ybHideImgBar155 = hideImgBar154;

  /* ======================================================================
     4. 备忘录语音：语音转文字（听写/语音条转写）+ 录音与播放（原生桥优先，网页降级）
     ====================================================================== */
  var voiceState154 = {
    dictating: false,
    recording: false,
    partialFrom: -1,
    partialTo: -1,
    recStartAt: 0,
    recTimer: 0,
    webRecorder: null,
    webChunks: [],
    webStream: null,
    playingAudio: null,
    playingChipId: null,
    audioStarting: false,
    speechStarting: false,
    audioStartTimer: 0,
    speechStartTimer: 0,
    transcribeTimer: 0
  };

  function activeNoteForVoice154(createIfMissing) {
    var api = window.__v148MemoApi154;
    if (!api) return null;
    var m = api.get();
    var id = api.noteUi ? api.noteUi.id : null;
    var n = id ? (m.notes || []).find(function (x) { return x.id === id; }) : null;
    if (!n && createIfMissing) {
      n = { id: id || uid('n'), title: '', body: '', audios: [], updated: Date.now() };
      m.notes.unshift(n);
      if (api.noteUi) api.noteUi.id = n.id;
      api.save(true);
      try { api.renderNotes(); } catch (e) {}
    }
    return n;
  }

  function setVoiceStatus154(text, isErr) {
    var el = document.getElementById('v154VoiceStatus');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('is-err', !!isErr);
  }

  function syncVoiceButtons154() {
    var dBtn = document.querySelector('[data-v154-voice="dictate"]');
    var rBtn = document.querySelector('[data-v154-voice="record"]');
    if (dBtn) {
      dBtn.classList.toggle('is-recording', voiceState154.dictating);
      dBtn.classList.toggle('is-starting', voiceState154.speechStarting);
      var dl = dBtn.querySelector('.v154-vt-label'); if (dl) dl.textContent = voiceState154.dictating ? '停止输入' : (voiceState154.speechStarting ? '开启中…' : '语音转文字');
    }
    if (rBtn) {
      rBtn.classList.toggle('is-recording', voiceState154.recording);
      rBtn.classList.toggle('is-starting', voiceState154.audioStarting);
      var rl = rBtn.querySelector('.v154-vr-label'); if (rl) rl.textContent = voiceState154.recording ? '停止录音' : (voiceState154.audioStarting ? '开启中…' : '录音');
    }
  }

  function insertTextAtNoteCursor154(text, replaceRange, noFocus) {
    var api = window.__v148MemoApi154;
    var ta = api && api.noteEl ? api.noteEl() : document.getElementById('v2NoteBody');
    if (!ta || !text) return false;
    var body = ta.value || '';
    var s = ta.selectionStart != null ? ta.selectionStart : body.length;
    var e = ta.selectionEnd != null ? ta.selectionEnd : s;
    if (replaceRange && voiceState154.partialFrom >= 0 && voiceState154.partialTo >= voiceState154.partialFrom) {
      s = voiceState154.partialFrom; e = voiceState154.partialTo;
    }
    if (s < 0 || s > body.length || e > body.length || s > e) { s = body.length; e = s; }
    var prefix = '';
    if (s > 0 && !/[\s\n，。：:；、（(「『]$/.test(body.slice(Math.max(0, s - 2), s)) && !/^\s|[，。：:；、）)」』]/.test(text)) prefix = '';
    ta.setRangeText(prefix + text, s, e, 'end');
    var newEnd = s + (prefix + text).length;
    if (replaceRange) {
      voiceState154.partialFrom = s;
      voiceState154.partialTo = newEnd;
    }
    if (!noFocus) ta.focus({ preventScroll: true });
    try { ta.dispatchEvent(new Event('input', { bubbles: true })); } catch (err) {
      var m = activeNoteForVoice154(false); if (m) { m.body = ta.value; m.updated = Date.now(); api.save(true); }
    }
    var cnt = document.getElementById('v2NoteCount'); if (cnt) cnt.textContent = ta.value.length + ' 字';
    return true;
  }

  function renderVoiceList154(n) {
    var listEl = document.getElementById('v154VoiceList');
    if (!listEl) return;
    var auds = (n && Array.isArray(n.audios)) ? n.audios : [];
    if (!auds.length) { listEl.hidden = true; listEl.innerHTML = ''; return; }
    listEl.hidden = false;
    /* 1.56 原地增量更新：不整棵 innerHTML 重写、不替换已存在的按钮节点，点按/播放状态切换绝不丢事件 */
    var wantIds = {};
    auds.forEach(function (a) { wantIds[a.id] = true; });
    Array.prototype.slice.call(listEl.children).forEach(function (el) {
      if (!wantIds[el.getAttribute('data-v154-chip')]) el.remove();
    });
    auds.forEach(function (a) {
      var chip = null;
      for (var i = 0; i < listEl.children.length; i++) {
        if (listEl.children[i].getAttribute('data-v154-chip') === a.id) { chip = listEl.children[i]; break; }
      }
      if (!chip) {
        chip = document.createElement('div');
        chip.className = 'v154-audio-chip';
        chip.setAttribute('data-v154-chip', a.id);
        chip.innerHTML =
          '<button type="button" class="v154-a-play" data-v154-aud-act="play"><span class="v154-a-ico" aria-hidden="true">▶</span></button>' +
          '<span class="v154-a-dur"></span>' +
          '<span class="v154-a-text" hidden></span>' +
          '<button type="button" class="v154-a-btn" data-v154-aud-act="transcribe">转文字</button>' +
          '<button type="button" class="v154-a-btn del" data-v154-aud-act="del" aria-label="删除语音">×</button>';
        var bs = chip.querySelectorAll('[data-v154-aud-act]');
        for (var k = 0; k < bs.length; k++) bs[k].setAttribute('data-v154-chip-id', a.id);
      }
      var playing = voiceState154.playingChipId === a.id;
      chip.classList.toggle('is-playing', playing);
      var playBtn = chip.querySelector('[data-v154-aud-act="play"]');
      if (playBtn) {
        playBtn.setAttribute('aria-label', playing ? '暂停语音' : '播放语音');
        var ico = playBtn.querySelector('.v154-a-ico');
        if (ico) ico.textContent = playing ? '❚❚' : '▶';
      }
      var sec = Math.max(1, Math.round(a.duration || 1));
      var durEl = chip.querySelector('.v154-a-dur');
      if (durEl) durEl.textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
      var txtEl = chip.querySelector('.v154-a-text');
      if (txtEl) {
        txtEl.hidden = !a.text;
        txtEl.textContent = a.text ? String(a.text).slice(0, 18) : '';
      }
      listEl.appendChild(chip);
    });
  }

  window.__v154VoiceOnOpenNote = function (n) {
    if (voiceState154.dictating || voiceState154.speechStarting) stopDictation154();
    if (voiceState154.recording || voiceState154.audioStarting) stopRecording154(true);
    stopPlayingAudio154();
    voiceState154.partialFrom = -1; voiceState154.partialTo = -1;
    setVoiceStatus154('');
    syncVoiceButtons154();
    renderVoiceList154(n);
    if (window.__v154MemoBarRefresh) window.__v154MemoBarRefresh();
  };
  window.__v154VoiceOnCloseNote = function () {
    if (voiceState154.dictating || voiceState154.speechStarting) stopDictation154();
    if (voiceState154.recording || voiceState154.audioStarting) stopRecording154(true);
    stopPlayingAudio154();
    if (window.__v154MemoBarHide) window.__v154MemoBarHide();
  };

  var sharedAudio154 = null; /* 复用同一常驻 <audio>，iOS WebKit 在用户手势解锁后可稳定再次播放 */
  function getSharedAudio154() {
    if (!sharedAudio154) {
      sharedAudio154 = new Audio();
      sharedAudio154.setAttribute('playsinline', '');
      sharedAudio154.setAttribute('webkit-playsinline', '');
      sharedAudio154.preload = 'auto';
    }
    return sharedAudio154;
  }
  function canNativePlayAudio154() {
    try {
      return hasNative('yibeiAudio') && window.__ybNativeShell && Array.isArray(window.__ybNativeShell.audioActions)
        && window.__ybNativeShell.audioActions.indexOf('play') !== -1;
    } catch (e) { return false; }
  }
  function stopPlayingAudio154() {
    voiceState154.playToken = (voiceState154.playToken || 0) + 1;
    if (voiceState154.nativePlaying) {
      voiceState154.nativePlaying = false;
      postNative('yibeiAudio', { action: 'stopPlay', chipId: voiceState154.playingChipId || '' });
    }
    if (sharedAudio154) {
      try { sharedAudio154.pause(); } catch (e) {}
      try { if (sharedAudio154._ybUrl) URL.revokeObjectURL(sharedAudio154._ybUrl); } catch (e) {}
      sharedAudio154._ybUrl = '';
      try { sharedAudio154.removeAttribute('src'); } catch (e) {}
    }
    if (voiceState154.playingAudio && voiceState154.playingAudio !== sharedAudio154) {
      try { voiceState154.playingAudio.pause(); } catch (e) {}
      try { URL.revokeObjectURL(voiceState154.playingAudio._ybUrl); } catch (e) {}
    }
    voiceState154.playingAudio = null;
    var prev = voiceState154.playingChipId;
    voiceState154.playingChipId = null;
    if (prev) { var n = activeNoteForVoice154(false); renderVoiceList154(n); }
  }

  /* ---------------- 1.55 交互弹窗（权限引导 / 旧壳错配保护） ---------------- */
  function copyText155(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).catch(function () {}); return true; }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy'); ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function ask155(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      try {
        var prev = document.getElementById('yb155AskMask');
        if (prev) prev.remove();
        var mask = document.createElement('div');
        mask.id = 'yb155AskMask';
        mask.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(10,18,16,0.42);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);';
        var card = document.createElement('div');
        card.style.cssText = 'width:100%;max-width:340px;border-radius:20px;padding:22px 20px 16px;background:var(--surface,#fff);color:var(--ink,#18221f);border:1px solid var(--line,rgba(0,0,0,0.08));box-shadow:0 24px 64px rgba(0,0,0,0.24);font-family:inherit;';
        var diag = opts.diag ? ('<div style="margin-top:10px;padding:8px 10px;border-radius:10px;background:var(--surface-soft,rgba(0,0,0,0.04));font-size:11.5px;line-height:1.55;opacity:.78;word-break:break-all;">' + esc(opts.diag) + '</div>') : '';
        card.innerHTML =
          '<div style="font-size:17px;font-weight:700;line-height:1.4;margin-bottom:10px;">' + esc(opts.title || '提示') + '</div>' +
          '<div style="font-size:13.5px;line-height:1.68;opacity:.86;white-space:pre-line;">' + esc(opts.message || '') + '</div>' + diag +
          '<div class="yb155-ask-btns" style="display:flex;flex-direction:column;gap:8px;margin-top:18px;"></div>';
        var box = card.querySelector('.yb155-ask-btns');
        (opts.buttons || [{ text: '我知道了', value: 'ok', primary: true }]).forEach(function (b) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = b.text;
          var bg = b.primary ? 'var(--teal,#1f5a4c)' : (b.danger ? '#c0392b' : 'var(--surface-soft,rgba(0,0,0,0.05))');
          var fg = (b.primary || b.danger) ? '#ffffff' : 'var(--ink,#18221f)';
          btn.style.cssText = 'appearance:none;border:none;width:100%;min-height:44px;border-radius:12px;font-size:14.5px;font-weight:600;padding:10px 12px;cursor:pointer;background:' + bg + ';color:' + fg + ';';
          btn.addEventListener('pointerdown', function (e) { e.preventDefault(); }, true);
          btn.addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation();
            try { mask.remove(); } catch (e2) {}
            resolve(b.value);
          });
          box.appendChild(btn);
        });
        mask.addEventListener('click', function (e) { if (e.target === mask) { try { mask.remove(); } catch (e2) {} resolve(null); } });
        mask.appendChild(card);
        document.body.appendChild(mask);
      } catch (e) { resolve(null); }
    });
  }
  window.__ybAsk155 = ask155;

  function shellDiagText155() {
    var sh = '';
    try {
      if (window.__ybNativeShell) sh = '壳 V' + (window.__ybNativeShell.ver || '?') + ' (build ' + (window.__ybNativeShell.build || '?') + ')';
      else if (isIosAppShell()) sh = '旧版原生壳（无壳版本标识）';
      else sh = '浏览器网页环境';
    } catch (e) { sh = '未知'; }
    return '当前运行：' + sh + ' ｜ 网页版本：V 1.56';
  }

  function showBridgeGate155(featureName, allowAlbumFallback) {
    setVoiceStatus154('当前 App 外壳缺少「' + featureName + '」原生模块，请安装 1.56 版 IPA', true);
    var buttons = [
      { text: '复制最新 IPA 下载链接', value: 'copy', primary: true },
      { text: '打开 App 系统设置', value: 'settings' }
    ];
    if (allowAlbumFallback) buttons.push({ text: '本次改用相册选图', value: 'album' });
    buttons.push({ text: '我知道了', value: 'ok' });
    return ask155({
      title: featureName + '需安装 1.56 版安装包',
      message: '您当前的 App 原生外壳版本较旧，但网页已被在线热更新到了新版。旧外壳里没有内置原生「' + featureName + '」模块，强行调用会导致闪退或报错。\n\n请下载安装医背 1.56 版 IPA（使用同一 Apple ID 覆盖安装不会丢失数据，安装前可先在「我的 → 备份」导出 JSON 备份）。',
      diag: shellDiagText155(),
      buttons: buttons
    }).then(function (v) {
      if (v === 'copy') {
        copyText155('https://github.com/chenmoailw/yibei-ios/releases');
        toast('下载页链接已复制，请用 Safari 打开下载最新 IPA', 'success', 3400);
      } else if (v === 'settings') {
        postNative('yibeiOpenSettings', {});
      } else if (v === 'album' && allowAlbumFallback) {
        var inp = document.getElementById('v149AlbumInput') || document.getElementById('v149CameraInput');
        if (inp) { inp.value = ''; inp.click(); }
      }
    });
  }

  function promptPermissionSettings155(kindLabel) {
    ask155({
      title: '开启' + kindLabel + '权限',
      message: kindLabel + '权限当前未开启。请在 iPhone 系统「设置 → 医背」中打开对应开关（相机 / 麦克风 / 语音识别），开启后回到医背即可使用。',
      diag: shellDiagText155(),
      buttons: [
        { text: '前往系统设置开启', value: 'go', primary: true },
        { text: '稍后再说', value: 'later' }
      ]
    }).then(function (v) {
      if (v === 'go') postNative('yibeiOpenSettings', {});
    });
  }

  function noteEditorVisible155() {
    try {
      var m = document.getElementById('v2NoteMask');
      if (!m || m.hidden) return false;
      return m.offsetParent !== null || getComputedStyle(m).display !== 'none';
    } catch (e) { return true; }
  }

  function clearVoiceTimers154() {
    if (voiceState154.audioStartTimer) { clearTimeout(voiceState154.audioStartTimer); voiceState154.audioStartTimer = 0; }
    if (voiceState154.speechStartTimer) { clearTimeout(voiceState154.speechStartTimer); voiceState154.speechStartTimer = 0; }
    if (voiceState154.transcribeTimer) { clearTimeout(voiceState154.transcribeTimer); voiceState154.transcribeTimer = 0; }
  }

  /* ---------------- 原生回调（全局唯一入口） ---------------- */
  window.__ybNativeAudioEvent = function (ev) {
    if (!ev || typeof ev !== 'object') return;
    if (ev.event === 'recordStart') {
      if (voiceState154.audioStartTimer) { clearTimeout(voiceState154.audioStartTimer); voiceState154.audioStartTimer = 0; }
      voiceState154.audioStarting = false;
      if (!ev.ok) {
        voiceState154.recording = false; syncVoiceButtons154();
        var msg = ev.message || '无法启动麦克风，请检查权限';
        setVoiceStatus154(msg, true);
        toast(msg, 'error', 3000);
        if (ev.denied || /权限未开启|权限被拒绝/.test(msg)) promptPermissionSettings155('麦克风');
        return;
      }
      /* 若启动期间用户已关闭备忘录弹窗，立即停止录音避免后台偷录 */
      if (!noteEditorVisible155()) {
        postNative('yibeiAudio', { action: 'cancel' });
        voiceState154.recording = false; syncVoiceButtons154();
        return;
      }
      voiceState154.recording = true;
      voiceState154.recStartAt = Date.now();
      syncVoiceButtons154();
      startRecClock154();
      return;
    }
    if (ev.event === 'recordStop') {
      voiceState154.audioStarting = false;
      voiceState154.recording = false;
      syncVoiceButtons154();
      if (voiceState154.recTimer) { clearInterval(voiceState154.recTimer); voiceState154.recTimer = 0; }
      if (!ev.ok || !ev.dataUrl) {
        setVoiceStatus154(ev.cancelled ? '已取消录音' : (ev.message || '录音未保存'), !ev.cancelled);
        return;
      }
      saveAudioDataUrlToNote154(ev.dataUrl, ev.duration);
      return;
    }
    if (ev.event === 'audioPlay') {
      voiceState154.nativeLoading = false;
      if (!ev.ok) {
        voiceState154.nativePlaying = false;
        var failChip = ev.chipId || voiceState154.playingChipId;
        var fbBlob = voiceState154.lastPlayBlob;
        stopPlayingAudio154();
        setVoiceStatus154(ev.message || '原生播放器未响应，正在尝试备用播放…', true);
        /* 原生播放失败时自动降级到常驻 <audio> 播放一次 */
        if (fbBlob && failChip) {
          playBlobWeb154(failChip, fbBlob);
        }
        return;
      }
      voiceState154.nativePlaying = true;
      if (ev.chipId) voiceState154.playingChipId = ev.chipId;
      renderVoiceList154(activeNoteForVoice154(false));
      setVoiceStatus154('正在播放语音…（再点播放键可暂停）');
      return;
    }
    if (ev.event === 'audioStop') {
      voiceState154.nativePlaying = false;
      voiceState154.nativeLoading = false;
      var wasChip = voiceState154.playingChipId;
      if (!ev.chipId || !wasChip || ev.chipId === wasChip) {
        stopPlayingAudio154();
        setVoiceStatus154('');
      }
      return;
    }
    if (ev.event === 'speechAuth') {
      setVoiceStatus154(ev.ok ? '语音识别权限已就绪' : (ev.message || '麦克风/语音识别权限未授予'), !ev.ok);
      if (!ev.ok && (ev.denied || /权限/.test(ev.message || ''))) promptPermissionSettings155('麦克风与语音识别');
      return;
    }
  };

  window.__ybNativeSpeechEvent = function (ev) {
    if (!ev || typeof ev !== 'object') return;
    if (ev.event === 'dictationStart') {
      if (voiceState154.speechStartTimer) { clearTimeout(voiceState154.speechStartTimer); voiceState154.speechStartTimer = 0; }
      voiceState154.speechStarting = false;
      if (!ev.ok) {
        voiceState154.dictating = false; syncVoiceButtons154();
        voiceState154.partialFrom = -1; voiceState154.partialTo = -1;
        var dmsg = ev.message || '语音识别启动失败，请检查麦克风/语音识别权限';
        setVoiceStatus154(dmsg, true);
        toast(dmsg, 'error', 3200);
        if (ev.denied || /权限/.test(dmsg)) promptPermissionSettings155('麦克风与语音识别');
        return;
      }
      if (!noteEditorVisible155()) {
        postNative('yibeiSpeech', { action: 'stopLive' });
        voiceState154.dictating = false; syncVoiceButtons154();
        return;
      }
      voiceState154.dictating = true;
      voiceState154.partialFrom = -1; voiceState154.partialTo = -1;
      syncVoiceButtons154();
      setVoiceStatus154('正在聆听…请说话');
      return;
    }
    if (ev.event === 'partial') {
      if (!noteEditorVisible155()) return;
      if (ev.isFinal || ev.final) {
        var finText = String(ev.text || '');
        if (finText) insertTextAtNoteCursor154(finText, true, false);
        voiceState154.partialFrom = -1; voiceState154.partialTo = -1;
        setVoiceStatus154(voiceState154.dictating ? '继续说话，或点「停止输入」' : '已识别文字');
      } else {
        if (ev.text) insertTextAtNoteCursor154(String(ev.text), true, false);
        setVoiceStatus154('识别中：' + String(ev.text || '').slice(-20));
      }
      return;
    }
    if (ev.event === 'dictationStop') {
      if (voiceState154.speechStartTimer) { clearTimeout(voiceState154.speechStartTimer); voiceState154.speechStartTimer = 0; }
      voiceState154.speechStarting = false;
      voiceState154.dictating = false;
      voiceState154.partialFrom = -1; voiceState154.partialTo = -1;
      syncVoiceButtons154();
      setVoiceStatus154(ev.ok === false && ev.message ? ev.message : '语音输入已结束');
      return;
    }
    if (ev.event === 'transcribe') {
      if (voiceState154.transcribeTimer) { clearTimeout(voiceState154.transcribeTimer); voiceState154.transcribeTimer = 0; }
      if (ev.ok && ev.text) {
        var ta = document.getElementById('v2NoteBody');
        var addText = (ta && ta.value && !/\n$/.test(ta.value) ? '\n' : '') + ev.text;
        /* 1.55：插入语音转写文字时不强行 focus 拉起键盘，保持浏览状态 */
        if (ta) {
          try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e0) {}
        }
        insertTextAtNoteCursor154(addText, false, true);
        voiceState154.partialFrom = -1; voiceState154.partialTo = -1;
        var api = window.__v148MemoApi154;
        if (api && ev.mediaId) {
          var m = api.get();
          (m.notes || []).forEach(function (nn) {
            (nn.audios || []).forEach(function (aa) { if (aa.mediaId === ev.mediaId) aa.text = String(ev.text).slice(0, 80); });
          });
          api.save(true); renderVoiceList154(activeNoteForVoice154(false));
        }
        setVoiceStatus154('已把语音转成文字插入备忘录');
        toast('语音识别完成，已插入正文', 'success', 1800);
      } else {
        var tmsg = ev.message || '这条语音没有识别出清晰文字';
        setVoiceStatus154(tmsg, true);
        toast(tmsg, 'info', 2800);
        if (ev.denied) promptPermissionSettings155('语音识别');
      }
      return;
    }
    if (ev.event === 'error') {
      setVoiceStatus154(ev.message || '语音服务异常', true);
    }
  };

  function startRecClock154() {
    if (voiceState154.recTimer) clearInterval(voiceState154.recTimer);
    voiceState154.recTimer = setInterval(function () {
      if (!voiceState154.recording) { clearInterval(voiceState154.recTimer); voiceState154.recTimer = 0; return; }
      var s = Math.floor((Date.now() - voiceState154.recStartAt) / 1000);
      setVoiceStatus154('录音中 ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' · 再点「停止录音」保存');
    }, 500);
  }

  function saveAudioDataUrlToNote154(dataUrl, durationSec) {
    setVoiceStatus154('正在保存语音…');
    var fallbackSave = function (blob) {
      var m = activeNoteForVoice154(true);
      if (!m || !window.__ybMedia154) { setVoiceStatus154('当前环境无法保存语音文件', true); return; }
      window.__ybMedia154.putImageBlob(blob, { rawAudio: true, prefix: 'aud' }).then(function (rec) {
        m.audios = Array.isArray(m.audios) ? m.audios : [];
        m.audios.push({ id: uid('a'), mediaId: rec.id, duration: Math.max(1, Math.round(durationSec || 1)), text: '', createdAt: Date.now() });
        m.updated = Date.now();
        window.__v148MemoApi154.save(true);
        renderVoiceList154(m);
        setVoiceStatus154('语音已保存，点击语音条播放');
      }).catch(function (e) { setVoiceStatus154('语音保存失败：' + (e && e.message || '未知错误'), true); });
    };
    fetch(dataUrl).then(function (r) { return r.blob(); }).then(function (b) { fallbackSave(b); }).catch(function () { setVoiceStatus154('读取录音数据失败', true); });
  }

  /* ---------------- 录音（防连点重入 + 旧壳保护 + 浏览器降级隔离） ---------------- */
  function startRecording154() {
    if (voiceState154.recording || voiceState154.audioStarting) return;
    if (voiceState154.dictating || voiceState154.speechStarting) stopDictation154();
    stopPlayingAudio154();
    if (isIosAppShell() && !hasNative('yibeiAudio')) {
      showBridgeGate155('语音录制', false);
      return;
    }
    if (hasNative('yibeiAudio')) {
      voiceState154.audioStarting = true;
      syncVoiceButtons154();
      setVoiceStatus154('正在请求麦克风权限并打开麦克风…（如弹权限窗请点允许）');
      postNative('yibeiAudio', { action: 'start', noteId: (activeNoteForVoice154(false) || {}).id || '' });
      if (voiceState154.audioStartTimer) clearTimeout(voiceState154.audioStartTimer);
      voiceState154.audioStartTimer = setTimeout(function () {
        voiceState154.audioStartTimer = 0;
        if (voiceState154.audioStarting && !voiceState154.recording) {
          voiceState154.audioStarting = false;
          syncVoiceButtons154();
          setVoiceStatus154('麦克风启动未完成，请重试（若刚授权权限，可再次点击「录音」）', true);
        }
      }, 12000);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceStatus154('当前浏览器不支持录音；在医背 IPA 版中可使用完整语音功能', true);
      return;
    }
    voiceState154.audioStarting = true;
    syncVoiceButtons154();
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      voiceState154.audioStarting = false;
      if (!noteEditorVisible155()) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} syncVoiceButtons154(); return; }
      var mime = MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '');
      var mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      voiceState154.webChunks = [];
      voiceState154.webStream = stream;
      voiceState154.webRecorder = mr;
      voiceState154.webDiscard = false;
      mr.ondataavailable = function (e) { if (e.data && e.data.size) voiceState154.webChunks.push(e.data); };
      mr.onstop = function () {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        voiceState154.recording = false; syncVoiceButtons154();
        if (voiceState154.recTimer) { clearInterval(voiceState154.recTimer); voiceState154.recTimer = 0; }
        if (voiceState154.webDiscard) { setVoiceStatus154('已取消录音'); return; }
        var blob = new Blob(voiceState154.webChunks, { type: mr.mimeType || 'audio/webm' });
        var reader = new FileReader();
        reader.onload = function () { saveAudioDataUrlToNote154(String(reader.result || ''), (Date.now() - voiceState154.recStartAt) / 1000); };
        reader.readAsDataURL(blob);
      };
      voiceState154.recording = true;
      voiceState154.recStartAt = Date.now();
      mr.start(200);
      syncVoiceButtons154();
      startRecClock154();
    }).catch(function () { voiceState154.audioStarting = false; syncVoiceButtons154(); setVoiceStatus154('麦克风权限被拒绝，请在浏览器设置中允许麦克风', true); });
  }

  function stopRecording154(cancelOnly) {
    if (voiceState154.audioStarting && !voiceState154.recording) {
      voiceState154.audioStarting = false;
      if (voiceState154.audioStartTimer) { clearTimeout(voiceState154.audioStartTimer); voiceState154.audioStartTimer = 0; }
      syncVoiceButtons154();
      if (hasNative('yibeiAudio')) postNative('yibeiAudio', { action: 'cancel' });
      setVoiceStatus154('已取消录音启动');
      return;
    }
    if (!voiceState154.recording) return;
    if (hasNative('yibeiAudio')) {
      postNative('yibeiAudio', { action: cancelOnly ? 'cancel' : 'stop' });
      if (cancelOnly) { voiceState154.recording = false; syncVoiceButtons154(); }
      return;
    }
    voiceState154.webDiscard = !!cancelOnly;
    try { if (voiceState154.webRecorder && voiceState154.webRecorder.state !== 'inactive') voiceState154.webRecorder.stop(); } catch (e) {}
  }

  /* ---------------- 实时听写转文字 ---------------- */
  var webRec154 = null;
  function startDictation154() {
    if (voiceState154.dictating || voiceState154.speechStarting) return;
    if (voiceState154.recording || voiceState154.audioStarting) stopRecording154(true);
    voiceState154.partialFrom = -1; voiceState154.partialTo = -1;
    if (isIosAppShell() && !hasNative('yibeiSpeech')) {
      showBridgeGate155('语音转文字', false);
      return;
    }
    if (hasNative('yibeiSpeech')) {
      voiceState154.speechStarting = true;
      syncVoiceButtons154();
      setVoiceStatus154('正在启动中文语音识别…（如弹权限窗请点允许）');
      postNative('yibeiSpeech', { action: 'startLive', lang: 'zh-CN' });
      if (voiceState154.speechStartTimer) clearTimeout(voiceState154.speechStartTimer);
      voiceState154.speechStartTimer = setTimeout(function () {
        voiceState154.speechStartTimer = 0;
        if (voiceState154.speechStarting && !voiceState154.dictating) {
          voiceState154.speechStarting = false;
          syncVoiceButtons154();
          setVoiceStatus154('语音识别启动超时，请再点一次重试', true);
        }
      }, 12000);
      return;
    }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setVoiceStatus154('当前浏览器不支持语音识别；医背 IPA 版内置原生中文识别', true);
      return;
    }
    try {
      var rec = new SR();
      rec.lang = 'zh-CN'; rec.interimResults = true; rec.continuous = true;
      webRec154 = rec;
      voiceState154.dictating = true;
      voiceState154.partialFrom = -1; voiceState154.partialTo = -1;
      syncVoiceButtons154();
      setVoiceStatus154('正在聆听…');
      rec.onresult = function (e) {
        var interim = '', finalTxt = '';
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var r = e.results[i];
          if (r.isFinal) finalTxt += r[0].transcript;
          else interim += r[0].transcript;
        }
        if (finalTxt) {
          insertTextAtNoteCursor154(finalTxt, true);
          voiceState154.partialFrom = -1; voiceState154.partialTo = -1;
        } else if (interim) {
          insertTextAtNoteCursor154(interim, true);
        }
      };
      rec.onerror = function (ev) {
        var code = (ev && ev.error) ? ev.error : 'unknown';
        var human = ({ 'not-allowed': '麦克风权限被拒绝', 'service-not-allowed': '浏览器语音识别服务不可用', 'no-speech': '未检测到语音，请靠近麦克风说话', 'network': '浏览器语音识别网络异常', 'audio-capture': '未找到可用麦克风', 'aborted': '已停止语音识别' })[code] || ('浏览器语音识别异常：' + code);
        if (webRec154 === rec) {
          webRec154 = null;
          voiceState154.dictating = false; voiceState154.speechStarting = false;
          voiceState154.partialFrom = -1; voiceState154.partialTo = -1;
          syncVoiceButtons154();
        }
        try { rec.stop(); } catch (eStop) {}
        setVoiceStatus154(human, true);
      };
      rec.onend = function () {
        if (webRec154 && webRec154 !== rec) return;
        if (webRec154 === rec) webRec154 = null;
        voiceState154.dictating = false; voiceState154.speechStarting = false; voiceState154.partialFrom = -1; voiceState154.partialTo = -1; syncVoiceButtons154();
      };
      rec.start();
    } catch (e) { voiceState154.dictating = false; syncVoiceButtons154(); setVoiceStatus154('语音识别启动失败：' + (e && e.message || ''), true); }
  }

  function stopDictation154() {
    if (voiceState154.speechStarting && !voiceState154.dictating) {
      voiceState154.speechStarting = false;
      if (voiceState154.speechStartTimer) { clearTimeout(voiceState154.speechStartTimer); voiceState154.speechStartTimer = 0; }
      syncVoiceButtons154();
      if (hasNative('yibeiSpeech')) postNative('yibeiSpeech', { action: 'stopLive' });
      setVoiceStatus154('已取消语音输入');
      return;
    }
    if (!voiceState154.dictating) return;
    voiceState154.dictating = false;
    voiceState154.speechStarting = false;
    voiceState154.partialFrom = -1; voiceState154.partialTo = -1;
    syncVoiceButtons154();
    if (hasNative('yibeiSpeech')) postNative('yibeiSpeech', { action: 'stopLive' });
    if (webRec154) { try { webRec154.stop(); } catch (e) {} webRec154 = null; }
  }

  /* ---------------- 语音条播放 / 转写 / 删除 / 录音切换（1.56 捕获阶段直达 + 原地更新） ---------------- */
  function findAudioOwner154(chipId) {
    var api = window.__v148MemoApi154;
    var cur = activeNoteForVoice154(false);
    if (cur) {
      var hit = (cur.audios || []).filter(function (x) { return x.id === chipId; })[0];
      if (hit) return { note: cur, audio: hit };
    }
    /* 兜底：跨笔记按 chipId 查找（activeNote 返回的是“单条笔记对象”而非 m 容器，旧版误写 m.notes 导致永远查不到！） */
    try {
      var all = api ? (api.get().notes || []) : [];
      for (var i = 0; i < all.length; i++) {
        var list = all[i].audios || [];
        for (var j = 0; j < list.length; j++) {
          if (list[j].id === chipId) return { note: all[i], audio: list[j] };
        }
      }
    } catch (e) {}
    return null;
  }

  function blobToDataUrl154(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result || '')); };
      fr.onerror = function () { reject(new Error('read failed')); };
      fr.readAsDataURL(blob);
    });
  }

  function playBlobWeb154(chipId, blob) {
    var au = getSharedAudio154();
    var url = URL.createObjectURL(blob);
    voiceState154.playingAudio = au;
    voiceState154.playingChipId = chipId;
    au._ybUrl = url;
    au.onended = function () { if (voiceState154.playingChipId === chipId) { stopPlayingAudio154(); setVoiceStatus154(''); } };
    au.onerror = function () {
      if (voiceState154.playingChipId !== chipId) return;
      stopPlayingAudio154();
      setVoiceStatus154('该格式语音暂无法在此环境播放', true);
      toast('语音解码失败，请重新录制一段', 'error', 2400);
    };
    au.src = url;
    au.currentTime = 0;
    var pr = au.play();
    renderVoiceList154(activeNoteForVoice154(false));
    setVoiceStatus154('正在播放语音…（再点播放键可暂停）');
    if (pr && pr.catch) pr.catch(function () {
      if (voiceState154.playingChipId !== chipId) return;
      stopPlayingAudio154();
      setVoiceStatus154('播放被系统拦截，请再点一次「播放」键', true);
      toast('点一下即可播放', 'info', 1800);
    });
  }

  function handleVoiceChipAction154(act, chipId) {
    var found = findAudioOwner154(chipId);
    if (!found) {
      setVoiceStatus154('未找到这条语音记录，请重新打开备忘录', true);
      toast('语音记录已变动，正在刷新列表', 'info', 2000);
      renderVoiceList154(activeNoteForVoice154(false));
      return;
    }
    var note = found.note, audioItem = found.audio;
    if (act === 'play') {
      if (voiceState154.playingChipId === audioItem.id && !voiceState154.nativeLoading) {
        stopPlayingAudio154();
        setVoiceStatus154('已暂停');
        return;
      }
      stopPlayingAudio154();
      var myTok = (voiceState154.playToken || 0);
      voiceState154.playingChipId = audioItem.id;
      voiceState154.nativeLoading = canNativePlayAudio154();
      renderVoiceList154(note);
      setVoiceStatus154('正在加载语音…');
      if (!window.__ybMedia154) {
        stopPlayingAudio154();
        setVoiceStatus154('媒体存储模块未就绪', true);
        return;
      }
      window.__ybMedia154.getBlob(audioItem.mediaId).then(function (blob) {
        if (!blob) {
          if (voiceState154.playingChipId === audioItem.id) {
            stopPlayingAudio154();
            setVoiceStatus154('语音文件未找到或已损坏', true);
            toast('语音文件未找到', 'error', 2200);
          }
          return;
        }
        if (voiceState154.playToken !== myTok || voiceState154.playingChipId !== audioItem.id) return;
        voiceState154.lastPlayBlob = blob;
        if (voiceState154.nativeLoading && canNativePlayAudio154()) {
          return blobToDataUrl154(blob).then(function (dataUrl) {
            if (voiceState154.playToken !== myTok || voiceState154.playingChipId !== audioItem.id) return;
            var sent = postNative('yibeiAudio', { action: 'play', chipId: audioItem.id, dataUrl: dataUrl });
            if (!sent) { voiceState154.nativeLoading = false; playBlobWeb154(audioItem.id, blob); }
            else setVoiceStatus154('正在播放语音…');
          });
        }
        voiceState154.nativeLoading = false;
        playBlobWeb154(audioItem.id, blob);
      }).catch(function (e) {
        if (voiceState154.playingChipId !== audioItem.id) return;
        stopPlayingAudio154();
        setVoiceStatus154('读取语音失败：' + ((e && e.message) || '未知错误'), true);
        toast('语音读取失败，请重试', 'error', 2200);
      });
    } else if (act === 'transcribe') {
      stopPlayingAudio154();
      setVoiceStatus154('正在准备识别这条语音…');
      if (!hasNative('yibeiSpeech')) {
        if (isIosAppShell()) showBridgeGate155('语音转文字', false);
        else {
          setVoiceStatus154('语音条转文字需在医背 iPhone App 中使用', true);
          toast('语音条转文字请在医背 iPhone App 中使用', 'info', 2800);
        }
        return;
      }
      if (voiceState154.transcribeTimer) clearTimeout(voiceState154.transcribeTimer);
      voiceState154.transcribeTimer = setTimeout(function () {
        voiceState154.transcribeTimer = 0;
        setVoiceStatus154('这条语音识别超时，请重试', true);
        toast('识别超时，请重试', 'error', 2400);
      }, 30000);
      window.__ybMedia154.getBlob(audioItem.mediaId).then(function (blob) {
        if (!blob) throw new Error('empty');
        setVoiceStatus154('正在识别这条语音…');
        return blobToDataUrl154(blob);
      }).then(function (dataUrl) {
        postNative('yibeiSpeech', { action: 'transcribeAudio', mediaId: audioItem.mediaId, chipId: audioItem.id, dataUrl: dataUrl });
      }).catch(function () {
        if (voiceState154.transcribeTimer) { clearTimeout(voiceState154.transcribeTimer); voiceState154.transcribeTimer = 0; }
        setVoiceStatus154('读取语音文件失败', true);
        toast('读取语音失败，请重试', 'error', 2200);
      });
    } else if (act === 'del') {
      if (voiceState154.playingChipId === audioItem.id || voiceState154.nativePlaying) stopPlayingAudio154();
      note.audios = (note.audios || []).filter(function (x) { return x.id !== audioItem.id; });
      note.updated = Date.now();
      window.__v148MemoApi154.save(true);
      renderVoiceList154(note);
      setVoiceStatus154('语音已删除');
      toast('语音已删除', 'success', 1200);
    }
  }

  function handleVoiceTopAction154(kind) {
    if (kind === 'dictate') {
      if (voiceState154.dictating || voiceState154.speechStarting) stopDictation154(); else startDictation154();
    } else if (kind === 'record') {
      if (voiceState154.recording) stopRecording154(false);
      else if (voiceState154.audioStarting) stopRecording154(true);
      else startRecording154();
    }
  }

  /* 捕获阶段（第三参 true）最先收到 click：防止备忘录编辑器/选取胶囊等冒泡监听吞掉或拦截按钮 */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var ab = t.closest('[data-v154-aud-act]');
    if (ab) {
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      handleVoiceChipAction154(ab.getAttribute('data-v154-aud-act'), ab.getAttribute('data-v154-chip-id'));
      return;
    }
    var vb = t.closest('[data-v154-voice]');
    if (vb) {
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      handleVoiceTopAction154(vb.getAttribute('data-v154-voice'));
    }
  }, true);

  /* ======================================================================
     5. 备忘录「紧邻选取胶囊 + 范围微调」悬浮条
     ====================================================================== */
  var memoSel154 = { mode: 'idle', start: 0, end: 0 };

  function ensureMemoSelBar154() {
    var bar = document.getElementById('v154MemoSelBar');
    if (bar) return bar;
    bar = document.createElement('div');
    bar.id = 'v154MemoSelBar';
    bar.className = 'v154-memo-sel-bar';
    bar.hidden = true;
    bar.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); }, true);
    bar.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); }, true);
    bar.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var b = e.target.closest ? e.target.closest('[data-v154-sel-act]') : null;
      if (!b) return;
      var act = b.getAttribute('data-v154-sel-act');
      handleMemoSelAction154(act);
    }, true);
    document.body.appendChild(bar);
    return bar;
  }

  function isSentenceBoundary(ch) { return /[。！？!?；;\n…]/.test(ch); }
  function sentenceRangeAt(text, pos) {
    var len = text.length;
    if (!len) return { start: 0, end: 0 };
    pos = Math.max(0, Math.min(len, pos));
    var s = pos;
    while (s > 0 && !isSentenceBoundary(text[s - 1])) s--;
    while (s < len && /\s/.test(text[s]) && s < pos) s++;
    var e = pos;
    while (e < len && !isSentenceBoundary(text[e])) e++;
    if (e < len) e++;
    while (e < len && /\n+/.test(text[e]) && e < pos) e++;
    if (e <= s) { s = Math.max(0, pos - 1); e = Math.min(len, pos + 1); }
    return { start: s, end: e };
  }
  function paraRangeAt(text, pos) {
    var len = text.length;
    var s = pos;
    while (s > 0 && text[s - 1] !== '\n') s--;
    var e = pos;
    while (e < len && text[e] !== '\n') e++;
    if (e < len) e++;
    return { start: s, end: e };
  }

  /* 用镜像 div 计算 textarea 指定字符位置的视口坐标（适配软换行与滚动） */
  function caretViewportPos154(ta, pos) {
    try {
      var cs = getComputedStyle(ta);
      var rect = ta.getBoundingClientRect();
      var mirror = document.createElement('div');
      mirror.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;left:-9999px;top:0;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:break-word;box-sizing:border-box;';
      mirror.style.width = (ta.clientWidth || rect.width) + 'px';
      mirror.style.font = cs.font;
      mirror.style.fontSize = cs.fontSize;
      mirror.style.fontWeight = cs.fontWeight;
      mirror.style.lineHeight = cs.lineHeight;
      mirror.style.letterSpacing = cs.letterSpacing;
      mirror.style.padding = cs.padding;
      mirror.style.border = cs.border;
      mirror.textContent = ta.value.slice(0, pos);
      var marker = document.createElement('span');
      marker.textContent = '​|';
      mirror.appendChild(marker);
      document.body.appendChild(mirror);
      var mr = marker.getBoundingClientRect(), mrect = mirror.getBoundingClientRect();
      var dx = mr.left - mrect.left, dy = mr.top - mrect.top, mH = mr.height || 20;
      mirror.remove();
      var lh = parseFloat(cs.lineHeight);
      if (isNaN(lh) || lh <= 0) lh = parseFloat(cs.fontSize) * 1.5 || 22;
      return {
        x: rect.left + dx - ta.scrollLeft,
        lineTop: rect.top + dy - ta.scrollTop,
        lineHeight: lh || mH || 20,
        rect: rect
      };
    } catch (e) {
      var r = ta.getBoundingClientRect();
      return { x: r.left + 40, lineTop: r.top + 20, lineHeight: 22, rect: r };
    }
  }

  function positionMemoSelBar154(posInText) {
    var bar = document.getElementById('v154MemoSelBar');
    var ta = document.getElementById('v2NoteBody');
    if (!bar || bar.hidden || !ta) return;
    var mask = document.getElementById('v2NoteMask');
    if (!mask || mask.hidden || !mask.classList.contains('is-open')) { bar.hidden = true; return; }
    var p = caretViewportPos154(ta, posInText);
    var bw = bar.offsetWidth || 120, bh = bar.offsetHeight || 36;
    var left = Math.round(Math.max(10, Math.min(window.innerWidth - bw - 10, p.x - bw * 0.35)));
    var top = Math.round(p.lineTop - bh - 8);
    var vv = window.visualViewport;
    var minTop = (vv ? vv.offsetTop : 0) + 44;
    var maxBottom = vv ? (vv.offsetTop + vv.height - bh - 8) : (window.innerHeight - bh - 80);
    if (top < minTop || top > maxBottom - bh) top = Math.round(p.lineTop + p.lineHeight + 8);
    top = Math.max(minTop, Math.min(Math.max(minTop, maxBottom - bh), top));
    bar.style.left = left + 'px';
    bar.style.top = Math.max(6, top) + 'px';
  }

  function showMemoPickPill154() {
    var ta = document.getElementById('v2NoteBody');
    if (!ta) return;
    memoSel154.mode = 'pick';
    var bar = ensureMemoSelBar154();
    bar.innerHTML = '<button type="button" class="v154-sel-main" data-v154-sel-act="pick" aria-label="自动选取当前句子">' +
      '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3"/></svg>选取</button>';
    bar.hidden = false;
    var pos = ta.selectionStart != null ? ta.selectionStart : 0;
    requestAnimationFrame(function () { positionMemoSelBar154(pos); });
  }

  function showMemoAdjustBar154() {
    var ta = document.getElementById('v2NoteBody');
    if (!ta) return;
    memoSel154.mode = 'adjust';
    var len = Math.max(0, memoSel154.end - memoSel154.start);
    var bar = ensureMemoSelBar154();
    bar.innerHTML =
      '<span class="v154-sel-count">已选 ' + len + ' 字</span>' +
      '<button type="button" class="v154-sel-btn" data-v154-sel-act="prev" aria-label="往前多选一句">往前加</button>' +
      '<button type="button" class="v154-sel-btn" data-v154-sel-act="next" aria-label="往后多选一句">往后加</button>' +
      '<button type="button" class="v154-sel-btn" data-v154-sel-act="shrink" aria-label="缩小选取范围">缩小</button>' +
      '<button type="button" class="v154-sel-btn" data-v154-sel-act="para" aria-label="选中整段">整段</button>' +
      '<button type="button" class="v154-sel-btn done" data-v154-sel-act="done" aria-label="完成选取">完成</button>';
    bar.hidden = false;
    positionMemoSelBar154(memoSel154.start);
  }

  function applyMemoSelection154(s, e) {
    var ta = document.getElementById('v2NoteBody');
    if (!ta) return;
    var len = ta.value.length;
    s = Math.max(0, Math.min(len, s)); e = Math.max(s, Math.min(len, e));
    memoSel154.start = s; memoSel154.end = e;
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(s, e);
    showMemoAdjustBar154();
  }

  function handleMemoSelAction154(act) {
    var ta = document.getElementById('v2NoteBody');
    if (!ta) return;
    var text = ta.value || '';
    if (act === 'pick') {
      var caret = ta.selectionStart != null ? ta.selectionStart : 0;
      var r = sentenceRangeAt(text, caret);
      applyMemoSelection154(r.start, r.end);
      return;
    }
    if (act === 'prev') {
      if (memoSel154.start <= 0) return;
      var r1 = sentenceRangeAt(text, memoSel154.start - 1);
      applyMemoSelection154(Math.min(r1.start, memoSel154.start), memoSel154.end);
      return;
    }
    if (act === 'next') {
      if (memoSel154.end >= text.length) return;
      var r2 = sentenceRangeAt(text, memoSel154.end);
      applyMemoSelection154(memoSel154.start, Math.max(r2.end, memoSel154.end));
      return;
    }
    if (act === 'shrink') {
      var curLen = memoSel154.end - memoSel154.start;
      if (curLen <= 2) return;
      /* 优先去掉末尾一句；若只剩一句则长度减半 */
      var endInner = memoSel154.end - 1;
      var r3 = sentenceRangeAt(text, endInner);
      var newEnd;
      if (r3.end < memoSel154.end && r3.start > memoSel154.start) newEnd = r3.start;
      else if (r3.start > memoSel154.start && r3.start < memoSel154.end) newEnd = r3.start;
      else newEnd = memoSel154.start + Math.max(1, Math.floor(curLen / 2));
      applyMemoSelection154(memoSel154.start, newEnd);
      return;
    }
    if (act === 'para') {
      var rp = paraRangeAt(text, memoSel154.start);
      applyMemoSelection154(rp.start, rp.end);
      return;
    }
    if (act === 'done') {
      var bar = document.getElementById('v154MemoSelBar');
      if (bar) bar.hidden = true;
      memoSel154.mode = 'idle';
      /* 保留选区，不重新聚焦也不改变键盘 */
    }
  }

  window.__v154MemoBarHide = function () {
    var bar = document.getElementById('v154MemoSelBar');
    if (bar) bar.hidden = true;
    memoSel154.mode = 'idle';
  };
  window.__v154MemoBarRefresh = function () {};

  function bindMemoSelectionEvents154() {
    var ta = document.getElementById('v2NoteBody');
    if (!ta || ta._ybSel154Bound) return;
    ta._ybSel154Bound = true;
    var refreshPick = function () {
      var mask = document.getElementById('v2NoteMask');
      if (!mask || mask.hidden) return;
      var hasSel = (ta.selectionEnd || 0) - (ta.selectionStart || 0) > 0;
      if (memoSel154.mode === 'adjust' && hasSel) {
        /* 用户手动拖动系统手柄后同步记录范围，继续微调 */
        memoSel154.start = ta.selectionStart; memoSel154.end = ta.selectionEnd;
        showMemoAdjustBar154();
        return;
      }
      if (memoSel154.mode === 'adjust' && !hasSel) { window.__v154MemoBarHide(); }
      if (!hasSel) showMemoPickPill154();
    };
    ta.addEventListener('click', function () { setTimeout(refreshPick, 10); });
    ta.addEventListener('keyup', function (e) {
      if (e.key === 'Shift') return;
      setTimeout(refreshPick, 10);
    });
    ta.addEventListener('input', function () {
      if (memoSel154.mode === 'adjust') showMemoAdjustBar154();
    });
    ta.addEventListener('blur', function () {
      setTimeout(function () {
        var bar = document.getElementById('v154MemoSelBar');
        if (!bar || bar.hidden) return;
        /* 若焦点进入系统剪贴菜单属正常；点击页面空白则收起 */
      }, 150);
    });
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('#v154MemoSelBar') || t.closest('#v2NoteBody')) return;
      if (t.closest('#v2NoteMask')) { window.__v154MemoBarHide(); return; }
      window.__v154MemoBarHide();
    }, true);
  }

  /* ======================================================================
     6. 备份导出：把媒体令牌还原成内嵌 base64，保证跨设备/跨版本可恢复
     ====================================================================== */
  var __origExportBackup154 = exportBackup;
  exportBackup = async function () {
    try {
      if (!window.__ybMedia154) return await __origExportBackup154.apply(this, arguments);
      toast('正在整理图片并生成备份文件…', 'info', 2500);
      var clone = JSON.parse(JSON.stringify(state));
      var tokenRe = /yibei-media:[A-Za-z0-9_-]{4,80}/g;
      var tokens = new Set();
      function collectStr(s) { if (typeof s === 'string' && s.indexOf('yibei-media:') >= 0) { var m = s.match(tokenRe) || []; m.forEach(function (t) { tokens.add(t); }); } }
      (clone.units || []).forEach(function (u) { collectStr(u.html); });
      (clone.trash || []).forEach(function (t) { collectStr(t && (t.html || (t.unit && t.unit.html))); });
      if (clone.boards) Object.keys(clone.boards).forEach(function (k) { collectStr(clone.boards[k]); });
      var map = {};
      var list = Array.from(tokens);
      for (var i = 0; i < list.length; i++) {
        try { map[list[i]] = await window.__ybMedia154.tokenToDataUrl(list[i]); } catch (e) { map[list[i]] = ''; }
      }
      function replaceTokens(s) { return String(s || '').replace(tokenRe, function (tk) { return map[tk] || ''; }); }
      (clone.units || []).forEach(function (u) { u.html = replaceTokens(u.html); });
      (clone.trash || []).forEach(function (t) { if (t && typeof t.html === 'string') t.html = replaceTokens(t.html); if (t && t.unit && typeof t.unit.html === 'string') t.unit.html = replaceTokens(t.unit.html); });
      if (clone.boards) Object.keys(clone.boards).forEach(function (k) { clone.boards[k] = replaceTokens(clone.boards[k]); });
      clone.app = clone.app || '医背'; clone.exportedAt = new Date().toISOString(); clone.exportedVersion = '1.54';
      var json = JSON.stringify(clone);
      var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      var stamp = new Date();
      var hh = String(stamp.getHours()).padStart(2, '0'), mm = String(stamp.getMinutes()).padStart(2, '0');
      var filename = '医背1.54备份-' + todayKey() + '-' + hh + mm + '.json';
      if (typeof window.showSaveFilePicker === 'function') {
        try {
          var handle = await window.showSaveFilePicker({ suggestedName: filename, types: [{ description: '医背备份 JSON', accept: { 'application/json': ['.json'] } }], startIn: 'desktop' });
          var writable = await handle.createWritable();
          await writable.write(blob); await writable.close();
          toast('备份已导出（含图片与全部数据）', 'success', 2600);
          return;
        } catch (err) { if (err && err.name === 'AbortError') { toast('已取消导出，数据未变', 'info', 1600); return; } }
      }
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      toast('备份已下载（含图片）', 'success', 2400);
    } catch (e) {
      console.warn('[hook154] export backup failed', e);
      return __origExportBackup154.apply(this, arguments);
    }
  };

  /* ======================================================================
     7. 性能与视图流畅度：非知识库页不重建侧栏、媒体回填、单一 switchView、过渡动画
     ====================================================================== */
  var __origRenderSidebar154 = renderSidebar;
  renderSidebar = function () {
    if (currentView !== 'library') return;
    return __origRenderSidebar154.apply(this, arguments);
  };

  var __origRenderEditor154 = renderEditor;
  renderEditor = function () {
    var r = __origRenderEditor154.apply(this, arguments);
    if (window.__ybMedia154) { try { window.__ybMedia154.hydrate(document.getElementById('editorContent')); } catch (e) {} }
    return r;
  };

  /* 统一的视图钩子调度器（唯一一层 switchView 包装） */
  var __baseSwitchView154 = switchView;
  var __windowScrollMem154 = (window.__m139ScrollMemRef || Object.create(null));

  function animateEnter154(el, dir, dist) {
    if (!el || reducedMotion() || typeof el.animate !== 'function') return;
    try {
      el.animate([
        { opacity: 0.45, transform: 'translate3d(' + (dist || 14) * (dir || 1) + 'px,0,0)' },
        { opacity: 1, transform: 'translate3d(0,0,0)' }
      ], { duration: 190, easing: 'cubic-bezier(.2,.8,.2,1)' });
    } catch (e) {}
  }

  window.__ybSwitchViewWrapDepth154 = 1;
  switchView = async function (view, options = {}) {
    options = options || {};
    var swStart = performance.now();
    var prevView = currentView;
    var prevKey = (typeof __m139ScrollKey === 'function') ? __m139ScrollKey(prevView) : null;
    if (view !== prevView && prevKey) __windowScrollMem154[prevKey] = window.scrollY || window.pageYOffset || 0;

    var opts = options;
    try {
      (window.__v154ViewBefore || []).forEach(function (fn) {
        var r = fn(view, opts);
        if (r && typeof r === 'object') opts = r;
      });
    } catch (e) {}

    var result;
    if (view === 'memo') {
      if (window.__v154SwitchMemoImpl) result = await window.__v154SwitchMemoImpl(opts);
    } else {
      result = await __baseSwitchView154.call(this, view, opts);
    }

    try {
      (window.__v154ViewAfter || []).forEach(function (fn) { try { fn(prevView, view); } catch (e) {} });
    } catch (e) {}

    /* 仅在与目标滚动位置不一致时校正一次（hook145 已恢复元素滚动，避免重复 scrollTo 触发同步排版） */
    var keyNow = (typeof __m139ScrollKey === 'function') ? __m139ScrollKey(view) : null;
    if (currentView === view && prevView !== view) {
      var targetY = (keyNow && __windowScrollMem154[keyNow]) ? __windowScrollMem154[keyNow] : 0;
      if (Math.abs((window.scrollY || 0) - targetY) > 2) {
        try { window.scrollTo({ top: targetY, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, targetY); }
      }
    }

    if (view !== 'memo') { var mv = document.getElementById('view-memo'); if (mv && !mv.hidden) mv.hidden = true; }
    renderReviewBar154();
    hideImgBar154();
    window.__v154MemoBarHide();
    var swEnd = performance.now();
    try { (window.__ybSwitchTimings154 = window.__ybSwitchTimings154 || []).push(Math.round((swEnd - swStart) * 10) / 10); } catch (e) {}
    return result;
  };
  try {
    window.switchView = function (v, o) { return switchView(v, o); };
    if (window.__yb142) window.__yb142.switchView = function (v, o) { return switchView(v, o); };
  } catch (e) {}

  /* 上下级（归纳夹进出、进入编辑页）过渡 + 位置记忆 */
  var folderScroll154 = Object.create(null);
  var __origNavigateFolder154 = navigateFolder;
  navigateFolder = function (nextFolderId) {
    var prevFolder = (typeof activeFolderId !== 'undefined') ? activeFolderId : null;
    var dir = 'back';
    if (nextFolderId) {
      var nf = getFolder(nextFolderId);
      if (nf && (nf.parentId || null) === prevFolder) dir = 'forward';
      else if (nf) dir = 'forward';
    }
    var key = prevFolder || '__root__';
    folderScroll154[key] = window.scrollY || window.pageYOffset || 0;
    var r = __origNavigateFolder154.apply(this, arguments);
    var isMobileTrans = false;
    try { isMobileTrans = window.matchMedia('(max-width: 820px)').matches; } catch (e) {}
    /* 1.55：移动端转场与滚动位置由 mobile.js 的视差推入舞台统一管理，此处不再叠加 190ms 晃动与二次 scrollTo */
    if (isMobileTrans) return r;
    var doAfter = function () {
      if (currentView === 'library') {
        var box = document.getElementById('unitList') || document.getElementById('view-library');
        animateEnter154(box, dir === 'forward' ? 1 : -1, 10);
        var targetTop = dir === 'back' ? (folderScroll154[nextFolderId || '__root__'] || 0) : 0;
        try { window.scrollTo({ top: targetTop, behavior: 'instant' }); } catch (e) { window.scrollTo(0, targetTop); }
      }
    };
    if (r && typeof r.then === 'function') return r.then(function (v) { doAfter(); return v; });
    requestAnimationFrame(doAfter);
    return r;
  };

  /* 事件驱动绑定备忘录选取（无后台轮询 interval） */
  document.addEventListener('pointerup', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('#v2NoteBody')) {
      bindMemoSelectionEvents154();
      setTimeout(function () { bindMemoSelectionEvents154(); }, 0);
      setTimeout(function () {
        var ta = document.getElementById('v2NoteBody');
        if (ta && (ta.selectionEnd || 0) === (ta.selectionStart || 0)) showMemoPickPill154();
      }, 25);
    }
  }, true);

  /* 全局委托：模式与上一题/下一题按钮 */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var el = t.closest('[data-v154-action]');
    if (!el) return;
    var act = el.getAttribute('data-v154-action');
    if (act === 'mode-dialog') { e.preventDefault(); openModeDialog154(); }
    else if (act === 'prev-unit') { e.preventDefault(); goPrevReview154(); }
    else if (act === 'next-unit-154') { e.preventDefault(); goNextReview154(); }
  });

  /* 切后台时暂停录音时钟（录音继续由原生处理）并立即落盘 */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      try { window.__v148MemoApi154 && window.__v148MemoApi154.flush(); } catch (e) {}
      try { window.__v154SyncLive154 && window.__v154SyncLive154(); } catch (e) {}
    } else {
      try { window.__v154SyncLive154 && window.__v154SyncLive154(); } catch (e) {}
      try { window.__v149RescheduleTodo && window.__v149RescheduleTodo(); } catch (e) {}
      renderReviewBar154();
    }
  });
  window.addEventListener('resize', function () { renderReviewBar154(); }, { passive: true });

  /* ======================================================================
     8. 性能探针（默认隐藏，按需调用 window.__ybMeasurePerf154()）
     ====================================================================== */
  var perfLongTasks154 = [];
  try {
    if (window.PerformanceObserver) {
      var po = new PerformanceObserver(function (list) {
        try {
          list.getEntries().forEach(function (en) {
            perfLongTasks154.push({ start: en.startTime, dur: Math.round(en.duration) });
            if (perfLongTasks154.length > 200) perfLongTasks154.shift();
          });
        } catch (e) {}
      });
      po.observe({ entryTypes: ['longtask'] });
    }
  } catch (e) {}

  window.__ybMeasurePerf154 = function (durationMs) {
    var dur = durationMs || 1500;
    return new Promise(function (resolve) {
      var frames = 0, worst = 0, over25 = 0, over33 = 0;
      var last = performance.now(), start = last;
      var longBefore = perfLongTasks154.length;
      function step(ts) {
        var dt = ts - last; last = ts;
        if (dt > worst) worst = dt;
        if (dt > 20) over25++;
        if (dt > 33) over33++;
        frames++;
        if (ts - start < dur) requestAnimationFrame(step);
        else {
          var secs = (ts - start) / 1000;
          var done = function (est) {
            resolve({
              durationSec: Math.round(secs * 100) / 100,
              fps: Math.round((frames / secs) * 10) / 10,
              worstFrameMs: Math.round(worst * 10) / 10,
              framesOver20ms: over25,
              framesOver33ms: over33,
              longTasksDuringWindow: perfLongTasks154.length - longBefore,
              domNodes: document.getElementsByTagName('*').length,
              storage: est,
              storageBackend: window.__ybStorageMode154 || 'unknown',
              storagePerf: window.__ybStorage154 ? window.__ybStorage154.getPerf() : null,
              switchViewWrapDepth: window.__ybSwitchViewWrapDepth154,
              recentLongTasks: perfLongTasks154.slice(-8),
              lastSwitchMs: (window.__ybSwitchTimings154 || []).slice(-40)
            });
          };
          if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(done, function () { done(null); });
          else done(null);
        }
      }
      requestAnimationFrame(step);
    });
  };

  /* boot 后执行（由 transform.js 的启动门在 boot() 完成后调用） */
  window.__ybAfterBoot154 = function () {
    try {
      /* 兜底确保备忘录预载已入库 */
      if (window.__v148MemoApi154) {
        var pre = window.__ybPreloadedMemo154;
        if (pre) window.__v148MemoApi154.set(pre);
        window.__ybPreloadedMemo154 = null;
      }
      window.__ybCurrentStateRef154 = state;
      if (window.__ybMedia154) {
        window.__ybMedia154.hydrateAll();
        setTimeout(function () { window.__ybMedia154.hydrateAll(); }, 800);
      }
      try { APP_VER = '1.56'; bumpVersionText(); } catch (e) {}
      /* 清理 theme144 可能写过的旧版本文案 */
      try {
        document.querySelectorAll('.profile-menu-value').forEach(function (el) {
          if (/^V\s*1\.\d+$/.test(el.textContent.trim()) && el.textContent.trim() !== 'V 1.54') el.textContent = 'V 1.54';
        });
      } catch (e) {}
      /* 初次启动如已在抽背或打开弹窗恢复 UI */
      renderReviewBar154();
      bindMemoSelectionEvents154();
      /* 原生桥存在时校准一次灵动岛 */
      setTimeout(function () { try { window.__v154SyncLive154 && window.__v154SyncLive154(); } catch (e) {} }, 1200);
      window.__yb154Ready = true;
    } catch (e) { console.error('[hook154] afterBoot error', e); }
  };
  /* 原生相机桥回调与导出入口（媒体令牌 → 完整 base64，保证备份可跨设备恢复） */
  var lastCamReqAt155 = 0;
  window.__v154TakePhoto = function () {
    var now = Date.now();
    if (now - lastCamReqAt155 < 800) return;
    lastCamReqAt155 = now;
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
    if (hasNative('yibeiCamera')) {
      var reqId = 'cam' + now + Math.random().toString(36).slice(2, 6);
      window.__v154LastCamReqId = reqId;
      postNative('yibeiCamera', { action: 'capture', reqId: reqId });
      return;
    }
    if (isIosAppShell()) {
      showBridgeGate155('拍照', true);
      return;
    }
    var inp = document.getElementById('v149CameraInput');
    if (inp) { inp.value = ''; inp.click(); }
  };

  window.__ybNativeCameraEvent = function (ev) {
    try {
      if (ev && ev.ok && ev.dataUrl) {
        fetch(ev.dataUrl).then(function (r) { return r.blob(); }).then(function (blob) {
          if (window.__v154InsertImageBlob) return window.__v154InsertImageBlob(blob);
        }).then(function () {
          toast('拍照已插入', 'success', 2000);
        }).catch(function () {
          toast('拍照图片导入失败，请重试', 'error', 2800);
        });
      } else if (ev && !ev.cancelled) {
        if (ev.denied) { promptPermissionSettings155('相机'); return; }
        if (ev.message) toast(ev.message, 'error', 3400);
      }
    } catch (e) {}
  };

  window.__v154InlineForBackup = async function (st) {
    if (!window.__ybMedia154 || !st) return st;
    var tokRe = /^yibei-media:([A-Za-z0-9_-]+)$/;
    async function inlineHtml(html) {
      var tpl = document.createElement('template');
      tpl.innerHTML = String(html || '');
      var imgs = Array.from(tpl.content.querySelectorAll('img'));
      await Promise.all(imgs.map(async function (im) {
        var did = im.getAttribute('data-media-id') || '';
        var src = im.getAttribute('src') || '';
        var m = tokRe.exec(src);
        var mid = did || (m ? m[1] : '');
        if (mid) {
          try {
            var url = await window.__ybMedia154.tokenToDataUrl('yibei-media:' + mid);
            if (url && url.indexOf('data:image/') === 0) im.setAttribute('src', url);
          } catch (e) {}
        }
        im.removeAttribute('data-media-id');
      }));
      var out = tpl.innerHTML;
      /* 兜底替换非 <img> 属性里残留的内联令牌 */
      var rest = out.match(/yibei-media:[A-Za-z0-9_-]+/g) || [];
      rest = Array.from(new Set(rest));
      for (var i = 0; i < rest.length; i++) {
        try {
          var u2 = await window.__ybMedia154.tokenToDataUrl(rest[i]);
          if (u2 && u2.indexOf('data:image/') === 0) out = out.split(rest[i]).join(u2);
        } catch (e) {}
      }
      return out;
    }
    var out = Object.assign({}, st);
    out.units = await Promise.all((st.units || []).map(async function (u) {
      var c = Object.assign({}, u);
      c.html = await inlineHtml(u.html);
      return c;
    }));
    out.trash = await Promise.all((st.trash || []).map(async function (t) {
      var c = Object.assign({}, t);
      if (typeof c.html === 'string') c.html = await inlineHtml(c.html);
      if (c.unit && typeof c.unit.html === 'string') c.unit = Object.assign({}, c.unit, { html: await inlineHtml(c.unit.html) });
      return c;
    }));
    var boards = {};
    var keys = Object.keys(st.boards || {});
    for (var k = 0; k < keys.length; k++) {
      var v = String(st.boards[keys[k]] || '');
      if (v.indexOf('yibei-media:') === 0) {
        try { v = await window.__ybMedia154.tokenToDataUrl(v) || v; } catch (e) {}
      }
      boards[keys[k]] = v;
    }
    out.boards = boards;
    return out;
  };
})();

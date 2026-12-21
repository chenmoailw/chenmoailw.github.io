/* ============================================================
   医背 2.0 · 青岚（网页先行版）
   - 双外观：青岚·日间 / 墨青·夜间；主题落定前保持旧外观（修复“先换底再确认”）
   - 备忘录：待办 / 备忘 / 自由画板（本地存储 yibei_v2_memo_v1）
   - 评分 2.0 与 FSRS-4.5 排期（与 build/sim-scheduler-v2.js 同一口径）
   - “我的”页版本与回退入口；1.47 原版完整保留在 legacy-1.47/
   该文件注入在主 IIFE 内（hook147 之后、boot 之前），可直接访问 state / switchView 等闭包变量。
   ============================================================ */
(function () {
  'use strict';
  if (window.__ybV2Booted) return;
  window.__ybV2Booted = true;
  var doc = document;
  var body = doc.body;
  if (!body) return;
  body.classList.add('yb-v2');

  function $(sel, root) { return (root || doc).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(p) { return (p || 'v2') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function fmtStamp(ts) {
    var d = new Date(ts || Date.now()), now = new Date();
    var hh = pad2(d.getHours()), mm = pad2(d.getMinutes());
    if (sameDay(d, now)) return '今天 ' + hh + ':' + mm;
    var y = new Date(now.getTime() - 86400000);
    if (sameDay(d, y)) return '昨天 ' + hh + ':' + mm;
    if (d.getFullYear() === now.getFullYear()) return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hh + ':' + mm;
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  }
  function fmtDay(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  }

  /* ============================================================
     1. 外观：青岚·日间 / 墨青·夜间（在旧主题落定前不改任何颜色）
     ============================================================ */
  var SKIN_KEY = 'yibei_v2_style_v1';
  var SKIN_META = {
    day: {
      id: 'day', name: '青岚 · 日间', short: '青岚日间',
      color: '#157A66', deep: '#0E5C4C', soft: '#DDEFE7', mist: '#C6E5D8',
      bg: '#E9F2ED', themeColor: '#E9F2ED',
      line: '薄荷纸感 · 松青重点 · 适合白天'
    },
    night: {
      id: 'night', name: '墨青 · 夜间', short: '墨青夜间',
      color: '#2E9E7F', deep: '#8FE3C8', soft: '#123A2F', mist: '#1B4A3C',
      bg: '#07120E', themeColor: '#07120E',
      line: '深墨底色 · 柔青高光 · 夜里不刺眼'
    }
  };
  function readSkin() {
    try {
      var raw = JSON.parse(localStorage.getItem(SKIN_KEY) || 'null');
      if (raw && (raw.skin === 'day' || raw.skin === 'night')) return raw.skin;
    } catch (e) {}
    return null;
  }
  function loadSkin() {
    var saved = readSkin();
    if (saved) return saved;
    var h = new Date().getHours();
    return (h >= 19 || h < 6) ? 'night' : 'day';
  }
  function saveSkin(s) { try { localStorage.setItem(SKIN_KEY, JSON.stringify({ skin: s, at: Date.now() })); } catch (e) {} }
  function skinMeta(s) { return SKIN_META[s || loadSkin()]; }

  function __v2ApplySkin() {
    var s = loadSkin(), m = SKIN_META[s];
    if (!readSkin()) saveSkin(s);
    body.setAttribute('data-v2-skin', s);
    var de = doc.documentElement, rs = de.style;
    rs.backgroundColor = m.bg;
    try {
      rs.setProperty('--f-primary', m.color);
      rs.setProperty('--f-primary-deep', m.deep);
      rs.setProperty('--f-primary-soft', m.soft);
      rs.setProperty('--f-primary-mist', m.mist);
      rs.setProperty('--accent', m.color);
      rs.setProperty('--accent-deep', m.deep);
      rs.setProperty('--accent-soft', m.soft);
      rs.setProperty('--accent-mist', m.mist);
    } catch (e) {}
    var meta = doc.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', m.themeColor);
    var orb = $('#v2SkinOrb');
    if (orb) orb.setAttribute('aria-label', '切换外观（当前：' + m.name + '）');
    var cards = $$('[data-v2-skin-pick]');
    cards.forEach(function (c) {
      var on = c.getAttribute('data-v2-skin-pick') === s;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    var st = $('#v2SkinStatus');
    if (st && !skinSt.picking) st.textContent = m.name + ' · ' + m.line;
  }
  try { __v2ApplySkin(); } catch (e) {}

  if (typeof applyTheme === 'function') {
    var __v2OrigApplyTheme = applyTheme;
    applyTheme = function (id, options) {
      var ret;
      try {
        ret = __v2OrigApplyTheme.call(this, 'folio', { render: false });
        __v2ApplySkin();
        if (!options || options.render !== false) { try { renderProfile(); } catch (e) {} }
      } catch (e) {}
      return ret;
    };
  }
  try {
    themeLabel = function () { return skinMeta().name; };
    window.__yb147ThemeRowLabel = function () { return skinMeta().name; };
  } catch (e) {}

  var themeUi = { picking: false, closeTimer: 0 };
  var skinSt = { picking: false };
  function ensureThemeSheet() {
    if ($('#v2ThemeMask')) return;
    var wrap = doc.createElement('div');
    wrap.className = 'v2-mask';
    wrap.id = 'v2ThemeMask';
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="v2-sheet v2-theme-sheet" id="v2ThemeSheet" role="dialog" aria-modal="true" aria-label="切换外观">' +
        '<div class="v2-sheet-grip" aria-hidden="true"></div>' +
        '<div class="v2-theme-head">' +
          '<div><p class="v2-overline">APPEARANCE</p><h2 class="v2-sheet-title">换一种光</h2></div>' +
          '<button type="button" class="v2-round-btn" data-v2-theme-close aria-label="关闭外观面板"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '</div>' +
        '<div class="v2-theme-cards" role="radiogroup" aria-label="外观选择">' +
          '<button type="button" class="v2-theme-card" role="radio" aria-checked="false" data-v2-skin-pick="day">' +
            '<span class="v2-theme-preview v2-prev-day" aria-hidden="true"><i></i><b></b><em></em><u></u></span>' +
            '<span class="v2-theme-name">青岚 · 日间</span><span class="v2-theme-line">薄荷纸感，清醒耐读</span>' +
            '<span class="v2-theme-dot" aria-hidden="true"></span>' +
          '</button>' +
          '<button type="button" class="v2-theme-card" role="radio" aria-checked="false" data-v2-skin-pick="night">' +
            '<span class="v2-theme-preview v2-prev-night" aria-hidden="true"><i></i><b></b><em></em><u></u></span>' +
            '<span class="v2-theme-name">墨青 · 夜间</span><span class="v2-theme-line">深墨底色，柔和不刺眼</span>' +
            '<span class="v2-theme-dot" aria-hidden="true"></span>' +
          '</button>' +
        '</div>' +
        '<p class="v2-theme-status" id="v2SkinStatus" aria-live="polite"></p>' +
        '<p class="v2-theme-foot">轻点选择，切换只发生在这台设备上。</p>' +
      '</div>';
    body.appendChild(wrap);
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) { if (!themeUi.picking) closeThemeSheet(); return; }
      var card = e.target.closest && e.target.closest('[data-v2-skin-pick]');
      if (card && !themeUi.picking) { pickSkin(card.getAttribute('data-v2-skin-pick')); return; }
      if (e.target.closest && e.target.closest('[data-v2-theme-close]')) { if (!themeUi.picking) closeThemeSheet(); }
    });
    __v2ApplySkin();
  }
  function openThemeSheet() {
    ensureThemeSheet();
    var mask = $('#v2ThemeMask'), sheet = $('#v2ThemeSheet');
    if (!mask || !sheet) return;
    themeUi.picking = false; skinSt.picking = false;
    mask.hidden = false;
    void mask.offsetWidth;
    mask.classList.add('is-open');
    __v2ApplySkin();
    body.classList.add('v2-lock');
  }
  function closeThemeSheet() {
    var mask = $('#v2ThemeMask');
    if (!mask) return;
    mask.classList.remove('is-open');
    if (themeUi.closeTimer) clearTimeout(themeUi.closeTimer);
    themeUi.closeTimer = setTimeout(function () {
      mask.hidden = true;
      if (!activeMask) body.classList.remove('v2-lock');
    }, 280);
  }
  function pickSkin(next) {
    if (next !== 'day' && next !== 'night') return;
    ensureThemeSheet();
    var sheet = $('#v2ThemeSheet'), mask = $('#v2ThemeMask');
    if (!sheet || themeUi.picking) return;
    var cur = loadSkin();
    var card = sheet.querySelector('[data-v2-skin-pick="' + next + '"]');
    var status = $('#v2SkinStatus');
    if (!card) return;
    if (next === cur) {
      /* 已是这套外观：轻轻回弹，不进入切换流程 */
      card.classList.remove('is-tap');
      void card.offsetWidth;
      card.classList.add('is-tap');
      setTimeout(function () { card.classList.remove('is-tap'); }, 320);
      return;
    }
    /* 关键：点击后的这一段里，旧外观原封不动。等“落定”动画走完才调用 __v2ApplySkin */
    themeUi.picking = true; skinSt.picking = true;
    sheet.classList.add('is-picking');
    card.classList.add('is-picking');
    if (status) status.textContent = '正在落定「' + SKIN_META[next].name + '」…';
    setTimeout(function () {
      saveSkin(next);
      __v2ApplySkin();
      card.classList.remove('is-picking');
      card.classList.add('is-landed');
      if (status) status.textContent = SKIN_META[next].name + ' · ' + SKIN_META[next].line;
      /* “我的”页若在底层，等落定后再刷新那一行文字 */
      try { if (typeof currentView !== 'undefined' && currentView === 'profile') renderProfile(); } catch (e) {}
      setTimeout(function () {
        card.classList.remove('is-landed');
        themeUi.picking = false; skinSt.picking = false;
        sheet.classList.remove('is-picking');
        if (mask && mask.classList.contains('is-open')) closeThemeSheet();
        if (typeof showToast === 'function') showToast('外观已切换 · ' + SKIN_META[next].name, 'success', 1800);
      }, 460);
    }, 380);
  }
  /* 替换旧主题弹窗入口：只保留 2.0 的两套外观 */
  function __v2OpenThemeModal() { openThemeSheet(); }
  try { openThemeModal = __v2OpenThemeModal; } catch (e) {}
  try { window.openThemeModal = function () { openThemeSheet(); }; } catch (e) {}

  /* ============================================================
     2. 评分 2.0 + FSRS-4.5 排期
     ============================================================ */
  var V2_FSRS_W = [0.4072, 1.1829, 3.1262, 15.4722, 7.2102, 0.5316, 1.0651, 0.0234, 1.616, 0.1544, 1.0824, 1.9813, 0.0953, 0.2975, 2.2042, 0.2407, 2.9466];
  var V2_FSRS_CFG = { pass: 60, good: 75, easy: 101, initAgain: 0.35, initHard: 1.0, initGood: 2.0, initEasy: V2_FSRS_W[3], d0: V2_FSRS_W[4] - Math.exp(V2_FSRS_W[5] * 2) + 1, w8: 0.8, w15: V2_FSRS_W[15], w16: V2_FSRS_W[16], w6: V2_FSRS_W[6], req: 0.9, maxInterval: 365, sMax: 18 };
  function __v2Clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function __v2Round2(n) { return Math.round(n * 100) / 100; }
  function __v2Band(score) {
    if (score >= 90) return '稳固';
    if (score >= 75) return '良好';
    if (score >= 60) return '及格';
    if (score >= 40) return '薄弱';
    return '生疏';
  }
  function __v2ScoreParts(counts) {
    var c = counts || {};
    var out = {
      clozeTotal: c.clozeTotal || 0, clozeFirst: 0, clozeTry: 0, clozeRetry: 0, clozeShown: 0,
      flipTotal: c.flipTotal || 0, flipRemember: c.flipRemember || 0, flipFuzzy: c.flipFuzzy || 0, flipHint: 0
    };
    var cur = (typeof reviewSession !== 'undefined' && reviewSession && reviewSession.current) ? reviewSession.current : null;
    var domUsed = false;
    try {
      var wraps = $$('.blank-wrap', $('#reviewContent'));
      if (wraps.length) {
        domUsed = true;
        var everWrong = cur && cur.everWrong ? cur.everWrong : null;
        var hintUsed = cur && cur.hintUsed ? cur.hintUsed : null;
        wraps.forEach(function (w) {
          var cid = w.dataset.cid;
          if (w.classList.contains('answer-shown')) { out.clozeShown += 1; return; }
          if (!w.classList.contains('correct')) return;
          if (hintUsed && hintUsed.has(cid)) out.clozeTry += 1;
          else if (everWrong && everWrong.has(cid)) out.clozeRetry += 1;
          else out.clozeFirst += 1;
        });
      }
    } catch (e) {}
    if (!domUsed) {
      out.clozeFirst = c.clozeFirst || 0;
      out.clozeTry = c.clozeTry || 0;
      out.clozeRetry = c.clozeRetry || 0;
      out.clozeShown = c.clozeShown || 0;
      if (!out.clozeFirst && !out.clozeTry && !out.clozeRetry && !out.clozeShown && (c.clozeCorrect || 0) > 0) out.clozeFirst = c.clozeCorrect;
    }
    if (cur && cur.flipHintUsed && cur.flipHintUsed.size) out.flipHint = cur.flipHintUsed.size;
    else if (c.flipHint) out.flipHint = c.flipHint;
    return out;
  }
  /* 2.0 评分：独立答对 1 · 提示/线索后答对 0.6 · 答错后订正 0.4 · 直接看答案 0.1；翻面 记得 1 / 模糊 0.5 / 忘记 0；百分制 */
  function __v2ScoreAttempt(counts) {
    var c = __v2ScoreParts(counts);
    var total = (c.clozeTotal || 0) + (c.flipTotal || 0);
    if (!total) return 0;
    var sum = c.clozeFirst * 1.0 + c.clozeTry * 0.6 + c.clozeRetry * 0.4 + c.clozeShown * 0.1 + c.flipRemember * 1.0 + c.flipFuzzy * 0.5 + c.flipHint * 0.6;
    return Math.max(0, Math.min(100, Math.round((sum / total) * 100)));
  }
  function __v2FsrsInitDifficulty(G) {
    if (G === 1) return __v2Clamp(V2_FSRS_W[4] - Math.exp(V2_FSRS_W[5] * 0) + 1, 1, 10);
    if (G === 2) return __v2Clamp(V2_FSRS_W[4] - Math.exp(V2_FSRS_W[5] * 1) + 1, 1, 10);
    if (G === 3) return V2_FSRS_CFG.d0;
    return __v2Clamp(V2_FSRS_W[4] - Math.exp(V2_FSRS_W[5] * 3) + 1, 1, 10);
  }
  /* 与 sim-scheduler-v2.js 的 makeFsrs(cfg).schedule 完全一致：返回 { s, d, reps, interval, G, Rpred } */
  function __v2FsrsSchedule(prev, score, elapsed) {
    var cfg = V2_FSRS_CFG, W = V2_FSRS_W;
    var reps = (prev && prev.reps) || 0;
    var G = score < cfg.pass ? 1 : (score < cfg.good ? 2 : (score < cfg.easy ? 3 : 4));
    var oldD = prev ? prev.d : 5;
    var oldS = prev ? prev.s : 0;
    var s = oldS, d = oldD;
    var Rpred = 1;
    if (!reps) {
      s = [cfg.initAgain, cfg.initHard, cfg.initGood, cfg.initEasy][G - 1];
      d = __v2FsrsInitDifficulty(G);
    } else {
      var R = __v2Clamp(Math.pow(1 + 19 * (elapsed || 0) / (81 * oldS), -0.5), 0, 1);
      Rpred = R;
      if (G === 1) {
        s = Math.min(oldS, W[11] * Math.pow(oldD, -W[12]) * (Math.pow(oldS + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R)));
      } else {
        var hard = G === 2 ? cfg.w15 : 1;
        var easy = G === 4 ? cfg.w16 : 1;
        s = oldS * (1 + Math.exp(cfg.w8) * (11 - oldD) * Math.pow(oldS, -W[9]) * (Math.exp(W[10] * (1 - R)) - 1) * hard * easy);
      }
      d = W[7] * __v2FsrsInitDifficulty(3) + (1 - W[7]) * (oldD - cfg.w6 * (G - 3));
      d = __v2Clamp(d, 1, 10);
    }
    s = Math.min(s, cfg.sMax);
    s = __v2Clamp(s, 0.1, 36500);
    var interval = __v2Clamp(Math.round((81 * s / 19) * (Math.pow(cfg.req, -2) - 1)), 1, cfg.maxInterval);
    return { s: __v2Round2(s), d: __v2Round2(d), reps: reps + 1, interval: interval, G: G, Rpred: Rpred };
  }
  /* 覆盖 hook147 的排期函数：finalizeCurrentUnit 调用处拿到新的 {score, band, s, d, interval} */
  function __v2ScheduleAfterReview(unit, counts, errors) {
    var score = __v2ScoreAttempt(counts);
    var band = __v2Band(score);
    var prev = (typeof normalizeSched === 'function') ? normalizeSched(unit.sched, unit) : (unit.sched || { s: 1, d: 5, reps: 0 });
    var prevSched = { s: prev.s, d: prev.d, reps: prev.reps };
    var today = (typeof todayKey === 'function') ? todayKey() : new Date().toISOString().slice(0, 10);
    var elapsed = 0;
    if (prev.reps > 0) {
      if (unit.sched && unit.sched.last) {
        try { elapsed = Math.max(0, Math.floor(diffDays(unit.sched.last, today))); } catch (e) { elapsed = 1; }
      } else {
        var lastInt = (unit.lastResult && parseInt(unit.lastResult.interval, 10)) || 0;
        elapsed = lastInt > 0 ? lastInt : 1;
      }
    }
    var next = __v2FsrsSchedule(prevSched, score, elapsed);
    unit.sched = { s: next.s, d: next.d, reps: next.reps, last: today };
    return { score: score, band: band, s: next.s, d: next.d, interval: next.interval, G: next.G };
  }
  try { __m147ScoreAttempt = __v2ScoreAttempt; } catch (e) {}
  try { __m147ScheduleAfterReview = __v2ScheduleAfterReview; } catch (e) {}

  /* ============================================================
     3. 备忘录：待办 / 备忘 / 自由画板
     ============================================================ */
  var MEMO_KEY = 'yibei_v2_memo_v1';
  var memo = null;
  var memoUi = { tab: 'todo', todoFilter: 'all', noteQuery: '', allNotes: false, lastAddedTodo: '' };
  var memoQuotaWarned = false;

  function seedMemo() {
    var now = Date.now();
    return {
      _v: 1,
      notes: [{
        id: uid('n'), title: '欢迎来到医背 2.0', updated: now,
        body: '这里是你的备忘录，全部只保存在这台设备上。\n\n· 待办：把心里挂着的小事写下来，做完划掉。\n· 备忘：随手记下一个临床问题或灵感。\n· 画板：需要画图时，直接在这里动笔。'
      }],
      todos: [
        { id: uid('t'), text: '完成一次今日抽背', done: false, createdAt: now, doneAt: 0 },
        { id: uid('t'), text: '写下一个想记住的知识点', done: false, createdAt: now, doneAt: 0 },
        { id: uid('t'), text: '打开画板，随手画两笔', done: false, createdAt: now, doneAt: 0 }
      ],
      drawings: []
    };
  }
  function normalizeMemo(raw) {
    var out = { _v: 1, notes: [], todos: [], drawings: [] };
    if (!raw || typeof raw !== 'object') return seedMemo();
    if (Array.isArray(raw.notes)) raw.notes.forEach(function (n) {
      if (!n || typeof n !== 'object') return;
      out.notes.push({ id: typeof n.id === 'string' && n.id ? n.id : uid('n'), title: String(n.title || '').slice(0, 200), body: String(n.body || '').slice(0, 50000), updated: +n.updated || Date.now() });
    });
    if (Array.isArray(raw.todos)) raw.todos.forEach(function (t) {
      if (!t || typeof t !== 'object') return;
      var text = String(t.text || '').trim(); if (!text) return;
      out.todos.push({ id: typeof t.id === 'string' && t.id ? t.id : uid('t'), text: text.slice(0, 300), done: !!t.done, createdAt: +t.createdAt || Date.now(), doneAt: +t.doneAt || 0 });
    });
    if (Array.isArray(raw.drawings)) raw.drawings.forEach(function (d) {
      if (!d || typeof d !== 'object') return;
      out.drawings.push({ id: typeof d.id === 'string' && d.id ? d.id : uid('d'), title: String(d.title || '').slice(0, 80), data: (typeof d.data === 'string' && d.data.indexOf('data:image/') === 0) ? d.data : '', updated: +d.updated || Date.now() });
    });
    return out;
  }
  function readMemo() {
    if (memo) return memo;
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(MEMO_KEY) || 'null'); } catch (e) {}
    if (!raw) { memo = seedMemo(); try { localStorage.setItem(MEMO_KEY, JSON.stringify(memo)); } catch (e) {} }
    else memo = normalizeMemo(raw);
    return memo;
  }
  function saveMemo(immediate) {
    if (!memo) return;
    if (!immediate) {
      if (memoSaveTimer) clearTimeout(memoSaveTimer);
      memoSaveTimer = setTimeout(function () { memoSaveTimer = 0; saveMemo(true); }, 240);
      return;
    }
    try {
      localStorage.setItem(MEMO_KEY, JSON.stringify(memo));
      memoQuotaWarned = false;
    } catch (e) {
      if (!memoQuotaWarned && typeof showToast === 'function') {
        memoQuotaWarned = true;
        showToast('本机存储空间不足，请先删除一些画板或导出备份', 'error', 3200);
      }
    }
  }
  var memoSaveTimer = 0;
  function flushMemo() { try { if (memoSaveTimer) { clearTimeout(memoSaveTimer); memoSaveTimer = 0; saveMemo(true); } } catch (e) {} }

  var ICON = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.5L19 7.5"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9.5 7V4.8h5V7M6.5 7l.9 12.2h9.2L17.5 7M10 11v4.6M14 11v4.6"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.3 14.4A8.4 8.4 0 1 1 9.6 3.7a6.9 6.9 0 0 0 10.7 10.7Z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.6v2.3M12 19.1v2.3M2.6 12h2.3M19.1 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>',
    pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.2L16.7 4.1a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L8.2 19 4 20Z"/><path d="M14.8 6l3.2 3.2"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.4"/><path d="M16 16l4.2 4.2"/></svg>',
    undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8H4V4M4.5 8.2a8 8 0 1 1 .3 7.3"/></svg>',
    eraser: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 18h12M4.8 14.9l8.7-8.7a1.8 1.8 0 0 1 2.5 0l2.7 2.7a1.8 1.8 0 0 1 0 2.5L11.9 18H7.3l-2.5-3.1Z"/><path d="M9.7 9.9l4.4 4.4"/></svg>',
    rotate: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/></svg>'
  };

  var INK_COLORS = [{ c: '#23342D', n: '墨绿' }, { c: '#157A66', n: '松青' }, { c: '#C65348', n: '朱砂' }, { c: '#C78F2C', n: '琥珀' }, { c: '#3E63B0', n: '靛蓝' }];
  var PAPER = '#FFFCF4';
  var BOARD_W = 720, BOARD_H = 960;
  var BOARD_SIZES = [{ v: 4.5, n: '细' }, { v: 8, n: '中' }, { v: 13, n: '粗' }];

  function buildMemoDom() {
    if ($('#view-memo')) return;
    var main = $('main') || $('.app-shell');
    if (!main) return;
    var sec = doc.createElement('section');
    sec.className = 'view v2-memo-view';
    sec.id = 'view-memo';
    sec.hidden = true;
    sec.innerHTML =
      '<div class="v2-memo-shell">' +
        '<header class="v2-hero">' +
          '<div class="v2-hero-copy">' +
            '<p class="v2-overline">MEMO PAD</p>' +
            '<h1 class="v2-title">备忘录</h1>' +
            '<p class="v2-hero-sub">待办、备忘和手绘草图，都放在这一页。</p>' +
          '</div>' +
          '<button type="button" class="v2-skin-orb" id="v2SkinOrb" data-v2-open-theme aria-label="切换外观">' +
            '<span class="v2-orb-moon">' + ICON.moon + '</span><span class="v2-orb-sun">' + ICON.sun + '</span>' +
          '</button>' +
        '</header>' +
        '<div class="v2-seg" role="tablist" aria-label="备忘录分类" data-tab="todo">' +
          '<span class="v2-seg-thumb" aria-hidden="true"></span>' +
          '<button type="button" class="v2-seg-btn is-on" role="tab" aria-selected="true" data-v2-tab="todo">' + ICON.check + '<span>待办</span><em id="v2TabTodoBadge">0</em></button>' +
          '<button type="button" class="v2-seg-btn" role="tab" aria-selected="false" data-v2-tab="notes">' + ICON.pen + '<span>备忘</span><em id="v2TabNotesBadge">0</em></button>' +
          '<button type="button" class="v2-seg-btn" role="tab" aria-selected="false" data-v2-tab="draw">' + ICON.eraser + '<span>画板</span><em id="v2TabDrawBadge">0</em></button>' +
        '</div>' +

        '<div class="v2-tab-panel" data-v2-panel="todo">' +
          '<div class="v2-add-row">' +
            '<input id="v2TodoInput" class="v2-input" type="text" maxlength="160" placeholder="写下一件要做的事…" autocomplete="off" enterkeyhint="done" aria-label="新待办">' +
            '<button type="button" class="v2-add-btn" data-v2-todo-add aria-label="添加待办">' + ICON.plus + '</button>' +
          '</div>' +
          '<div class="v2-progress" id="v2TodoProgress">' +
            '<div class="v2-progress-top"><span>完成进度</span><strong id="v2TodoNum">0 / 0</strong></div>' +
            '<div class="v2-progress-track"><i id="v2TodoBar"></i></div>' +
            '<p class="v2-progress-note" id="v2TodoNote"></p>' +
          '</div>' +
          '<div class="v2-chips" id="v2TodoFilters" role="tablist" aria-label="筛选待办">' +
            '<button type="button" class="v2-chip is-on" data-v2-filter="all">全部 <i data-count="all">0</i></button>' +
            '<button type="button" class="v2-chip" data-v2-filter="todo">待完成 <i data-count="todo">0</i></button>' +
            '<button type="button" class="v2-chip" data-v2-filter="done">已完成 <i data-count="done">0</i></button>' +
          '</div>' +
          '<ul class="v2-todo-list" id="v2TodoList" aria-live="polite"></ul>' +
        '</div>' +

        '<div class="v2-tab-panel" data-v2-panel="notes" hidden>' +
          '<div class="v2-panel-head">' +
            '<label class="v2-search">' + ICON.search + '<input id="v2NoteSearch" type="search" placeholder="搜索备忘" autocomplete="off" aria-label="搜索备忘"></label>' +
            '<button type="button" class="v2-primary-btn v2-new-note" data-v2-note-new>' + ICON.plus + '<span>新建</span></button>' +
          '</div>' +
          '<div class="v2-note-list" id="v2NoteList"></div>' +
        '</div>' +

        '<div class="v2-tab-panel" data-v2-panel="draw" hidden>' +
          '<div class="v2-panel-head v2-draw-head">' +
            '<div><p class="v2-panel-label">共 <b id="v2DrawCount">0</b> 张画板</p><p class="v2-panel-hint">直接用手指或鼠标画，自动存在本机</p></div>' +
            '<button type="button" class="v2-primary-btn v2-new-draw" data-v2-draw-new>' + ICON.plus + '<span>新画板</span></button>' +
          '</div>' +
          '<div class="v2-draw-grid" id="v2DrawList"></div>' +
        '</div>' +
      '</div>';
    main.appendChild(sec);
    bindMemoEvents(sec);
    ensureNoteSheet();
    ensureDrawSheet();
    ensureThemeSheet();
  }

  function renderMemoBadges() {
    var m = readMemo();
    var pending = m.todos.filter(function (t) { return !t.done; }).length;
    var tb = $('#v2TabTodoBadge'); if (tb) { tb.textContent = pending; tb.hidden = pending === 0; }
    var nb = $('#v2TabNotesBadge'); if (nb) { nb.textContent = m.notes.length; nb.hidden = m.notes.length === 0; }
    var db = $('#v2TabDrawBadge'); if (db) { db.textContent = m.drawings.length; db.hidden = m.drawings.length === 0; }
    var sub = $('.v2-hero-sub');
    if (sub) {
      var bits = [];
      bits.push(pending ? pending + ' 件待办' : '待办已清空');
      if (m.notes.length) bits.push(m.notes.length + ' 条备忘');
      if (m.drawings.length) bits.push(m.drawings.length + ' 张画板');
      sub.textContent = bits.join(' · ');
    }
  }

  function setMemoTab(tab, silent) {
    if (['todo', 'notes', 'draw'].indexOf(tab) === -1) tab = 'todo';
    memoUi.tab = tab;
    var sec = $('#view-memo'); if (!sec) return;
    var seg = $('.v2-seg', sec); if (seg) seg.setAttribute('data-tab', tab);
    $$('.v2-seg-btn', sec).forEach(function (b) {
      var on = b.getAttribute('data-v2-tab') === tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.v2-tab-panel', sec).forEach(function (p) { p.hidden = p.getAttribute('data-v2-panel') !== tab; });
    if (tab === 'todo') { renderTodo(); var inp = $('#v2TodoInput'); if (inp && !silent) setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) {} }, 80); }
    if (tab === 'notes') { renderNoteList(); }
    if (tab === 'draw') { renderDrawGrid(); }
    renderMemoBadges();
  }

  /* ---------- 3.1 待办 ---------- */
  function renderTodoMeta() {
    var m = readMemo();
    var total = m.todos.length, done = m.todos.filter(function (t) { return t.done; }).length, pending = total - done;
    var num = $('#v2TodoNum'); if (num) num.textContent = done + ' / ' + total;
    var bar = $('#v2TodoBar'); if (bar) bar.style.width = (total ? Math.round(done / total * 100) : 0) + '%';
    var prog = $('#v2TodoProgress'); if (prog) { prog.classList.toggle('is-complete', total > 0 && pending === 0); prog.hidden = total === 0; }
    var note = $('#v2TodoNote');
    if (note) note.textContent = !total ? '' : (pending === 0 ? '全部完成，今天很稳。' : (done === 0 ? '从一件小事开始。' : '还剩 ' + pending + ' 件，慢慢来。'));
    $$('#v2TodoFilters .v2-chip').forEach(function (ch) {
      var f = ch.getAttribute('data-v2-filter');
      ch.classList.toggle('is-on', f === memoUi.todoFilter);
      var cnt = ch.querySelector('i');
      if (cnt) cnt.textContent = f === 'all' ? total : (f === 'todo' ? pending : done);
    });
    renderMemoBadges();
  }
  function todoItemHtml(t, fresh) {
    return '<li class="v2-todo' + (t.done ? ' is-done' : '') + (fresh ? ' is-fresh' : '') + '" data-v2-todo-id="' + esc(t.id) + '">' +
      '<button type="button" class="v2-check" data-v2-todo-toggle role="checkbox" aria-checked="' + (t.done ? 'true' : 'false') + '" aria-label="' + (t.done ? '标记为未完成' : '标记为已完成') + '">' + ICON.check + '</button>' +
      '<span class="v2-todo-text">' + esc(t.text) + '</span>' +
      '<button type="button" class="v2-row-del" data-v2-todo-del aria-label="删除待办">' + ICON.close + '</button>' +
      '</li>';
  }
  function renderTodo() {
    var m = readMemo();
    var list = $('#v2TodoList'); if (!list) return;
    var f = memoUi.todoFilter;
    var items = m.todos.filter(function (t) { return f === 'all' ? true : (f === 'todo' ? !t.done : t.done); });
    /* 未完成在前（新写的在上），已完成在后（最近完成的在上） */
    items = items.slice().sort(function (a, b) {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (a.done) return (b.doneAt || 0) - (a.doneAt || 0);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
    if (!m.todos.length) {
      list.innerHTML = '<li class="v2-empty"><span class="v2-empty-mark">' + ICON.check + '</span><strong>还没有待办</strong><span>写下第一件小事，从一件开始。</span></li>';
    } else if (!items.length) {
      list.innerHTML = '<li class="v2-empty v2-empty-slim"><strong>' + (f === 'todo' ? '待办都完成了' : '还没有已完成的事') + '</strong><span>' + (f === 'todo' ? '辛苦了，去歇一会儿。' : '做完一件，就划掉一件。') + '</span></li>';
    } else {
      list.innerHTML = items.map(function (t) { return todoItemHtml(t, t.id === memoUi.lastAddedTodo); }).join('');
      memoUi.lastAddedTodo = '';
    }
    renderTodoMeta();
  }
  function addTodo() {
    var inp = $('#v2TodoInput'); if (!inp) return;
    var text = String(inp.value || '').trim();
    if (!text) {
      inp.classList.remove('v2-invalid'); void inp.offsetWidth; inp.classList.add('v2-invalid');
      try { inp.focus(); } catch (e) {}
      return;
    }
    var m = readMemo();
    var t = { id: uid('t'), text: text.slice(0, 160), done: false, createdAt: Date.now(), doneAt: 0 };
    m.todos.unshift(t); memoUi.lastAddedTodo = t.id;
    if (memoUi.todoFilter === 'done') memoUi.todoFilter = 'all';
    inp.value = ''; inp.classList.remove('v2-invalid');
    saveMemo(true); renderTodo();
  }
  function toggleTodo(id, li) {
    var m = readMemo(); var t = m.todos.find(function (x) { return x.id === id; }); if (!t) return;
    t.done = !t.done; t.doneAt = t.done ? Date.now() : 0;
    saveMemo(true);
    if (li) {
      li.classList.toggle('is-done', t.done);
      var btn = li.querySelector('.v2-check'); if (btn) { btn.setAttribute('aria-checked', t.done ? 'true' : 'false'); btn.setAttribute('aria-label', t.done ? '标记为未完成' : '标记为已完成'); }
    }
    renderTodoMeta();
    /* 让划线动画先走完，再按筛选条件重排 */
    var f = memoUi.todoFilter;
    if (f !== 'all' && li) {
      setTimeout(function () { renderTodo(); }, 320);
    }
  }
  function deleteTodo(id, li) {
    var m = readMemo(); var idx = m.todos.findIndex(function (x) { return x.id === id; }); if (idx === -1) return;
    m.todos.splice(idx, 1); saveMemo(true);
    if (li) {
      li.classList.add('is-leaving');
      setTimeout(function () { if (li.parentNode) li.parentNode.removeChild(li); renderTodo(); }, 230);
    } else renderTodo();
  }

  /* ---------- 3.2 备忘（笔记） ---------- */
  function noteExcerpt(n) {
    var body = String(n.body || '').replace(/\s+/g, ' ').trim();
    if (body.length > 64) body = body.slice(0, 64) + '…';
    return body;
  }
  function renderNoteList() {
    var m = readMemo(); var list = $('#v2NoteList'); if (!list) return;
    var q = String(memoUi.noteQuery || '').trim().toLowerCase();
    var items = m.notes.slice().sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
    if (q) items = items.filter(function (n) { return (String(n.title || '') + '\n' + String(n.body || '')).toLowerCase().indexOf(q) !== -1; });
    var shown = memoUi.allNotes ? items : items.slice(0, 6);
    if (!m.notes.length) {
      list.innerHTML = '<div class="v2-empty v2-empty-card"><span class="v2-empty-mark">' + ICON.pen + '</span><strong>还没有备忘</strong><span>一个临床问题、一点灵感，都可以先记下来。</span><button type="button" class="v2-ghost-btn" data-v2-note-new>写第一条</button></div>';
    } else if (!items.length) {
      list.innerHTML = '<div class="v2-empty v2-empty-card v2-empty-slim"><strong>没有找到相关备忘</strong><span>换个关键词试试。</span></div>';
    } else {
      var html = shown.map(function (n) {
        var title = String(n.title || '').trim();
        var ex = noteExcerpt(n);
        return '<article class="v2-note-card" data-v2-note-open="' + esc(n.id) + '" role="button" tabindex="0" aria-label="打开备忘：' + esc(title || '无标题备忘') + '">' +
          '<div class="v2-note-head"><span class="v2-note-kicker">' + (title ? 'NOTE' : '无标题备忘') + '</span><time datetime="' + new Date(n.updated || Date.now()).toISOString() + '">' + esc(fmtStamp(n.updated)) + '</time></div>' +
          (title ? '<h3 class="v2-note-title">' + esc(title) + '</h3>' : '') +
          '<p class="v2-note-excerpt">' + (ex ? esc(ex) : '<span class="v2-placeholder">还没有内容，点开继续写…</span>') + '</p>' +
          '<button type="button" class="v2-row-del v2-note-del" data-v2-note-del aria-label="删除这条备忘">' + ICON.trash + '</button>' +
          '</article>';
      }).join('');
      if (items.length > shown.length) html += '<button type="button" class="v2-more-btn" data-v2-notes-more>再看 ' + (items.length - shown.length) + ' 条旧备忘</button>';
      else if (memoUi.allNotes && items.length > 6) html += '<div class="v2-list-foot">共 ' + items.length + ' 条备忘</div>';
      list.innerHTML = html;
    }
    var nb = $('#v2TabNotesBadge');
    renderMemoBadges();
  }
  var noteUi = { id: null, isNew: false, timer: 0 };
  function ensureNoteSheet() {
    if ($('#v2NoteMask')) return;
    var wrap = doc.createElement('div');
    wrap.className = 'v2-mask v2-note-mask'; wrap.id = 'v2NoteMask'; wrap.hidden = true;
    wrap.innerHTML =
      '<div class="v2-sheet v2-note-sheet" role="dialog" aria-modal="true" aria-label="编辑备忘">' +
        '<div class="v2-note-topbar">' +
          '<button type="button" class="v2-round-btn" data-v2-note-close aria-label="收起备忘">' + ICON.chev + '</button>' +
          '<span class="v2-note-date" id="v2NoteDate"></span>' +
          '<button type="button" class="v2-round-btn v2-round-danger" data-v2-note-delete aria-label="删除这条备忘">' + ICON.trash + '</button>' +
        '</div>' +
        '<input id="v2NoteTitle" class="v2-note-title-input" type="text" maxlength="80" placeholder="标题" autocomplete="off" aria-label="备忘标题">' +
        '<textarea id="v2NoteBody" class="v2-note-body-input" maxlength="20000" placeholder="写点什么…" aria-label="备忘正文"></textarea>' +
        '<div class="v2-note-foot"><span id="v2NoteCount">0 字</span><span class="v2-note-saved" id="v2NoteSaved">已自动保存</span></div>' +
      '</div>';
    body.appendChild(wrap);
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) { closeNoteEditor(); return; }
      if (e.target.closest('[data-v2-note-close]')) { closeNoteEditor(); return; }
      if (e.target.closest('[data-v2-note-delete]')) { deleteNoteFromEditor(); }
    });
    var titleEl = $('#v2NoteTitle'), bodyEl = $('#v2NoteBody');
    function onEdit() {
      var m = readMemo(); var n = m.notes.find(function (x) { return x.id === noteUi.id; });
      if (!n) return;
      n.title = titleEl.value; n.body = bodyEl.value; n.updated = Date.now();
      $('#v2NoteCount').textContent = bodyEl.value.length + ' 字';
      $('#v2NoteSaved').textContent = '正在保存…';
      saveMemo();
      if (noteUi.timer) clearTimeout(noteUi.timer);
      noteUi.timer = setTimeout(function () { noteUi.timer = 0; saveMemo(true); var sv = $('#v2NoteSaved'); if (sv) sv.textContent = '已自动保存'; }, 380);
    }
    titleEl.addEventListener('input', onEdit);
    bodyEl.addEventListener('input', onEdit);
  }
  function openNoteEditor(id) {
    ensureNoteSheet();
    var m = readMemo();
    var n = id ? m.notes.find(function (x) { return x.id === id; }) : null;
    noteUi.isNew = !n;
    if (!n) {
      n = { id: uid('n'), title: '', body: '', updated: Date.now() };
      m.notes.unshift(n);
    }
    noteUi.id = n.id;
    var titleEl = $('#v2NoteTitle'), bodyEl = $('#v2NoteBody');
    titleEl.value = n.title || ''; bodyEl.value = n.body || '';
    $('#v2NoteCount').textContent = (n.body || '').length + ' 字';
    $('#v2NoteSaved').textContent = noteUi.isNew ? '开始书写…' : '已自动保存';
    $('#v2NoteDate').textContent = fmtDay(n.updated) + ' · ' + fmtStamp(n.updated);
    var mask = $('#v2NoteMask'); mask.hidden = false; void mask.offsetWidth; mask.classList.add('is-open'); body.classList.add('v2-lock');
    if (noteUi.isNew) setTimeout(function () { try { titleEl.focus({ preventScroll: true }); } catch (e) {} }, 260);
    else if (memoUi.tab === 'notes') renderNoteList();
  }
  function closeNoteEditor() {
    var mask = $('#v2NoteMask'); if (!mask || mask.hidden) return;
    if (noteUi.timer) { clearTimeout(noteUi.timer); noteUi.timer = 0; }
    var m = readMemo(); var n = m.notes.find(function (x) { return x.id === noteUi.id; });
    if (n && noteUi.isNew && !String(n.title || '').trim() && !String(n.body || '').trim()) {
      m.notes = m.notes.filter(function (x) { return x.id !== n.id; });
    }
    noteUi.id = null; noteUi.isNew = false;
    saveMemo(true);
    mask.classList.remove('is-open');
    setTimeout(function () { mask.hidden = true; if (!activeMask) body.classList.remove('v2-lock'); }, 250);
    renderNoteList();
  }
  function deleteNoteFromEditor() {
    var id = noteUi.id; if (!id) return;
    var m = readMemo(); var n = m.notes.find(function (x) { return x.id === id; }); if (!n) return;
    var title = String(n.title || '').trim() || '这条备忘';
    confirmDialog({ title: '删除「' + (title.length > 12 ? title.slice(0, 12) + '…' : title) + '」？', message: '删除后无法恢复，其他备忘不受影响。', confirmText: '删除', danger: true }).then(function (ok) {
      if (!ok) return;
      var mm = readMemo(); mm.notes = mm.notes.filter(function (x) { return x.id !== id; });
      noteUi.id = null; noteUi.isNew = false;
      saveMemo(true);
      var mask = $('#v2NoteMask'); if (mask) { mask.classList.remove('is-open'); setTimeout(function () { mask.hidden = true; if (!activeMask) body.classList.remove('v2-lock'); }, 250); }
      renderNoteList();
      if (typeof showToast === 'function') showToast('备忘已删除', 'info', 1600);
    });
  }

  /* ---------- 3.3 自由画板 ---------- */
  var drawUi = { id: null, title: '', loaded: false, drawing: false, dirty: false, ink: INK_COLORS[0].c, size: 8, eraser: false, history: [], last: null, hintTimer: 0, saveTimer: 0, drawingPtr: null };
  var boardEl = null, bctx = null;
  function ensureDrawSheet() {
    if ($('#v2DrawMask')) return;
    var wrap = doc.createElement('div');
    wrap.className = 'v2-mask v2-draw-mask'; wrap.id = 'v2DrawMask'; wrap.hidden = true;
    wrap.innerHTML =
      '<div class="v2-sheet v2-draw-sheet" role="dialog" aria-modal="true" aria-label="手绘画板">' +
        '<div class="v2-draw-top">' +
          '<button type="button" class="v2-round-btn" data-v2-draw-close aria-label="保存并返回画板列表">' + ICON.chev + '</button>' +
          '<input id="v2DrawTitle" class="v2-draw-title-input" type="text" maxlength="40" placeholder="未命名画板" autocomplete="off" aria-label="画板标题">' +
          '<button type="button" class="v2-primary-btn v2-mini v2-done-btn" data-v2-draw-save>完成</button>' +
        '</div>' +
        '<div class="v2-canvas-stage" id="v2CanvasStage">' +
          '<canvas id="v2Board" width="' + BOARD_W + '" height="' + BOARD_H + '" aria-label="手绘画板，可在上面自由涂画"></canvas>' +
          '<div class="v2-board-hint" id="v2BoardHint">在纸上滑动，开始画</div>' +
        '</div>' +
        '<div class="v2-tools">' +
          '<div class="v2-swatches" role="group" aria-label="画笔颜色">' +
            INK_COLORS.map(function (k, i) { return '<button type="button" class="v2-swatch' + (i === 0 ? ' is-on' : '') + '" data-v2-ink="' + k.c + '" style="--sw:' + k.c + '" aria-label="' + k.n + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '"></button>'; }).join('') +
          '</div>' +
          '<div class="v2-tool-row">' +
            '<div class="v2-sizes" role="group" aria-label="画笔粗细">' +
              BOARD_SIZES.map(function (s, i) { return '<button type="button" class="v2-size' + (s.v === 8 ? ' is-on' : '') + '" data-v2-size="' + s.v + '" aria-label="' + s.n + '" aria-pressed="' + (s.v === 8 ? 'true' : 'false') + '"><i style="width:' + (s.v * 1.05) + 'px;height:' + (s.v * 1.05) + 'px"></i></button>'; }).join('') +
            '</div>' +
            '<span class="v2-tool-sep" aria-hidden="true"></span>' +
            '<button type="button" class="v2-tool" data-v2-draw-tool="eraser" aria-label="橡皮擦" aria-pressed="false">' + ICON.eraser + '</button>' +
            '<button type="button" class="v2-tool" data-v2-draw-tool="undo" aria-label="撤销上一笔">' + ICON.undo + '</button>' +
            '<button type="button" class="v2-tool v2-tool-danger" data-v2-draw-tool="clear" aria-label="清空画板">清空</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    body.appendChild(wrap);
    boardEl = $('#v2Board'); bctx = boardEl.getContext('2d', { willReadFrequently: true });
    bindBoard();
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) { closeDrawing(); return; }
      if (e.target.closest('[data-v2-draw-close]')) { closeDrawing(); return; }
      if (e.target.closest('[data-v2-draw-save]')) { closeDrawing(); return; }
      var ink = e.target.closest('[data-v2-ink]');
      if (ink) { pickInk(ink.getAttribute('data-v2-ink')); return; }
      var sz = e.target.closest('[data-v2-size]');
      if (sz) { pickSize(Number(sz.getAttribute('data-v2-size'))); return; }
      var tl = e.target.closest('[data-v2-draw-tool]');
      if (tl) { drawTool(tl.getAttribute('data-v2-draw-tool')); }
    });
    var titleEl = $('#v2DrawTitle');
    titleEl.addEventListener('input', function () {
      drawUi.title = titleEl.value;
      if (drawUi.id) {
        var m = readMemo(); var d = m.drawings.find(function (x) { return x.id === drawUi.id; });
        if (d) { d.title = drawUi.title.slice(0, 40); d.updated = Date.now(); saveMemo(); }
      }
    });
  }
  function paintPaper() { if (!bctx) return; bctx.save(); bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.fillStyle = PAPER; bctx.fillRect(0, 0, BOARD_W, BOARD_H); bctx.restore(); }
  function syncDrawTools() {
    $$('#v2DrawMask .v2-swatch').forEach(function (b) { var on = !drawUi.eraser && b.getAttribute('data-v2-ink') === drawUi.ink; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    $$('#v2DrawMask .v2-size').forEach(function (b) { var on = Number(b.getAttribute('data-v2-size')) === drawUi.size; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var er = $('#v2DrawMask [data-v2-draw-tool="eraser"]'); if (er) { er.classList.toggle('is-on', drawUi.eraser); er.setAttribute('aria-pressed', drawUi.eraser ? 'true' : 'false'); }
  }
  function pickInk(c) { if (!c) return; drawUi.ink = c; drawUi.eraser = false; syncDrawTools(); }
  function pickSize(v) { if (!v) return; drawUi.size = Math.max(1, Math.min(30, v)); syncDrawTools(); }
  function showBoardHint(text, persist) {
    var hint = $('#v2BoardHint'); if (!hint) return;
    if (drawUi.hintTimer) { clearTimeout(drawUi.hintTimer); drawUi.hintTimer = 0; }
    hint.textContent = text; hint.classList.add('is-show');
    if (!persist) drawUi.hintTimer = setTimeout(function () { hint.classList.remove('is-show'); }, 1800);
  }
  function hideBoardHint() { var hint = $('#v2BoardHint'); if (hint) hint.classList.remove('is-show'); }
  function boardPoint(e) {
    var r = boardEl.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (BOARD_W / r.width), y: (e.clientY - r.top) * (BOARD_H / r.height) };
  }
  function strokeLine(a, b) {
    if (!bctx) return;
    bctx.strokeStyle = drawUi.eraser ? PAPER : drawUi.ink;
    bctx.fillStyle = bctx.strokeStyle;
    bctx.lineWidth = drawUi.size;
    bctx.lineCap = 'round'; bctx.lineJoin = 'round';
    bctx.beginPath(); bctx.moveTo(a.x, a.y); bctx.lineTo(b.x, b.y); bctx.stroke();
  }
  function pushHistory() {
    try { drawUi.history.push(bctx.getImageData(0, 0, BOARD_W, BOARD_H)); if (drawUi.history.length > 12) drawUi.history.shift(); } catch (e) {}
  }
  function bindBoard() {
    boardEl.addEventListener('pointerdown', function (e) {
      if (!drawUi.loaded || drawUi.drawing) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { boardEl.setPointerCapture(e.pointerId); } catch (err) {}
      pushHistory();
      drawUi.drawing = true; drawUi.drawingPtr = e.pointerId;
      drawUi.last = boardPoint(e);
      strokeLine(drawUi.last, { x: drawUi.last.x + 0.01, y: drawUi.last.y + 0.01 });
      hideBoardHint();
      arrowHintOff();
    });
    boardEl.addEventListener('pointermove', function (e) {
      if (!drawUi.drawing || (drawUi.drawingPtr != null && e.pointerId !== drawUi.drawingPtr)) return;
      e.preventDefault();
      var p = boardPoint(e);
      var last = drawUi.last || p;
      strokeLine(last, p); drawUi.last = p;
    });
    function endStroke(e) {
      if (!drawUi.drawing) return;
      if (drawUi.drawingPtr != null && e && e.pointerId !== drawUi.drawingPtr) return;
      drawUi.drawing = false; drawUi.drawingPtr = null;
      if (e) { try { boardEl.releasePointerCapture(e.pointerId); } catch (err) {} }
      drawUi.dirty = true;
      scheduleBoardSave();
    }
    boardEl.addEventListener('pointerup', endStroke);
    boardEl.addEventListener('pointercancel', endStroke);
    boardEl.addEventListener('lostpointercapture', function () { if (drawUi.drawing) endStroke(null); });
    boardEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  function arrowHintOff() { /* 占位：保留给之后的笔尖动画 */ }
  function scheduleBoardSave() {
    if (drawUi.saveTimer) clearTimeout(drawUi.saveTimer);
    drawUi.saveTimer = setTimeout(function () { drawUi.saveTimer = 0; if (drawUi.dirty) persistDrawing(); }, 500);
  }
  function persistDrawing() {
    if (!bctx) return false;
    var data;
    try { data = boardEl.toDataURL('image/jpeg', 0.86); } catch (e) { return false; }
    var m = readMemo(), now = Date.now();
    var title = String(drawUi.title || '').trim().slice(0, 40) || '未命名画板';
    var d = drawUi.id ? m.drawings.find(function (x) { return x.id === drawUi.id; }) : null;
    if (d) { d.data = data; d.title = title; d.updated = now; }
    else {
      d = { id: uid('d'), title: title, data: data, updated: now };
      m.drawings.unshift(d); drawUi.id = d.id;
    }
    drawUi.dirty = false;
    saveMemo(true);
    return true;
  }
  function loadBoardIntoCanvas(data) {
    paintPaper();
    if (!data) { drawUi.loaded = true; return; }
    drawUi.loaded = false;
    var img = new Image();
    img.onload = function () { try { bctx.drawImage(img, 0, 0, BOARD_W, BOARD_H); } catch (e) {} drawUi.loaded = true; };
    img.onerror = function () { drawUi.loaded = true; };
    img.src = data;
  }
  function openDrawing(id) {
    ensureDrawSheet();
    var m = readMemo();
    var d = id ? m.drawings.find(function (x) { return x.id === id; }) : null;
    drawUi.id = d ? d.id : null; drawUi.title = d ? (d.title || '') : '';
    drawUi.dirty = false; drawUi.drawing = false; drawUi.drawingPtr = null; drawUi.history = []; drawUi.last = null;
    drawUi.eraser = false; drawUi.size = 8; drawUi.ink = INK_COLORS[0].c;
    var titleEl = $('#v2DrawTitle'); titleEl.value = drawUi.title;
    loadBoardIntoCanvas(d ? d.data : null);
    if (d && d.data) { drawUi.loaded = false; }
    else { paintPaper(); drawUi.loaded = true; }
    syncDrawTools();
    var mask = $('#v2DrawMask'); mask.hidden = false; void mask.offsetWidth; mask.classList.add('is-open'); body.classList.add('v2-lock');
    var hint = $('#v2BoardHint'); if (hint) hint.textContent = d && d.data ? '继续画，或换支笔' : '在纸上滑动，开始画';
    if (!d || !d.data) showBoardHint('在纸上滑动，开始画'); else hideBoardHint();
  }
  function closeDrawing() {
    var mask = $('#v2DrawMask'); if (!mask || mask.hidden) return;
    if (drawUi.saveTimer) { clearTimeout(drawUi.saveTimer); drawUi.saveTimer = 0; }
    var hadRecord = !!drawUi.id, hadDirty = drawUi.dirty;
    var saved = false;
    if (hadRecord || hadDirty) saved = persistDrawing();
    drawUi.drawing = false; drawUi.drawingPtr = null; drawUi.history = [];
    var closingId = drawUi.id; drawUi.id = null; drawUi.title = ''; drawUi.loaded = false;
    mask.classList.remove('is-open');
    setTimeout(function () { mask.hidden = true; if (!activeMask) body.classList.remove('v2-lock'); }, 250);
    renderDrawGrid();
    if (saved && typeof showToast === 'function') showToast('画板已保存', 'success', 1500);
    void closingId;
  }
  function drawTool(tool) {
    if (tool === 'eraser') { drawUi.eraser = !drawUi.eraser; syncDrawTools(); return; }
    if (tool === 'undo') {
      if (!drawUi.history.length) { if (typeof showToast === 'function') showToast('没有可撤销的笔画', 'info', 1400); return; }
      try { bctx.putImageData(drawUi.history.pop(), 0, 0); } catch (e) {}
      drawUi.dirty = true; scheduleBoardSave(); return;
    }
    if (tool === 'clear') {
      pushHistory(); paintPaper(); drawUi.dirty = true; scheduleBoardSave(); showBoardHint('已清空，可以撤销'); return;
    }
  }
  function renderDrawGrid() {
    var m = readMemo(); var grid = $('#v2DrawList'); if (!grid) return;
    var count = $('#v2DrawCount'); if (count) count.textContent = m.drawings.length;
    var items = m.drawings.slice().sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
    if (!items.length) {
      grid.innerHTML = '<div class="v2-empty v2-empty-card v2-draw-empty"><span class="v2-empty-mark">' + ICON.eraser + '</span><strong>画板还是空白的</strong><span>解剖示意图、流程图、随手涂鸦，都可以画在这里。</span><button type="button" class="v2-ghost-btn" data-v2-draw-new>开一张画板</button></div>';
    } else {
      grid.innerHTML = items.map(function (d) {
        return '<article class="v2-draw-card" data-v2-draw-open="' + esc(d.id) + '" role="button" tabindex="0" aria-label="打开画板：' + esc(d.title || '未命名画板') + '">' +
          '<div class="v2-draw-thumb">' + (d.data ? '<img src="' + d.data + '" alt="画板缩略图" loading="lazy" draggable="false">' : '<span class="v2-blank-thumb">空白</span>') +
          '<button type="button" class="v2-row-del v2-draw-del" data-v2-draw-del aria-label="删除这张画板">' + ICON.trash + '</button></div>' +
          '<div class="v2-draw-meta"><strong>' + esc(String(d.title || '').trim() || '未命名画板') + '</strong><time>' + esc(fmtStamp(d.updated)) + '</time></div>' +
          '</article>';
      }).join('');
    }
    renderMemoBadges();
  }
  function deleteDrawing(id) {
    var m = readMemo(); var d = m.drawings.find(function (x) { return x.id === id; }); if (!d) return;
    var title = String(d.title || '').trim() || '未命名画板';
    confirmDialog({ title: '删除「' + title + '」？', message: '删除后无法恢复。', confirmText: '删除', danger: true }).then(function (ok) {
      if (!ok) return;
      var mm = readMemo(); mm.drawings = mm.drawings.filter(function (x) { return x.id !== id; });
      saveMemo(true); renderDrawGrid();
      if (typeof showToast === 'function') showToast('画板已删除', 'info', 1500);
    });
  }

  /* ---------- 3.4 事件委托 ---------- */
  function bindMemoEvents(sec) {
    sec.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      var tab = t.closest('[data-v2-tab]'); if (tab) { setMemoTab(tab.getAttribute('data-v2-tab')); return; }
      if (t.closest('[data-v2-open-theme]')) { openThemeSheet(); return; }
      if (t.closest('[data-v2-todo-add]')) { addTodo(); return; }
      var tg = t.closest('[data-v2-todo-toggle]');
      if (tg) { var li = tg.closest('.v2-todo'); toggleTodo(li && li.getAttribute('data-v2-todo-id'), li); return; }
      var td = t.closest('[data-v2-todo-del]');
      if (td) { var li2 = td.closest('.v2-todo'); deleteTodo(li2 && li2.getAttribute('data-v2-todo-id'), li2); return; }
      var fl = t.closest('[data-v2-filter]');
      if (fl) { memoUi.todoFilter = fl.getAttribute('data-v2-filter') || 'all'; renderTodo(); return; }
      if (t.closest('[data-v2-note-new]')) { openNoteEditor(null); return; }
      var ndel = t.closest('[data-v2-note-del]');
      if (ndel) {
        e.stopPropagation();
        var card0 = ndel.closest('[data-v2-note-open]'); var nid0 = card0 && card0.getAttribute('data-v2-note-open');
        if (nid0) {
          var mm = readMemo(); var nn = mm.notes.find(function (x) { return x.id === nid0; });
          var nm = nn ? (String(nn.title || '').trim() || '这条备忘') : '这条备忘';
          confirmDialog({ title: '删除「' + (nm.length > 12 ? nm.slice(0, 12) + '…' : nm) + '」？', message: '删除后无法恢复，其他备忘不受影响。', confirmText: '删除', danger: true }).then(function (ok) {
            if (!ok) return;
            var m2 = readMemo(); m2.notes = m2.notes.filter(function (x) { return x.id !== nid0; });
            saveMemo(true); renderNoteList();
            if (typeof showToast === 'function') showToast('备忘已删除', 'info', 1500);
          });
        }
        return;
      }
      var nopen = t.closest('[data-v2-note-open]');
      if (nopen) { openNoteEditor(nopen.getAttribute('data-v2-note-open')); return; }
      if (t.closest('[data-v2-notes-more]')) { memoUi.allNotes = true; renderNoteList(); return; }
      if (t.closest('[data-v2-draw-new]')) { openDrawing(null); return; }
      var ddel = t.closest('[data-v2-draw-del]');
      if (ddel) { e.stopPropagation(); var dc = ddel.closest('[data-v2-draw-open]'); if (dc) deleteDrawing(dc.getAttribute('data-v2-draw-open')); return; }
      var dopen = t.closest('[data-v2-draw-open]');
      if (dopen) { openDrawing(dopen.getAttribute('data-v2-draw-open')); return; }
    });
    sec.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var t = e.target;
      if (t && t.id === 'v2TodoInput') return;
      if (t && t.closest && t.closest('[data-v2-note-open],[data-v2-draw-open]') && t.tagName !== 'BUTTON') {
        e.preventDefault(); t.closest('[data-v2-note-open],[data-v2-draw-open]').click();
      }
    });
    sec.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'v2NoteSearch') {
        memoUi.noteQuery = e.target.value || ''; memoUi.allNotes = false; renderNoteList();
      }
    });
    sec.addEventListener('keydown', function (e) {
      if (e.target && e.target.id === 'v2TodoInput' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addTodo(); }
    });
  }

  /* ---------- 遮罩栈管理 ---------- */
  var activeMask = null;
  function closeTopSheet() {
    var tm = $('#v2ThemeMask'); if (tm && tm.classList.contains('is-open')) { if (!themeUi.picking) closeThemeSheet(); return true; }
    var nm = $('#v2NoteMask'); if (nm && nm.classList.contains('is-open')) { closeNoteEditor(); return true; }
    var dm = $('#v2DrawMask'); if (dm && dm.classList.contains('is-open')) { closeDrawing(); return true; }
    return false;
  }
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (closeTopSheet()) { e.preventDefault(); }
    }
  });
  window.addEventListener('pagehide', flushMemo);
  window.addEventListener('beforeunload', flushMemo);

  function __v2RenderMemo() {
    readMemo(); buildMemoDom();
    var tab = memoUi.tab || 'todo';
    if (tab === 'todo') renderTodo();
    if (tab === 'notes') renderNoteList();
    if (tab === 'draw') renderDrawGrid();
    setMemoTab(tab, true);
    renderMemoBadges();
    try { __v2ApplySkin(); } catch (e) {}
  }

  /* ============================================================
     4. 视图切换：新增 memo + 更从容的前进/返回转场
     ============================================================ */
  var VIEW_INDEX = { library: 0, review: 1, stats: 2, settings: 3, profile: 4, memo: 5 };
  function markViewChange(prev, next) {
    if (!next || next === prev) return;
    var inc = document.getElementById('view-' + next);
    if (inc) {
      var back = (VIEW_INDEX[next] || 0) < (VIEW_INDEX[prev] || 0);
      inc.classList.remove('v2-enter-fwd', 'v2-enter-back');
      void inc.offsetWidth;
      inc.classList.add(back ? 'v2-enter-back' : 'v2-enter-fwd');
    }
    var top = document.querySelector('.topbar');
    if (top) { top.classList.remove('v2-topbar-bump'); void top.offsetWidth; top.classList.add('v2-topbar-bump'); setTimeout(function () { top.classList.remove('v2-topbar-bump'); }, 560); }
    try { window.dispatchEvent(new CustomEvent('ybv2:viewchange', { detail: { from: prev, to: next } })); } catch (e) {}
  }
  var __v2OrigSwitchView = switchView;
  switchView = async function (view, options) {
    options = options || {};
    var prev = currentView;
    if (view === 'memo') {
      if (currentView === 'memo' && !options.force) return;
      if (typeof reviewSession !== 'undefined' && reviewSession && !reviewSession.summaryShown && reviewSession.current && !reviewSession.current.finalized) {
        var ok = await confirmDialog({ title: '离开本次抽背？', message: '当前知识点还没完成，退出不会记录这次抽背。已经完成的知识点会保留结果。', confirmText: '退出抽背', danger: true });
        if (!ok) return;
        clearReviewTimers(); reviewSession = null;
      }
      if (typeof reviewSession !== 'undefined' && reviewSession && (reviewSession.summaryShown || (reviewSession.current && reviewSession.current.finalized))) {
        clearReviewTimers(); try { hideResultFx(); } catch (e) {} reviewSession = null;
      }
      if (currentView === 'library') {
        multiSelect = false; selectedIds.clear(); selectedFolderIds.clear();
        try { disarmQuickDelete(); } catch (e) {}
        try { commitCurrentUnit({ silent: true }); } catch (e) {}
      }
      try { if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null); } catch (e) {}
      currentView = 'memo';
      try { activateNav('memo'); } catch (e) {}
      ['library', 'review', 'stats', 'settings', 'profile'].forEach(function (name) { var s = document.getElementById('view-' + name); if (s) s.hidden = true; });
      var memoView = doc.getElementById('view-memo');
      if (memoView) memoView.hidden = false;
      try { if (typeof stopTickerWindow === 'function') stopTickerWindow(); } catch (e) {}
      try { if (typeof hideStartModeMenu === 'function') hideStartModeMenu(); } catch (e) {}
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
      markViewChange(prev, 'memo');
      __v2RenderMemo();
      return;
    }
    var result = await __v2OrigSwitchView.call(this, view, options);
    if (currentView === view && view !== 'memo') {
      var sec = document.getElementById('view-memo');
      if (sec) sec.hidden = true;
      if (prev !== view) markViewChange(prev, view);
    }
    if (prev === 'memo' && currentView === 'memo') { /* 离开被取消：保持备忘录可见 */ }
    return result;
  };

  /* ============================================================
     5. “我的”页：外观入口 + 版本卡与回退 1.47
     ============================================================ */
  function __v2Rollback() {
    confirmDialog({
      title: '回到 1.47 原版？',
      message: '会打开保留完好的 1.47 原版页面。知识点、复习记录、备忘录与外观仍保存在这台设备上，两个版本都能继续用。',
      confirmText: '回退到 1.47', cancelText: '留在 2.0', danger: false
    }).then(function (ok) {
      if (!ok) return;
      flushMemo();
      window.location.href = 'legacy-1.47/index.html';
    });
  }
  function __v2PatchProfile() {
    var stage = document.getElementById('profileStage'); if (!stage) return;
    var m = skinMeta();
    var rows = stage.querySelectorAll('[data-profile-action="theme"]');
    rows.forEach(function (row) {
      var val = row.querySelector('.pref-value') || row.querySelector('[class*="value"]');
      if (val) val.textContent = m.name;
      var sub = row.querySelector('small') || row.querySelector('.pref-sub');
      if (sub) sub.textContent = '青岚日间 / 墨青夜间 · 两套外观';
    });
    var foot = stage.querySelector('.m147-profile-foot');
    if (foot) foot.textContent = '医背 2.0「青岚」· 网页先行版 · 为医学生而作';
    var desc = stage.querySelector('.profile-desc');
    if (desc && /登录后，给这台电脑/.test(desc.textContent || '')) desc.textContent = '登录后，在本机保存你的复习记录与身份。';
    var localNote = stage.querySelector('.profile-local-note span');
    if (localNote) localNote.textContent = '登录、会员与设置已开放；会员仅作本机测试标识，不产生真实支付。';
    if (foot && !stage.querySelector('#v2VersionCard')) {
      var card = doc.createElement('div');
      card.id = 'v2VersionCard'; card.className = 'v2-version-card';
      card.innerHTML =
        '<div class="v2-version-mark">2.0</div>' +
        '<div class="v2-version-info"><strong>青岚 · 新版体验</strong><span>网页先行版 · 知识数据与 1.47 互通</span></div>' +
        '<button type="button" class="v2-rollback-btn" data-v2-rollback>回退 1.47</button>';
      foot.parentNode.insertBefore(card, foot);
    }
    __v2FixVersions(stage);
  }
  if (typeof renderProfile === 'function') {
    var __v2OrigRenderProfile = renderProfile;
    renderProfile = function () {
      var ret = __v2OrigRenderProfile.apply(this, arguments);
      try { __v2PatchProfile(); } catch (e) {}
      return ret;
    };
  }
  (function bindProfileClicks() {
    var stage = document.getElementById('profileStage');
    if (!stage) return;
    stage.addEventListener('click', function (e) {
      var rb = e.target && e.target.closest && e.target.closest('[data-v2-rollback]');
      if (rb) { e.preventDefault(); __v2Rollback(); }
    });
  })();

  /* ============================================================
     6. 设置页文案精简与 2.0 评分/排期说明
     ============================================================ */
  function __v2PatchSettingsCopy() {
    var stage = document.getElementById('settingsStage'); if (!stage) return;
    var items = stage.querySelectorAll('.rule-list .rule-item');
    if (items[1]) {
      var h = items[1].querySelector('h3'), p = items[1].querySelector('p');
      if (h) h.textContent = '按记忆分安排下次复习';
      if (p) p.textContent = '填空独立答对计 1 分；用了提示后答对 0.6 分；答错后订正 0.4 分；直接看答案 0.1 分。翻面「记得」1 分、「模糊」0.5 分。分数越高、题越易，下次隔得越久。';
    }
    var box = stage.querySelector('.formula-box');
    if (box) {
      box.innerHTML =
        '记忆分 = 100 × 各题得分之和 ÷ 题目数<br>' +
        '填空：独立答对 1 · 提示后答对 0.6 · 订正 0.4 · 看答案 0.1<br>' +
        '翻面：记得 1 · 模糊 0.5 · 忘记 / 未评价 0<br>' +
        '档位：稳固 ≥90 · 良好 ≥75 · 及格 ≥60 · 薄弱 ≥40 · 生疏 &lt;40<br><br>' +
        '排期：FSRS-4.5（开源间隔重复模型）· 目标保持率 <span class="plus">90%</span><br>' +
        '答得好 → 稳定性上升，间隔变长；遗忘 → 稳定性回落，尽快重来<br>' +
        '单次间隔 <span class="plus">1–365</span> 天 · 稳定性上限 18 · 保留 1.47 数据与到期日处理<br>' +
        '<span class="v2-formula-src">依据：FSRS-4.5 开源算法（open-spaced-repetition）；提取练习与反馈研究。本地为离线同题模拟校准，并非真实用户训练。</span>';
    }
    __v2FixVersions(stage);
    try { if (typeof __m147UpdateNotifyStatus === 'function') __m147UpdateNotifyStatus(); } catch (e) {}
  }
  if (typeof renderSettings === 'function') {
    var __v2OrigRenderSettings = renderSettings;
    renderSettings = function () {
      var ret = __v2OrigRenderSettings.apply(this, arguments);
      try { __v2PatchSettingsCopy(); } catch (e) {}
      return ret;
    };
  }

  /* ============================================================
     7. 版本文字兜底：任何运行时写回的 1.47 都改成 2.0
     ============================================================ */
  function __v2FixVersions(root) {
    try {
      if (document.title && document.title.indexOf('1.47') !== -1) document.title = document.title.replace(/1\.47/g, '2.0');
      var scope = root || document.body; if (!scope) return;
      var skip = ['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION'];
      var walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, null);
      var n, changed = false;
      while ((n = walker.nextNode())) {
        var v = n.nodeValue;
        if (!v) continue;
        if (v.indexOf('1.47') === -1 && !/V\s*1\.4[0-7]/.test(v)) continue;
        var parent = n.parentElement;
        if (parent && (skip.indexOf(parent.tagName) !== -1 || parent.isContentEditable)) continue;
        /* 2.0 自己的界面（回退入口、备忘录、外观卡、弹层）里的旧版本号是事实，不能改写成 2.0 */
        if (parent && parent.closest && parent.closest('#view-memo, #v2VersionCard, .v2-mask, .confirm-dialog, .modal-dialog, .m-sheet')) continue;
        n.nodeValue = v.replace(/V\s*1\.4[0-7]/g, 'V 2.0').replace(/1\.47/g, '2.0');
        changed = true;
      }
      if (changed && typeof root === 'undefined') { /* plain text replacements only */ }
    } catch (e) {}
  }
  window.__ybV2FixVersions = __v2FixVersions;

  /* 每次视图切换后及启动时兜底一次 */
  window.addEventListener('ybv2:viewchange', function () { setTimeout(function () { __v2FixVersions(); }, 60); });
  setTimeout(function () { __v2FixVersions(); }, 0);
  setTimeout(function () { __v2FixVersions(); }, 400);
  setTimeout(function () { __v2FixVersions(); }, 1500);

  /* 旧主题行 label（profile 由 base 渲染时调用 themeLabel；hook147 也覆盖了 themeLabel）已在上面接管 */

  /* ============================================================
     8. 导航：在“我的”之前插入“备忘”入口（第 5 个 Tab）
     ============================================================ */
  (function __v2InjectMemoNav() {
    try {
      var nav = doc.querySelector('.main-nav');
      if (!nav) return;
      if (!nav.querySelector('.nav-btn[data-view="memo"]')) {
        var btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'nav-btn';
        btn.setAttribute('data-view', 'memo');
        btn.setAttribute('aria-label', '备忘录');
        btn.innerHTML = '<span class="nav-icon-wrap"><svg class="m147-nav-ico" aria-hidden="true"><use href="#i-pen"></use></svg></span><span class="nav-label">备忘</span>';
        var profileBtn = nav.querySelector('.nav-btn[data-view="profile"]');
        if (profileBtn && profileBtn.parentNode === nav) nav.insertBefore(btn, profileBtn);
        else nav.appendChild(btn);
        btn.addEventListener('click', function () { switchView('memo'); });
      }
      /* 预先建好隐藏的备忘录视图，避免首次进入时闪烁；当前仍在知识库 */
      buildMemoDom();
      __v2RenderMemo();
      var sec = doc.getElementById('view-memo'); if (sec) sec.hidden = true;
    } catch (e) {}
  })();

  /* 最小测试/调试接口 */
  window.__ybV2Debug = {
    view: function () { return currentView; },
    skin: loadSkin, setSkin: function (s) { if (s === 'day' || s === 'night') { saveSkin(s); __v2ApplySkin(); } },
    getMemo: function () { return readMemo(); },
    scoreVersion: '2.0',
    score: __v2ScoreAttempt, schedule: __v2FsrsSchedule, scheduleAfterReview: __v2ScheduleAfterReview,
    fsrsCfg: V2_FSRS_CFG, renderMemo: __v2RenderMemo
  };
})();

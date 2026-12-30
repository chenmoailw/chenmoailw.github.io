/* ==========================================================================
   医背 1.48 · 在 1.47 的版式与体验之上做选择性升级
   - 三套外观：静笺（6 种强调色）/ 青岚 / 经典；每套都有日间与夜间
   - 评分与 FSRS-4.5 排期：独立答对、提示后答对、订正、翻面自评分别计分
   - 备忘录：待办 / 备忘 / 自由画板（沿用 yibei_v2_memo_v1，本机存储）
   该文件注入在主 IIFE 内（hook147 之后、boot 之前）可访问 state / switchView。
   ========================================================================== */
(function () {
  'use strict';
  if (window.__ybV148Booted) return;
  window.__ybV148Booted = true;
  var doc = document;
  var body = doc.body;
  if (!body) return;
  body.classList.add('yb148');

  function $(sel, root) { return (root || doc).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }
  /* 备忘录（来自 2.0）的内部小工具 */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(p) { return (p || 'm148') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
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

  /* ---------- 1. 外观：静笺 / 青岚 / 经典 × 日间 / 夜间 ---------- */
  var __v148StyleKey = 'yibei_v147_style';
  var __v148ThemeNames = { folio: '静笺', qinglan: '青岚', classic: '经典', aurora: '极光', paper: '手账' };
  var __v148QinglanDay = { bg: '#E9F3ED', primary: '#167C67', deep: '#0B4E40', soft: '#D8EFE5', mist: '#C2E6D8', ctaA: '#157560', ctaB: '#0B4B3E' };
  var __v148QinglanNight = { bg: '#07130F', primary: '#45BF9F', deep: '#98EAD2', soft: '#12392E', mist: '#1A4A3C', ctaA: '#157560', ctaB: '#0B4B3E' };
  var __v148StyleVars = ['--f-primary', '--f-primary-deep', '--f-primary-soft', '--f-primary-mist', '--accent', '--accent-deep', '--accent-soft', '--accent-mist', '--yb-cta-a', '--yb-cta-b'];

  function __v148LoadStyle() {
    var out = { theme: 'folio', accent: 'teal', mode: 'day' };
    try {
      var raw = JSON.parse(localStorage.getItem(__v148StyleKey) || 'null');
      if (raw && typeof raw === 'object') {
        if (raw.theme === 'folio' || raw.theme === 'qinglan' || raw.theme === 'classic' || raw.theme === 'aurora' || raw.theme === 'paper') out.theme = raw.theme;
        for (var i = 0; i < __m147Accents.length; i++) if (__m147Accents[i].id === raw.accent) out.accent = raw.accent;
        if (raw.mode === 'night') out.mode = 'night';
      }
    } catch (e) { /* ignore */ }
    return out;
  }
  function __v148SaveStyle(s) {
    try { localStorage.setItem(__v148StyleKey, JSON.stringify({ theme: s.theme, accent: s.accent, mode: s.mode === 'night' ? 'night' : 'day' })); } catch (e) { /* ignore */ }
  }
  function __v148Hex(h) {
    h = String(h || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var out = [];
    for (var i = 0; i < 3; i++) out.push(parseInt(h.substr(i * 2, 2), 16) || 0);
    return out;
  }
  function __v148Mix(a, b, t) {
    var A = __v148Hex(a), B = __v148Hex(b), out = '#';
    for (var i = 0; i < 3; i++) {
      var x = Math.round(A[i] + (B[i] - A[i]) * t);
      out += (x < 16 ? '0' : '') + x.toString(16);
    }
    return out;
  }
  function __v148SetVars(rs, primary, deep, soft, mist) {
    rs.setProperty('--f-primary', primary);
    rs.setProperty('--f-primary-deep', deep);
    rs.setProperty('--f-primary-soft', soft);
    rs.setProperty('--f-primary-mist', mist);
    rs.setProperty('--accent', primary);
    rs.setProperty('--accent-deep', deep);
    rs.setProperty('--accent-soft', soft);
    rs.setProperty('--accent-mist', mist);
  }
  function __v148ThemeLabel(s) {
    s = s || __v148LoadStyle();
    var tail = s.mode === 'night' ? ' · 夜' : ' · 日';
    if (s.theme === 'qinglan') return '青岚' + tail;
    if (s.theme === 'classic') return '经典' + tail;
    if (s.theme === 'aurora') return '极光' + tail;
    if (s.theme === 'paper') return '手账' + tail;
    return '静笺 · ' + __m147Accent(s.accent).name + tail;
  }
  function __v148ApplyStyle(options) {
    options = options || {};
    var s = __v148LoadStyle();
    var acc = __m147Accent(s.accent);
    var night = s.mode === 'night';
    var rs = document.documentElement.style;
    body.dataset.ybTheme = s.theme === 'qinglan' ? 'folio' : s.theme;
    body.dataset.ybPalette = s.theme;
    body.dataset.ybMode = night ? 'night' : 'day';
    body.dataset.ybAccent = acc.id;
    for (var i = 0; i < __v148StyleVars.length; i++) rs.removeProperty(__v148StyleVars[i]);
    rs.setProperty('color-scheme', night ? 'dark' : 'light');
    if (s.theme === 'classic') {
      body.setAttribute('data-theme', 'green');
      rs.backgroundColor = night ? '#0E1411' : '';
    } else if (s.theme === 'qinglan') {
      body.removeAttribute('data-theme');
      var q = night ? __v148QinglanNight : __v148QinglanDay;
      rs.backgroundColor = q.bg;
      __v148SetVars(rs, q.primary, q.deep, q.soft, q.mist);
      rs.setProperty('--yb-cta-a', q.ctaA);
      rs.setProperty('--yb-cta-b', q.ctaB);
    } else if (s.theme === 'aurora' || s.theme === 'paper') {
      /* 1.50：两套完整视觉主题由 theme150.css 接管全部颜色与组件皮肤 */
      body.removeAttribute('data-theme');
      rs.backgroundColor = s.theme === 'aurora' ? (night ? '#070A1C' : '#EEF2FF') : (night ? '#1B1613' : '#F3EAD8');
    } else {
      body.removeAttribute('data-theme');
      rs.backgroundColor = night ? '#0E1512' : '#F4F1E7';
      if (night) {
        __v148SetVars(rs, __v148Mix(acc.color, '#FFFFFF', 0.48), __v148Mix(acc.color, '#FFFFFF', 0.68), __v148Mix(acc.color, '#15201B', 0.80), __v148Mix(acc.color, '#15201B', 0.68));
      } else {
        __v148SetVars(rs, acc.color, acc.deep, acc.soft, acc.mist);
      }
      rs.setProperty('--yb-cta-a', night ? __v148Mix(acc.color, '#000000', 0.14) : acc.color);
      rs.setProperty('--yb-cta-b', acc.deep);
    }
    var orb = document.getElementById('v2SkinOrb');
    if (orb) orb.setAttribute('aria-label', night ? '切换到日间模式' : '切换到夜间模式');
    if (options.render !== false) {
      try { __v148RenderThemeGrid(); } catch (e) { /* ignore */ }
      try { if (typeof renderProfile === 'function') renderProfile(); } catch (e) { /* ignore */ }
    }
    return s;
  }
  function __v148CurrentTheme() {
    var s = __v148LoadStyle();
    return { id: s.theme, title: __v148ThemeLabel(s) };
  }
  /* 1.47 的 boot() 会调用 applyTheme(currentTheme().id)：
     必须覆写主闭包里的这三个入口，否则重载后青岚会被旧 currentTheme() 当作 folio 写回存储。 */
  currentTheme = __v148CurrentTheme;
  themeLabel = function () { return __v148ThemeLabel(); };
  applyTheme = function (id, options) {
    options = options || {};
    var s = __v148LoadStyle();
    if (id === 'classic' || id === 'folio' || id === 'qinglan' || id === 'aurora' || id === 'paper') {
      s.theme = id;
      __v148SaveStyle(s);
    }
    __v148ApplyStyle({ render: options.render !== false });
    return __v148CurrentTheme();
  };
  function __v148RenderThemeGrid() {
    var grid = document.getElementById('themeGrid');
    if (!grid) return;
    var s = __v148LoadStyle();
    var night = s.mode === 'night';
    var check = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.6 4.5 4.5L19 7.6"/></svg>';
    function card(id, desc) {
      var on = s.theme === id;
      return '<button type="button" class="m148-tcard' + (on ? ' is-on' : '') + '" data-m148-theme-pick="' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="m148-tprev prev-' + id + '" aria-hidden="true"><i class="tp-bar"></i><i class="tp-card tp-a"></i><i class="tp-card tp-b"></i><i class="tp-pill"></i></span>' +
        '<span class="m148-tinfo"><strong>' + __v148ThemeNames[id] + '</strong><small>' + desc + '</small></span>' +
        '<span class="m148-tcheck">' + check + '</span>' +
      '</button>';
    }
    var sun = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.6v2.3M12 19.1v2.3M2.6 12h2.3M19.1 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>';
    var moon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.3 14.4A8.4 8.4 0 1 1 9.6 3.7a6.9 6.9 0 0 0 10.7 10.7Z"/></svg>';
    var cards = card('folio', '暖纸 · 强调色可选') + card('qinglan', '青绿 · 清透冷纸感') + card('classic', '描边 · 圆章硬投影') + card('aurora', '玻璃 · 极光流体') + card('paper', '手账 · 和纸便签');
    var mode = '<div class="m148-mode-row"><span class="m148-mode-cap">显示模式</span><div class="m148-mode-seg" role="group" aria-label="显示模式">' +
      '<button type="button" class="m148-mode-btn' + (!night ? ' is-on' : '') + '" data-m148-mode-pick="day" aria-pressed="' + (!night ? 'true' : 'false') + '">' + sun + '<span>日间</span></button>' +
      '<button type="button" class="m148-mode-btn' + (night ? ' is-on' : '') + '" data-m148-mode-pick="night" aria-pressed="' + (night ? 'true' : 'false') + '">' + moon + '<span>夜间</span></button>' +
      '</div></div>';
    var isFolio = s.theme === 'folio';
    var accents = '<div class="m148-accent-wrap' + (isFolio ? '' : ' is-off') + '"><div class="m148-accent-cap"><span>静笺强调色</span><small>' + (isFolio ? '点一下，整套界面跟着换色' : '切回静笺后可选') + '</small></div><div class="m148-accent-row">' +
      __m147Accents.map(function (a) {
        var on = isFolio && a.id === s.accent;
        return '<button type="button" class="m148-accent' + (on ? ' is-on' : '') + '" data-m148-accent-pick="' + a.id + '" aria-pressed="' + (on ? 'true' : 'false') + '" style="--sw:' + a.color + '"><i></i><span>' + a.name + '</span></button>';
      }).join('') +
      '</div></div>';
    grid.innerHTML = '<div class="m148-tgrid">' + cards + '</div>' + mode + accents;
    var cur = document.getElementById('themeCurrent');
    if (cur) cur.innerHTML = '当前使用：<b>' + __v148ThemeLabel(s) + '</b>';
  }
  renderThemeGrid = function () { __v148RenderThemeGrid(); };
  openThemeModal = function () {
    var root = document.getElementById('themeModalRoot');
    if (!root) return;
    var t = document.getElementById('themeTitle');
    if (t) t.textContent = '选择外观主题';
    var kicker = root.querySelector('.theme-kicker');
    if (kicker) kicker.textContent = 'APPEARANCE · 外观主题';
    var sub = root.querySelector('.theme-head p:not(.theme-kicker)');
    if (sub) sub.textContent = '静笺、青岚、经典、极光、手账，各有日间与夜间。';
    var note = root.querySelector('.theme-note span');
    if (note) note.textContent = '每套主题的背景、卡片、按键与导航都有独立设计；功能完全一致，选择只保存在这台设备。';
    var prev = document.getElementById('themePreview');
    if (prev) prev.style.display = 'none';
    var plan = document.getElementById('mThemePlan');
    if (plan) plan.style.display = 'none';
    root.hidden = false;
    document.body.style.overflow = 'hidden';
    __v148RenderThemeGrid();
    themeEscapeHandler = function (event) { if (event.key === 'Escape') closeThemeModal(); };
    document.addEventListener('keydown', themeEscapeHandler);
    window.setTimeout(function () {
      var a = root.querySelector('.m148-tcard.is-on');
      if (a) { try { a.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    }, 40);
  };
  setupTheme = function () {
    var root = document.getElementById('themeModalRoot');
    if (!root) return;
    root.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      if (target.closest('[data-theme-close]') || target.closest('[data-theme-done]')) { closeThemeModal(); return; }
      var tp = target.closest('[data-m148-theme-pick]');
      if (tp) {
        var id = tp.getAttribute('data-m148-theme-pick');
        var st = __v148LoadStyle();
        if (st.theme !== id) {
          st.theme = id;
          __v148SaveStyle(st);
          __v148ApplyStyle();
          showToast('已切换到「' + __v148ThemeNames[id] + '」', 'success', 1500);
        } else { __v148RenderThemeGrid(); }
        return;
      }
      var mp = target.closest('[data-m148-mode-pick]');
      if (mp) {
        var mode = mp.getAttribute('data-m148-mode-pick') === 'night' ? 'night' : 'day';
        var st2 = __v148LoadStyle();
        if (st2.mode !== mode) {
          st2.mode = mode;
          __v148SaveStyle(st2);
          __v148ApplyStyle();
          showToast(mode === 'night' ? '夜间模式已开启' : '已切换到日间模式', 'success', 1500);
        } else { __v148RenderThemeGrid(); }
        return;
      }
      var ap = target.closest('[data-m148-accent-pick]');
      if (ap) {
        var st3 = __v148LoadStyle();
        if (st3.theme !== 'folio') { showToast('青岚、经典、极光与手账使用固定配色；切回静笺可自选强调色', 'info', 1900); return; }
        var aid = ap.getAttribute('data-m148-accent-pick');
        if (st3.accent !== aid) {
          st3.accent = aid;
          __v148SaveStyle(st3);
          __v148ApplyStyle();
          showToast('强调色已换成「' + __m147Accent(aid).name + '」', 'success', 1500);
        } else { __v148RenderThemeGrid(); }
        return;
      }
    });
  };
  __m147LoadStyle = __v148LoadStyle;
  __m147SaveStyle = __v148SaveStyle;
  __m147ApplyStyle = __v148ApplyStyle;
  window.__yb147ThemeRowLabel = function () { return themeLabel(); };
  var __v148OrigRenderProfile = renderProfile;
  renderProfile = function () {
    var ret = __v148OrigRenderProfile.apply(this, arguments);
    try {
      var row = document.querySelector('#profileStage [data-profile-action="theme"]');
      if (row) {
        var v = row.querySelector('.profile-menu-value');
        if (v) v.textContent = themeLabel();
        var sm = row.querySelector('small');
        if (sm) sm.textContent = '静笺 / 青岚 / 经典 · 支持日夜切换';
      }
      var foot = document.querySelector('#profileStage .m147-profile-foot');
      if (foot) foot.textContent = '医背 · V 1.48 · 为医学生而作';
    } catch (e) { /* ignore */ }
    return ret;
  };

  /* ---------- 2. 评分与 FSRS 排期（由 v2 口径移植并重绑定） ---------- */
  var __m148FSRS_W = [0.4072, 1.1829, 3.1262, 15.4722, 7.2102, 0.5316, 1.0651, 0.0234, 1.616, 0.1544, 1.0824, 1.9813, 0.0953, 0.2975, 2.2042, 0.2407, 2.9466];
  var __m148FSRS_CFG = { pass: 60, good: 75, easy: 101, initAgain: 0.35, initHard: 1.0, initGood: 2.0, initEasy: __m148FSRS_W[3], d0: __m148FSRS_W[4] - Math.exp(__m148FSRS_W[5] * 2) + 1, w8: 0.8, w15: __m148FSRS_W[15], w16: __m148FSRS_W[16], w6: __m148FSRS_W[6], req: 0.9, maxInterval: 365, sMax: 18 };
  function __m148Clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function __m148Round2(n) { return Math.round(n * 100) / 100; }
  function __m148Band(score) {
    if (score >= 90) return '稳固';
    if (score >= 75) return '良好';
    if (score >= 60) return '及格';
    if (score >= 40) return '薄弱';
    return '生疏';
  }
  function __m148ScoreParts(counts) {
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
  function __m148ScoreAttempt(counts) {
    var c = __m148ScoreParts(counts);
    var total = (c.clozeTotal || 0) + (c.flipTotal || 0);
    if (!total) return 0;
    var sum = c.clozeFirst * 1.0 + c.clozeTry * 0.6 + c.clozeRetry * 0.4 + c.clozeShown * 0.1 + c.flipRemember * 1.0 + c.flipFuzzy * 0.5 + c.flipHint * 0.6;
    return Math.max(0, Math.min(100, Math.round((sum / total) * 100)));
  }
  function __m148FsrsInitDifficulty(G) {
    if (G === 1) return __m148Clamp(__m148FSRS_W[4] - Math.exp(__m148FSRS_W[5] * 0) + 1, 1, 10);
    if (G === 2) return __m148Clamp(__m148FSRS_W[4] - Math.exp(__m148FSRS_W[5] * 1) + 1, 1, 10);
    if (G === 3) return __m148FSRS_CFG.d0;
    return __m148Clamp(__m148FSRS_W[4] - Math.exp(__m148FSRS_W[5] * 3) + 1, 1, 10);
  }
  /* 与 sim-scheduler-v2.js 的 makeFsrs(cfg).schedule 完全一致：返回 { s, d, reps, interval, G, Rpred } */
  function __m148FsrsSchedule(prev, score, elapsed) {
    var cfg = __m148FSRS_CFG, W = __m148FSRS_W;
    var reps = (prev && prev.reps) || 0;
    var G = score < cfg.pass ? 1 : (score < cfg.good ? 2 : (score < cfg.easy ? 3 : 4));
    var oldD = prev ? prev.d : 5;
    var oldS = prev ? prev.s : 0;
    var s = oldS, d = oldD;
    var Rpred = 1;
    if (!reps) {
      s = [cfg.initAgain, cfg.initHard, cfg.initGood, cfg.initEasy][G - 1];
      d = __m148FsrsInitDifficulty(G);
    } else {
      var R = __m148Clamp(Math.pow(1 + 19 * (elapsed || 0) / (81 * oldS), -0.5), 0, 1);
      Rpred = R;
      if (G === 1) {
        s = Math.min(oldS, W[11] * Math.pow(oldD, -W[12]) * (Math.pow(oldS + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R)));
      } else {
        var hard = G === 2 ? cfg.w15 : 1;
        var easy = G === 4 ? cfg.w16 : 1;
        s = oldS * (1 + Math.exp(cfg.w8) * (11 - oldD) * Math.pow(oldS, -W[9]) * (Math.exp(W[10] * (1 - R)) - 1) * hard * easy);
      }
      d = W[7] * __m148FsrsInitDifficulty(3) + (1 - W[7]) * (oldD - cfg.w6 * (G - 3));
      d = __m148Clamp(d, 1, 10);
    }
    s = Math.min(s, cfg.sMax);
    s = __m148Clamp(s, 0.1, 36500);
    var interval = __m148Clamp(Math.round((81 * s / 19) * (Math.pow(cfg.req, -2) - 1)), 1, cfg.maxInterval);
    return { s: __m148Round2(s), d: __m148Round2(d), reps: reps + 1, interval: interval, G: G, Rpred: Rpred };
  }
  /* 覆盖 hook147 的排期函数：finalizeCurrentUnit 调用处拿到新的 {score, band, s, d, interval} */
  function __m148ScheduleAfterReview(unit, counts, errors) {
    var score = __m148ScoreAttempt(counts);
    var band = __m148Band(score);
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
    var next = __m148FsrsSchedule(prevSched, score, elapsed);
    unit.sched = { s: next.s, d: next.d, reps: next.reps, last: today };
    return { score: score, band: band, s: next.s, d: next.d, interval: next.interval, G: next.G };
  }
  try { __m147ScoreAttempt = __m148ScoreAttempt; } catch (e) { /* ignore */ }
  try { __m147ScheduleAfterReview = __m148ScheduleAfterReview; } catch (e) { /* ignore */ }
  try { __m147Band = __m148Band; } catch (e) { /* ignore */ }
  normalizeSched = function (raw, unit) {
    var def = (typeof __m147LegacySched === 'function') ? __m147LegacySched(unit) : { s: 1, d: 5, reps: 0 };
    if (!raw || typeof raw !== 'object') return def;
    var s = Number(raw.s), d = Number(raw.d), reps = parseInt(raw.reps, 10);
    if (!isFinite(s) || s <= 0) s = def.s;
    if (!isFinite(d) || d < 1 || d > 10) d = 5;
    if (!isFinite(reps) || reps < 0) reps = def.reps;
    s = Math.max(0.1, Math.min(36500, s));
    d = Math.max(1, Math.min(10, d));
    var out = { s: Math.round(s * 100) / 100, d: Math.round(d * 100) / 100, reps: reps };
    if (typeof raw.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.last)) out.last = raw.last;
    return out;
  };

  /* ---------- 3. 设置页：精简说明，保留要点 ---------- */
  __m147PatchSettingsCopy = function () {
    var stage = document.getElementById('settingsStage');
    if (!stage) return;
    var items = stage.querySelectorAll('.rule-list .rule-item');
    if (items[1]) {
      var h = items[1].querySelector('h3');
      var p = items[1].querySelector('p');
      if (h) h.textContent = '按记忆分与难度安排下次复习';
      if (p) p.textContent = '每次抽背得到一个 0–100 的记忆分，再结合难度、稳定性和距上次复习的时间，用 FSRS 安排下次复习。';
    }
    var box = stage.querySelector('.formula-box');
    if (box) {
      box.innerHTML =
        '记忆分 = 100 × 各题得分之和 ÷ 题目数<br>' +
        '填空：独立答对 1 · 提示后答对 0.6 · 订正后答对 0.4 · 直接看答案 0.1<br>' +
        '翻面：记得 1 · 模糊 0.5 · 忘记 0<br>' +
        '档位：稳固 ≥90 · 良好 ≥75 · 及格 ≥60 · 薄弱 ≥40 · 生疏 &lt;40<br><br>' +
        '排期：FSRS-4.5 · 目标保持率 <span class="plus">90%</span><br>' +
        '≥60 分：稳定度随表现上升，间隔变长；&lt;60 分：稳定度回落，尽快重来。<br>' +
        '单次间隔 1–365 天 · 依据 FSRS-4.5（open-spaced-repetition）';
    }
    try { if (typeof __m147UpdateNotifyStatus === 'function') __m147UpdateNotifyStatus(); } catch (e) { /* ignore */ }
  };

  /* 抽背首页沿用了 1.47 的旧排期说明（“全对 X+3 天”等），单独改写，避免与当前引擎不一致。 */
  function __v148PatchReviewLanding() {
    var stage = document.getElementById('reviewStage');
    if (!stage) return;
    var heroSub = stage.querySelector('.recall-hero .hero-sub');
    if (heroSub) heroSub.textContent = '先凭记忆作答，再如实自评。系统会按记忆表现和难度安排下次复习。';
    var note = stage.querySelector('.landing-note span');
    if (note) note.innerHTML = '<strong>先自己作答</strong>，再把翻面卡按真实感受自评；顺序随机。';
    var tiny = stage.querySelector('.tiny-rule span');
    if (tiny) tiny.innerHTML = '记忆分 0–100<br>FSRS-4.5 排期 · 目标保持率 90%<br>答得好，隔得久；答得弱，早重来';
    var nextCopy = stage.querySelector('.next-copy');
    if (nextCopy && nextCopy.textContent.indexOf('错误情况') !== -1) nextCopy.textContent = nextCopy.textContent.replace('按各自的错误情况安排。', '按各自的记忆分与难度安排。');
  }
  if (typeof renderReviewLanding === 'function') {
    var __v148OrigRenderReviewLanding = renderReviewLanding;
    renderReviewLanding = function () {
      var ret = __v148OrigRenderReviewLanding.apply(this, arguments);
      try { __v148PatchReviewLanding(); } catch (e) { /* ignore */ }
      return ret;
    };
  }

  /* ---------- 4. 备忘录（从 2.0 移植，独立存储键） ---------- */
  /* ============================================================
     3. 备忘录：待办 / 备忘 / 自由画板
     ============================================================ */
  var MEMO_KEY = 'yibei_v2_memo_v1';
  var memo = null;
  var memoUi = { tab: 'todo', todoFilter: 'todo', noteQuery: '', allNotes: false, lastAddedTodo: '' };
  var memoQuotaWarned = false;

  function seedMemo() {
    var now = Date.now();
    return {
      _v: 1,
      notes: [{
        id: uid('n'), title: '欢迎使用医背备忘录', updated: now,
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
      var auds = [];
      if (Array.isArray(n.audios)) n.audios.forEach(function (a) {
        if (!a || typeof a !== 'object') return;
        var mid = String(a.mediaId || '');
        if (!mid && typeof a.data === 'string' && a.data.indexOf('yibei-media:') === 0) mid = a.data.slice(12);
        if (!mid) return;
        auds.push({ id: typeof a.id === 'string' && a.id ? a.id : uid('a'), mediaId: mid, duration: Math.max(1, Math.round(+a.duration || 1)), text: String(a.text || '').slice(0, 500), createdAt: +a.createdAt || Date.now() });
      });
      out.notes.push({ id: typeof n.id === 'string' && n.id ? n.id : uid('n'), title: String(n.title || '').slice(0, 200), body: String(n.body || '').slice(0, 50000), audios: auds, updated: +n.updated || Date.now() });
    });
    if (Array.isArray(raw.todos)) raw.todos.forEach(function (t) {
      if (!t || typeof t !== 'object') return;
      var text = String(t.text || '').trim(); if (!text) return;
      out.todos.push({ id: typeof t.id === 'string' && t.id ? t.id : uid('t'), text: text.slice(0, 300), done: !!t.done, createdAt: +t.createdAt || Date.now(), doneAt: +t.doneAt || 0 });
    });
    if (Array.isArray(raw.drawings)) raw.drawings.forEach(function (d) {
      if (!d || typeof d !== 'object') return;
      var dTok = '';
      var dMid = typeof d.mediaId === 'string' ? d.mediaId : '';
      if (typeof d.data === 'string' && (d.data.indexOf('data:image/') === 0 || d.data.indexOf('yibei-media:') === 0 || d.data.indexOf('blob:') === 0)) dTok = d.data;
      if (!dMid && dTok.indexOf('yibei-media:') === 0) dMid = dTok.slice(12);
      out.drawings.push({ id: typeof d.id === 'string' && d.id ? d.id : uid('d'), title: String(d.title || '').slice(0, 80), data: dMid ? ('yibei-media:' + dMid) : dTok, mediaId: dMid, updated: +d.updated || Date.now() });
    });
    return out;
  }
  function readMemo() {
    if (memo) return memo;
    if (!window.__ybMemoReady154) {
      /* IDB/原生文件库尚未就绪：仅提供内存壳，绝不把种子写回存储覆盖真数据 */
      return window.__ybMemoShell154 || (window.__ybMemoShell154 = { _v: 1, notes: [], todos: [], drawings: [] });
    }
    var raw = window.__ybPreloadedMemo154 || null;
    window.__ybPreloadedMemo154 = null;
    if (!raw) { try { raw = JSON.parse(localStorage.getItem(MEMO_KEY) || 'null'); } catch (e) {} }
    if (!raw) { memo = seedMemo(); saveMemo(true); }
    else memo = normalizeMemo(raw);
    return memo;
  }
  function saveMemo(immediate) {
    if (!memo || !window.__ybMemoReady154) return;
    if (!immediate) {
      if (memoSaveTimer) clearTimeout(memoSaveTimer);
      memoSaveTimer = setTimeout(function () { memoSaveTimer = 0; saveMemo(true); }, 200);
      return;
    }
    if (window.__ybStorage154 && window.__ybStorageMode154 !== 'localStorage-fallback') {
      window.__ybStorage154.saveMemo(memo);
      try { window.dispatchEvent(new CustomEvent('yb-memo-changed-154')); } catch (e) {}
      return;
    }
    try {
      localStorage.setItem(MEMO_KEY, JSON.stringify(memo));
      memoQuotaWarned = false;
    } catch (e) {
      if (typeof showToast === 'function') {
        showToast('本机存储写入异常，建议导出备份', 'error', 3200);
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
          '<div class="v2-chips v154-todo-chips" id="v2TodoFilters" role="tablist" aria-label="筛选待办">' +
            '<button type="button" class="v2-chip is-on" data-v2-filter="todo">未完成 <i data-count="todo">0</i></button>' +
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
    if (memoUi.todoFilter !== 'todo' && memoUi.todoFilter !== 'done') memoUi.todoFilter = 'todo';
    $$('#v2TodoFilters .v2-chip').forEach(function (ch) {
      var f = ch.getAttribute('data-v2-filter');
      ch.classList.toggle('is-on', f === memoUi.todoFilter);
      var cnt = ch.querySelector('i');
      if (cnt) cnt.textContent = f === 'todo' ? pending : done;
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
    var f = memoUi.todoFilter === 'done' ? 'done' : 'todo';
    memoUi.todoFilter = f;
    var items = m.todos.filter(function (t) { return f === 'todo' ? !t.done : t.done; });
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
    if (memoUi.todoFilter === 'done') memoUi.todoFilter = 'todo';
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
    if (li) {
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
        '<div class="v154-voice-bar" id="v154VoiceBar">' +
          '<button type="button" class="v154-voice-btn" data-v154-voice="dictate" aria-label="语音输入转文字"><span class="v154-voice-dot"></span><span class="v154-vt-label">语音转文字</span></button>' +
          '<button type="button" class="v154-voice-btn" data-v154-voice="record" aria-label="录制语音备忘"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg><span class="v154-vr-label">录音</span></button>' +
          '<span class="v154-voice-status" id="v154VoiceStatus" aria-live="polite"></span>' +
        '</div>' +
        '<div class="v154-voice-list" id="v154VoiceList" hidden></div>' +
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
    if (window.__v154VoiceOnOpenNote) { try { window.__v154VoiceOnOpenNote(n); } catch (e) {} }
    $('#v2NoteCount').textContent = (n.body || '').length + ' 字';
    $('#v2NoteSaved').textContent = noteUi.isNew ? '开始书写…' : '已自动保存';
    $('#v2NoteDate').textContent = fmtDay(n.updated) + ' · ' + fmtStamp(n.updated);
    var mask = $('#v2NoteMask'); mask.hidden = false; void mask.offsetWidth; mask.classList.add('is-open'); body.classList.add('v2-lock');
    if (noteUi.isNew) setTimeout(function () { try { titleEl.focus({ preventScroll: true }); } catch (e) {} }, 260);
    else if (memoUi.tab === 'notes') renderNoteList();
  }
  function closeNoteEditor() {
    var mask = $('#v2NoteMask'); if (!mask || mask.hidden) return;
    try { if (window.__v154VoiceOnCloseNote) window.__v154VoiceOnCloseNote(); } catch (e) {}
    if (noteUi.timer) { clearTimeout(noteUi.timer); noteUi.timer = 0; }
    var m = readMemo(); var n = m.notes.find(function (x) { return x.id === noteUi.id; });
    if (n && noteUi.isNew && !String(n.title || '').trim() && !String(n.body || '').trim() && !(n.audios && n.audios.length)) {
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
    var m = readMemo(), now = Date.now();
    var title = String(drawUi.title || '').trim().slice(0, 40) || '未命名画板';
    var d = drawUi.id ? m.drawings.find(function (x) { return x.id === drawUi.id; }) : null;
    if (!d) {
      d = { id: uid('d'), title: title, data: '', mediaId: '', updated: now };
      m.drawings.unshift(d); drawUi.id = d.id;
    }
    d.title = title; d.updated = now;
    drawUi.dirty = false;
    if (window.__ybMedia154 && window.__ybStorage154 && window.__ybStorageMode154 !== 'localStorage-fallback') {
      var drawingRef = d;
      boardEl.toBlob(function (blob) {
        if (!blob) return;
        window.__ybMedia154.putImageBlob(blob, { prefix: 'drw', maxSide: 1600, quality: 0.84 }).then(function (rec) {
          drawingRef.data = 'yibei-media:' + rec.id;
          drawingRef.mediaId = rec.id;
          drawingRef.updated = Date.now();
          saveMemo(true);
          try { renderDrawGrid(); } catch (e) {}
        }).catch(function () {
          try { drawingRef.data = boardEl.toDataURL('image/jpeg', 0.82); saveMemo(true); } catch (e) {}
        });
      }, 'image/jpeg', 0.84);
      saveMemo(true);
      return true;
    }
    var data;
    try { data = boardEl.toDataURL('image/jpeg', 0.86); } catch (e) { return false; }
    d.data = data;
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
    var hasImg = !!(d && d.data);
    paintPaper(); drawUi.loaded = true;
    if (hasImg) {
      drawUi.loaded = false;
      var srcToken = d.data;
      var applyLoaded = function (u) { if (u) loadBoardIntoCanvas(u); else drawUi.loaded = true; };
      if (window.__ybMedia154) window.__ybMedia154.urlForToken(srcToken, 'full').then(applyLoaded).catch(function () { applyLoaded(''); });
      else applyLoaded(srcToken);
    }
    syncDrawTools();
    var mask = $('#v2DrawMask'); mask.hidden = false; void mask.offsetWidth; mask.classList.add('is-open'); body.classList.add('v2-lock');
    var hint = $('#v2BoardHint'); if (hint) hint.textContent = hasImg ? '继续画，或换支笔' : '在纸上滑动，开始画';
    if (!hasImg) showBoardHint('在纸上滑动，开始画'); else hideBoardHint();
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
        var thumbSrc = d.data ? ((window.__ybMedia154 && d.data.indexOf('yibei-media:') === 0) ? window.__ybMedia154.resolveUrl(d.data, 'thumb') : d.data) : '';
        if (thumbSrc && thumbSrc !== d.data) thumbSrc = window.__ybMedia154.resolveUrl(d.data, 'thumb');
        return '<article class="v2-draw-card" data-v2-draw-open="' + esc(d.id) + '" role="button" tabindex="0" aria-label="打开画板：' + esc(d.title || '未命名画板') + '">' +
          '<div class="v2-draw-thumb">' + (d.data ? '<img src="' + esc(thumbSrc || window.__ybMedia154.placeholder) + '" data-drw-token="' + esc(d.data) + '" alt="画板缩略图" loading="lazy" draggable="false">' : '<span class="v2-blank-thumb">空白</span>') +
          '<button type="button" class="v2-row-del v2-draw-del" data-v2-draw-del aria-label="删除这张画板">' + ICON.trash + '</button></div>' +
          '<div class="v2-draw-meta"><strong>' + esc(String(d.title || '').trim() || '未命名画板') + '</strong><time>' + esc(fmtStamp(d.updated)) + '</time></div>' +
          '</article>';
      }).join('');
    }
    if (window.__ybMedia154) {
      Array.prototype.forEach.call(grid.querySelectorAll('img[data-drw-token]'), function (im) {
        var tk = im.getAttribute('data-drw-token');
        if (!tk) return;
        window.__ybMedia154.urlForToken(tk, 'thumb').then(function (u) { if (u && im.isConnected) im.src = u; }).catch(function () {});
      });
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
      if (t.closest('[data-v2-open-theme]')) { __v148ToggleMode(); return; }
      if (t.closest('[data-v2-todo-add]')) { addTodo(); return; }
      var tg = t.closest('[data-v2-todo-toggle]');
      if (tg) { var li = tg.closest('.v2-todo'); toggleTodo(li && li.getAttribute('data-v2-todo-id'), li); return; }
      var td = t.closest('[data-v2-todo-del]');
      if (td) { var li2 = td.closest('.v2-todo'); deleteTodo(li2 && li2.getAttribute('data-v2-todo-id'), li2); return; }
      var fl = t.closest('[data-v2-filter]');
      if (fl) { memoUi.todoFilter = fl.getAttribute('data-v2-filter') === 'done' ? 'done' : 'todo'; renderTodo(); return; }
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

  function __m148RenderMemo() {
    readMemo(); buildMemoDom();
    var tab = memoUi.tab || 'todo';
    if (tab === 'todo') renderTodo();
    if (tab === 'notes') renderNoteList();
    if (tab === 'draw') renderDrawGrid();
    setMemoTab(tab, true);
    renderMemoBadges();
  }

  /* ---------- 5. 备忘录视图 / 导航 / 日夜切换 ---------- */
  function __v148ToggleMode() {
    var s = __v148LoadStyle();
    s.mode = s.mode === 'night' ? 'day' : 'night';
    __v148SaveStyle(s);
    __v148ApplyStyle({ render: false });
    try { __m148RenderMemo(); } catch (e) { /* ignore */ }
    showToast(s.mode === 'night' ? '夜间模式已开启' : '已切换到日间模式', 'success', 1500);
  }
  function __v148SwitchToMemo(options) {
    options = options || {};
    if (currentView === 'memo' && !options.force) return;
    var rv = (typeof reviewSession !== 'undefined') ? reviewSession : null;
    async function enter() {
      if (rv && !rv.finished && rv.current && !rv.current.finalized) {
        var ok = await confirmDialog({
          title: '离开本次抽背？',
          message: '当前知识点还没完成，退出不会记录这次抽背。已经完成的知识点会保留结果。',
          confirmText: '退出抽背',
          danger: true
        });
        if (!ok) return;
      }
      try { clearReviewTimers(); } catch (e) { /* ignore */ }
      try { if (typeof activeMask !== 'undefined' && activeMask) closeTopSheet(); } catch (e) { /* ignore */ }
      if (rv) {
        try {
          if (typeof multiSelect !== 'undefined' && multiSelect) { multiSelect = false; selectedIds.clear(); if (typeof selectedFolderIds !== 'undefined' && selectedFolderIds) selectedFolderIds.clear(); disarmQuickDelete(); }
        } catch (e) { /* ignore */ }
        try { reviewSession = null; } catch (e) { /* ignore */ }
      }
      try { if (typeof commitCurrentUnit === 'function') commitCurrentUnit({ silent: true }); } catch (e) { /* ignore */ }
      try { if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null); } catch (e) { /* ignore */ }
      try { if (typeof stopTickerWindow === 'function') stopTickerWindow(); } catch (e) { /* ignore */ }
      try { if (typeof hideStartModeMenu === 'function') hideStartModeMenu(); } catch (e) { /* ignore */ }
      currentView = 'memo';
      ['library', 'review', 'stats', 'settings', 'profile'].forEach(function (v) { var sec = document.getElementById('view-' + v); if (sec) sec.hidden = true; });
      var mv = document.getElementById('view-memo'); if (mv) mv.hidden = false;
      activateNav('memo');
      window.scrollTo({ top: 0, behavior: 'instant' });
      __m148RenderMemo();
    }
    var p = enter();
    return p;
  }
  /* 1.54：统一由 hook154 的单一 switchView 调度 memo 与视图切换 */
  window.__v154SwitchMemoImpl = __v148SwitchToMemo;
  __v154AfterView(function () {
    try {
      var mv = document.getElementById('view-memo');
      if (mv) mv.hidden = (currentView !== 'memo');
      document.body.classList.toggle('v148-memo-view', currentView === 'memo');
    } catch (e) {}
  });
  (function setupMemoNav() {
    var nav = document.querySelector('.main-nav');
    if (!nav) return;
    if (nav.querySelector('.nav-btn[data-view="memo"]')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nav-btn';
    btn.dataset.view = 'memo';
    btn.setAttribute('aria-label', '备忘录');
    btn.innerHTML = '<span class="nav-icon-wrap"><svg class="m147-nav-ico" aria-hidden="true"><use href="#i-pen"></use></svg></span><span class="nav-label">备忘</span>';
    var profileBtn = nav.querySelector('.nav-btn[data-view="profile"]');
    if (profileBtn && profileBtn.parentNode === nav) nav.insertBefore(btn, profileBtn); else nav.appendChild(btn);
    btn.addEventListener('click', function () { switchView('memo'); });
    try { buildMemoDom(); __m148RenderMemo(); var mv = document.getElementById('view-memo'); if (mv) mv.hidden = true; } catch (e) { /* ignore */ }
  })();
  try { __v148ApplyStyle({ render: false }); } catch (e) { /* ignore */ }
  try {
    window.__ybStorage154 && window.__ybStorage154.setMemoProvider(function () { return memo; });
    window.__v148MemoApi154 = {
      get: readMemo,
      set: function (m) { memo = m ? normalizeMemo(m) : null; },
      reloadPreload: function () { memo = null; return readMemo(); },
      flush: flushMemo,
      save: saveMemo,
      openNote: openNoteEditor,
      closeNote: closeNoteEditor,
      renderNotes: renderNoteList,
      noteUi: noteUi,
      noteEl: function () { return document.getElementById('v2NoteBody'); }
    };
  } catch (e) {}
  try { window.__ybV148Debug = { getStyle: __v148LoadStyle, applyStyle: __v148ApplyStyle, score: __m148ScoreAttempt, schedule: __m148FsrsSchedule, fsrsConfig: __m148FSRS_CFG, scoreParts: __m148ScoreParts, toggleMode: __v148ToggleMode, view: function () { return currentView; } }; } catch (e) { /* ignore */ }
})();

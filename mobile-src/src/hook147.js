/* ==========================================================================
   1.47 · 静笺主题体系 + 记忆分排期 + 设置文案（注入在 hook145 之后、boot() 之前，
   仍在主 IIFE 闭包内，可直接访问 state / 函数声明）
   1) 外观主题：folio「静笺」（可换 6 种强调色）/ classic「经典圆章波普」；存储 yibei_v147_style
   2) 记忆分（0–100）与稳定性 S / 难度 D 排期：替换 finalizeCurrentUnit 的旧公式
   3) 设置页「抽背规则」文案改写为新评分/排期说明；提醒卡状态文字同步
   4) 底部导航：为 folio 注入线性图标 .m147-nav-ico（返回态自动换箭头）
   ========================================================================== */

/* ---------- 1. 外观主题存储：yibei_v147_style = { theme:'folio'|'classic', accent } ---------- */
var __m147StyleKey = 'yibei_v147_style';
var __m147Accents = [
  { id: 'teal',   name: '松青', color: '#1F6F61', deep: '#164F45', soft: '#E2F0EB', mist: '#CFE5DE' },
  { id: 'indigo', name: '靛蓝', color: '#3A5FA0', deep: '#27437A', soft: '#E4EBF7', mist: '#D2DDF2' },
  { id: 'plum',   name: '紫棠', color: '#7A5391', deep: '#57386B', soft: '#F0E8F5', mist: '#E2D4EC' },
  { id: 'clay',   name: '绛陶', color: '#B4593F', deep: '#873D29', soft: '#F8E8E1', mist: '#F0D5CA' },
  { id: 'olive',  name: '橄榄', color: '#6B7A3E', deep: '#4C5928', soft: '#EDF0E0', mist: '#DEE4CB' },
  { id: 'ink',    name: '墨灰', color: '#3E4A52', deep: '#27323A', soft: '#E7ECEF', mist: '#D4DCE1' }
];
function __m147Accent(id) {
  for (var i = 0; i < __m147Accents.length; i++) if (__m147Accents[i].id === id) return __m147Accents[i];
  return __m147Accents[0];
}
function __m147LoadStyle() {
  var out = { theme: 'folio', accent: 'teal' };
  try {
    var raw = JSON.parse(localStorage.getItem(__m147StyleKey) || 'null');
    if (raw && typeof raw === 'object') {
      if (raw.theme === 'folio' || raw.theme === 'classic') out.theme = raw.theme;
      for (var i = 0; i < __m147Accents.length; i++) if (__m147Accents[i].id === raw.accent) out.accent = raw.accent;
    }
  } catch (e) { /* ignore */ }
  return out;
}
function __m147SaveStyle(s) {
  try { localStorage.setItem(__m147StyleKey, JSON.stringify({ theme: s.theme, accent: s.accent })); } catch (e) { /* ignore */ }
}
function __m147ApplyStyle(options) {
  options = options || {};
  var s = __m147LoadStyle();
  var acc = __m147Accent(s.accent);
  document.body.dataset.ybTheme = s.theme;
  document.body.dataset.ybAccent = acc.id;
  var rootStyle = document.documentElement.style;
  if (s.theme === 'folio') {
    /* 静笺：不再使用 base 的旧配色属性，强调色写到 :root 供 theme147.css 消费 */
    document.body.removeAttribute('data-theme');
    document.documentElement.style.backgroundColor = '#F4F1E7';
    rootStyle.setProperty('--f-primary', acc.color);
    rootStyle.setProperty('--f-primary-deep', acc.deep);
    rootStyle.setProperty('--f-primary-soft', acc.soft);
    rootStyle.setProperty('--f-primary-mist', acc.mist);
    /* 兼容：部分旧组件仍读取 --accent 系列 */
    rootStyle.setProperty('--accent', acc.color);
    rootStyle.setProperty('--accent-deep', acc.deep);
    rootStyle.setProperty('--accent-soft', acc.soft);
    rootStyle.setProperty('--accent-mist', acc.mist);
  } else {
    /* 经典：恢复原版圆章波普 + base 默认苔绿强调变量 */
    document.body.dataset.theme = 'green';
    document.documentElement.style.backgroundColor = '';
    rootStyle.removeProperty('--accent');
    rootStyle.removeProperty('--accent-deep');
    rootStyle.removeProperty('--accent-soft');
    rootStyle.removeProperty('--accent-mist');
  }
  if (options.render === false) return s;
  __m147RenderThemeGrid();
  try { if (typeof renderProfile === 'function') renderProfile(); } catch (e) {}
  return s;
}
function currentTheme() {
  var s = __m147LoadStyle();
  return { id: s.theme === 'classic' ? 'classic' : 'folio', title: themeLabel() };
}
function themeLabel() {
  var s = __m147LoadStyle();
  if (s.theme === 'classic') return '经典';
  return '静笺·' + __m147Accent(s.accent).name;
}
function applyTheme(id, options) {
  options = options || {};
  var s = __m147LoadStyle();
  if (id === 'classic' || id === 'folio') {
    s.theme = id;
    __m147SaveStyle(s);
  } else {
    /* 旧颜色主题 id（green/blue/...）一律按“不改外观、仅重新应用当前主题”处理 */
  }
  __m147ApplyStyle({ render: options.render !== false });
  return currentTheme();
}
function __m147RenderThemeGrid() {
  var grid = document.getElementById('themeGrid');
  if (!grid) return;
  var s = __m147LoadStyle();
  var isFolio = s.theme !== 'classic';
  var check = '<svg class="m147-tcheck" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.6 4.5 4.5L19 7.6"/></svg>';
  grid.innerHTML =
    '<div class="m147-tcard-row">' +
      '<button type="button" class="m147-tcard' + (isFolio ? ' active' : '') + '" data-yb-theme-pick="folio" aria-pressed="' + isFolio + '">' +
        '<span class="m147-tprev prev-folio" aria-hidden="true"><i class="pf-bar"></i><i class="pf-card a"></i><i class="pf-card b"></i><i class="pf-pill"></i></span>' +
        '<span class="m147-tinfo"><strong>静笺</strong><small>纸感底色 · 细线软阴影 · 可换 6 种强调色</small></span>' +
        '<span class="m147-tcheck-wrap">' + check + '</span>' +
      '</button>' +
      '<button type="button" class="m147-tcard' + (!isFolio ? ' active' : '') + '" data-yb-theme-pick="classic" aria-pressed="' + !isFolio + '">' +
        '<span class="m147-tprev prev-classic" aria-hidden="true"><i class="pc-bar"></i><i class="pc-card a"></i><i class="pc-card b"></i><i class="pc-pill"></i></span>' +
        '<span class="m147-tinfo"><strong>经典</strong><small>圆章波普 · 硬投影描边 · 3D 果冻导航</small></span>' +
        '<span class="m147-tcheck-wrap">' + check + '</span>' +
      '</button>' +
    '</div>' +
    '<div class="m147-accent-wrap' + (isFolio ? '' : ' is-off') + '">' +
      '<div class="m147-accent-cap"><span>静笺强调色</span><small>' + (isFolio ? '点一下立即换色，全套界面跟着变' : '经典主题固定原版配色，切回静笺后可选') + '</small></div>' +
      '<div class="m147-accent-row">' +
        __m147Accents.map(function (a) {
          var on = isFolio && a.id === s.accent;
          return '<button type="button" class="m147-accent' + (on ? ' active' : '') + '" data-yb-accent-pick="' + a.id + '" aria-pressed="' + on + '" style="--sw:' + a.color + '"><i></i><span>' + a.name + '</span></button>';
        }).join('') +
      '</div>' +
    '</div>';
  var cur = document.getElementById('themeCurrent');
  if (cur) cur.innerHTML = '当前使用：<b>' + (isFolio ? '静笺 · ' + __m147Accent(s.accent).name : '经典') + '</b>';
}
/* 覆盖 base 的 renderThemeGrid / openThemeModal / setupTheme（boot() 会调用 setupTheme） */
renderThemeGrid = function () { __m147RenderThemeGrid(); };
openThemeModal = function () {
  var root = document.getElementById('themeModalRoot');
  if (!root) return;
  var t = document.getElementById('themeTitle');
  if (t) t.textContent = '选择外观主题';
  var kicker = root.querySelector('.theme-kicker');
  if (kicker) kicker.textContent = 'APPEARANCE · 外观主题';
  var sub = root.querySelector('.theme-head p:not(.theme-kicker)');
  if (sub) sub.textContent = '两套外观自由切换：静笺可另选 6 种强调色；版式、数据与功能完全一致。';
  var note = root.querySelector('.theme-note span');
  if (note) note.textContent = '外观与强调色保存在这台设备上，随时可以改回来。';
  var prev = document.getElementById('themePreview');
  if (prev) prev.style.display = 'none';
  var plan = document.getElementById('mThemePlan');
  if (plan) plan.style.display = 'none';
  root.hidden = false;
  document.body.style.overflow = 'hidden';
  __m147RenderThemeGrid();
  themeEscapeHandler = function (event) { if (event.key === 'Escape') closeThemeModal(); };
  document.addEventListener('keydown', themeEscapeHandler);
  window.setTimeout(function () {
    var a = root.querySelector('.m147-tcard.active');
    if (a) { try { a.focus({ preventScroll: true }); } catch (e) {} }
  }, 40);
};
setupTheme = function () {
  var root = document.getElementById('themeModalRoot');
  if (!root) return;
  root.addEventListener('click', function (event) {
    if (event.target.closest('[data-theme-close]') || event.target.closest('[data-theme-done]')) {
      closeThemeModal();
      return;
    }
    var tp = event.target.closest('[data-yb-theme-pick]');
    if (tp) {
      var s = __m147LoadStyle();
      var next = tp.getAttribute('data-yb-theme-pick') === 'classic' ? 'classic' : 'folio';
      if (s.theme !== next) {
        s.theme = next;
        __m147SaveStyle(s);
        __m147ApplyStyle();
        showToast(next === 'classic' ? '已切换到「经典」主题' : '已切换到「静笺」主题', 'success', 1600);
      } else {
        __m147RenderThemeGrid();
      }
      return;
    }
    var ap = event.target.closest('[data-yb-accent-pick]');
    if (ap) {
      var s2 = __m147LoadStyle();
      if (s2.theme === 'classic') {
        showToast('经典主题使用原版配色；切到静笺后可选强调色', 'info', 1900);
        return;
      }
      var aid = ap.getAttribute('data-yb-accent-pick');
      if (s2.accent !== aid) {
        s2.accent = aid;
        __m147SaveStyle(s2);
        __m147ApplyStyle();
        showToast('强调色已换成「' + __m147Accent(aid).name + '」', 'success', 1500);
      }
      return;
    }
  });
};
/* 「我的」菜单主题行文案（mobile.js 的 applyProfilePatch 也会调用） */
window.__yb147ThemeRowLabel = function () { return themeLabel(); };
var __m147OrigRenderProfile = renderProfile;
renderProfile = function () {
  var ret = __m147OrigRenderProfile.apply(this, arguments);
  try {
    var row = document.querySelector('#profileStage [data-profile-action="theme"]');
    if (row) {
      var v = row.querySelector('.profile-menu-value');
      if (v) v.textContent = themeLabel();
      var sm = row.querySelector('small');
      if (sm) sm.textContent = '静笺 6 色 / 经典，两套外观';
    }
    /* 静笺移除“后续开放”占位行后，在底部补一行版本小字 */
    var stage = document.getElementById('profileStage');
    if (stage && !stage.querySelector('.m147-profile-foot')) {
      var foot = document.createElement('div');
      foot.className = 'm147-profile-foot';
      foot.textContent = '医背 · V 1.47 · 为医学生而作';
      stage.appendChild(foot);
    }
  } catch (e) {}
  return ret;
};

/* ---------- 2. 底部导航线性图标（folio 用；classic 下隐藏） ---------- */
(function __m147NavIcons() {
  var map = { library: 'i-book', review: 'i-target', stats: 'i-chart', profile: 'i-user' };
  var btns = document.querySelectorAll('.main-nav .nav-btn');
  for (var i = 0; i < btns.length; i++) {
    (function (btn) {
      var wrap = btn.querySelector('.nav-icon-wrap');
      if (!wrap || wrap.querySelector('.m147-nav-ico')) return;
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'm147-nav-ico');
      svg.setAttribute('aria-hidden', 'true');
      var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#' + (map[btn.dataset.view] || 'i-book'));
      svg.appendChild(use);
      wrap.appendChild(svg);
    })(btns[i]);
  }
  function syncBack() {
    var libUse = document.querySelector('.main-nav .nav-btn[data-view="library"] .m147-nav-ico use');
    if (libUse) libUse.setAttribute('href', document.body.classList.contains('m-nav-back') ? '#i-arrow-left' : '#i-book');
  }
  syncBack();
  try { new MutationObserver(syncBack).observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) {}
})();

/* ---------- 3. 记忆分（0–100）与稳定性/难度排期 ---------- */
function __m147Round2(n) { return Math.round(n * 100) / 100; }
function __m147Band(score) {
  if (score >= 90) return '稳固';
  if (score >= 75) return '良好';
  if (score >= 60) return '及格';
  if (score >= 40) return '薄弱';
  return '生疏';
}
/* 作答评分：填空一次答对 1 / 答错后补对或看提示 0.4 / 未答对 0；
   翻面 记得 1 / 模糊 0.5 / 忘记或未评价 0；按题目数折算百分制 */
function __m147ScoreAttempt(counts) {
  var total = (counts.clozeTotal || 0) + (counts.flipTotal || 0);
  if (!total) return 0;
  var cur = (typeof reviewSession !== 'undefined' && reviewSession && reviewSession.current) ? reviewSession.current : null;
  var everWrong = cur && cur.everWrong ? cur.everWrong : null;
  var hintUsed = cur && cur.hintUsed ? cur.hintUsed : null;
  var first = 0, retry = 0;
  try {
    var wraps = $$('.blank-wrap', $('#reviewContent'));
    for (var i = 0; i < wraps.length; i++) {
      var w = wraps[i];
      var cid = w.dataset.cid;
      var shown = w.classList.contains('answer-shown');
      var correct = w.classList.contains('correct');
      var dirty = (everWrong && everWrong.has(cid)) || (hintUsed && hintUsed.has(cid)) || shown;
      if (correct && !dirty) first += 1;
      else if (correct || shown) retry += 1;
    }
  } catch (e) {}
  if (!first && !retry && (counts.clozeCorrect || 0) > 0) first = counts.clozeCorrect;
  var sum = first * 1.0 + retry * 0.4 + (counts.flipRemember || 0) * 1.0 + (counts.flipFuzzy || 0) * 0.5;
  return Math.max(0, Math.min(100, Math.round((sum / total) * 100)));
}
/* 旧数据兼容：没有 sched 的知识点，用最近间隔或抽背次数推导初始稳定性 */
function __m147LegacySched(unit) {
  var reps = parseInt(unit && unit.reviewCount, 10) || 0;
  var lastInt = unit && unit.lastResult ? parseInt(unit.lastResult.interval, 10) : 0;
  var s = lastInt > 0 ? lastInt : (reps > 0 ? Math.min(365, reps + 2) : 1);
  return { s: Math.max(1, Math.min(365, s)), d: 5, reps: reps };
}
function normalizeSched(raw, unit) {
  var def = __m147LegacySched(unit);
  if (!raw || typeof raw !== 'object') return def;
  var s = Number(raw.s), d = Number(raw.d), reps = parseInt(raw.reps, 10);
  if (!isFinite(s) || s <= 0) s = def.s;
  if (!isFinite(d) || d < 1 || d > 10) d = 5;
  if (!isFinite(reps) || reps < 0) reps = def.reps;
  return { s: __m147Round2(Math.max(0.5, Math.min(365, s))), d: __m147Round2(Math.max(1, Math.min(10, d))), reps: reps };
}
/* 每次交卷：更新 unit.sched 并返回 {score, band, interval, s, d}
   与 build/sim-scheduler.js 的 newSchedule 完全同一公式（模拟用 12000 条 × 365 天验证） */
function __m147ScheduleAfterReview(unit, counts, errors) {
  var score = __m147ScoreAttempt(counts);
  var band = __m147Band(score);
  var prev = normalizeSched(unit.sched, unit);
  var d = prev.d, s = prev.s, reps = prev.reps;
  if (score >= 85) d -= 0.2;
  else if (score >= 60) d -= 0.03;
  else d += 0.25 + 0.75 * (60 - score) / 60;
  d = Math.max(1, Math.min(10, __m147Round2(d)));
  var q = score / 100;
  var sNew;
  if (reps === 0) {
    sNew = score >= 60 ? 0.4 + 2.3 * Math.pow(q, 2) : 0.8;
  } else if (score >= 60) {
    var sMax = Math.max(8, 23 - 1.35 * d);
    var grow = Math.pow(q, 1.5) * (2.05 - 0.11 * d) * Math.max(0, 1 - s / sMax);
    if (score < 75) grow *= 0.3;
    var daysLate = 0;
    try { if (unit.nextReview) daysLate = Math.max(0, diffDays(unit.nextReview, todayKey())); } catch (e) {}
    var latePenalty = 1 - Math.min(0.30, 0.07 * daysLate);
    sNew = s * Math.max(1, (1 + grow) * latePenalty);
  } else {
    sNew = Math.max(0.5, Math.min(1.2, s * (0.25 + 0.002 * score)));
  }
  sNew = Math.max(0.5, Math.min(365, sNew));
  var interval = Math.max(1, Math.min(365, Math.round(sNew)));
  unit.sched = { s: __m147Round2(sNew), d: d, reps: reps + 1, last: todayKey() };
  return { score: score, band: band, s: unit.sched.s, d: d, interval: interval };
}

/* ---------- 4. 设置页文案：抽背规则改为「记忆分 + 稳定性排期」说明 ---------- */
function __m147PatchSettingsCopy() {
  var stage = document.getElementById('settingsStage');
  if (!stage) return;
  var items = stage.querySelectorAll('.rule-list .rule-item');
  if (items[1]) {
    var h = items[1].querySelector('h3');
    var p = items[1].querySelector('p');
    if (h) h.textContent = '按记忆分安排下次复习';
    if (p) p.textContent = '每次抽背得到一个 0–100 的记忆分：填空一次答对计 1 分、答错后补对或看了提示计 0.4 分、没答对计 0 分；翻面「记得」计 1 分、「模糊」0.5 分、「忘记 / 未评价」0 分，再按题目数折算成百分制。分数越高、题目越容易，下次就隔得越久；分不高或题难，就更快回来。';
  }
  var box = stage.querySelector('.formula-box');
  if (box) {
    box.innerHTML =
      '记忆分 = 100 × 各题得分之和 ÷ 题目数<br>' +
      '填空：一次答对 1 · 答错后补对 / 看提示 0.4 · 未答对 0<br>' +
      '翻面：记得 1 · 模糊 0.5 · 忘记或未评价 0<br>' +
      '档位：稳固 ≥90 · 良好 ≥75 · 及格 ≥60 · 薄弱 ≥40 · 生疏 &lt;40<br><br>' +
      '每答一次，记忆稳定性 <span class="plus">S</span> 与难度 <span class="plus">D</span>（1–10）随之更新：<br>' +
      '及格及以上 <span class="plus">→</span> 间隔随 S 拉长（分越高、题越易拉得越长；<br>越接近该题上限增长越慢，逾期会少涨一点）<br>' +
      '不及格 <span class="plus">→</span> 稳定性回落，<span class="plus">1</span> 天后重来<br>' +
      '首次作答：稳固约 3 天起步，生疏次日重来';
  }
  try { if (typeof __m147UpdateNotifyStatus === 'function') __m147UpdateNotifyStatus(); } catch (e) {}
}
var __m147OrigRenderSettings = renderSettings;
renderSettings = function () {
  var ret = __m147OrigRenderSettings.apply(this, arguments);
  try { __m147PatchSettingsCopy(); } catch (e) {}
  return ret;
};

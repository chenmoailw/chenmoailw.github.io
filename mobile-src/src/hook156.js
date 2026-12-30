/* ==========================================================================
   医背 1.56 · 交互与视觉收口钩子（注入在 hook155 之后、boot 之前，位于主 IIFE 内）
   - 设置页新增「果冻动画帧率」调节器：只可选 60 帧 / 120 帧（默认 120，无关闭项）
   - 持久化 localStorage: yibei_nav_jelly_fps_v1（界面偏好，不属业务数据）
   - 提供按键对比度自适应工具，保证 5 套主题 × 日夜模式下文字对比度 ≥ 4.5
   ========================================================================== */
(function __ybHook156Init() {
  'use strict';
  if (window.__ybV156Booted) return;
  window.__ybV156Booted = true;

  function getFps() {
    try {
      if (window.__ybNavJelly156) return window.__ybNavJelly156.getFps();
      var raw = String(localStorage.getItem('yibei_nav_jelly_fps_v1') || '120');
      return raw === '60' ? 60 : 120;
    } catch (e) { return 120; }
  }

  /* ---------- WCAG 对比度自适应 ---------- */
  function parseColor(str) {
    if (!str) return null;
    var m = String(str).match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/i);
    if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] !== undefined ? +m[4] : 1 };
    var h = String(str).trim().replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (/^[0-9a-fA-F]{6}$/.test(h)) {
      return { r: parseInt(h.substr(0, 2), 16), g: parseInt(h.substr(2, 2), 16), b: parseInt(h.substr(4, 2), 16), a: 1 };
    }
    return null;
  }
  function lum(c) {
    var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function ratio(a, b) {
    var l1 = lum(a), l2 = lum(b);
    if (l1 < l2) { var t = l1; l1 = l2; l2 = t; }
    return (l1 + 0.05) / (l2 + 0.05);
  }
  function bgOf(el) {
    var cur = el;
    while (cur && cur.nodeType === 1) {
      var bg = parseColor(window.getComputedStyle(cur).backgroundColor);
      if (bg && bg.a > 0.9) return bg;
      cur = cur.parentElement;
    }
    var bodyBg = parseColor(window.getComputedStyle(document.body).backgroundColor);
    return bodyBg && bodyBg.a > 0.5 ? bodyBg : { r: 255, g: 255, b: 255, a: 1 };
  }
  function fixContrast156(root) {
    if (!root || !root.querySelectorAll) return;
    var list = root.querySelectorAll('.v154-rb-next, .v154-audio-chip.is-playing .v154-a-play, .yb156-fps-btn.is-on');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var cs = window.getComputedStyle(el);
      var bg = parseColor(cs.backgroundColor);
      if (!bg || bg.a < 0.15) bg = bgOf(el);
      var w = ratio({ r: 255, g: 255, b: 255, a: 1 }, bg);
      var d = ratio({ r: 18, g: 35, b: 29, a: 1 }, bg);
      el.style.color = w >= d ? '#ffffff' : '#12231d';
    }
  }
  window.__ybFixContrast156 = fixContrast156;

  function syncFpsUi() {
    var card = document.getElementById('ybJellyFpsCard');
    if (!card) return;
    var fps = getFps();
    var btns = card.querySelectorAll('[data-yb-jelly-fps]');
    for (var i = 0; i < btns.length; i++) {
      var v = Number(btns[i].getAttribute('data-yb-jelly-fps')) === 60 ? 60 : 120;
      var on = v === fps;
      btns[i].classList.toggle('is-on', on);
      btns[i].setAttribute('aria-checked', on ? 'true' : 'false');
      btns[i].tabIndex = on ? 0 : -1;
    }
    var val = document.getElementById('ybJellyFpsVal');
    if (val) val.textContent = fps + ' 帧';
    fixContrast156(card);
  }

  function buildFpsCard() {
    var sec = document.createElement('section');
    sec.className = 'settings-card yb156-fps-card';
    sec.id = 'ybJellyFpsCard';
    sec.innerHTML =
      '<div class="settings-card-head">' +
        '<div class="yb156-fps-head"><h2>果冻动画帧率</h2><span id="ybJellyFpsVal" class="v154-a-dur" aria-live="polite">120 帧</span></div>' +
        '<p>调节底部导航果冻胶囊滑动时的刷新帧率，切换立即生效。</p>' +
      '</div>' +
      '<div class="settings-body">' +
        '<div class="yb156-fps-seg" role="radiogroup" aria-label="果冻动画帧率">' +
          '<button type="button" class="yb156-fps-btn" role="radio" data-yb-jelly-fps="60" aria-checked="false">60 帧</button>' +
          '<button type="button" class="yb156-fps-btn" role="radio" data-yb-jelly-fps="120" aria-checked="true">120 帧</button>' +
        '</div>' +
        '<div class="yb156-fps-sub">提供 60 帧与 120 帧两档：60 帧更省电，120 帧更丝滑（iPhone 17 ProMotion 屏幕建议选 120 帧）。不支持关闭。</div>' +
      '</div>';
    return sec;
  }

  function mountJellyFps156() {
    var stage = document.getElementById('settingsStage');
    if (!stage) return;
    var card = document.getElementById('ybJellyFpsCard');
    if (card && !stage.contains(card)) card = null;
    if (!card) {
      if (!stage.querySelector('.settings-card') && !stage.innerHTML.trim()) return;
      card = buildFpsCard();
      var firstCard = stage.querySelector('.settings-card');
      if (firstCard && firstCard.parentNode) firstCard.parentNode.insertBefore(card, firstCard);
      else stage.insertBefore(card, stage.firstChild);
    }
    syncFpsUi();
  }
  window.__ybMountJellyFps156 = mountJellyFps156;

  /* 唯一一层 renderSettings 包装 */
  if (typeof renderSettings === 'function' && window.__ybRenderSettingsWrapDepth156 !== 1) {
    var __baseRenderSettings156 = renderSettings;
    renderSettings = function () {
      var r = __baseRenderSettings156.apply(this, arguments);
      try { mountJellyFps156(); } catch (e) {}
      return r;
    };
    window.__ybRenderSettingsWrapDepth156 = 1;
  }

  window.__v154ViewAfter = window.__v154ViewAfter || [];
  window.__v154ViewAfter.push(function (prevView, view) {
    if (view === 'settings') mountJellyFps156();
    if (view === 'review' || view === 'memo') {
      setTimeout(function () { try { fixContrast156(document.body); } catch (e) {} }, 60);
    }
  });

  /* 捕获阶段拦截帧率按钮，避免设置页内其他冒泡处理误响应 */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var btn = t && t.closest ? t.closest('[data-yb-jelly-fps]') : null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    var fps = Number(btn.getAttribute('data-yb-jelly-fps')) === 60 ? 60 : 120;
    if (window.__ybNavJelly156) window.__ybNavJelly156.setFps(fps);
    else { try { localStorage.setItem('yibei_nav_jelly_fps_v1', String(fps)); } catch (er) {} }
    syncFpsUi();
    try { showToast('果冻帧率已设为 ' + fps + ' 帧', 'success', 1400); } catch (er2) {}
  }, true);

  /* 语音条播放/状态变化后同步播放键对比色（MutationObserver 仅监听类名变化，轻量且不打字时不触发） */
  try {
    var voiceList = document.getElementById('v154VoiceList');
    if (voiceList && typeof MutationObserver !== 'undefined') {
      var pendingC = 0;
      new MutationObserver(function () {
        if (pendingC) return;
        pendingC = requestAnimationFrame(function () { pendingC = 0; fixContrast156(voiceList); });
      }).observe(voiceList, { attributes: true, subtree: true, attributeFilter: ['class'] });
    }
  } catch (e) {}

  window.__ybV156 = {
    version: '1.56',
    getFps: getFps,
    mountJellyFps: mountJellyFps156
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountJellyFps156);
  else mountJellyFps156();
})();

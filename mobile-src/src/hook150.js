/* ==========================================================================
   医背 1.50 · 行为补丁（在 hook149.js 之后、boot() 之前注入）
   覆盖：三级上下级（回车同级 / 下一级 / 上一级 / 最深禁用）/
        编辑区大标题栏按钮文案 / 全局日夜按钮的太阳月亮变形结构 /
        归纳夹列表不再出现第二个编辑按钮
   ========================================================================== */
(function () {
  'use strict';
  if (window.__ybV150Booted) return;
  window.__ybV150Booted = true;
  document.body.classList.add('yb150');

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function editorEl() { return $('#editorContent'); }
  function isTitleLine(line) {
    return !!(line && (line.hasAttribute('data-ed-title') || line.classList.contains('m-ed-title')));
  }
  function lineOf(node) {
    var ed = editorEl();
    if (!ed || !node) return null;
    var el = node.nodeType === 1 ? node : node.parentElement;
    while (el && el !== ed && el.parentElement !== ed) el = el.parentElement;
    if (!el || el === ed) return null;
    if (!/^(DIV|P|LI|H1|H2|H3|H4|BLOCKQUOTE)$/.test(el.tagName) || el.tagName === 'LI') return null;
    return el;
  }
  function leadText(line) {
    if (!line) return null;
    var first = line.firstChild;
    if (first && first.nodeType === 3) return first;
    if (first && first.nodeType === 1 && first.tagName === 'BR') {
      var tn = document.createTextNode('');
      line.insertBefore(tn, first);
      return tn;
    }
    var t = document.createTextNode('');
    line.insertBefore(t, line.firstChild || null);
    return t;
  }
  function levelOf(line) {
    if (!line) return 0;
    var first = line.firstChild;
    if (!first || first.nodeType !== 3) return 0;
    var v = String(first.nodeValue || '');
    var n = 0;
    var unit = (window.__yb149Indent && window.__yb149Indent.unit) || '\u3000\u3000';
    while (v.indexOf(unit) === 0) { n++; v = v.slice(unit.length); }
    if (n === 0) {
      var m = v.match(/^\u3000+/);
      if (m) n = Math.min(2, Math.floor(m[0].length / 2));
    }
    return Math.min(2, n);
  }
  function setLevel(line, target) {
    if (!line || isTitleLine(line)) return { changed: false, delta: 0 };
    target = Math.max(0, Math.min(2, target));
    var unit = (window.__yb149Indent && window.__yb149Indent.unit) || '\u3000\u3000';
    var cur = levelOf(line);
    if (cur === target) return { changed: false, delta: 0 };
    var tn = leadText(line);
    var raw = String(tn.nodeValue || '');
    var bodyText = raw.replace(/^(?:\u3000)+/, '');
    tn.nodeValue = unit.repeat(target) + bodyText;
    return { changed: true, delta: (target - cur) * unit.length, node: tn };
  }

  /* ---------- 1. 三级上下级：回车新行默认同级；按钮控制下降/退回；最深禁用 ---------- */
  var pendingEnter = null;
  function finishEnter() {
    var st = pendingEnter;
    pendingEnter = null;
    if (!st) return;
    var ed = editorEl();
    if (!ed) return;
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    var rg = sel.getRangeAt(0);
    var cur = lineOf(rg.startContainer);
    if (!cur || cur === st.line || isTitleLine(cur)) return; /* 没有真正新建行（或落在标题上） */
    var caretNode = rg.startContainer, caretOffset = rg.startOffset;
    var res = setLevel(cur, st.level);
    if (res.changed) {
      try {
        var nr = document.createRange();
        if (caretNode && caretNode.nodeType === 3 && caretNode.parentNode === cur) {
          nr.setStart(caretNode, Math.max(0, Math.min(caretNode.nodeValue.length, caretOffset + res.delta)));
        } else if (cur.firstChild && cur.firstChild.nodeType === 3) {
          nr.setStart(cur.firstChild, Math.min(cur.firstChild.nodeValue.length, st.level * ((window.__yb149Indent && window.__yb149Indent.unit) || '\u3000\u3000').length));
        } else {
          nr.selectNodeContents(cur);
        }
        nr.collapse(true);
        sel.removeAllRanges(); sel.addRange(nr);
        if (window.__yb141 && typeof window.__yb141.setSavedRange === 'function') window.__yb141.setSavedRange(nr);
        try { savedRange = nr.cloneRange(); } catch (e) {}
      } catch (e) {}
      try { notifyEditorChange(); } catch (e) {}
    }
    setTimeout(function () { try { window.__yb149Indent.sync(); } catch (e) {} }, 0);
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    var t = e.target;
    var ed = editorEl();
    if (!ed || !t || !(t === ed || ed.contains(t))) return;
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    var line = lineOf(sel.getRangeAt(0).startContainer);
    if (!line || isTitleLine(line)) return;
    pendingEnter = { line: line, level: levelOf(line) };
    window.setTimeout(function () { if (pendingEnter) finishEnter(); }, 0);
  }, true);
  document.addEventListener('keyup', function (e) {
    if (e.key === 'Enter' && pendingEnter) window.setTimeout(finishEnter, 0);
  }, true);
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'editorContent' && pendingEnter) setTimeout(finishEnter, 0);
  }, true);

  function decorateHierarchyToolbar() {
    var btnI = $('#indentBtn'), btnO = $('#outdentBtn');
    if (btnI) {
      btnI.classList.add('v150-hier-btn');
      if (!btnI.querySelector('.v150-hier-txt')) {
        var si = document.createElement('span');
        si.className = 'v150-hier-txt';
        si.textContent = '下级';
        btnI.appendChild(si);
      }
      btnI.title = '下一级：把当前行下降一级（最多 3 级）';
      btnI.setAttribute('aria-label', '下一级：把当前行下降一级，最多 3 级');
    }
    if (btnO) {
      btnO.classList.add('v150-hier-btn');
      if (!btnO.querySelector('.v150-hier-txt')) {
        var so = document.createElement('span');
        so.className = 'v150-hier-txt';
        so.textContent = '上级';
        btnO.appendChild(so);
      }
      btnO.title = '上一级：把当前行退回上一级';
      btnO.setAttribute('aria-label', '上一级：把当前行退回上一级');
    }
    try { if (window.__yb149Indent) window.__yb149Indent.sync(); } catch (e) {}
  }

  /* ---------- 2. 日夜按钮：日间 = 深色月牙（浅底）/ 夜间 = 浅色太阳（深底），同一图形连续变形 ---------- */
  var ORB_SVG =
    '<span class="v150-orb-stage" aria-hidden="true">' +
      '<svg class="v150-orb-svg" viewBox="0 0 48 48" focusable="false">' +
        '<g class="v150-orb-rays">' +
          '<path d="M24 5.6v5.2M24 37.2v5.2M5.6 24h5.2M37.2 24h5.2M11 11l3.7 3.7M33.3 33.3 37 37M37 11l-3.7 3.7M14.7 33.3 11 37"/>' +
        '</g>' +
        '<g class="v150-orb-morph">' +
          '<circle class="v150-orb-core" cx="24" cy="24" r="8.2"/>' +
          '<circle class="v150-orb-bite" cx="31.2" cy="17.4" r="7.5"/>' +
        '</g>' +
        '<circle class="v150-orb-spark" cx="38.4" cy="9.8" r="1.15"/>' +
        '<circle class="v150-orb-spark v150-orb-spark-b" cx="40.8" cy="21.8" r="0.8"/>' +
      '</svg>' +
    '</span>';

  function upgradeOrb() {
    var orb = $('#v2SkinOrb');
    if (!orb) return;
    if (!orb.querySelector('.v150-orb-svg')) {
      orb.innerHTML = ORB_SVG;
      orb.classList.add('v150-orb');
    }
    var night = document.body.getAttribute('data-yb-mode') === 'night';
    orb.setAttribute('data-yb-orb-icon', night ? 'sun' : 'moon');
    orb.setAttribute('aria-pressed', night ? 'true' : 'false');
    orb.setAttribute('aria-label', night ? '切换到日间模式（当前夜间）' : '切换到夜间模式（当前日间）');
    orb.setAttribute('title', night ? '日间模式' : '夜间模式');
  }
  function watchOrb() {
    try {
      var mo = new MutationObserver(function () {
        var orb = $('#v2SkinOrb');
        if (!orb) return;
        var night = document.body.getAttribute('data-yb-mode') === 'night';
        orb.setAttribute('data-yb-orb-icon', night ? 'sun' : 'moon');
        orb.setAttribute('aria-pressed', night ? 'true' : 'false');
        orb.setAttribute('aria-label', night ? '切换到日间模式（当前夜间）' : '切换到夜间模式（当前日间）');
      });
      mo.observe(document.body, { attributes: true, attributeFilter: ['data-yb-mode'] });
    } catch (e) {}
  }

  function boot150() {
    try { decorateHierarchyToolbar(); } catch (e) {}
    try { upgradeOrb(); watchOrb(); } catch (e) {}
    setTimeout(function () {
      try { decorateHierarchyToolbar(); } catch (e) {}
      try { upgradeOrb(); } catch (e) {}
    }, 700);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        try { decorateHierarchyToolbar(); upgradeOrb(); } catch (e) {}
      }
    });
    window.addEventListener('pageshow', function () { try { upgradeOrb(); } catch (e) {} });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot150);
  else setTimeout(boot150, 0);

  window.__ybV150 = {
    enterLevel: function (line) { return setLevel(line, line ? levelOf(line) : 0); },
    orbHtml: ORB_SVG
  };
})();
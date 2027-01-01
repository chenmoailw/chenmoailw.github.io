/* ==========================================================================
   医背 1.53 · 行为补丁（在 hook151.js 之后、boot() 之前注入）
   1) 去掉知识点前随机徽章 → 改为编辑页自选图标（胶囊/书/大脑/清单/电脑），
      图标基色跟随父归纳夹；未手动选择时不显示图标
   2) 未设题知识点在知识库列表标题变红
   3) 灵动岛设置卡文案/状态：只显示未完成且设提醒的待办，无待办不启动空闲图标
   4) 我的信息二级页：昵称、签名、账号、等级（4 进 1 样式）、会员小图标、头像上传
   5) 抽背到期清单只显示 3 条 + 查看更多弹窗
   6) 删除抽背错误/全对结算卡（保留鼓励条、彩带与 2 秒自动流转）
   7) 知识点安排自动滚动修复
   ========================================================================== */
(function () {
  'use strict';
  if (window.__ybV152Booted) return;
  window.__ybV152Booted = true;
  try { document.body.classList.add('yb152'); } catch (e) {}

  var V152 = '1.57';
  var MY_GUEST_KEY = 'yibei_v152_guest_profile';
  var MY_LEVEL = 1; /* 1.53 固定初始等级 Lv.1 = 1★；后续再接学习经验 */
  var REMIND_KEY = 'yibei_v149_todo_reminders_v1';
  var MEMO_KEY = 'yibei_v2_memo_v1';

  function toast152(message, type, duration) {
    try {
      if (typeof showToast === 'function') showToast(message, type || 'success', duration || 2000);
    } catch (e) {}
  }
  function isNative152(name) {
    try { return !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers[name]); } catch (e) { return false; }
  }
  function cssEscape152(v) {
    try { return window.CSS && CSS.escape ? CSS.escape(String(v)) : String(v).replace(/["\\]/g, '\\$&'); } catch (e) { return String(v); }
  }

  /* ======================================================================
     1. 知识点图标（轮廓 SVG，基色 currentColor 跟随归纳夹）
     ====================================================================== */
  var SVG_OPEN = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var ICON_DEFS = {
    capsule: {
      label: '药物胶囊',
      short: '胶囊',
      svg: SVG_OPEN + '<g transform="rotate(-38 16 16)"><rect x="5" y="10.5" width="22" height="11" rx="5.5"/><path d="M16 10.5v11"/><path d="M8.6 13.6h3.2M20.2 18.4h3.2" opacity=".55"/></g></svg>'
    },
    book: {
      label: '翻开的书',
      short: '书本',
      svg: SVG_OPEN + '<path d="M4 8.6c3.8-1.2 7.4-.8 10.6 1.3v14.3c-3.2-2.1-6.8-2.5-10.6-1.3V8.6Z"/><path d="M28 8.6c-3.8-1.2-7.4-.8-10.6 1.3v14.3c3.2-2.1 6.8-2.5 10.6-1.3V8.6Z"/><path d="M7.8 13.2c1.5-.2 2.8 0 4 .6M20.2 13.8c1.2-.6 2.5-.8 4-.6" opacity=".55"/></svg>'
    },
    brain: {
      label: '大脑线条轮廓',
      short: '大脑',
      svg: SVG_OPEN + '<path d="M16 8.1c-.8-1.8-2.9-2.3-4.4-1.2-2.2-.5-4.4.9-4.6 3.2-1.9.6-3 2.6-2.3 4.5-1.1 1.6-.6 3.8 1.1 4.9-.1 2 1.5 3.7 3.5 3.8.9 1.6 2.9 2.2 4.5 1.3 1.3.8 3 .7 4.2-.3 1.2 1 2.9 1.1 4.2.3 1.6.9 3.6.3 4.5-1.3 2-.1 3.6-1.8 3.5-3.8 1.7-1.1 2.2-3.3 1.1-4.9.7-1.9-.4-3.9-2.3-4.5-.2-2.3-2.4-3.7-4.6-3.2-1.5-1.1-3.6-.6-4.4 1.2Z"/><path d="M16 8.1v18.2"/><path d="M11.2 11.4c-1.4 1-1.8 2.8-.9 4.3M20.8 11.4c1.4 1 1.8 2.8.9 4.3M10.8 20.1c1.2.2 2.4-.2 3.1-1.1M21.2 20.1c-1.2.2-2.4-.2-3.1-1.1" opacity=".7"/></svg>'
    },
    list: {
      label: '清单',
      short: '清单',
      svg: SVG_OPEN + '<rect x="6.5" y="5" width="19" height="22" rx="3.6"/><path d="M10.5 11.3h1.4M15 11.3h6.4M10.5 16h1.4M15 16h6.4M10.5 20.7h1.4M15 20.7h4.2"/></svg>'
    },
    computer: {
      label: '电脑',
      short: '电脑',
      svg: SVG_OPEN + '<rect x="6.5" y="7" width="19" height="13" rx="2.2"/><path d="M3.8 24h24.4l-2.1-4H5.9l-2.1 4Z"/><path d="M12.6 24h6.8" opacity=".75"/></svg>'
    }
  };
  var ICON_KEYS = ['capsule', 'book', 'brain', 'list', 'computer'];

  function normalizeIconKey152(v) {
    return v && Object.prototype.hasOwnProperty.call(ICON_DEFS, v) ? v : '';
  }
  function iconSvg152(key) {
    var def = ICON_DEFS[normalizeIconKey152(key)];
    return def ? def.svg : '';
  }

  /* normalizeUnit 只保留固定字段；包装后保留 unit.icon，否则重载会丢失 */
  var __origNormalizeUnit152 = normalizeUnit;
  normalizeUnit = function (raw, index) {
    var unit = __origNormalizeUnit152.apply(this, arguments);
    try { unit.icon = normalizeIconKey152(raw && raw.icon); } catch (e) { try { unit.icon = ''; } catch (e2) {} }
    return unit;
  };

  function decorateUnitList152() {
    try {
      var list = $('#unitList');
      if (!list) return;
      $$('.unit-item', list).forEach(function (item) {
        var u = getUnit(item.getAttribute('data-unit-id') || item.dataset.unitId);
        if (!u) return;
        var idx = item.querySelector('.unit-index');
        if (idx) {
          var key = normalizeIconKey152(u.icon);
          idx.classList.toggle('v152-has-icon', !!key);
          idx.innerHTML = key ? '<span class="v152-unit-icon" aria-hidden="true">' + iconSvg152(key) + '</span>' : '';
          idx.removeAttribute('title');
          idx.removeAttribute('aria-label');
        }
        var name = item.querySelector('.unit-name');
        if (name) name.classList.toggle('v152-unset-title', unitIsEmpty152(u));
        item.classList.toggle('v152-unset-unit', unitIsEmpty152(u));
      });
    } catch (e) {}
  }

  function unitIsEmpty152(unit) {
    if (!unit) return false;
    var html = unit.html || '';
    try {
      if (unit.id === activeUnitId) {
        var ed = $('#editorContent');
        var ws = $('#editorWorkspace');
        if (ed && ws && !ws.hidden) html = ed.innerHTML;
      }
      return (countBlanksInHtml(html) + countFlipsInHtml(html)) === 0;
    } catch (e) { return false; }
  }

  /* ---------- 编辑页图标按钮 ---------- */
  function editorFolderColor152(u) {
    try {
      var folder = u && u.folderId ? getFolder(u.folderId) : null;
      return folder ? folderHex(folder) : '#1d6e64';
    } catch (e) { return '#1d6e64'; }
  }
  function syncEditorIconBtn152() {
    var btn = $('#v152IconBtn');
    if (!btn) return;
    var u = getUnit(activeUnitId);
    var key = normalizeIconKey152(u && u.icon);
    var color = editorFolderColor152(u);
    btn.style.setProperty('--v152-folder-color', color);
    var label = key ? (ICON_DEFS[key].short || ICON_DEFS[key].label) : '图标';
    btn.innerHTML = (key ? iconSvg152(key) : '<span class="v152-icon-plus" aria-hidden="true">+</span>') + '<span>' + escapeHtml(label) + '</span>';
    btn.setAttribute('aria-label', key ? ('更换知识点图标：' + ICON_DEFS[key].label) : '选择知识点图标');
    btn.setAttribute('title', key ? ('当前图标：' + ICON_DEFS[key].label + '（点击更换）') : '选择知识点图标');
  }
  function ensureEditorIconBtn152() {
    var bar = $('#mFolderBar');
    if (!bar) return;
    var btn = $('#v152IconBtn');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'v152IconBtn';
      btn.type = 'button';
      btn.setAttribute('aria-label', '选择知识点图标');
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var u = getUnit(activeUnitId);
        if (!u) { toast152('先新建或打开一个知识点', 'info', 1800); return; }
        openIconSheet152(u.id);
      });
      var pick = bar.querySelector('.title-folder-pick');
      if (pick && pick.parentNode === bar) bar.insertBefore(btn, pick);
      else bar.appendChild(btn);
    }
    syncEditorIconBtn152();
  }

  /* ---------- 图标选择面板 ---------- */
  var iconSheetUnitId = null;
  function ensureIconSheet152() {
    var mask = $('#v152IconSheet');
    if (mask) return mask;
    mask = document.createElement('div');
    mask.id = 'v152IconSheet';
    mask.className = 'v152-icon-mask';
    mask.hidden = true;
    mask.setAttribute('role', 'dialog');
    mask.setAttribute('aria-modal', 'true');
    mask.setAttribute('aria-label', '选择知识点图标');
    document.body.appendChild(mask);
    mask.addEventListener('click', function (e) {
      if (e.target === mask) { closeIconSheet152(); return; }
      var cancel = e.target.closest ? e.target.closest('[data-v152-icon-cancel]') : null;
      if (cancel) { closeIconSheet152(); return; }
      var tile = e.target.closest ? e.target.closest('[data-v152-icon-key]') : null;
      if (!tile) return;
      var key = tile.getAttribute('data-v152-icon-key') || '';
      if (iconSheetUnitId) setUnitIcon152(iconSheetUnitId, key, true);
    });
    return mask;
  }
  function renderIconSheet152(unitId) {
    var mask = ensureIconSheet152();
    var u = getUnit(unitId);
    if (!u) return;
    var color = editorFolderColor152(u);
    mask.style.setProperty('--v152-folder-color', color);
    var current = normalizeIconKey152(u.icon);
    var tiles = '';

    ICON_KEYS.forEach(function (key) {
      var def = ICON_DEFS[key];
      tiles += '<button class="v152-icon-tile' + (current === key ? ' is-selected' : '') + '" type="button" data-v152-icon-key="' + key + '" aria-pressed="' + (current === key) + '">'
        + iconSvg152(key) + '<span>' + escapeHtml(def.label) + '</span></button>';
    });
    mask.innerHTML = '<div class="v152-icon-sheet" role="document">'
      + '<div class="v152-sheet-grip" aria-hidden="true"></div>'
      + '<div class="v152-icon-head"><h3>选择知识点图标</h3><button class="v152-icon-done" type="button" data-v152-icon-cancel>取消</button></div>'
      + '<p class="v152-icon-sub">图标必选 · 点选即生效 · 基色跟随父归纳夹颜色</p>'
      + '<div class="v152-icon-grid">' + tiles + '</div>'
      + '</div>';
  }
  function openIconSheet152(unitId) {
    var u = getUnit(unitId);
    if (!u) return;
    iconSheetUnitId = unitId;
    renderIconSheet152(unitId);
    var mask = ensureIconSheet152();
    mask.hidden = false;
    window.requestAnimationFrame(function () { mask.classList.add('is-open'); });
  }
  function closeIconSheet152() {
    var mask = $('#v152IconSheet');
    if (!mask) return;
    mask.classList.remove('is-open');
    iconSheetUnitId = null;
    window.setTimeout(function () { if (mask && !mask.classList.contains('is-open')) mask.hidden = true; }, 220);
  }
  function setUnitIcon152(unitId, key, closeSheet) {
    var u = getUnit(unitId);
    if (!u) return false;
    key = normalizeIconKey152(key);
    u.icon = key;
    try { saveState(); } catch (e) {}
    try { if (activeUnitId === unitId) syncEditorIconBtn152(); } catch (e) {}
    try { renderSidebar(); } catch (e) {}
    decorateUnitList152();
    try { commitCurrentUnit({ silent: true }); } catch (e) {}
    if (closeSheet !== false) closeIconSheet152();
    if (key) toast152('已设置知识点图标 · ' + ICON_DEFS[key].label, 'success', 1600);
    else toast152('已取消知识点图标，知识点前留空', 'info', 1600);
    return true;
  }

  /* ======================================================================
     2. 灵动岛设置卡文案与状态（1.53：只显示未完成待办，空闲不启动）
     ====================================================================== */
  function readReminders152() {
    try {
      var raw = localStorage.getItem(REMIND_KEY);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }
  function readMemo152() {
    try {
      if (window.__v148MemoApi154) {
        var mm = window.__v148MemoApi154.get();
        if (mm && typeof mm === 'object') return mm;
      }
      var raw = localStorage.getItem(MEMO_KEY);
      var obj = raw ? JSON.parse(raw) : null;
      return obj && typeof obj === 'object' ? obj : { todos: [] };
    } catch (e) { return { todos: [] }; }
  }
  function pendingTodoItems152() {
    var reminders = readReminders152();
    var memo = readMemo152();
    var now = Date.now();
    var items = [];
    (memo.todos || []).forEach(function (t) {
      if (!t || t.done) return;
      var ts = Number(reminders[t.id]) || 0;
      if (!ts) return;
      items.push({ id: t.id, text: String(t.text || '待办提醒').slice(0, 80), at: ts, overdue: ts <= now });
    });
    items.sort(function (a, b) { return a.at - b.at || String(a.id).localeCompare(String(b.id)); });
    return items;
  }
  function liveCfgEnabled152() {
    try { return !!(state && state.settings && state.settings.liveActivityEnabled); } catch (e) { return false; }
  }
  function applyLiveStatus152() {
    var card = $('#v151LiveCard');
    if (!card) return;
    var headP = card.querySelector('.settings-card-head p');
    if (headP) headP.textContent = '在 iPhone 灵动岛显示「到点前 5 分钟内至已到期」且未完成的提醒待办：多条命中取最早到期一条；离开窗口或全部完成时自动关闭，不显示空闲图标，也不发系统提示。';
    var copyStrong = card.querySelector('.m145-notify-copy strong');
    if (copyStrong) copyStrong.textContent = '临近到期待办显示到灵动岛';
    var copySpan = card.querySelector('.m145-notify-copy span');
    if (copySpan) copySpan.textContent = '仅当待办距到期不足 5 分钟或已到期时显示；平时隐藏不占位，完成/删除/清提醒即关闭';
    var status = $('#v151LiveStatus');
    var actions = $('#v151LiveActions');
    if (!status) return;
    var lv = (window.__ybV151 && window.__ybV151.live) || {};
    var native = isNative152('yibeiLiveActivity');
    var supported = native && lv.supported !== false;
    var want = liveCfgEnabled152();
    var pending = pendingTodoItems152();
    var near = pending.filter(function (t) { return Number(t.at || 0) - Date.now() <= 300000; });
    var text = '';
    var tone = '';
    if (!native) {
      text = '网页端无法显示灵动岛；请使用 iPhone IPA 版（iOS 16.2 及以上）并在设置中开启。';
      tone = 'warn';
    } else if (lv.supported === false) {
      text = lv.message || '当前设备或系统不支持实时活动（需要 iPhone + iOS 16.2 及以上）。';
      tone = 'warn';
    } else if (want) {
      if (lv.error && lv.message) {
        text = lv.message;
        tone = 'warn';
      } else if (lv.active && lv.mode === 'todo' && lv.todoText) {
        text = '灵动岛正在显示未完成待办：' + lv.todoText + (lv.dueCount > 1 ? '（共 ' + lv.dueCount + ' 项未完成）' : '');
      } else if (!near.length) {
        text = '已开启。仅当待办距到期不足 5 分钟或已到期时灵动岛才显示；当前无命中窗口的待办，到点前 5 分钟会自动出现。';
      } else if (lv.message) {
        text = lv.message;
      } else {
        text = '已开启。当前有 ' + near.length + ' 项待办在到点前 5 分钟窗口内，正在同步到灵动岛…';
      }
    } else {
      text = lv.message || '已关闭灵动岛显示；开启后，未完成待办的到期内容会显示在灵动岛，全部完成后自动关闭。';
    }
    status.textContent = text;
    status.setAttribute('data-tone', tone);
    status.classList.toggle('is-warn', tone === 'warn');
    if (actions) {
      actions.innerHTML = '';
      if (supported && want && pending.length && !lv.active) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'v149-notify-btn';
        btn.textContent = '重试同步';
        btn.addEventListener('click', function () {
          try {
            window.webkit.messageHandlers.yibeiLiveActivity.postMessage({ enabled: true, request: true });
            window.setTimeout(function () { try { if (window.__v149RescheduleTodo) window.__v149RescheduleTodo(); } catch (e) {} }, 80);
          } catch (e) {}
        });
        actions.appendChild(btn);
      }
    }
  }
  var __origRenderSettings152 = renderSettings;
  renderSettings = function () {
    var ret = __origRenderSettings152.apply(this, arguments);
    try { applyLiveStatus152(); } catch (e) {}
    return ret;
  };
  if (typeof window.__yb151ApplyLiveState === 'function') {
    var __origApplyLive152 = window.__yb151ApplyLiveState;
    window.__yb151ApplyLiveState = function (st) {
      var ret = __origApplyLive152.apply(this, arguments);
      try { applyLiveStatus152(); } catch (e) {}
      return ret;
    };
  }

  /* ======================================================================
     3. 我的信息二级页
     ====================================================================== */
  var myInfoOpen152 = false;
  var LEVEL_SVGS = {
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.75 5.55 6.15.9-4.45 4.35 1.05 6.1L12 17.2l-5.5 2.9 1.05-6.1L3.1 9.65l6.15-.9L12 3.2z"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 3.6c-4.7.9-7.9 5-7.2 9.7.7 4.6 4.8 7.8 9.5 7.1 1.2-.2 2.3-.6 3.2-1.3-5.4.4-10-3.3-10.7-8.4-.5-3.1.8-5.6 2.7-7.4.4-.4.1-.9-.4-.8.3.1.2 1 .2 1.1z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.15"/><path d="M12 2.6v2.5M12 18.9v2.5M2.6 12h2.5M18.9 12h2.5M5.35 5.35l1.78 1.78M16.87 16.87l1.78 1.78M18.65 5.35l-1.78 1.78M7.13 16.87l-1.78 1.78" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    crown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.2 7.6l4.9 4.2L12 4.5l3.9 7.3 4.9-4.2-1.7 10.9H4.9L3.2 7.6z"/><path d="M6.2 20.6h11.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  var LEVEL_NAMES = { crown: '皇冠', sun: '太阳', moon: '月亮', star: '星星' };

  function levelParts152(level) {
    var n = Math.max(1, Math.floor(Number(level) || 1));
    var defs = [['crown', 64], ['sun', 16], ['moon', 4], ['star', 1]];
    var rem = n;
    var out = [];
    defs.forEach(function (d) {
      var c = Math.floor(rem / d[1]);
      if (c > 0) { out.push({ key: d[0], count: c, label: LEVEL_NAMES[d[0]] }); rem %= d[1]; }
    });
    if (!out.length) out.push({ key: 'star', count: 1, label: '星星' });
    return out;
  }
  function levelIconsHtml152(level) {
    return levelParts152(level).map(function (p) {
      var shown = Math.min(p.count, 8);
      var s = '';
      for (var i = 0; i < shown; i += 1) s += '<span class="v152-lv-ico is-' + p.key + '" title="' + escapeAttr(p.label + ' × ' + p.count) + '">' + LEVEL_SVGS[p.key] + '</span>';
      if (p.count > shown) s += '<span class="v152-lv-x">×' + p.count + '</span>';
      return s;
    }).join('');
  }

  function readGuestProfile152() {
    try {
      var obj = JSON.parse(localStorage.getItem(MY_GUEST_KEY) || '{}');
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }
  function writeGuestProfile152(obj) {
    try { localStorage.setItem(MY_GUEST_KEY, JSON.stringify(obj || {})); } catch (e) {}
  }
  function getMyProfile152() {
    var user = null;
    try { user = currentLocalUser(); } catch (e) { user = null; }
    if (user) {
      var nick = String(user.nickname || user.username || '医背用户').trim().slice(0, 24) || user.username || '医背用户';
      return {
        logged: true,
        nickname: nick,
        signature: String(user.signature || '').slice(0, 30),
        avatar: String(user.avatar || ''),
        accountName: user.username || '',
        email: user.email || '',
        initial: (Array.from(nick)[0] || '背').toUpperCase()
      };
    }
    var g = readGuestProfile152();
    var gn = String(g.nickname || '医背访客').trim().slice(0, 24) || '医背访客';
    return {
      logged: false,
      nickname: gn,
      signature: String(g.signature || '').slice(0, 30),
      avatar: String(g.avatar || ''),
      accountName: '',
      email: '',
      initial: (Array.from(gn)[0] || '背').toUpperCase()
    };
  }
  function saveMyProfile152(patch) {
    patch = patch || {};
    var has = function (k) { return Object.prototype.hasOwnProperty.call(patch, k); };
    var user = null;
    try { user = currentLocalUser(); } catch (e) {}
    if (user) {
      var users = readLocalUsers();
      var idx = users.findIndex(function (u) { return u.id === user.id; });
      if (idx < 0) return false;
      if (has('nickname')) {
        var nn = String(patch.nickname || '').trim().slice(0, 24);
        users[idx].nickname = nn || users[idx].username || '医背用户';
      }
      if (has('signature')) users[idx].signature = String(patch.signature || '').trim().slice(0, 30);
      if (has('avatar')) users[idx].avatar = String(patch.avatar || '');
      writeLocalUsers(users);
      return true;
    }
    var g = readGuestProfile152();
    if (has('nickname')) {
      var gn = String(patch.nickname || '').trim().slice(0, 24);
      g.nickname = gn || '医背访客';
    }
    if (has('signature')) g.signature = String(patch.signature || '').trim().slice(0, 30);
    if (has('avatar')) g.avatar = String(patch.avatar || '');
    writeGuestProfile152(g);
    return true;
  }

  var CAM_SVG152 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 8.2h3l1.4-2.1h6.2l1.4 2.1h3a1.5 1.5 0 0 1 1.5 1.5v8.1a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.8V9.7a1.5 1.5 0 0 1 1.5-1.5Z"/><circle cx="12" cy="13.4" r="3.2"/></svg>';

  function renderMyInfo152() {
    var stage = $('#profileStage');
    if (!stage) return;
    var p = getMyProfile152();
    var membership = currentMembership();
    var plan = getMembershipPlan(membership.tier);
    var level = MY_LEVEL;
    var lvIcons = levelIconsHtml152(level);
    var avatarHtml = p.avatar
      ? '<img src="' + escapeAttr(p.avatar) + '" alt="我的头像">'
      : '<span class="v152-mi-initial" aria-hidden="true">' + escapeHtml(p.initial) + '</span>';
    stage.innerHTML =
      '<div class="v152-mi-wrap">'
      + '<div class="view-back-row"><button class="view-back-btn" type="button" data-v152-myinfo-back><svg class="icon"><use href="#i-arrow-left"></use></svg><span>返回</span></button></div>'
      + '<div class="v152-mi-head"><div><p class="eyebrow teal">MY PROFILE</p><h1>我的信息</h1><small>资料保存在本机，不会上传到服务器</small></div></div>'
      + '<section class="v152-mi-hero">'
        + '<label class="v152-mi-avatar" for="v152AvatarInput" title="点击更换头像" aria-label="点击更换头像">'
          + avatarHtml
          + '<span class="v152-mi-cam">' + CAM_SVG152 + '</span>'
        + '</label>'
        + '<input class="v152-mi-avatar-input" id="v152AvatarInput" type="file" accept="image/*" aria-label="上传头像">'
        + '<div class="v152-mi-meta">'
          + '<p class="v152-mi-avatar-hint">点击头像可更换</p>'
          + '<h2 class="v152-mi-name" id="v152MiName">' + escapeHtml(p.nickname) + '</h2>'
          + '<div class="v152-mi-badges">'
            + '<span class="v152-lv-chip"><b>Lv.' + level + '</b><span class="v152-lv-icons" aria-label="等级图标">' + lvIcons + '</span></span>'
            + '<span class="v152-member-chip" style="--member-accent:' + escapeAttr(plan.color) + '"><svg class="icon"><use href="#' + escapeAttr(plan.icon) + '"></use></svg>' + escapeHtml(plan.title) + '</span>'
          + '</div>'
          + '<p class="v152-mi-account">' + (p.logged ? ('账号：' + escapeHtml(p.accountName) + ' · ' + escapeHtml(p.email)) : '账号：未登录（访客模式）') + '</p>'
        + '</div>'
      + '</section>'
      + '<section class="v152-mi-card">'
        + '<form class="v152-mi-form" id="v152MyForm" autocomplete="off" novalidate>'
          + '<div class="v152-mi-field">'
            + '<label class="v152-mi-label" for="v152NickInput"><span>昵称</span><span>最多 24 字</span></label>'
            + '<input class="v152-mi-input" id="v152NickInput" name="nickname" type="text" maxlength="24" value="' + escapeAttr(p.nickname) + '" placeholder="给自己起个昵称">'
            + '<span class="v152-mi-help">' + (p.logged ? '只修改展示昵称，登录账号与密码保持不变。' : '未登录时保存在本机访客档案；登录后可在账号内单独设置。') + '</span>'
          + '</div>'
          + '<div class="v152-mi-field">'
            + '<label class="v152-mi-label" for="v152SignInput"><span>个性签名</span><span id="v152SignCount">' + Array.from(p.signature).length + '/30</span></label>'
            + '<textarea class="v152-mi-textarea" id="v152SignInput" name="signature" maxlength="30" placeholder="写一句给复习中的自己（最多 30 字）">' + escapeHtml(p.signature) + '</textarea>'
          + '</div>'
          + '<div class="v152-mi-field">'
            + '<span class="v152-mi-label"><span>账号</span></span>'
            + '<div class="v152-mi-inline">'
              + '<span class="v152-mi-value">' + (p.logged ? escapeHtml(p.accountName) + '<span class="v152-mi-sub">' + escapeHtml(p.email) + '</span>' : '未登录<span class="v152-mi-sub">当前使用本机访客档案</span>') + '</span>'
              + (p.logged ? '' : '<button class="v152-mi-ghost" type="button" data-v152-open-login>去登录 / 注册</button>')
            + '</div>'
          + '</div>'
          + '<div class="v152-mi-field">'
            + '<span class="v152-mi-label"><span>等级</span></span>'
            + '<div class="v152-mi-level-row">'
              + '<span class="v152-lv-chip"><b>Lv.' + level + '</b><span class="v152-lv-icons" aria-label="等级图标">' + lvIcons + '</span></span>'
              + '<span class="v152-mi-help">4 星升 1 月 · 4 月升 1 日 · 4 日升 1 冠（暂固定初始等级，后续接入学习经验）</span>'
            + '</div>'
          + '</div>'
          + '<div class="v152-mi-field">'
            + '<span class="v152-mi-label"><span>会员标识</span></span>'
            + '<div class="v152-mi-inline">'
              + '<span class="v152-mi-value"><span class="v152-member-chip" style="--member-accent:' + escapeAttr(plan.color) + '"><svg class="icon"><use href="#' + escapeAttr(plan.icon) + '"></use></svg>' + escapeHtml(plan.title) + ' · ' + escapeHtml(plan.badge) + '</span></span>'
              + '<button class="v152-mi-ghost" type="button" data-v152-open-membership>会员中心</button>'
            + '</div>'
          + '</div>'
          + '<div class="v152-mi-actions"><button class="v152-mi-save" type="submit">保存资料</button></div>'
        + '</form>'
      + '</section>'
      + '<p class="v152-mi-guest-note">' + (p.logged ? '资料只保存在这台设备的本机账号中，不会上传到服务器。' : '当前未登录：昵称、签名、头像保存在这台设备的访客档案中；知识点与登录账号资料互不影响。') + '</p>'
      + '</div>';
  }

  function patchProfileSummary152() {
    var stage = $('#profileStage');
    if (!stage) return;
    var p = getMyProfile152();
    var nameEl = stage.querySelector('.profile-name');
    if (nameEl) {
      var chip = nameEl.querySelector('.profile-plan-chip');
      nameEl.textContent = '';
      nameEl.appendChild(document.createTextNode(p.nickname));
      if (chip) nameEl.appendChild(chip);
    }
    var av = stage.querySelector('.profile-avatar');
    if (av) {
      if (p.avatar) {
        av.classList.add('has-img');
        av.innerHTML = '<img src="' + escapeAttr(p.avatar) + '" alt="我的头像">';
      } else {
        av.classList.remove('has-img');
        av.textContent = p.initial;
      }
    }
    $$('.profile-menu-row', stage).forEach(function (row) {
      var strong = row.querySelector('.profile-menu-copy strong');
      if (!strong || strong.textContent.trim() !== '我的信息') return;
      if (row.tagName === 'BUTTON' && row.getAttribute('data-profile-action') === 'my-info') return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = row.className + ' v152-row-link';
      btn.setAttribute('data-profile-action', 'my-info');
      btn.setAttribute('aria-label', '我的信息');
      btn.innerHTML = row.innerHTML;
      var st = btn.querySelector('.profile-menu-status');
      if (st) { st.className = 'profile-menu-value'; st.textContent = '查看 ›'; }
      if (!btn.querySelector('.profile-row-arrow')) {
        btn.insertAdjacentHTML('beforeend', '<svg class="icon profile-row-arrow"><use href="#i-arrow-right"></use></svg>');
      }
      row.replaceWith(btn);
    });
    var note = stage.querySelector('.profile-local-note span');
    if (note && note.textContent.indexOf('其余选项暂未开放') !== -1) {
      note.textContent = '登录 / 注册、订阅会员、我的信息与设置已开放。会员仅为本机测试标识，不发生真实支付。';
    }
  }

  function openMyInfo152() {
    myInfoOpen152 = true;
    renderProfile();
    try {
      var v = $('#view-profile');
      if (v) v.scrollTop = 0;
      window.scrollTo(0, 0);
    } catch (e) {}
  }
  function closeMyInfo152() {
    myInfoOpen152 = false;
    renderProfile();
    try {
      var v = $('#view-profile');
      if (v) v.scrollTop = 0;
    } catch (e) {}
  }

  var __origRenderProfile152 = renderProfile;
  renderProfile = function () {
    var ret = __origRenderProfile152.apply(this, arguments);
    try {
      if (myInfoOpen152 && currentView === 'profile') renderMyInfo152();
      else patchProfileSummary152();
    } catch (e) { try { console.warn('[yibei153] profile wrap', e); } catch (e2) {} }
    return ret;
  };

  function handleAvatarFile152(file) {
    if (!file) return;
    if (!/^image\//i.test(file.type || '')) { toast152('请选择图片文件', 'error', 2200); return; }
    if (file.size > 12 * 1024 * 1024) { toast152('图片过大，请选择 12MB 以内的图片', 'error', 2400); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var size = 256;
          var canvas = document.createElement('canvas');
          canvas.width = size; canvas.height = size;
          var ctx = canvas.getContext('2d');
          var sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
          var side = Math.min(sw, sh);
          var sx = (sw - side) / 2, sy = (sh - side) / 2;
          ctx.fillStyle = '#e8efe9';
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          var dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          var form = $('#v152MyForm');
          var patch = { avatar: dataUrl };
          if (form) {
            var ni = form.querySelector('#v152NickInput');
            var si = form.querySelector('#v152SignInput');
            if (ni) patch.nickname = ni.value;
            if (si) patch.signature = si.value;
          }
          saveMyProfile152(patch);
          toast152('头像已更新', 'success', 1800);
          renderProfile();
        } catch (err) {
          toast152('头像处理失败，请换一张图片试试', 'error', 2200);
        }
      };
      img.onerror = function () { toast152('图片读取失败，请换一张图片试试', 'error', 2200); };
      img.src = String(reader.result || '');
    };
    reader.onerror = function () { toast152('图片读取失败，请重试', 'error', 2200); };
    reader.readAsDataURL(file);
  }

  function bindProfileInfo152() {
    var stage = $('#profileStage');
    if (!stage || stage.__yb152Bound) return;
    stage.__yb152Bound = true;
    stage.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-v152-myinfo-back],[data-profile-action="my-info"],[data-v152-open-login],[data-v152-open-membership]') : null;
      if (!t) return;
      if (t.hasAttribute('data-v152-myinfo-back')) { e.preventDefault(); closeMyInfo152(); return; }
      if (t.getAttribute('data-profile-action') === 'my-info') { e.preventDefault(); openMyInfo152(); return; }
      if (t.hasAttribute('data-v152-open-login')) { e.preventDefault(); try { openAuthModal('login'); } catch (err) {} return; }
      if (t.hasAttribute('data-v152-open-membership')) { e.preventDefault(); try { openMembershipModal(); } catch (err) {} return; }
    });
    stage.addEventListener('submit', function (e) {
      var form = e.target && e.target.id === 'v152MyForm' ? e.target : null;
      if (!form) return;
      e.preventDefault();
      var ni = form.querySelector('#v152NickInput');
      var si = form.querySelector('#v152SignInput');
      var nick = ni ? String(ni.value || '').trim() : '';
      var sig = si ? String(si.value || '').trim() : '';
      if (nick.length > 24) { toast152('昵称最多 24 个字', 'error', 2000); return; }
      if (sig.length > 30) { toast152('个性签名最多 30 个字', 'error', 2000); return; }
      saveMyProfile152({ nickname: nick, signature: sig });
      toast152('资料已保存', 'success', 1800);
      renderProfile();
    });
    stage.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'v152SignInput') {
        var c = $('#v152SignCount');
        if (c) c.textContent = Array.from(String(e.target.value || '')).length + '/30';
      }
    });
    stage.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'v152AvatarInput') {
        var f = e.target.files && e.target.files[0];
        try { e.target.value = ''; } catch (err) {}
        if (f) handleAvatarFile152(f);
      }
    });
  }

  /* ======================================================================
     4. 抽背到期清单：只显示 3 条 + 查看更多弹窗
     ====================================================================== */
  var dueRowsHtml152 = [];
  var lastDueMoreFocus152 = null;
  function ensureDueModal152() {
    var root = $('#v152DueModalRoot');
    if (root) return root;
    root = document.createElement('div');
    root.id = 'v152DueModalRoot';
    root.className = 'v152-due-modal-root';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', '全部到期知识点');
    document.body.appendChild(root);
    root.addEventListener('click', function (e) {
      if (e.target === root || (e.target.classList && e.target.classList.contains('v152-due-modal-backdrop')) || (e.target.closest && e.target.closest('[data-v152-due-close]'))) {
        closeDueModal152();
      }
    });
    return root;
  }
  function openDueModal152() {
    if (!dueRowsHtml152.length) return;
    var root = ensureDueModal152();
    lastDueMoreFocus152 = document.activeElement;
    root.innerHTML = '<div class="v152-due-modal-backdrop"></div>'
      + '<div class="v152-due-modal-card" role="document">'
      + '<div class="v152-due-modal-head"><div><h3>全部到期知识点</h3><small>共 ' + dueRowsHtml152.length + ' 项 · 开始抽背后随机排序</small></div>'
      + '<button class="v152-due-modal-close" type="button" data-v152-due-close aria-label="关闭"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
      + '<div class="v152-due-modal-list">' + dueRowsHtml152.join('') + '</div>'
      + '</div>';
    root.hidden = false;
    document.body.classList.add('v152-due-modal-open');
  }
  function closeDueModal152() {
    var root = $('#v152DueModalRoot');
    if (root) root.hidden = true;
    document.body.classList.remove('v152-due-modal-open');
    try { if (lastDueMoreFocus152 && lastDueMoreFocus152.focus) lastDueMoreFocus152.focus({ preventScroll: true }); } catch (e) {}
    lastDueMoreFocus152 = null;
  }
  function applyDueLimit152() {
    try {
      var stage = $('#reviewStage');
      if (!stage) return;
      var list = stage.querySelector('.due-card .due-list');
      if (!list) {
        var oldMore0 = $('#v152DueMore');
        if (oldMore0) oldMore0.remove();
        dueRowsHtml152 = [];
        return;
      }
      var rows0 = Array.from(list.children).filter(function (ch) { return ch.classList && ch.classList.contains('due-row'); });
      /* 幂等：同一个 .due-list DOM 已经限流并挂好按钮时直接返回，避免二次调用把“全部”状态清空 */
      if (list.__yb152Limited && rows0.length <= 3 && $('#v152DueMore')) return;
      var oldMore = $('#v152DueMore');
      if (oldMore) oldMore.remove();
      var list = list;
      var rows = rows0;
      if (rows.length <= 3) { list.__yb152Limited = false; dueRowsHtml152 = []; return; }
      dueRowsHtml152 = rows.map(function (r) { return r.outerHTML; });
      rows.slice(3).forEach(function (r) { r.remove(); });
      list.__yb152Limited = true;
      var more = document.createElement('button');
      more.id = 'v152DueMore';
      more.className = 'v152-due-more';
      more.type = 'button';
      more.setAttribute('aria-label', '查看更多到期知识点');
      more.innerHTML = '<span class="v152-due-more-copy"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>查看更多</span><span class="v152-due-more-count">共 ' + dueRowsHtml152.length + ' 项</span>';
      more.addEventListener('click', function (e) { e.preventDefault(); openDueModal152(); });
      list.parentNode.insertBefore(more, list.nextSibling);
    } catch (e) {}
  }
  var __origRenderReviewLanding152 = renderReviewLanding;
  renderReviewLanding = function () {
    var ret = __origRenderReviewLanding152.apply(this, arguments);
    try { applyDueLimit152(); } catch (e) {}
    return ret;
  };

  /* ======================================================================
     5. 删除抽背结算卡（保留顶部鼓励条、彩带与 2 秒自动流转）
     ====================================================================== */
  var __origFinalizeCurrentUnit152 = finalizeCurrentUnit;
  finalizeCurrentUnit = function () {
    var ret = __origFinalizeCurrentUnit152.apply(this, arguments);
    try {
      var res = $('#unitResult');
      if (res) { res.innerHTML = ''; res.classList.add('hidden'); res.setAttribute('hidden', ''); }
    } catch (e) {}
    return ret;
  };

  /* ======================================================================
     6. 知识点安排自动滚动修复（rAF + interval 双驱动，切回 stats 强制重启）
     ====================================================================== */
  var ticker152 = null;
  var tickerRetryTimer152 = 0;
  var tickerRetryCount152 = 0;
  var tickerRestartTimer152 = 0;

  var __origStopTickerWindow152 = stopTickerWindow;
  function stopV152Ticker() {
    if (tickerRetryTimer152) { window.clearTimeout(tickerRetryTimer152); tickerRetryTimer152 = 0; }
    if (!ticker152) return;
    var s = ticker152;
    ticker152 = null;
    if (s.raf) { try { window.cancelAnimationFrame(s.raf); } catch (e) {} }
    if (s.interval) { try { window.clearInterval(s.interval); } catch (e) {} }
    if (s.el) {
      s.el.onmouseenter = null;
      s.el.onmouseleave = null;
      s.el.onpointerdown = null;
      s.el.onpointerup = null;
      s.el.onpointercancel = null;
    }
  }
  stopTickerWindow = function () {
    try { __origStopTickerWindow152.apply(this, arguments); } catch (e) {}
    stopV152Ticker();
  };
  function setupTickerWindow152() {
    try { __origStopTickerWindow152.call(this); } catch (e) {}
    stopV152Ticker();
    var el = $('#scheduleTicker');
    if (!el) return;
    var track = el.querySelector('.ticker-track');
    if (!track) return;
    Array.from(track.querySelectorAll('[data-v152-clone]')).forEach(function (n) { n.remove(); });
    var rows = Array.from(track.children).filter(function (n) { return n.classList && n.classList.contains('ticker-item'); });
    if (rows.length <= 3) {
      el.style.maxHeight = '';
      el.style.overflow = '';
      track.style.transform = '';
      tickerRetryCount152 = 0;
      return;
    }
    var rowHeight = rows[0].getBoundingClientRect().height;
    if (!rowHeight || rowHeight < 10) {
      if (tickerRetryCount152 < 20) {
        tickerRetryCount152 += 1;
        tickerRetryTimer152 = window.setTimeout(function () {
          tickerRetryTimer152 = 0;
          if (currentView === 'stats') setupTickerWindow152();
        }, 90);
      }
      return;
    }
    tickerRetryCount152 = 0;
    el.style.maxHeight = Math.round(rowHeight * 3 + 2) + 'px';
    el.style.overflow = 'hidden';
    rows.slice(0, 3).forEach(function (row) {
      var clone = row.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('data-v152-clone', '1');
      track.appendChild(clone);
    });
    var originalCount = rows.length;
    var loopHeight = rowHeight * originalCount;
    var speed = 16;
    track.style.transform = 'translate3d(0,0,0)';
    var state = {
      el: el,
      track: track,
      rowHeight: rowHeight,
      offset: 0,
      paused: false,
      originalCount: originalCount,
      loopHeight: loopHeight,
      speed: speed,
      raf: 0,
      interval: 0,
      last: Date.now(),
      startedAt: Date.now()
    };
    ticker152 = state;
    function step() {
      if (ticker152 !== state) return;
      var now = Date.now();
      var dt = (now - state.last) / 1000;
      state.last = now;
      if (document.hidden) return;
      dt = Math.min(0.25, Math.max(0, dt));
      if (state.paused) return;
      state.offset += state.speed * dt;
      if (state.offset >= state.loopHeight) state.offset = state.offset % state.loopHeight;
      state.track.style.transform = 'translate3d(0,' + (-state.offset).toFixed(2) + 'px,0)';
    }
    state.step = step;
    function frame() {
      if (ticker152 !== state) return;
      step();
      state.raf = window.requestAnimationFrame(frame);
    }
    state.raf = window.requestAnimationFrame(frame);
    el.onmouseenter = function () { if (ticker152 === state) state.paused = true; };
    el.onmouseleave = function () { if (ticker152 === state) state.paused = false; };
    /* 触屏不暂停：手指滑过页面时仍保持自动滚动 */
    el.onpointerdown = null;
    el.onpointerup = null;
    el.onpointercancel = null;
  }
  setupTickerWindow = function () {
    tickerRetryCount152 = 0;
    setupTickerWindow152();
  };
  function restartTicker152(delay) {
    if (tickerRestartTimer152) window.clearTimeout(tickerRestartTimer152);
    tickerRestartTimer152 = window.setTimeout(function () {
      tickerRestartTimer152 = 0;
      if (currentView === 'stats') setupTickerWindow152();
    }, typeof delay === 'number' ? delay : 40);
  }
  var __origRenderStats152 = renderStats;
  renderStats = function () {
    var ret = __origRenderStats152.apply(this, arguments);
    try {
      if (currentView === 'stats') {
        window.requestAnimationFrame(function () {
          if (currentView === 'stats') restartTicker152(30);
        });
      }
    } catch (e) {}
    return ret;
  };

  /* ======================================================================
     7. 导航视图切换：重置我的信息、到期清单、滚动重启与导航形状
     ====================================================================== */
  __v154BeforeView(function (view, options) {
    var opts = options;
    try {
      if (view === 'profile' && currentView === 'profile' && myInfoOpen152) {
        myInfoOpen152 = false;
        opts = Object.assign({}, options || {}, { force: true });
      }
      if (view !== 'profile') myInfoOpen152 = false;
    } catch (e) {}
    return opts;
  });
  window.addEventListener('yb-memo-changed-154', function () { try { if (currentView === 'settings') applyLiveStatus152(); } catch (e) {} });
  __v154AfterView(function (prevView, view) {
    try {
      if (currentView === 'review') applyDueLimit152();
      if (view === 'settings' || currentView === 'settings') applyLiveStatus152();
      if (window.__v154SyncLive154) window.__v154SyncLive154();
      if (view === 'profile' || currentView === 'profile') {
        if (myInfoOpen152) renderMyInfo152();
        else patchProfileSummary152();
      }
    } catch (e) {}
  });

  /* ======================================================================
     8. 编辑器 / 侧栏包装
     ====================================================================== */
  var __origRenderSidebar152 = renderSidebar;
  renderSidebar = function () {
    var ret = __origRenderSidebar152.apply(this, arguments);
    try { decorateUnitList152(); } catch (e) {}
    return ret;
  };
  var __origRenderEditor152 = renderEditor;
  renderEditor = function () {
    var ret = __origRenderEditor152.apply(this, arguments);
    try { ensureEditorIconBtn152(); syncEditorIconBtn152(); } catch (e) {}
    return ret;
  };
  if (typeof renderFolderSelect === 'function') {
    var __origRenderFolderSelect152 = renderFolderSelect;
    renderFolderSelect = function () {
      var ret = __origRenderFolderSelect152.apply(this, arguments);
      try { syncEditorIconBtn152(); } catch (e) {}
      return ret;
    };
  }
  /* 归纳夹切换（#folderSelect change）会调用 renderFolderSelect + renderSidebar，这里再兜底同步颜色 */
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'folderSelect') {
      window.setTimeout(function () { try { syncEditorIconBtn152(); } catch (err) {} }, 0);
    }
  }, true);

  var unitRefreshTimer152 = 0;
  var __origNotifyEditorChange152 = notifyEditorChange;
  notifyEditorChange = function () {
    var ret = __origNotifyEditorChange152.apply(this, arguments);
    try {
      if (unitRefreshTimer152) window.clearTimeout(unitRefreshTimer152);
      unitRefreshTimer152 = window.setTimeout(function () {
        unitRefreshTimer152 = 0;
        try { decorateUnitList152(); } catch (e) {}
      }, 160);
    } catch (e) {}
    return ret;
  };

  /* ======================================================================
     9. 初始化与全局按键
     ====================================================================== */
  function boot152() {
    try { bindProfileInfo152(); } catch (e) {}
    try { ensureEditorIconBtn152(); } catch (e) {}
    try { decorateUnitList152(); } catch (e) {}
    try { applyLiveStatus152(); } catch (e) {}
    try { applyDueLimit152(); } catch (e) {}
    window.setTimeout(function () {
      try { ensureEditorIconBtn152(); syncEditorIconBtn152(); } catch (e) {}
      try { decorateUnitList152(); } catch (e) {}
      try { if (currentView === 'stats') restartTicker152(80); } catch (e) {}
    }, 260);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot152);
  else window.setTimeout(boot152, 0);

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var mask = $('#v152IconSheet');
    if (mask && !mask.hidden) { closeIconSheet152(); return; }
    var due = $('#v152DueModalRoot');
    if (due && !due.hidden) closeDueModal152();
  });

  /* ======================================================================
     10. 调试 / 自动化出口
     ====================================================================== */
  window.__ybV152 = {
    version: V152,
    iconKeys: ICON_KEYS.slice(),
    iconLabel: function (key) { var d = ICON_DEFS[normalizeIconKey152(key)]; return d ? d.label : ''; },
    iconSvg: iconSvg152,
    normalizeUnit: normalizeUnit,
    setUnitIcon: function (unitId, key) { return setUnitIcon152(unitId, key, false); },
    getUnitIcon: function (unitId) { var u = getUnit(unitId); return u ? normalizeIconKey152(u.icon) : ''; },
    openIconSheet: openIconSheet152,
    closeIconSheet: closeIconSheet152,
    decorateUnits: decorateUnitList152,
    isUnitEmpty: unitIsEmpty152,
    pendingTodos: pendingTodoItems152,
    liveStatusText: function () { return ($('#v151LiveStatus') || {}).textContent || ''; },
    refreshLiveCard: applyLiveStatus152,
    due: { apply: applyDueLimit152, open: openDueModal152, close: closeDueModal152, allHtml: function () { return dueRowsHtml152.slice(); } },
    myInfo: { open: openMyInfo152, close: closeMyInfo152, isOpen: function () { return myInfoOpen152; }, profile: getMyProfile152, save: saveMyProfile152 },
    levelParts: levelParts152,
    levelIcons: levelIconsHtml152,
    ticker: {
      restart: function () { restartTicker152(0); },
      stop: stopV152Ticker,
      state: function () { return ticker152 ? { offset: ticker152.offset, loopHeight: ticker152.loopHeight, rowHeight: ticker152.rowHeight, originalCount: ticker152.originalCount, paused: ticker152.paused, hasRaf: !!ticker152.raf, hasInterval: !!ticker152.interval } : null; }
    }
  };
})();
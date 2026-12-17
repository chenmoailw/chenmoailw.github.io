/* ============================================================
   医背 1.40 · 移动端 PWA 行为补丁（不修改原脚本规则；1.37/1.38/1.39/1.40 的新能力由
   build/transform.js 在移动端构建产物里注入的 window.__yb137 / __yb138 / __yb139 钩子配合完成）
   1.34：fitReviewCard 让抽背正文卡内滚动、操作条常驻；切题归零
   1.35：知识库「文件管理器」式逐层浏览（进应用落在全部归纳夹，点夹只下钻、点知识点才进编辑）
   1.36：左下角悬浮加号；点行内删除不再误进编辑页；主题按会员等级解锁；会员卡分级；注册昵称
   1.37：
   - 禁止放大：手势 / 多指 / 双击 / Ctrl 滚轮与快捷键全部拦截，界面不提供任何放大入口
   - 搜索扩大到全部知识点标题 + 全部归纳夹（由 __yb137 所在源码改写承担）
   - 新建知识点未编辑（为空）不生成：离开编辑页 / 切页 / 启动时清理空草稿，不进回收站
   - 取消知识库内的返回按钮；改为点底部导航「知识库」键返回（仅子归纳夹内与编辑页时，该键图标换成返回箭头）
   - 子归纳夹行右侧「打开 →」改为「删除」（两击确认；夹内有内容则提示先清空；删除不进回收站）
   - 多选新增「转移」：底部弹层选择任意父级 / 子级归纳夹或最外层
   - 当前归纳夹信息增强（样式）；悬浮加号右移放大、加号颜色跟随主题色
   - 游客只能使用免费功能：订阅会员须先登录；退出登录后主题同步切回免费苔绿
   1.38：
   - 底部导航向下微调增高，切换胶囊过渡更顺、导航键按下即时缩放反馈
   - 支持从屏幕左缘向右滑返回（编辑页 / 子归纳夹 / 设置子页；基础页不触发）
   - 知识库可返回时，导航键文字由「知识库」改为「返回」，离开知识库恢复
   - 抽背首页（抽背列表）卡片与强调色跟随当前主题
   - 展示型文本禁止长按选取；仅输入框 / 文本域 / 可编辑区可选中
   - 导入备份改为「合并」：保留现有内容，只追加本机没有的知识点/归纳夹（由 __yb138 钩子承担）
   1.39：
   - 编辑键盘态锁定整页与安全高度，编辑区内部滚动、光标自动保持在键盘上方，手动滑动编辑区自动收键盘
   - 挖空/翻面按字数占位显示（挖空主题色下划线、翻面虚线框；多行翻面块后在下方放光标）
   - 编辑态每行显示回车符引导；新建归纳夹按钮加强并贴近标题；主 tab 滚动位置记忆
   - PRO+ 会员卡与抽背首页主题卡呼吸效果；状态栏提醒横幅与原生通知桥；导航灯效对称呼吸
   1.40：
   - 键盘态编辑内容底部对齐贴近键盘，光标不再跳到编辑区顶部；取消滑动编辑框收键盘
   - 主 tab 切换改为瞬时回切并同步恢复原滚动位置；呼吸效果改为颜色/柔光呼吸，无大小变化
   ============================================================ */
(function () {
  'use strict';
  var mq = window.matchMedia('(max-width: 820px)');
  var docEl = document.documentElement;
  var workspace = document.getElementById('editorWorkspace');
  var editorPanel = document.querySelector('.editor-panel');
  var libraryPanel = document.querySelector('.library-panel');
  var viewLibrary = document.getElementById('view-library');
  var reviewStage = document.getElementById('reviewStage');
  var wasOpen = false;
  var lastQKey = '';
  var rafId = 0;
  var suppressEditor = true;   /* 默认处于「浏览归纳夹」态，只有点知识点才进编辑 */

  var ACCOUNT_KEY = 'yibei_v131_users';
  var SESSION_KEY = 'yibei_v131_session';
  var MEMBERSHIP_KEY = 'yibei_v132_memberships';
  var THEME_KEY = 'yibei_v133_theme';

  /* 主题 → 需要的最低会员等级（与需求一致） */
  var THEME_TIER = { green: 'free', blue: 'go', yellow: 'plus', purple: 'pro', red: 'max', gold: 'ultra', rainbow: 'ultra' };
  var THEME_TITLES = { green: '苔绿', blue: '深海蓝', yellow: '杏黄', purple: '暮紫', red: '砖红', gold: '香槟金', rainbow: '七彩' };
  var TIER_ORDER = { free: 0, go: 1, plus: 2, pro: 3, max: 4, ultra: 5 };
  var TIER_LABEL = { free: '免费版', go: 'GO', plus: 'PLUS', pro: 'PRO', max: 'MAX', ultra: 'ULTRA' };
  var TIER_THEME_LINE = {
    free: '主题：苔绿',
    go: '主题：+ 深海蓝',
    plus: '主题：+ 杏黄',
    pro: '主题：+ 暮紫',
    max: '主题：+ 砖红',
    ultra: '主题：+ 香槟金 · 七彩'
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function readJSON(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || 'null');
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toast(message, type, duration) {
    var stack = document.getElementById('toastStack');
    if (!stack) return;
    $$('.toast', stack).forEach(function (old) { old.remove(); });
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    var icon = type === 'error' ? 'i-x' : type === 'success' ? 'i-check' : 'i-info';
    el.innerHTML = '<svg class="icon icon-sm"><use href="#' + icon + '"></use></svg><span></span>';
    el.querySelector('span').textContent = message;
    stack.appendChild(el);
    window.setTimeout(function () {
      el.classList.add('fadeout');
      window.setTimeout(function () { el.remove(); }, 260);
    }, duration || 2400);
  }

  function tbHeight() {
    var tb = document.querySelector('.topbar');
    var h = tb ? Math.round(tb.getBoundingClientRect().height) : 0;
    docEl.style.setProperty('--m-tb', h + 'px');
    return h;
  }

  function isEditorOpen() {
    return !!(workspace && !workspace.hidden);
  }

  function isMultiSelect() {
    var bar = document.getElementById('bulkBar');
    return !!(bar && !bar.hidden);
  }

  function inLibraryView() {
    return !!(viewLibrary && !viewLibrary.hidden);
  }

  /* 当前所在归纳夹（从面包屑的 active 项读；根层/全部归纳夹返回 null） */
  function activeFolderId() {
    var c = document.querySelector('#folderCrumbs .folder-crumb.active');
    if (!c) return null;
    var v = c.getAttribute('data-folder-nav') || '';
    return v || null;
  }

  /* ---------- 1.37 禁止放大 ---------- */
  function lockZoom() {
    var block = function (e) { if (e.cancelable !== false) e.preventDefault(); };
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (name) {
      document.addEventListener(name, block, { capture: true, passive: false });
    });
    var multi = function (e) {
      if (e.touches && e.touches.length > 1 && e.cancelable) e.preventDefault();
    };
    document.addEventListener('touchstart', multi, { capture: true, passive: false });
    document.addEventListener('touchmove', multi, { capture: true, passive: false });
    document.addEventListener('dblclick', block, { capture: true, passive: false });
    window.addEventListener('wheel', function (e) {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    }, { capture: true, passive: false });
    document.addEventListener('keydown', function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      var k = e.key;
      if (k === '+' || k === '=' || k === '-' || k === '_' || k === '0') e.preventDefault();
    }, true);
  }

  /* ---------- 1.37 悬浮加号（返回键改到导航栏，见 updateFloating） ---------- */
  function makeFloating() {
    if (!viewLibrary || document.getElementById('mFloatAdd')) return;
    var add = document.createElement('button');
    add.id = 'mFloatAdd';
    add.type = 'button';
    add.setAttribute('aria-label', '在当前归纳夹新建知识点');
    add.innerHTML = '<svg class="icon"><use href="#i-plus"></use></svg>';
    add.addEventListener('click', function () {
      /* 复用原来的「新建知识点」按钮：在当前归纳夹 createUnit() 并进入编辑 */
      var btn = document.getElementById('newUnitBtn');
      if (btn) btn.click();
    });
    document.body.appendChild(add);
  }

  /* 导航栏「知识库」键：在知识库的子归纳夹内或知识点编辑页时，图标换为返回箭头、文字换为「返回」；
     其余情况（含已切到知识库以外的页面）恢复「知识库」文字与书本图标 */
  function updateFloating() {
    var lib = inLibraryView();
    var editing = document.body.classList.contains('m-focus-editor');
    var folder = activeFolderId();
    var canBack = mq.matches && lib && (editing || !!folder);
    document.body.classList.toggle('m-nav-back', canBack);
    var navBtn = document.querySelector('.nav-btn[data-view="library"]');
    if (navBtn) {
      var use = navBtn.querySelector('.nav-icon-wrap > .icon use') || navBtn.querySelector('use');
      if (use) {
        var want = canBack ? '#i-arrow-left' : '#i-book';
        if ((use.getAttribute('href') || '') !== want) use.setAttribute('href', want);
      }
      var label = navBtn.querySelector('.nav-label');
      if (label) {
        var wantText = canBack ? '返回' : '知识库';
        if (label.textContent !== wantText) label.textContent = wantText;
      }
      var wantAria = canBack ? '返回上一级' : '知识库';
      if ((navBtn.getAttribute('aria-label') || '') !== wantAria) navBtn.setAttribute('aria-label', wantAria);
    }
    var showAdd = mq.matches && lib && !editing && !!folder && !isMultiSelect();
    document.body.classList.toggle('m-has-add', showAdd);
  }

  function sync() {
    var open = mq.matches && isEditorOpen() && !suppressEditor;
    document.body.classList.toggle('m-editor-open', open);
    document.body.classList.toggle('m-focus-editor', open);
    if (open && !wasOpen && editorPanel) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      var ae = document.activeElement;
      if (ae && ae !== document.body && typeof ae.blur === 'function') ae.blur();
    }
    wasOpen = open;
    updateFloating();
    scheduleFit();
  }

  /* 编辑页 → 当前归纳夹列表：若草稿仍为空，顺手清掉（不生成、不进回收站） */
  function leaveEditorToList() {
    var hook = window.__yb137;
    if (hook && hook.commit) {
      try { hook.commit(); } catch (e) { /* ignore */ }
    }
    if (hook && hook.purgeDraft) {
      try { hook.purgeDraft(null); } catch (e) { /* ignore */ }
    }
    suppressEditor = true;
    sync();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* 当前在知识库内能否向上返回一级（编辑页 或 位于某个归纳夹内） */
  function canGoBackInLibrary() {
    if (!mq.matches || !inLibraryView()) return false;
    return document.body.classList.contains('m-focus-editor') || !!activeFolderId();
  }

  /* 知识库返回上一级：编辑页回列表，子归纳夹回父级（多选态先退出多选） */
  function goBackInLibrary() {
    if (!canGoBackInLibrary()) return false;
    var editingNow = document.body.classList.contains('m-focus-editor');
    if (editingNow) {
      leaveEditorToList();
      return true;
    }
    if (isMultiSelect()) {
      var cancel = document.querySelector('#bulkBar [data-bulk="cancel"]');
      if (cancel) cancel.click();
    }
    var backBtn = document.querySelector('#folderBackSlot [data-folder-back]');
    if (backBtn) backBtn.click();
    suppressEditor = true;
    window.setTimeout(sync, 0);
    return true;
  }

  /* 设置子页返回「我的」 */
  function canGoBackFromSettings() {
    var s = document.getElementById('view-settings');
    return !!(mq.matches && s && !s.hidden);
  }
  function goBackFromSettings() {
    if (!canGoBackFromSettings()) return false;
    var back = document.querySelector('#view-settings [data-settings-back]');
    if (back) { back.click(); return true; }
    var nav = document.querySelector('.nav-btn[data-view="profile"]');
    if (nav) { nav.click(); return true; }
    return false;
  }

  /* ---------- 1.38 左缘右滑返回（类 iOS 边缘返回手势） ---------- */
  var edgeSwipe = null;
  var EDGE_START_PX = 26;
  var EDGE_TRIGGER_PX = 58;

  function edgeBackAvailable() {
    return mq.matches && (canGoBackInLibrary() || canGoBackFromSettings());
  }

  function setupEdgeBack() {
    document.addEventListener('touchstart', function (e) {
      if (!mq.matches || !e.touches || e.touches.length !== 1) { edgeSwipe = null; return; }
      var t = e.touches[0];
      if (t.clientX > EDGE_START_PX) { edgeSwipe = null; return; }
      if (e.target && e.target.closest && e.target.closest('.bar-chart')) { edgeSwipe = null; return; }
      edgeSwipe = { x: t.clientX, y: t.clientY, t: Date.now(), active: edgeBackAvailable() };
    }, { capture: true, passive: true });

    document.addEventListener('touchmove', function (e) {
      if (!edgeSwipe || !edgeSwipe.active || !e.touches || e.touches.length !== 1) return;
      var t = e.touches[0];
      var dx = t.clientX - edgeSwipe.x;
      var dy = t.clientY - edgeSwipe.y;
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 14) { edgeSwipe = null; stopEdgeVisual(); return; }
      if (dx > 18 && dx > Math.abs(dy) * 1.2) {
        document.body.classList.add('m-edge-backing');
        document.body.classList.remove('m-edge-snap');
      }
    }, { capture: true, passive: true });

    function finish(e) {
      if (!edgeSwipe) return;
      var sw = edgeSwipe;
      edgeSwipe = null;
      var t = (e.changedTouches && e.changedTouches[0]) || null;
      if (!t) { stopEdgeVisual(); return; }
      var dx = t.clientX - sw.x;
      var dy = t.clientY - sw.y;
      var dt = Date.now() - sw.t;
      stopEdgeVisual();
      if (sw.active && dx >= EDGE_TRIGGER_PX && Math.abs(dy) <= 56 && dx > Math.abs(dy) * 1.4 && dt <= 800) {
        if (canGoBackInLibrary()) goBackInLibrary();
        else if (canGoBackFromSettings()) goBackFromSettings();
      }
    }
    document.addEventListener('touchend', finish, { capture: true, passive: true });
    document.addEventListener('touchcancel', function () { edgeSwipe = null; stopEdgeVisual(); }, { capture: true, passive: true });
  }

  function stopEdgeVisual() {
    if (document.body.classList.contains('m-edge-backing')) {
      document.body.classList.remove('m-edge-backing');
      document.body.classList.add('m-edge-snap');
      window.setTimeout(function () { document.body.classList.remove('m-edge-snap'); }, 230);
    }
  }

  /* ---------- 1.38 备份合并导入：接管 #importFile，保留现有内容只追加新内容 ---------- */
  function setupMergeImport() {
    document.addEventListener('change', function (e) {
      var input = e.target;
      if (!input || input.id !== 'importFile' || !mq.matches) return;
      var file = input.files && input.files[0];
      if (!file) return;
      var hook = window.__yb138;
      if (!hook || typeof hook.importBackupMerge !== 'function') return;
      e.stopImmediatePropagation();
      if (e.stopPropagation) e.stopPropagation();
      window.__yb138AfterImport = function () {
        suppressEditor = true;
        var root = document.querySelector('#folderCrumbs [data-folder-nav=""]');
        if (root) root.click();
        sync();
        window.scrollTo({ top: 0, behavior: 'auto' });
      };
      try {
        var p = hook.importBackupMerge(file);
        if (p && p.then) {
          p.then(function () { try { input.value = ''; } catch (err) {} },
                 function () { try { input.value = ''; } catch (err) {} });
        } else {
          input.value = '';
        }
      } catch (err) {
        try { input.value = ''; } catch (err2) {}
        toast('导入了无法读取的备份文件', 'error', 2600);
      }
    }, true);
  }

  /* ---------- 1.38 禁止展示型文本长按选取（输入控件/编辑区除外） ---------- */
  function lockTextSelection() {
    document.addEventListener('selectstart', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('input,textarea,select,[contenteditable="true"],.editor-content')) return;
      e.preventDefault();
    }, true);
    document.addEventListener('contextmenu', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('input,textarea,select,[contenteditable="true"],.editor-content')) return;
      if (mq.matches) e.preventDefault();
    }, true);
  }

  /* ---------- 1.38 导航键即时按压反馈 ---------- */
  function setupNavFeedback() {
    function press(e) {
      if (!mq.matches) return;
      var btn = e.target && e.target.closest ? e.target.closest('.nav-btn') : null;
      if (!btn) return;
      btn.classList.add('m-nav-press');
      btn.classList.add('m-nav-tap');
      window.setTimeout(function () { btn.classList.remove('m-nav-tap'); }, 130);
    }
    function release(e) {
      var btn = e.target && e.target.closest ? e.target.closest('.nav-btn') : null;
      $$('.nav-btn.m-nav-press').forEach(function (b) {
        if (!btn || b === btn) b.classList.remove('m-nav-press');
      });
      if (btn) window.setTimeout(function () { btn.classList.remove('m-nav-press'); }, 90);
    }
    document.addEventListener('pointerdown', press, { capture: true, passive: true });
    document.addEventListener('pointerup', release, { capture: true, passive: true });
    document.addEventListener('pointercancel', release, { capture: true, passive: true });
    document.addEventListener('touchstart', press, { capture: true, passive: true });
    document.addEventListener('touchend', release, { capture: true, passive: true });
    document.addEventListener('touchcancel', release, { capture: true, passive: true });
  }

  /* ---------- 会员 / 主题等级 ---------- */
  function ownerKey() {
    var session = readJSON(SESSION_KEY, null);
    return (session && session.userId) || 'guest';
  }

  /* 游客（未登录）一律按免费版处理：只能使用免费功能（苔绿主题） */
  function currentTier() {
    if (!currentUser()) return 'free';
    var store = readJSON(MEMBERSHIP_KEY, {});
    var rec = store && store[ownerKey()];
    var tier = rec && rec.tier;
    return Object.prototype.hasOwnProperty.call(TIER_ORDER, tier) ? tier : 'free';
  }

  function themeAllowed(id) {
    var need = THEME_TIER[id] || 'free';
    return TIER_ORDER[need] <= TIER_ORDER[currentTier()];
  }

  function clearGuestMembership() {
    var store = readJSON(MEMBERSHIP_KEY, null);
    if (store && typeof store === 'object' && Object.prototype.hasOwnProperty.call(store, 'guest')) {
      delete store.guest;
      writeJSON(MEMBERSHIP_KEY, store);
    }
  }

  var lastReverted = '';

  function enforceTheme() {
    if (!mq.matches) return;
    var saved = '';
    try { saved = localStorage.getItem(THEME_KEY) || ''; } catch (e) { /* ignore */ }
    if (!saved || saved === 'green') { lastReverted = ''; return; }
    if (themeAllowed(saved)) { lastReverted = ''; return; }
    try { localStorage.setItem(THEME_KEY, 'green'); } catch (e) { /* ignore */ }
    document.body.dataset.theme = 'green';
    if (lastReverted !== saved) {
      lastReverted = saved;
      if (!currentUser()) toast('已回到游客模式，主题同步切回免费版「苔绿」', 'info', 2800);
      else toast('「' + (THEME_TITLES[saved] || saved) + '」主题需 ' + TIER_LABEL[THEME_TIER[saved] || 'free'] + ' 及以上会员，已切回苔绿', 'info', 2800);
      applyProfilePatch();
      decorateThemeGrid();
    }
  }

  function decorateThemeGrid() {
    var grid = document.getElementById('themeGrid');
    if (!grid) return;
    var tier = currentTier();
    $$('[data-theme-id]', grid).forEach(function (btn) {
      var id = btn.getAttribute('data-theme-id');
      var need = THEME_TIER[id] || 'free';
      var locked = TIER_ORDER[need] > TIER_ORDER[tier];
      btn.classList.toggle('m-locked', locked);
      btn.classList.toggle('m-unlocked', !locked && need !== 'free');
      var tag = btn.querySelector('.m-theme-lock');
      if (locked) {
        if (!tag) {
          tag = document.createElement('span');
          tag.className = 'm-theme-lock';
          btn.appendChild(tag);
        }
        var label = '需 ' + TIER_LABEL[need];
        if (tag.textContent !== label) tag.textContent = label;
      } else if (tag) {
        tag.remove();
      }
    });
    var note = document.getElementById('mThemePlan');
    if (!note) {
      var host = document.querySelector('#themeModalRoot .theme-head > div');
      if (host) {
        note = document.createElement('p');
        note.id = 'mThemePlan';
        note.className = 'm-theme-plan';
        host.appendChild(note);
      }
    }
    if (note) {
      var text;
      if (!currentUser()) {
        text = '游客模式：仅开放免费版（苔绿主题）。登录 / 注册后可选择订阅会员，解锁更多主题。';
      } else {
        var unlocked = Object.keys(THEME_TIER).filter(function (id) { return TIER_ORDER[THEME_TIER[id]] <= TIER_ORDER[tier]; }).length;
        text = '当前会员 ' + TIER_LABEL[tier] + ' · 已解锁 ' + unlocked + ' / 7 套主题；升级会员可解锁更多配色。';
      }
      if (note.textContent !== text) note.textContent = text;
    }
  }

  /* 订阅弹窗：在每档权益末尾补一行「主题」，让会员等级与主题权限对得上 */
  function decoratePlanCards() {
    var grid = document.getElementById('planGrid');
    if (!grid) return;
    $$('.plan-card[data-plan-id]', grid).forEach(function (card) {
      if (card.querySelector('.m-plan-theme-li')) return;
      var tier = card.getAttribute('data-plan-id');
      var ul = card.querySelector('.plan-feats');
      if (!ul || !TIER_THEME_LINE[tier]) return;
      var li = document.createElement('li');
      li.className = 'm-plan-theme-li';
      li.innerHTML = '<svg class="icon"><use href="#i-theme"></use></svg><span></span>';
      li.querySelector('span').textContent = TIER_THEME_LINE[tier];
      ul.appendChild(li);
    });
  }

  /* ---------- 昵称 ---------- */
  var pendingNick = '';
  var pendingNickBefore = null;
  var nickTimer = 0;

  function injectNickField() {
    var form = document.getElementById('registerForm');
    if (!form || document.getElementById('registerNickname')) return;
    var label = document.createElement('label');
    label.className = 'auth-field m-nick-field';
    label.innerHTML = '<span>昵称（显示在「我的」名片）</span>' +
      '<span class="auth-input-wrap"><svg class="icon"><use href="#i-user"></use></svg>' +
      '<input id="registerNickname" maxlength="16" autocomplete="nickname" placeholder="1–16 个字符，例如：小医"></span>';
    var grid = form.querySelector('.auth-password-grid');
    if (grid) form.insertBefore(label, grid);
    else form.appendChild(label);
  }

  function currentUser() {
    var session = readJSON(SESSION_KEY, null);
    var users = readJSON(ACCOUNT_KEY, []);
    if (!session || !session.userId || !Array.isArray(users)) return null;
    for (var i = 0; i < users.length; i += 1) {
      if (users[i] && users[i].id === session.userId) return users[i];
    }
    return null;
  }

  function applyProfilePatch() {
    var stage = document.getElementById('profileStage');
    if (!stage) return;
    var user = currentUser();
    if (user) {
      var nick = String(user.nickname || user.username || '').trim();
      if (nick) {
        var nameEl = stage.querySelector('.profile-name');
        if (nameEl) {
          var first = nameEl.firstChild;
          if (first && first.nodeType === 3) {
            if (first.nodeValue !== nick) first.nodeValue = nick;
          } else {
            nameEl.insertBefore(document.createTextNode(nick), first || null);
          }
        }
        var avatar = stage.querySelector('.profile-avatar');
        if (avatar) {
          var ch = Array.from(nick)[0] || '';
          var up = ch.toUpperCase();
          if (avatar.textContent !== up) avatar.textContent = up;
        }
      }
    }
    $$('.profile-menu-value', stage).forEach(function (el) {
      if (/V\s*1\.(33|36|37|38)/.test(el.textContent)) el.textContent = el.textContent.replace(/V\s*1\.(33|36|37|38)/, 'V 1.39');
    });
    var themeRow = stage.querySelector('[data-profile-action="theme"] .profile-menu-value');
    if (themeRow) {
      var saved = '';
      try { saved = localStorage.getItem(THEME_KEY) || ''; } catch (e) { /* ignore */ }
      if (THEME_TITLES[saved]) {
        var label = THEME_TITLES[saved] + '主题';
        if (themeRow.textContent !== label) themeRow.textContent = label;
      }
    }
    /* 游客：订阅会员行标注「需登录」 */
    var memberRow = stage.querySelector('[data-profile-action="membership"]');
    if (memberRow) {
      memberRow.classList.toggle('m-guest-locked', !user);
      var mval = memberRow.querySelector('.profile-menu-value');
      if (mval && !user && mval.textContent !== '需登录') mval.textContent = '需登录';
    }
    /* 登录 / 退出登录后即时同步主题权限（退出 → 游客 → 切回苔绿） */
    enforceTheme();
    applyBreathFx();
  }

  function watchNick() {
    window.clearInterval(nickTimer);
    var started = Date.now();
    nickTimer = window.setInterval(function () {
      var users = readJSON(ACCOUNT_KEY, []);
      var session = readJSON(SESSION_KEY, null);
      var uid = session && session.userId;
      if (Array.isArray(users) && uid && pendingNickBefore && !pendingNickBefore[uid]) {
        for (var i = 0; i < users.length; i += 1) {
          var u = users[i];
          if (u && u.id === uid) {
            if (!u.nickname) {
              u.nickname = pendingNick;
              writeJSON(ACCOUNT_KEY, users);
              pendingNick = '';
              pendingNickBefore = null;
              window.clearInterval(nickTimer);
              applyProfilePatch();
              return;
            }
            pendingNick = '';
            pendingNickBefore = null;
            window.clearInterval(nickTimer);
            return;
          }
        }
      }
      if (Date.now() - started > 8000) {
        pendingNick = '';
        pendingNickBefore = null;
        window.clearInterval(nickTimer);
      }
    }, 120);
  }

  /* ---------- 1.37 多选「转移」 ---------- */
  function injectBulkMove() {
    var bar = document.getElementById('bulkBar');
    if (!bar || document.getElementById('mBulkMoveBtn')) return;
    var btn = document.createElement('button');
    btn.id = 'mBulkMoveBtn';
    btn.className = 'bulk-btn m-bulk-move';
    btn.type = 'button';
    btn.textContent = '转移';
    btn.disabled = true;
    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      openMoveSheet();
    });
    var delBtn = bar.querySelector('#bulkDeleteBtn');
    if (delBtn && delBtn.parentNode === bar) bar.insertBefore(btn, delBtn);
    else bar.appendChild(btn);
    var cnt = bar.querySelector('#bulkCount');
    function refresh() {
      var n = parseInt((cnt && cnt.textContent) || '0', 10) || 0;
      btn.disabled = n <= 0;
    }
    if (cnt) new MutationObserver(refresh).observe(cnt, { childList: true, characterData: true, subtree: true });
    refresh();
  }

  function closeMoveSheet() {
    var root = document.getElementById('mMoveSheet');
    if (root) root.remove();
  }

  function openMoveSheet() {
    var hook = window.__yb137;
    if (!hook) { toast('当前版本暂不支持转移', 'error', 2200); return; }
    var sel = hook.selection();
    if (!sel.units.length && !sel.folders.length) { toast('请先勾选要转移的知识点或归纳夹', 'info', 2200); return; }
    var folders = hook.folders();
    var kids = {};
    folders.forEach(function (f) {
      var k = f.parentId || '__root__';
      if (!kids[k]) kids[k] = [];
      kids[k].push(f);
    });
    /* 被勾选的归纳夹自身及其全部后代都不能作为目标（会成环） */
    var blocked = {};
    var seen = {};
    sel.folders.forEach(function (fid) { blocked[fid] = 'self'; });
    var walkMark = function (pid) {
      if (seen[pid]) return;
      seen[pid] = true;
      (kids[pid] || []).forEach(function (f) {
        if (!blocked[f.id]) blocked[f.id] = 'desc';
        walkMark(f.id);
      });
    };
    sel.folders.forEach(function (fid) { walkMark(fid); });
    var parts = [];
    parts.push('<button class="m-move-opt m-move-root" type="button" data-move-target="">' +
      '<span class="m-move-ic"><svg class="icon"><use href="#i-layers"></use></svg></span>' +
      '<span class="m-move-name">最外层（全部归纳夹）</span>' +
      (sel.units.length && !sel.folders.length ? '<span class="m-move-tag">未归类</span>' : '') +
      '</button>');
    (function walk(pid, depth) {
      (kids[pid] || []).forEach(function (f) {
        var self = sel.folders.indexOf(f.id) >= 0;
        var dis = !!blocked[f.id];
        parts.push('<button class="m-move-opt' + (dis ? ' m-move-disabled' : '') + '" type="button" data-move-target="' + escHtml(f.id) + '" style="--m-depth:' + depth + '"' + (dis ? ' disabled' : '') + '>' +
          '<span class="m-move-ic"><svg class="icon"><use href="#i-folder"></use></svg></span>' +
          '<span class="m-move-name">' + escHtml(f.name) + '</span>' +
          (self ? '<span class="m-move-tag">自身 · 不可选</span>' : (dis ? '<span class="m-move-tag">其子级 · 不可选</span>' : '')) +
          '</button>');
        walk(f.id, depth + 1);
      });
    })('__root__', 0);
    var subBits = [];
    if (sel.units.length) subBits.push(sel.units.length + ' 个知识点');
    if (sel.folders.length) subBits.push(sel.folders.length + ' 个归纳夹');
    var root = document.getElementById('mMoveSheet');
    if (root) root.remove();
    root = document.createElement('div');
    root.id = 'mMoveSheet';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', '转移到归纳夹');
    root.innerHTML = '<div class="m-sheet-mask" data-move-close></div>' +
      '<div class="m-sheet">' +
        '<div class="m-sheet-head">' +
          '<div><p class="m-sheet-kicker">MOVE TO FOLDER</p><h3>转移到归纳夹</h3>' +
          '<p class="m-sheet-sub">已选 ' + subBits.join(' · ') + '，选一个上级或下级的归纳夹</p></div>' +
          '<button class="m-sheet-x" type="button" data-move-close aria-label="关闭"><svg class="icon"><use href="#i-x"></use></svg></button>' +
        '</div>' +
        '<div class="m-sheet-list" id="mMoveList">' + parts.join('') + '</div>' +
      '</div>';
    document.body.appendChild(root);
    root.addEventListener('click', function (event) {
      if (event.target.closest('[data-move-close]')) { closeMoveSheet(); return; }
      var opt = event.target.closest('.m-move-opt');
      if (!opt || opt.disabled) return;
      event.preventDefault();
      var target = opt.getAttribute('data-move-target') || null;
      var res = hook.moveSelection(target);
      if (res && res.ok) {
        closeMoveSheet();
        toast('已转移 ' + res.moved + ' 项到「' + (res.targetName || '最外层') + '」', 'success', 2400);
      } else {
        toast((res && res.error) || '转移失败，请重试', 'info', 2400);
      }
    });
  }

  /* ---------- 1.39 新建归纳夹按钮：加强显示且保持在归纳夹标题旁 ---------- */
  function decorateNewFolderBtn() {
    var btn = document.getElementById('newFolderBtn');
    if (!btn) return;
    if (!btn.dataset.m139) {
      btn.dataset.m139 = '1';
      btn.innerHTML = '<svg class="icon"><use href="#i-plus"></use></svg><span>新建归纳夹</span>';
      btn.setAttribute('aria-label', '新建归纳夹');
    }
  }

  /* ---------- 1.39 PRO+ 呼吸效果：我的卡片 + 抽背首页主题卡 ---------- */
  function applyBreathFx() {
    var on = mq.matches && TIER_ORDER[currentTier()] >= TIER_ORDER.pro;
    $$('#profileStage .profile-member, #view-review .recall-hero').forEach(function (el) {
      el.classList.toggle('m-breath', on);
    });
  }

  /* ---------- 1.40 导航灯效：固定宽度=导航栏宽-6，只呼吸颜色/柔光，不做大小伸缩 ---------- */
  function updateNavGlow() {
    var nav = document.querySelector('.main-nav');
    if (!nav) return;
    var btns = $$('.nav-btn', nav);
    if (btns.length < 4) return;
    var nr = nav.getBoundingClientRect();
    if (nr.width < 10) return;
    var r1 = btns[1].getBoundingClientRect();
    var r2 = btns[2].getBoundingClientRect();
    if (!r1.width || !r2.width) return;
    var minW = Math.abs((r2.left + r2.width / 2) - (r1.left + r1.width / 2));
    var maxW = Math.max(minW, nr.width - 6);
    nav.style.setProperty('--m-glow-min', Math.round(minW) + 'px');
    nav.style.setProperty('--m-glow-max', Math.round(maxW) + 'px');
  }

  /* ---------- 1.40 编辑键盘态：整页锁定 / 编辑框内部滚动 / 底部对齐 / 光标跟随；只由系统键盘收起 ---------- */
  var kbState = { open: false, content: false, forceOpen: false, caretRaf: 0, fitRaf: 0 };

  function isKeyboardEditable(el) {
    if (!el) return false;
    if (el.id === 'editorContent' || el.id === 'titleInput' || el.id === 'clozeAnswerInput') return true;
    return !!(el.closest && el.closest('#editorWorkspace') && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable));
  }

  function fitEditorBottom() {
    var editor = document.getElementById('editorContent');
    if (!editor) return;
    if (!document.body.classList.contains('m-kb-content')) {
      editor.style.removeProperty('padding-top');
      return;
    }
    /* 先清掉旧的内边距，按真实内容高度算可用的顶部留白；短内容被推到键盘上方，长内容自然滚动 */
    /* 必须 !important：编辑区原有 padding 简写带 !important，普通 inline 覆盖不了 */
    editor.style.setProperty('padding-top', '0px', 'important');
    var cs = window.getComputedStyle(editor);
    var padBottom = parseFloat(cs.paddingBottom) || 0;
    /* scrollHeight 最小等于 clientHeight，短内容量不准；用 Range 测真实内容高度 */
    var contentH = 0;
    try {
      var range = document.createRange();
      range.selectNodeContents(editor);
      var rr = range.getBoundingClientRect();
      contentH = rr ? rr.height : 0;
    } catch (e) { contentH = 0; }
    if (!contentH) {
      var first = editor.firstElementChild, last = editor.lastElementChild;
      if (first && last) contentH = last.getBoundingClientRect().bottom - first.getBoundingClientRect().top;
    }
    var avail = editor.clientHeight - padBottom;
    var free = Math.max(0, avail - contentH - 4);
    editor.style.setProperty('padding-top', free > 0.5 ? (Math.floor(free) + 'px') : '0px', 'important');
    if (free > 0.5) editor.scrollTop = 0;
  }

  function scheduleEditorFit() {
    if (!document.body.classList.contains('m-kb-content') || kbState.fitRaf) return;
    kbState.fitRaf = window.requestAnimationFrame(function () {
      kbState.fitRaf = 0;
      fitEditorBottom();
      ensureCaretAboveKeyboard();
    });
  }

  function applyKeyboardClasses(open, content) {
    if (open === kbState.open && content === kbState.content) return;
    kbState.open = open;
    kbState.content = open && content;
    document.body.classList.toggle('m-kb-open', open);
    document.body.classList.toggle('m-kb-content', kbState.content);
    var editor = document.getElementById('editorContent');
    if (editor && !kbState.content) editor.style.removeProperty('padding-top');
    if (kbState.content) scheduleEditorFit();
  }

  function syncKeyboardViewport() {
    if (!mq.matches) { applyKeyboardClasses(false, false); return; }
    var vv = window.visualViewport;
    var vh = window.innerHeight || document.documentElement.clientHeight || 0;
    var h = vv ? Math.round(vv.height) : vh;
    var occluded = !!(vv && (vh - vv.height > 90));
    var ae = document.activeElement;
    var editing = isEditorOpen() && isKeyboardEditable(ae);
    var shouldOpen = !!(editing && (occluded || kbState.forceOpen));
    if (shouldOpen) {
      document.documentElement.style.setProperty('--m-vvh', Math.max(240, h) + 'px');
      applyKeyboardClasses(true, ae && ae.id === 'editorContent');
      if (vv && vv.offsetTop > 0) window.scrollTo(0, 0);
      if (document.body.classList.contains('m-kb-content')) scheduleEditorFit();
    } else {
      applyKeyboardClasses(false, false);
      document.documentElement.style.removeProperty('--m-vvh');
    }
  }

  function ensureCaretAboveKeyboard() {
    if (!document.body.classList.contains('m-kb-content')) return;
    var editor = document.getElementById('editorContent');
    if (!editor) return;
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    var node = sel.anchorNode;
    if (!node || !editor.contains(node)) return;
    var rect = null;
    try {
      var range = sel.getRangeAt(0).cloneRange();
      var rects = range.getClientRects();
      if (rects && rects.length) rect = rects[rects.length - 1];
      if ((!rect || (!rect.height && !rect.width)) && node.nodeType === 3) {
        var off = sel.anchorOffset;
        if (off > 0) {
          range.setStart(node, off - 1);
          range.setEnd(node, off);
          rect = range.getBoundingClientRect();
        }
      }
    } catch (e) {}
    if (!rect || !rect.height) {
      var el = node.nodeType === 1 ? node : node.parentElement;
      if (el) rect = el.getBoundingClientRect();
    }
    if (!rect || !rect.height) return;
    var er = editor.getBoundingClientRect();
    var padTop = 16;
    var padBottom = 26;
    if (rect.bottom > er.bottom - padBottom) {
      editor.scrollTop += Math.ceil(rect.bottom - (er.bottom - padBottom)) + 12;
    } else if (rect.top < er.top + padTop) {
      editor.scrollTop -= Math.ceil((er.top + padTop) - rect.top) + 12;
    }
  }

  function scheduleCaretFollow() {
    if (!document.body.classList.contains('m-kb-content') || kbState.caretRaf) return;
    kbState.caretRaf = window.requestAnimationFrame(function () {
      kbState.caretRaf = 0;
      ensureCaretAboveKeyboard();
    });
  }

  function setupKeyboardUX() {
    var editor = document.getElementById('editorContent');
    document.addEventListener('focusin', function (e) {
      if (!mq.matches) return;
      var t = e.target;
      if (!isEditorOpen() || !isKeyboardEditable(t)) return;
      kbState.forceOpen = true;
      window.setTimeout(function () {
        syncKeyboardViewport();
        fitEditorBottom();
        scheduleCaretFollow();
      }, 30);
      window.setTimeout(function () { syncKeyboardViewport(); scheduleEditorFit(); }, 320);
    }, true);

    document.addEventListener('focusout', function (e) {
      if (!mq.matches) return;
      if (!isEditorOpen()) { kbState.forceOpen = false; syncKeyboardViewport(); return; }
      window.setTimeout(function () {
        var ae = document.activeElement;
        if (!isKeyboardEditable(ae)) {
          kbState.forceOpen = false;
          syncKeyboardViewport();
        }
      }, 160);
    }, true);

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', function () {
        if (!mq.matches) return;
        if (!document.activeElement || !isKeyboardEditable(document.activeElement)) {
          var vv = window.visualViewport;
          var vh = window.innerHeight || 0;
          if (vv && vh - vv.height > 90) kbState.forceOpen = true;
        }
        syncKeyboardViewport();
        scheduleEditorFit();
        scheduleCaretFollow();
      }, { passive: true });
      window.visualViewport.addEventListener('scroll', function () {
        if (document.body.classList.contains('m-kb-open')) window.scrollTo(0, 0);
      }, { passive: true });
    }

    window.addEventListener('resize', function () {
      if (mq.matches) { window.setTimeout(function () { syncKeyboardViewport(); scheduleEditorFit(); scheduleCaretFollow(); }, 60); }
    }, { passive: true });

    if (editor) {
      ['input', 'keyup', 'focus'].forEach(function (ev) {
        editor.addEventListener(ev, function () {
          window.setTimeout(function () { scheduleEditorFit(); scheduleCaretFollow(); }, 0);
        }, true);
      });
      document.addEventListener('selectionchange', function () {
        if (document.body.classList.contains('m-kb-content') && document.activeElement === editor) scheduleCaretFollow();
      }, { passive: true });
      /* 行结构归一/增删行后内容高度会变，及时重算底部对齐 */
      try {
        new MutationObserver(function () {
          if (document.body.classList.contains('m-kb-content')) scheduleEditorFit();
        }).observe(editor, { childList: true, subtree: true, characterData: true });
      } catch (e) {}

      /* 1.40：不再通过滑动编辑框收键盘；只有系统键盘自带收起键能关闭，再次点击编辑框重开 */
      editor.addEventListener('touchstart', function () {
        if (!mq.matches || !isEditorOpen()) return;
        if (!document.body.classList.contains('m-kb-open')) {
          kbState.forceOpen = true;
          window.setTimeout(function () { syncKeyboardViewport(); fitEditorBottom(); scheduleCaretFollow(); }, 60);
          window.setTimeout(function () { syncKeyboardViewport(); scheduleEditorFit(); }, 320);
        }
      }, { passive: true, capture: true });
    }

    /* 键盘打开时：除编辑框与浮层外，整页禁止触摸滚动 */
    document.addEventListener('touchmove', function (e) {
      if (!document.body.classList.contains('m-kb-open')) return;
      var t = e.target;
      if (t && t.closest && t.closest('#editorContent,.cloze-popover,.color-popover,.editor-toolbar,.modal-root,.popover,#mMoveSheet')) return;
      if (e.cancelable) e.preventDefault();
    }, { capture: true, passive: false });

    /* 进入编辑页时清空旧键盘态 */
    if (editor) {
      new MutationObserver(function () {
        if (!isEditorOpen() && kbState.open) {
          kbState.forceOpen = false;
          applyKeyboardClasses(false, false);
          var ed0 = document.getElementById('editorContent');
          if (ed0) ed0.style.removeProperty('padding-top');
          document.documentElement.style.removeProperty('--m-vvh');
        }
      }).observe(workspace, { attributes: true, attributeFilter: ['hidden'] });
    }
  }

  /* ---------- 1.39 状态栏提醒：网页通知样式横幅（每日提示今日未完成数量）+ 原生通知桥 ---------- */
  var pushState = { lastDue: -1, lastSent: 0, timer: 0 };

  function pushDayKey() {
    try {
      var d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    } catch (e) { return ''; }
  }

  function hasNativeNotifyBridge() {
    return !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiNotify);
  }

  function showStatusPush(due) {
    if (!mq.matches) return;
    var host = document.getElementById('mStatusPush');
    if (!host) {
      host = document.createElement('div');
      host.id = 'mStatusPush';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      host.innerHTML = '<span class="m-push-icon"><svg class="icon"><use href="#i-book"></use></svg></span>' +
        '<span class="m-push-copy"><strong class="m-push-title">今日复习提醒</strong><span class="m-push-body"></span></span>' +
        '<span class="m-push-time">现在</span>';
      document.body.appendChild(host);
    }
    var body = host.querySelector('.m-push-body');
    var title = host.querySelector('.m-push-title');
    if (due > 0) {
      if (title) title.textContent = '医背 · 今日复习提醒';
      if (body) body.textContent = '今天还有 ' + due + ' 个知识点尚未完成抽背';
    } else {
      if (title) title.textContent = '医背 · 今日进度';
      if (body) body.textContent = '今天的抽背已全部完成，做得很棒';
    }
    host.classList.remove('show');
    window.clearTimeout(pushState.timer);
    window.requestAnimationFrame(function () {
      host.classList.add('show');
      pushState.timer = window.setTimeout(function () { host.classList.remove('show'); }, 4600);
    });
  }

  function notifyDueIfChanged(force) {
    if (!window.__yb139) return;
    var due = 0;
    try { due = window.__yb139.dueCount(); } catch (e) { due = 0; }
    if (!force && due === pushState.lastDue && Date.now() - pushState.lastSent < 60000) return;
    pushState.lastDue = due;
    pushState.lastSent = Date.now();
    try { window.__yb139.notifyDue(); } catch (e) {}
    if (hasNativeNotifyBridge()) return; /* 原生壳会用系统通知/角标负责，避免重复横幅 */
    var dayKey = pushDayKey();
    var key = 'yibei_v139_push';
    var rec = readJSON(key, null);
    var today = dayKey + '|' + due;
    if (!force && rec && rec.key === today) return;
    writeJSON(key, { key: today, at: Date.now() });
    window.setTimeout(function () { showStatusPush(due); }, 900);
  }

  function setupStatusPush() {
    if (!mq.matches) return;
    window.setTimeout(function () { notifyDueIfChanged(false); }, 1200);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) window.setTimeout(function () { notifyDueIfChanged(false); }, 500);
    });
  }

  /* ---------- 主点击拦截（捕获阶段） ---------- */
  function chosen(node, selector) {
    return node && node.closest ? node.closest(selector) : null;
  }

  function onDocumentClick(event) {
    if (!mq.matches) return;
    var t = event.target;

    /* 1) 主题：按会员等级解锁（游客只有 free） */
    var swatch = chosen(t, '[data-theme-id]');
    if (swatch) {
      event.preventDefault();
      var tid = swatch.getAttribute('data-theme-id');
      if (!themeAllowed(tid)) {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        toast('「' + (THEME_TITLES[tid] || tid) + '」主题需 ' + TIER_LABEL[THEME_TIER[tid] || 'free'] + ' 及以上会员，当前为 ' + TIER_LABEL[currentTier()], 'info', 2400);
      }
      return;
    }

    /* 2) 行内删除键（知识点 / 归纳夹）：只走删除（两次点击确认），不切换编辑态、不误开夹 */
    if (chosen(t, '[data-delete-id]') || chosen(t, '.unit-delete') || chosen(t, '.folder-row-del') || chosen(t, '[data-folder-del]')) return;

    /* 3) 底部导航「知识库 / 返回」键：在子归纳夹内或知识点编辑页时充当返回键 */
    var navLib = chosen(t, '.nav-btn[data-view="library"]');
    if (navLib && inLibraryView() && canGoBackInLibrary()) {
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      goBackInLibrary();
      return;
    }

    /* 4) 逐层浏览：点归纳夹 / 面包屑 / 返回 = 浏览态；点知识点 / 新建 = 编辑态 */
    var toBrowse = chosen(t, '#unitList [data-folder-row]') ||
      chosen(t, '#folderCrumbs [data-folder-nav]') ||
      chosen(t, '[data-folder-back]');
    var toEditor = chosen(t, '#newUnitBtn') || chosen(t, '#emptyNewBtn') ||
      (chosen(t, '#unitList [data-unit-id]') && !isMultiSelect());
    if (!toBrowse && !toEditor) return;
    suppressEditor = toBrowse;
    window.setTimeout(sync, 0);
    window.setTimeout(sync, 80);
    window.setTimeout(sync, 260);
  }

  /* 注册表单：校验昵称；阻止带空昵称的提交 */
  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form || form.id !== 'registerForm' || !mq.matches) return;
    var input = document.getElementById('registerNickname');
    if (!input) return;
    var nick = input.value.trim();
    var err = document.getElementById('registerError');
    if (nick.length < 1 || nick.length > 16) {
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      if (err) {
        err.hidden = false;
        err.textContent = '请填写昵称（1–16 个字符），它会显示在「我的」名片上。';
      }
      input.focus();
      return;
    }
    pendingNick = nick;
    var before = readJSON(ACCOUNT_KEY, []);
    pendingNickBefore = {};
    (Array.isArray(before) ? before : []).forEach(function (u) { if (u && u.id) pendingNickBefore[u.id] = 1; });
    watchNick();
  }, true);

  document.addEventListener('click', onDocumentClick, true);

  /* 启动 / 刷新后回到「全部归纳夹」根层 */
  function resetToLibraryRoot() {
    if (!mq.matches) return;
    suppressEditor = true;
    var root = document.querySelector('#folderCrumbs [data-folder-nav=""]');
    if (root) root.click();
    sync();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ---------- 抽背卡高度：让正文滚动、按钮常驻 ---------- */
  function fitReviewCard() {
    rafId = 0;
    if (!mq.matches) { docEl.style.removeProperty('--m-card-max'); return; }
    var card = reviewStage && reviewStage.querySelector('.recall-card');
    if (!card) { docEl.style.removeProperty('--m-card-max'); return; }

    var nav = document.querySelector('.main-nav');
    var navH = nav ? Math.round(nav.getBoundingClientRect().height) + 14 : 78;
    var vh = window.innerHeight || 800;
    var rect = card.getBoundingClientRect();
    var scrollY = window.scrollY || window.pageYOffset || 0;
    var docTop = Math.max(0, rect.top + scrollY);
    var avail = vh - navH - 16 - docTop;

    var floor = Math.min(Math.round(vh * 0.5), 300);
    if (avail < floor) avail = Math.max(floor, vh - navH - 84);
    avail = Math.min(avail, vh - 72);
    docEl.style.setProperty('--m-card-max', Math.round(avail) + 'px');

    var titleEl = card.querySelector('.question-title-text');
    var key = (titleEl ? titleEl.textContent : '') + '|' + (card.querySelector('.blank-counter') ? card.querySelector('.blank-counter').textContent : '');
    if (key !== lastQKey) {
      lastQKey = key;
      var body = card.querySelector('.review-content');
      if (body) body.scrollTop = 0;
    }
  }

  function scheduleFit() {
    if (rafId) return;
    rafId = window.requestAnimationFrame(function () { window.setTimeout(fitReviewCard, 30); });
  }

  function tick() {
    enforceTheme();
    var themeRoot = document.getElementById('themeModalRoot');
    if (themeRoot && !themeRoot.hidden) decorateThemeGrid();
    updateFloating();
    decorateNewFolderBtn();
    applyBreathFx();
    updateNavGlow();
    if (mq.matches && isEditorOpen() && !document.body.classList.contains('m-kb-open')) {
      /* 编辑页每行回车符由 CSS 处理；这里仅定期同步呼吸/灯效/提醒 */
    }
    var now = Date.now();
    if (mq.matches && window.__yb139 && (pushState.lastDue < 0 || now - pushState.lastSent > 700)) {
      var dueNow = 0;
      try { dueNow = window.__yb139.dueCount(); } catch (e) {}
      if (pushState.lastDue < 0 || dueNow !== pushState.lastDue) notifyDueIfChanged(false);
    }
  }

  function boot() {
    lockZoom();
    setupEdgeBack();
    setupMergeImport();
    lockTextSelection();
    setupNavFeedback();
    setupKeyboardUX();
    clearGuestMembership();
    makeFloating();
    decorateNewFolderBtn();
    injectNickField();
    injectBulkMove();
    tbHeight();
    if (workspace) {
      new MutationObserver(sync).observe(workspace, { attributes: true, attributeFilter: ['hidden'] });
    }
    if (reviewStage) {
      new MutationObserver(scheduleFit).observe(reviewStage, { childList: true, subtree: true, characterData: true });
    }
    var crumbs = document.getElementById('folderCrumbs');
    if (crumbs) new MutationObserver(updateFloating).observe(crumbs, { childList: true, subtree: true });
    var bulk = document.getElementById('bulkBar');
    if (bulk) new MutationObserver(updateFloating).observe(bulk, { attributes: true, attributeFilter: ['hidden'] });
    if (viewLibrary) new MutationObserver(updateFloating).observe(viewLibrary, { attributes: true, attributeFilter: ['hidden'] });
    var stage = document.getElementById('profileStage');
    if (stage) new MutationObserver(function () { applyProfilePatch(); applyBreathFx(); }).observe(stage, { childList: true, subtree: true });
    var reviewView = document.getElementById('view-review');
    if (reviewView) new MutationObserver(function () { applyBreathFx(); }).observe(reviewView, { childList: true, subtree: true });
    var themeGrid = document.getElementById('themeGrid');
    if (themeGrid) new MutationObserver(decorateThemeGrid).observe(themeGrid, { childList: true });
    var planGrid = document.getElementById('planGrid');
    if (planGrid) new MutationObserver(decoratePlanCards).observe(planGrid, { childList: true });

    wasOpen = false;
    resetToLibraryRoot();
    sync();
    applyProfilePatch();
    enforceTheme();
    decorateNewFolderBtn();
    applyBreathFx();
    updateNavGlow();
    setupStatusPush();
    window.setInterval(tick, 900);

    window.addEventListener('resize', function () { tbHeight(); sync(); scheduleFit(); updateNavGlow(); }, { passive: true });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { tbHeight(); sync(); scheduleFit(); }, 260);
    });
    window.addEventListener('load', function () { tbHeight(); scheduleFit(); });
    setTimeout(function () { tbHeight(); scheduleFit(); updateNavGlow(); applyBreathFx(); }, 600);
    setTimeout(scheduleFit, 1200);
  }

  window.__yb140 = Object.assign(window.__yb140 || {}, { fitEditorBottom: fitEditorBottom, updateNavGlow: updateNavGlow, applyBreathFx: applyBreathFx });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  /* 离线外壳 */
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();

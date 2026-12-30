/* ============================================================
   医背 1.41 · 移动端 PWA 行为补丁（不修改原脚本规则；1.37/1.38/1.39/1.40/1.41 的新能力由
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
    free: '外观：静笺 6 色 / 经典双主题',
    go: '外观：静笺 6 色 / 经典双主题',
    plus: '外观：静笺 6 色 / 经典双主题',
    pro: '外观：静笺 6 色 / 经典双主题 + 会员卡呼吸光',
    max: '外观：静笺 6 色 / 经典双主题 + 会员卡呼吸光',
    ultra: '外观：静笺 6 色 / 经典双主题 + 会员卡呼吸光'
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
    return !!(workspace && !workspace.hidden && viewLibrary && !viewLibrary.hidden);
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
    if (mq.matches && window.__yb142) {
      window.requestAnimationFrame(function () {
        if (!document.body.classList.contains('m-kb-open')) {
          try { window.__yb142.syncNavPill(false); } catch (err) {}
        }
      });
    }
    var showAdd = mq.matches && lib && !editing && !!folder && !isMultiSelect();
    document.body.classList.toggle('m-has-add', showAdd);
  }

  function sync() {
    var open = mq.matches && isEditorOpen() && !suppressEditor;
    document.body.classList.toggle('m-editor-open', open);
    document.body.classList.toggle('m-focus-editor', open);
    if (!open) {
      if (typeof clearSelMode === 'function') clearSelMode();
      if (typeof closeChipBubble === 'function') closeChipBubble();
    }
    if (open && typeof syncKbLockState === 'function') syncKbLockState();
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

  /* ---------- 1.42 下级页平移转场 + 边缘跟手返回 ---------- */
  var pageAnimating = false;
  var libScrollMem = Object.create(null);
  var PAGE_DUR = 400;
  var PAGE_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
  var PAGE_DIM = 0.08; /* 1.46 遗留常量（1.47 起转场不再压暗整页）；保留定义防止旧引用报错 */

  function vwWidth() { return window.innerWidth || docEl.clientWidth || 390; }

  function libKeyForState() {
    var h = window.__yb142;
    if (document.body.classList.contains('m-focus-editor')) {
      return 'editor:' + (h && h.activeUnitId ? h.activeUnitId() : '');
    }
    var fid = activeFolderId();
    return fid ? 'folder:' + fid : 'root';
  }

  function currentScrollY() { return window.scrollY || window.pageYOffset || 0; }

  function setScrollInstant(y) {
    try { window.scrollTo({ top: y || 0, left: 0, behavior: 'instant' }); }
    catch (e) { window.scrollTo(0, y || 0); }
  }

  function syncCloneState(src, dst) {
    if (!src || !dst) return;
    try {
      var sAll = src.querySelectorAll('input,textarea,select');
      var dAll = dst.querySelectorAll('input,textarea,select');
      var n = Math.min(sAll.length, dAll.length);
      for (var i = 0; i < n; i++) {
        var a = sAll[i], b = dAll[i];
        if (a.tagName === 'SELECT') b.value = a.value;
        else if (a.type === 'checkbox' || a.type === 'radio') b.checked = a.checked;
        else {
          b.value = a.value;
          if (a.tagName === 'TEXTAREA') b.textContent = a.value;
        }
      }
      var sc = src.querySelectorAll('canvas'), dc = dst.querySelectorAll('canvas');
      var cn = Math.min(sc.length, dc.length);
      for (var j = 0; j < cn; j++) {
        try {
          var c = dc[j], x = c.getContext('2d');
          if (!x) continue;
          x.clearRect(0, 0, c.width, c.height);
          x.drawImage(sc[j], 0, 0);
        } catch (e) {}
      }
      var sa = src.querySelectorAll('*'), da = dst.querySelectorAll('*');
      var en = Math.min(sa.length, da.length);
      for (var k = 0; k < en; k++) {
        if (sa[k].scrollTop || sa[k].scrollLeft) {
          try { da[k].scrollTop = sa[k].scrollTop; da[k].scrollLeft = sa[k].scrollLeft; } catch (e) {}
        }
      }
    } catch (e) {}
  }

  function makePanelSnapshot(el, host) {
    if (!el) return null;
    var rect = el.getBoundingClientRect();
    var layer = document.createElement('div');
    layer.className = 'm-page-layer';
    layer.setAttribute('aria-hidden', 'true');
    var clone = el.cloneNode(true);
    clone.classList.add('m-page-snap');
    clone.style.position = 'absolute';
    clone.style.left = rect.left + 'px';
    clone.style.top = rect.top + 'px';
    clone.style.width = rect.width + 'px';
    clone.style.height = rect.height + 'px';
    clone.style.maxHeight = 'none';
    clone.style.margin = '0';
    clone.style.boxSizing = 'border-box';
    clone.style.transform = 'translate3d(0,0,0)';
    clone.style.willChange = 'transform';
    syncCloneState(el, clone);
    layer.appendChild(clone);
    (host || (viewLibrary && viewLibrary.contains(el) ? viewLibrary : document.body)).appendChild(layer);
    return { layer: layer, clone: clone, rect: rect };
  }

  function makeSlideAnim(el, fromX, toX, duration, easing) {
    if (!el) return null;
    el.style.transform = 'translate3d(' + fromX + 'px,0,0)';
    void el.offsetWidth;
    if (typeof el.animate !== 'function') {
      el.style.transform = 'translate3d(' + toX + 'px,0,0)';
      return null;
    }
    return el.animate([
      { transform: 'translate3d(' + fromX + 'px,0,0)' },
      { transform: 'translate3d(' + toX + 'px,0,0)' }
    ], { duration: duration, easing: easing, fill: 'both' });
  }

  function makeFadeAnim(el, from, to, duration, easing) {
    if (!el) return null;
    el.style.opacity = String(to);
    if (typeof el.animate !== 'function') return null;
    return el.animate([
      { opacity: from },
      { opacity: to }
    ], { duration: duration, easing: easing, fill: 'both' });
  }

  function animatePagePair(elA, fromA, toA, elB, fromB, toB, duration, easing, done, dimEl, dimFrom, dimTo) {
    pageAnimating = true;
    document.body.classList.add('m-page-animating');
    var a1 = makeSlideAnim(elA, fromA, toA, duration, easing);
    var a2 = elB ? makeSlideAnim(elB, fromB, toB, duration, easing) : null;
    var aDim = dimEl ? makeFadeAnim(dimEl, dimFrom, dimTo, duration, easing) : null;
    var finished = false;
    var pending = 3;
    var timer = 0;
    if (!a1) pending--;
    if (!a2) pending--;
    if (!aDim) pending--;
    function finish() {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      /* 先把基础样式设到动画终点，再取消 WAAPI 填充并回调；避免快照/新页在移除前闪回起点 */
      if (elA) elA.style.transform = 'translate3d(' + toA + 'px,0,0)';
      if (elB) elB.style.transform = 'translate3d(' + toB + 'px,0,0)';
      if (dimEl) dimEl.style.opacity = String(dimTo);
      try { a1 && a1.cancel(); } catch (e) {}
      try { a2 && a2.cancel(); } catch (e) {}
      try { aDim && aDim.cancel(); } catch (e) {}
      if (done) done();
      if (elA) elA.style.transform = '';
      if (elB) elB.style.transform = '';
      pageAnimating = false;
      document.body.classList.remove('m-page-animating');
    }
    timer = window.setTimeout(finish, duration + 140);
    function oneDone() { if (--pending <= 0) finish(); }
    [a1, a2, aDim].forEach(function (a) {
      if (a) { a.onfinish = oneDone; a.oncancel = function () {}; }
    });
    if (pending <= 0) window.setTimeout(finish, 0);
  }

  function makePageDim(layer, aboveClone) {
    if (!layer) return null;
    var dim = document.createElement('div');
    dim.className = 'm145-page-dim';
    dim.style.opacity = '0';
    if (aboveClone) layer.appendChild(dim);
    else if (layer.firstChild) layer.insertBefore(dim, layer.firstChild);
    else layer.appendChild(dim);
    return dim;
  }

  function addPageCoverBg(layer) {
    if (!layer) return;
    layer.classList.add('m146-cover-bg');
  }

  /* 1.47 · 轻量交叉淡切（取代 1.46 方案 B 全屏封面）：
     push：旧页快照向左轻移 28px 并淡出（300ms）；新页原位从右侧 46px 滑入并淡入（340ms）；
     pop ：旧页快照向右 42px 滑出并淡出；上级页从左侧 -24px 归位并淡入（340ms）；
     不再抓取新页整页封面、不再整页压暗，透明容器直接可见自身底色。 */
  /* 1.55：对标参考视频的整屏视差推入/返回（双快照同舞台 + 真身暂隐 + 不透明底衬，纯 GPU transform/opacity） */
  var activePageCleanup = null;

  function pageUnderColor() {
    try {
      var c = window.getComputedStyle(document.body).backgroundColor;
      if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') return c;
      var sc = window.getComputedStyle(document.documentElement).getPropertyValue('--surface').trim();
      if (sc) return sc;
    } catch (e) {}
    return '#f6f4ef';
  }

  function prepareStageLayer(snap) {
    var layer = snap.layer;
    layer.style.cssText = 'position:fixed!important;left:0!important;top:0!important;right:0!important;bottom:0!important;' +
      'width:auto!important;height:auto!important;margin:0!important;padding:0!important;background:transparent!important;' +
      'background-image:none!important;z-index:66!important;overflow:hidden!important;pointer-events:none!important;' +
      'contain:layout style!important;border-radius:0!important;transform:none!important;';
    layer.classList.remove('m146-cover-bg');
    if (layer.parentNode !== document.body) document.body.appendChild(layer);
    return layer;
  }

  function wrapStageCard(layer, innerEl, rect, zIndex, underColor, withShadow, placeholderClone) {
    var target = innerEl;
    if (placeholderClone) {
      target = placeholderClone.cloneNode(true);
      syncCloneState(placeholderClone, target);
    }
    var card = document.createElement('div');
    card.className = 'yb155-page-card';
    card.style.cssText = 'position:fixed;left:' + Math.round(rect.left) + 'px;top:' + Math.round(rect.top) +
      'px;width:' + Math.round(rect.width) + 'px;height:' + Math.round(rect.height) +
      'px;margin:0;padding:0;overflow:hidden;box-sizing:border-box;pointer-events:none;z-index:' + zIndex +
      ';background:' + underColor + ';will-change:transform;backface-visibility:hidden;-webkit-backface-visibility:hidden;' +
      (withShadow ? 'box-shadow:-18px 0 40px rgba(10,20,18,0.14);' : '');
    target.style.position = 'absolute';
    target.style.left = '0';
    target.style.top = '0';
    target.style.width = '100%';
    target.style.height = '100%';
    target.style.maxHeight = 'none';
    target.style.margin = '0';
    target.style.transform = 'none';
    target.style.opacity = '1';
    target.style.boxShadow = 'none';
    target.style.pointerEvents = 'none';
    card.appendChild(target);
    var dim = document.createElement('div');
    dim.className = 'yb155-dim';
    dim.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;background:#0b1512;opacity:0;pointer-events:none;';
    card.appendChild(dim);
    layer.appendChild(card);
    return { card: card, dim: dim, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } };
  }

  function animateParallaxPair(mode, snap, liveEl, dur, done) {
    if (activePageCleanup) { try { activePageCleanup(); } catch (e) {} activePageCleanup = null; }
    if (!snap || !snap.layer) { if (done) done(); return; }
    try { pageAnimating = true; } catch (e) {}
    setPageAnimatingClass();
    var D = dur || PAGE_DUR || 400;
    var isPush = mode !== 'pop';
    var W = vwWidth();
    var under = pageUnderColor();
    var layer = prepareStageLayer(snap);
    layer.querySelectorAll(':scope > .yb155-page-card').forEach(function (n) { try { n.remove(); } catch (e) {} });
    layer.querySelectorAll(':scope > .m-page-snap, :scope > .m145-page-dim').forEach(function (n) { try { n.remove(); } catch (e) {} });

    var rectA = snap.rect || snap.clone.getBoundingClientRect();
    /* 新页若已渲染（pushIntoFolder / popToFolder 等传入的是新路由后的 liveEl）直接克隆；手势等场景传什么克隆什么 */
    var newClone = liveEl ? liveEl.cloneNode(true) : document.createElement('div');
    if (liveEl) syncCloneState(liveEl, newClone);
    var rectB = liveEl ? liveEl.getBoundingClientRect() : rectA;
    if (!rectB || rectB.width < 20) rectB = rectA;

    var oldCardWrap, newCardWrap;
    if (isPush) {
      /* push：旧页在下层左移 28% 视差并压暗；新页在上层从屏幕右缘整页推入 */
      oldCardWrap = wrapStageCard(layer, snap.clone, rectA, 1, under, false, null);
      newCardWrap = wrapStageCard(layer, null, rectB, 2, under, true, liveEl || snap.clone);
    } else {
      /* pop：当前页（要离开）在上层向右滑出；上级页（新克隆）在下层从 -28% 回位并由暗转亮 */
      newCardWrap = wrapStageCard(layer, null, rectB, 1, under, false, liveEl || snap.clone);
      oldCardWrap = wrapStageCard(layer, snap.clone, rectA, 2, under, true, null);
    }

    var prevVis = liveEl ? liveEl.style.visibility : '';
    if (liveEl) liveEl.style.visibility = 'hidden';

    var cleanFinished = false;
    var anims = [];
    var timer = 0;
    var cleanup = function (immediate) {
      if (cleanFinished) return;
      cleanFinished = true;
      window.clearTimeout(timer);
      for (var i = 0; i < anims.length; i++) { try { anims[i].cancel(); } catch (e) {} }
      if (liveEl) liveEl.style.visibility = prevVis;
      try { layer.remove(); } catch (e) {}
      pageAnimating = false;
      try { document.body.classList.remove('m-page-animating'); } catch (e) {}
      activePageCleanup = null;
      if (!immediate && done) { try { done(); } catch (e) {} }
    };
    activePageCleanup = function () { cleanup(true); if (done) { try { done(); } catch (e) {} } };

    var reduced = false;
    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (reduced || typeof oldCardWrap.card.animate !== 'function') {
      cleanup(false);
      return;
    }

    var enterFromX = Math.max(1, W - rectB.left);
    var exitToX = Math.max(1, W - rectA.left + 16);
    /* 注：1.47 旧 m147-in 内部阶梯淡入已停用，改由本层整页视差推入接管，避免多层动画叠加卡顿 */
    if (isPush) {
      anims.push(oldCardWrap.card.animate([
        { transform: 'translate3d(0px,0,0)' },
        { transform: 'translate3d(' + Math.round(-0.28 * W) + 'px,0,0)' }
      ], { duration: D, easing: PAGE_EASE, fill: 'both' }));
      anims.push(newCardWrap.card.animate([
        { transform: 'translate3d(' + Math.round(enterFromX) + 'px,0,0)' },
        { transform: 'translate3d(0px,0,0)' }
      ], { duration: D, easing: PAGE_EASE, fill: 'both' }));
      anims.push(oldCardWrap.dim.animate([
        { opacity: 0 }, { opacity: 0.24 }
      ], { duration: D, easing: PAGE_EASE, fill: 'both' }));
    } else {
      anims.push(oldCardWrap.card.animate([
        { transform: 'translate3d(0px,0,0)' },
        { transform: 'translate3d(' + Math.round(exitToX) + 'px,0,0)' }
      ], { duration: D, easing: PAGE_EASE, fill: 'both' }));
      anims.push(newCardWrap.card.animate([
        { transform: 'translate3d(' + Math.round(-0.28 * W) + 'px,0,0)' },
        { transform: 'translate3d(0px,0,0)' }
      ], { duration: D, easing: PAGE_EASE, fill: 'both' }));
      anims.push(newCardWrap.dim.animate([
        { opacity: 0.24 }, { opacity: 0 }
      ], { duration: D, easing: PAGE_EASE, fill: 'both' }));
    }

    var left = anims.length;
    var onOneDone = function () { left -= 1; if (left <= 0) cleanup(false); };
    anims.forEach(function (a) {
      a.onfinish = function () { onOneDone(); };
    });
    timer = window.setTimeout(function () { cleanup(false); }, D + 140);
  }

  function setPageAnimatingClass() {
    document.body.classList.add('m-page-animating');
  }

  function finishPush(snap, liveEl, done) {
    animateParallaxPair('push', snap, liveEl, PAGE_DUR, function () {
      try { snap.layer.remove(); } catch (e) {}
      if (done) done();
    });
  }

  function finishPop(snap, liveEl, done) {
    animateParallaxPair('pop', snap, liveEl, PAGE_DUR, function () {
      try { snap.layer.remove(); } catch (e) {}
      if (done) done();
    });
  }

  /* 进入子归纳夹：旧列表左移出屏，新列表从右缘左移入场 */
  function pushIntoFolder(folderId) {
    var h = window.__yb142;
    if (!h || pageAnimating || !inLibraryView() || !mq.matches) {
      if (h) h.navigateFolder(folderId);
      return;
    }
    var editingNow = document.body.classList.contains('m-focus-editor');
    var curEl = editingNow ? editorPanel : libraryPanel;
    libScrollMem[libKeyForState()] = currentScrollY();
    var snap = makePanelSnapshot(curEl);
    if (!snap) { h.navigateFolder(folderId); return; }
    suppressEditor = true;
    h.navigateFolder(folderId);
    sync();
    setScrollInstant(libScrollMem[libKeyForState()] || 0);
    if (!libraryPanel) { snap.layer.remove(); return; }
    finishPush(snap, libraryPanel, function () { sync(); });
  }

  /* 打开知识点 / 新建知识点：旧页面左移出屏，编辑页从右缘左移入场 */
  function pushIntoEditor(action, focusTitle) {
    var h = window.__yb142;
    if (!h || pageAnimating || !inLibraryView() || !mq.matches) {
      if (action) action();
      suppressEditor = false;
      sync();
      if (focusTitle) window.setTimeout(function () { var ti = document.getElementById('titleInput'); if (ti) ti.focus(); }, 80);
      return;
    }
    var editingNow = document.body.classList.contains('m-focus-editor');
    var curEl = editingNow ? editorPanel : libraryPanel;
    libScrollMem[libKeyForState()] = currentScrollY();
    var snap = makePanelSnapshot(curEl);
    if (!snap) { if (action) action(); suppressEditor = false; sync(); return; }
    if (action) action();
    suppressEditor = false;
    sync();
    if (!editorPanel) { snap.layer.remove(); return; }
    finishPush(snap, editorPanel, function () {
      updateFloating();
      if (focusTitle) window.setTimeout(function () {
        var ti = document.getElementById('titleInput');
        if (ti) { try { ti.focus(); } catch (e) {} }
      }, 40);
    });
  }

  /* 面包屑 / 返回：旧页面右移出屏，上级页面从左缘右移入场 */
  function popToFolder(folderId, direction) {
    var h = window.__yb142;
    if (!h || !inLibraryView()) return false;
    if (pageAnimating) return true;
    var editingNow = document.body.classList.contains('m-focus-editor');
    var curEl = editingNow ? editorPanel : libraryPanel;
    libScrollMem[libKeyForState()] = currentScrollY();
    var snap = makePanelSnapshot(curEl);
    if (!snap) {
      suppressEditor = true;
      h.navigateFolder(folderId || null);
      sync();
      setScrollInstant(libScrollMem[folderId ? 'folder:' + folderId : 'root'] || 0);
      return true;
    }
    suppressEditor = true;
    if (editingNow) h.commitCurrentUnit();
    h.navigateFolder(folderId || null);
    sync();
    h.renderSidebar();
    if (editingNow) {
      try { h.purgeDraft(null); } catch (e) {}
    }
    setScrollInstant(libScrollMem[folderId ? 'folder:' + folderId : 'root'] || 0);
    if (!libraryPanel) { snap.layer.remove(); return true; }
    finishPop(snap, libraryPanel, function () { updateFloating(); });
    return true;
  }

  /* 知识库返回上一级（带动画）：编辑页→列表，子夹→父级 */
  function goBackInLibraryAnimated() {
    if (!mq.matches || !inLibraryView() || pageAnimating) return false;
    if (!canGoBackInLibrary()) return false;
    if (isMultiSelect()) {
      var cancel = document.querySelector('#bulkBar [data-bulk="cancel"]');
      if (cancel) cancel.click();
      return true;
    }
    var editingNow = document.body.classList.contains('m-focus-editor');
    if (editingNow) {
      popToFolder(activeFolderId(), 'back');
      return true;
    }
    var fid = activeFolderId();
    if (!fid) return false;
    var h = window.__yb142;
    var f = h && h.getFolder ? h.getFolder(fid) : null;
    var parentId = f && f.parentId ? f.parentId : null;
    popToFolder(parentId, 'back');
    return true;
  }
  goBackInLibrary = function () { return goBackInLibraryAnimated(); };

  /* 1.42：「我的 → 设置」也采用左移入场 / 右移返回的平移转场 */
  var settingsAnimating = false;
  function pushSettingsView() {
    var h = window.__yb142;
    if (!h || !mq.matches || pageAnimating || settingsAnimating) { if (h) h.switchView('settings'); return; }
    var prof = document.querySelector('#profileStage .profile-wrap');
    var settingsStage = document.getElementById('settingsStage');
    if (!prof || !settingsStage) { h.switchView('settings'); return; }
    libScrollMem['view:profile'] = currentScrollY();
    var snap = makePanelSnapshot(prof, document.body);
    if (!snap) { h.switchView('settings'); return; }
    settingsAnimating = true;
    try { h.switchView('settings'); } catch (e) {}
    setScrollInstant(0);
    var live = document.getElementById('settingsStage');
    if (!live) { snap.layer.remove(); settingsAnimating = false; return; }
    animateParallaxPair('push', snap, live, PAGE_DUR, function () {
      try { snap.layer.remove(); } catch (e) {}
      settingsAnimating = false;
      document.body.classList.remove('m-page-animating');
      updateFloating();
    });
  }
  function popSettingsView() {
    var h = window.__yb142;
    if (!h || !mq.matches || pageAnimating || settingsAnimating) { if (h) h.switchView('profile'); return; }
    var settingsStage = document.getElementById('settingsStage');
    if (!settingsStage) { h.switchView('profile'); return; }
    var snap = makePanelSnapshot(settingsStage, document.body);
    if (!snap) { h.switchView('profile'); return; }
    settingsAnimating = true;
    try { h.switchView('profile'); } catch (e) {}
    setScrollInstant(libScrollMem['view:profile'] || 0);
    var live = document.querySelector('#profileStage .profile-wrap');
    if (!live) { snap.layer.remove(); settingsAnimating = false; return; }
    animateParallaxPair('pop', snap, live, PAGE_DUR, function () {
      try { snap.layer.remove(); } catch (e) {}
      settingsAnimating = false;
      document.body.classList.remove('m-page-animating');
      updateFloating();
    });
  }

  /* 1.42：抽背首页 → 答题卡 平移转场（从 reviewStage 内容切换，旧页快照左移、新卡从右缘左移入场） */
  function beforeReviewPush() {
    var h = window.__yb142;
    if (!mq.matches || pageAnimating || !h || h.currentView() !== 'review') return null;
    var stage = document.getElementById('reviewStage');
    var viewReview = document.getElementById('view-review');
    if (!stage || !viewReview || viewReview.hidden) return null;
    /* 只在抽背首页（landing）发起时做入场转场 */
    var landing = stage.querySelector('.recall-hero');
    var summary = stage.querySelector('.review-summary');
    if (!landing && !summary) return null;
    var snap = makePanelSnapshot(stage, viewReview);
    if (!snap) return null;
    return { snap: snap, w: vwWidth() };
  }
  function afterReviewPush(ctx) {
    if (!ctx) return;
    var h = window.__yb142;
    var stage = document.getElementById('reviewStage');
    var hasCard = !!(stage && (stage.querySelector('.session-shell') || stage.querySelector('.recall-card')));
    if (!h || h.currentView() !== 'review' || !stage || !hasCard) {
      try { ctx.snap.layer.remove(); } catch (e) {}
      return;
    }
    animateParallaxPair('push', ctx.snap, stage, PAGE_DUR, function () {
      try { ctx.snap.layer.remove(); } catch (e) {}
      updateFloating();
      scheduleFit();
    });
  }
  window.__m142BeforeReviewPush = beforeReviewPush;
  window.__m142AfterReviewPush = afterReviewPush;

  /* ---------- 1.42 左缘右滑返回：上下级双页跟手平移 + 松手速度/阈值完成或回弹 ---------- */
  var edgeSwipe = null;
  var EDGE_START_PX = 26;

  function setupEdgeBack() {
    document.addEventListener('touchstart', function (e) {
      if (!mq.matches || !e.touches || e.touches.length !== 1) { edgeSwipe = null; return; }
      if (pageAnimating || !inLibraryView() || !canGoBackInLibrary()) { edgeSwipe = null; return; }
      var t = e.touches[0];
      if (t.clientX > EDGE_START_PX) { edgeSwipe = null; return; }
      if (e.target && e.target.closest && e.target.closest('.bar-chart')) { edgeSwipe = null; return; }
      if (isMultiSelect()) { edgeSwipe = null; return; }
      edgeSwipe = {
        x: t.clientX, y: t.clientY, lastX: t.clientX, lastT: Date.now(),
        started: false, cancelled: false, prep: null, boundary: 0, vx: 0
      };
    }, { capture: true, passive: true });

    document.addEventListener('touchmove', function (e) {
      var sw = edgeSwipe;
      if (!sw || !e.touches || e.touches.length !== 1) return;
      var t = e.touches[0];
      var dx = t.clientX - sw.x;
      var dy = t.clientY - sw.y;
      if (!sw.started) {
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) { edgeSwipe = null; return; }
        if (dx < 6) return;
        if (dx <= Math.abs(dy) * 1.1) return;
        sw.started = true;
        sw.prep = beginInteractiveBack();
        if (!sw.prep) { edgeSwipe = null; return; }
        sw.lastX = t.clientX; sw.lastT = Date.now();
      }
      if (e.cancelable) e.preventDefault();
      var now = Date.now();
      var dt = now - sw.lastT;
      if (dt > 0) {
        var inst = (t.clientX - sw.lastX) / dt;
        sw.vx = sw.vx * 0.55 + inst * 0.45;
        sw.lastX = t.clientX; sw.lastT = now;
      }
      var w = sw.prep.w || vwWidth();
      var boundary = Math.max(0, Math.min(w, t.clientX));
      sw.boundary = boundary;
      /* 1.55：当前页快照跟手右移，上级页恒不透明从 -28% 视差归位，压暗层同步减淡 */
      var moveX = Math.max(0, boundary - 18);
      var w2 = sw.prep.w || vwWidth();
      var progMove = Math.max(0, Math.min(1, moveX / Math.max(1, w2)));
      sw.prep.lastMoveX = moveX;
      if (sw.prep.topWrap) {
        sw.prep.topWrap.card.style.transform = 'translate3d(' + moveX + 'px,0,0)';
      } else {
        sw.prep.snap.clone.style.transform = 'translate3d(' + moveX + 'px,0,0)';
      }
      if (sw.prep.liveEl) {
        sw.prep.liveEl.style.transform = 'translate3d(' + Math.round(-0.28 * w2 * (1 - progMove)) + 'px,0,0)';
        sw.prep.liveEl.style.opacity = '1';
      }
      if (sw.prep.dim) sw.prep.dim.style.opacity = String((0.24 * (1 - progMove)).toFixed(3));
    }, { capture: true, passive: false });

    function finishSwipe(e, cancelled) {
      var sw = edgeSwipe;
      edgeSwipe = null;
      if (!sw || !sw.started || !sw.prep) return;
      var prep = sw.prep;
      var w = prep.w || vwWidth();
      var t = (e && e.changedTouches && e.changedTouches[0]) || null;
      var now = Date.now();
      var dt = Math.max(1, now - sw.lastT);
      var vx = cancelled ? 0 : (t ? (t.clientX - sw.lastX) / dt : 0);
      var velocity = Math.max(sw.vx || 0, vx || 0);
      var topCard = prep.topWrap ? prep.topWrap.card : prep.snap.clone;
      var curMoveX = typeof prep.lastMoveX === 'number' ? prep.lastMoveX : Math.max(0, (sw.boundary || 0) - 18);
      var boundary = curMoveX + 18;
      var prog = Math.max(0, Math.min(1, curMoveX / Math.max(1, w)));
      /* 1.55：位移超 96px 或速度超 0.45px/ms 完成；收尾时长按剩余距离 200–340ms 自适应，无半透明闪烁 */
      var shouldComplete = !cancelled && (curMoveX > 96 || (velocity > 0.45 && curMoveX > 28));
      var canAnimate = typeof topCard.animate === 'function';

      var runPair = function (topFrom, topTo, liveFrom, liveTo, dimFrom, dimTo, dur, onDone) {
        var anims = [];
        var finished = false;
        var timer = 0;
        var finishOnce = function () {
          if (finished) return;
          finished = true;
          window.clearTimeout(timer);
          anims.forEach(function (a) { try { a.cancel(); } catch (err) {} });
          onDone();
        };
        if (!canAnimate || typeof prep.liveEl.animate !== 'function') { finishOnce(); return; }
        var a1 = topCard.animate([
          { transform: 'translate3d(' + Math.round(topFrom) + 'px,0,0)' },
          { transform: 'translate3d(' + Math.round(topTo) + 'px,0,0)' }
        ], { duration: dur, easing: PAGE_EASE, fill: 'both' });
        var a2 = prep.liveEl.animate([
          { transform: 'translate3d(' + Math.round(liveFrom) + 'px,0,0)' },
          { transform: 'translate3d(' + Math.round(liveTo) + 'px,0,0)' }
        ], { duration: dur, easing: PAGE_EASE, fill: 'both' });
        anims.push(a1, a2);
        if (prep.dim) anims.push(prep.dim.animate([{ opacity: dimFrom }, { opacity: dimTo }], { duration: dur, easing: PAGE_EASE, fill: 'both' }));
        var left = anims.length;
        var tick = function () { left -= 1; if (left <= 0) finishOnce(); };
        anims.forEach(function (a) { a.onfinish = tick; });
        timer = window.setTimeout(finishOnce, dur + 120);
      };

      if (shouldComplete) {
        var endC = function () {
          try { if (prep.topWrap) prep.topWrap.dim.style.opacity = '0'; } catch (err) {}
          document.body.classList.remove('m-page-swiping', 'm-page-animating');
          /* 先恢复上级页真身并清理临时装饰，再撤快照舞台；此刻当前页卡片已在屏幕外，零闪跳 */
          if (prep.liveEl) { try { prep.liveEl.style.transform = 'translate3d(0px,0,0)'; prep.liveEl.style.opacity = '1'; } catch (err) {} }
          if (prep.finalize) { try { prep.finalize(); } catch (err) {} }
          if (prep.cleanupLiveDecor) { try { prep.cleanupLiveDecor(); } catch (err) {} }
          try { prep.snap.layer.remove(); } catch (err) {}
          updateFloating();
        };
        var durC = Math.max(200, Math.min(340, Math.round(360 - 200 * prog)));
        runPair(curMoveX, w - prep.snap.rect.left + 16, -0.28 * w * (1 - prog), 0, 0.24 * (1 - prog), 0, durC, endC);
      } else {
        var endB = function () {
          document.body.classList.remove('m-page-swiping');
          /* cardA 在 translateX(0) 完全不透明盖住视口时先恢复真身与清理装饰，最后再撤舞台，避免任何露底 */
          if (prep.cleanupLiveDecor) { try { prep.cleanupLiveDecor(); } catch (err) {} }
          if (prep.restore) { try { prep.restore(); } catch (err) {} }
          try { prep.snap.layer.remove(); } catch (err) {}
          updateFloating();
        };
        runPair(curMoveX, 0, -0.28 * w * (1 - prog), -0.28 * w, 0.24 * (1 - prog), 0.24, 240, endB);
      }
    }
    document.addEventListener('touchend', function (e) { finishSwipe(e, false); }, { capture: true, passive: true });
    document.addEventListener('touchcancel', function (e) { finishSwipe(e, true); }, { capture: true, passive: true });
  }

  function beginInteractiveBack() {
    var h = window.__yb142;
    if (!h || pageAnimating || !inLibraryView() || !canGoBackInLibrary()) return null;
    var editingNow = document.body.classList.contains('m-focus-editor');
    var curEl = editingNow ? editorPanel : libraryPanel;
    var childKey = libKeyForState();
    var childScroll = currentScrollY();
    libScrollMem[childKey] = childScroll;
    var snap = makePanelSnapshot(curEl);
    if (!snap) return null;
    var restore = null;
    var finalize = null;
    var parentKey = null;
    if (editingNow) {
      h.commitCurrentUnit();
      var parentFolder = activeFolderId();
      parentKey = parentFolder ? 'folder:' + parentFolder : 'root';
      suppressEditor = true;
      sync();
      h.renderSidebar();
      h.updateHeader();
      setScrollInstant(libScrollMem[parentKey] || 0);
      restore = function () {
        suppressEditor = false;
        sync();
        h.renderSidebar();
        setScrollInstant(childScroll);
        updateFloating();
      };
      finalize = function () {
        try { h.purgeDraft(null); } catch (e) {}
        h.renderSidebar();
        sync();
        updateFloating();
      };
    } else {
      var childFolderId = activeFolderId();
      var f = h.getFolder ? h.getFolder(childFolderId) : null;
      var parentId = f && f.parentId ? f.parentId : null;
      parentKey = parentId ? 'folder:' + parentId : 'root';
      h.navigateFolder(parentId || null);
      suppressEditor = true;
      sync();
      setScrollInstant(libScrollMem[parentKey] || 0);
      restore = function () {
        h.navigateFolder(childFolderId);
        suppressEditor = true;
        sync();
        setScrollInstant(childScroll);
        updateFloating();
      };
      finalize = function () {
        sync();
        updateFloating();
      };
    }
    var liveTarget = libraryPanel || curEl;
    if (!liveTarget) {
      try { snap.layer.remove(); } catch (e) {}
      if (restore) restore();
      return null;
    }
    document.body.classList.add('m-page-swiping', 'm-page-animating');
    var w = vwWidth();
    var underColor = pageUnderColor();
    prepareStageLayer(snap);
    /* 上层当前页卡片（可跟手右移） */
    var topWrap = wrapStageCard(snap.layer, snap.clone, snap.rect, 2, underColor, true, null);
    /* 下层上级页真身：加 z-index:-1 实色底衬（liveTarget 带 transform 形成 stacking context）和顶部压暗遮罩 */
    var underlay = document.createElement('div');
    underlay.className = 'yb155-gesture-underlay';
    underlay.style.cssText = 'position:absolute;left:-40px;right:-40px;top:-60px;bottom:-80px;z-index:-1;pointer-events:none;background:' + underColor + ';';
    liveTarget.appendChild(underlay);
    var dim = document.createElement('div');
    dim.className = 'yb155-gesture-dim';
    dim.style.cssText = 'position:absolute;left:-40px;right:-40px;top:-60px;bottom:-80px;z-index:9999;pointer-events:none;background:#0b1512;opacity:0.24;';
    liveTarget.appendChild(dim);

    liveTarget.style.transition = 'none';
    liveTarget.style.willChange = 'transform';
    liveTarget.style.opacity = '1';
    liveTarget.style.transform = 'translate3d(' + Math.round(-0.28 * w) + 'px,0,0)';
    topWrap.card.style.transform = 'translate3d(0px,0,0)';
    topWrap.dim.style.opacity = '0';

    var cleanupLiveDecor = function () {
      try { underlay.remove(); } catch (e) {}
      try { dim.remove(); } catch (e) {}
      try {
        liveTarget.style.transform = '';
        liveTarget.style.opacity = '';
        liveTarget.style.willChange = '';
        liveTarget.style.transition = '';
      } catch (e) {}
    };

    return {
      snap: snap,
      topWrap: topWrap,
      dim: dim,
      underlay: underlay,
      cleanupLiveDecor: cleanupLiveDecor,
      liveEl: liveTarget,
      w: w,
      editingNow: editingNow,
      childKey: childKey,
      childScroll: childScroll,
      restore: restore,
      finalize: function () {
        document.body.classList.remove('m-page-animating');
        if (finalize) finalize();
      }
    };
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
    /* 1.47：外观主题改为「静笺 / 经典」双主题 + 静笺 6 色，由 hook147 统一管理，不再按会员等级限制 */
    lastReverted = '';
    return;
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
    /* 1.47：主题弹窗由 hook147 的 __m147RenderThemeGrid 接管（外观卡片 + 强调色），此处不再注入会员锁定角标 */
    return;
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
      /* 1.47：外观主题文案由 hook147 提供（静笺·松青 / 经典） */
      var label147 = (typeof window.__yb147ThemeRowLabel === 'function') ? window.__yb147ThemeRowLabel() : '';
      if (label147) {
        if (themeRow.textContent !== label147) themeRow.textContent = label147;
      } else {
        var saved = '';
        try { saved = localStorage.getItem(THEME_KEY) || ''; } catch (e) { /* ignore */ }
        if (THEME_TITLES[saved]) {
          var label = THEME_TITLES[saved] + '主题';
          if (themeRow.textContent !== label) themeRow.textContent = label;
        }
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

  /* ---------- 1.41 编辑键盘态：保留编辑框内文本位置 / 整页锁定 / 只由系统键盘收起 ---------- */
  var kbState = { open: false, content: false, forceOpen: false, caretRaf: 0, contentScroll: 0 };
  var KB_LOCK_KEY = 'yibei_v141_kb_lock';
  var kbLocked = false;
  try { kbLocked = localStorage.getItem(KB_LOCK_KEY) === '1'; } catch (e) {}

  function isKeyboardEditable(el) {
    if (!el) return false;
    if (el.id === 'editorContent' || el.id === 'titleInput' || el.id === 'clozeAnswerInput') return true;
    return !!(el.closest && el.closest('#editorWorkspace') && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable));
  }

  /* 1.41：取消底部对齐 padding-top；只负责清掉历史遗留内边距 */
  function fitEditorBottom() {
    var editor = document.getElementById('editorContent');
    if (editor) editor.style.removeProperty('padding-top');
  }

  function scheduleEditorFit() {
    if (!document.body.classList.contains('m-kb-content') || kbState.caretRaf) return;
    kbState.caretRaf = window.requestAnimationFrame(function () {
      kbState.caretRaf = 0;
      ensureCaretAboveKeyboard();
    });
  }

  function applyKeyboardClasses(open, content) {
    if (open === kbState.open && content === kbState.content) return;
    var editor = document.getElementById('editorContent');
    var entering = content && !kbState.content;
    if (entering && editor) {
      /* 未拉键盘时编辑框随页面滚动；换算成编辑框内容坐标，键盘弹出后保持在编辑框内的同一位置 */
      var er0 = editor.getBoundingClientRect();
      var pageOffset = Math.max(0, -er0.top);
      kbState.contentScroll = pageOffset + (editor.scrollTop || 0);
    }
    kbState.open = open;
    kbState.content = open && content;
    document.body.classList.toggle('m-kb-open', open);
    document.body.classList.toggle('m-kb-content', kbState.content);
    if (editor) editor.style.removeProperty('padding-top');
    if (kbState.content) {
      window.requestAnimationFrame(function () {
        var ed = document.getElementById('editorContent');
        if (!ed || !document.body.classList.contains('m-kb-content')) return;
        ed.style.removeProperty('padding-top');
        /* 文本保持拉开键盘前在编辑框内的位置：恢复原 scrollTop */
        try { ed.scrollTop = kbState.contentScroll; } catch (e) {}
        /* 若光标确实落到键盘下方，仅做最小滚动让光标可见 */
        ensureCaretAboveKeyboard();
      });
    } else {
      /* 1.42：键盘收起后导航重新出现，rAF 重新同步胶囊宽度，避免「返回」按钮留空/消失 */
      window.requestAnimationFrame(function () {
        if (!document.body.classList.contains('m-kb-open') && window.__yb142) {
          try { window.__yb142.syncNavPill(false); } catch (e) {}
        }
      });
    }
  }

  function syncKeyboardViewport() {
    if (!mq.matches) { applyKeyboardClasses(false, false); return; }
    if (kbLocked) {
      applyKeyboardClasses(false, false);
      document.documentElement.style.removeProperty('--m-vvh');
      return;
    }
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
      if (kbLocked) return;
      var t = e.target;
      if (!isEditorOpen() || !isKeyboardEditable(t)) return;
      kbState.forceOpen = true;
      window.setTimeout(function () { syncKeyboardViewport(); scheduleCaretFollow(); }, 30);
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
        if (!mq.matches || kbLocked) return;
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
          if (kbLocked) return;
          window.setTimeout(function () { scheduleCaretFollow(); }, 0);
        }, true);
      });
      document.addEventListener('selectionchange', function () {
        if (document.body.classList.contains('m-kb-content') && document.activeElement === editor) scheduleCaretFollow();
      }, { passive: true });
      try {
        new MutationObserver(function () {
          if (document.body.classList.contains('m-kb-content')) scheduleCaretFollow();
        }).observe(editor, { childList: true, subtree: true, characterData: true });
      } catch (e) {}

      /* 1.41：点击抽背处不聚焦不拉键盘（由气泡处理）；键盘开启只点系统键盘收起键关闭 */
      editor.addEventListener('touchstart', function (e) {
        if (!mq.matches || !isEditorOpen() || kbLocked) return;
        if (document.body.classList.contains('m-sel-pending')) return;
        var t = e.target;
        if (t && t.closest && t.closest('[data-cloze],[data-flip]')) return;
        if (!document.body.classList.contains('m-kb-open')) {
          kbState.forceOpen = true;
          window.setTimeout(function () { syncKeyboardViewport(); scheduleCaretFollow(); }, 60);
          window.setTimeout(function () { syncKeyboardViewport(); scheduleEditorFit(); }, 320);
        }
      }, { passive: true, capture: true });
    }

    document.addEventListener('touchmove', function (e) {
      if (!document.body.classList.contains('m-kb-open')) return;
      var t = e.target;
      if (t && t.closest && t.closest('#editorContent,.cloze-popover,.color-popover,.editor-toolbar,.modal-root,.popover,#mMoveSheet,#mChipBubble,#mSelConfirm')) return;
      if (e.cancelable) e.preventDefault();
    }, { capture: true, passive: false });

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

  /* ---------- 1.41 键盘锁定胶囊：编辑页内禁止拉起键盘，状态持久记忆 ---------- */
  function syncKbLockState() {
    document.body.classList.toggle('m-kb-lock-on', kbLocked);
    var btn = document.getElementById('mKbLockBtn');
    if (btn) {
      btn.classList.toggle('on', kbLocked);
      btn.setAttribute('aria-checked', kbLocked ? 'true' : 'false');
      var txt = btn.querySelector('.m-kb-lock-text');
      if (txt) txt.textContent = kbLocked ? '键盘已锁' : '键盘锁定';
    }
    var editor = document.getElementById('editorContent');
    if (editor) editor.setAttribute('contenteditable', kbLocked ? 'false' : 'true');
    var title = document.getElementById('titleInput');
    if (title) title.readOnly = kbLocked;
    var ci = document.getElementById('clozeAnswerInput');
    if (ci) ci.readOnly = kbLocked;
    if (kbLocked) {
      var ae = document.activeElement;
      if (ae && isKeyboardEditable(ae) && typeof ae.blur === 'function') { try { ae.blur(); } catch (e) {} }
      kbState.forceOpen = false;
      applyKeyboardClasses(false, false);
      document.documentElement.style.removeProperty('--m-vvh');
    }
  }

  function setupKeyboardLock() {
    var toolbar = document.getElementById('editorToolbar');
    if (!toolbar || document.getElementById('mKbLockBtn')) return;
    var rows = toolbar.querySelectorAll('.tool-row');
    var row = rows[1] || rows[0];
    if (!row) return;
    var btn = document.createElement('button');
    btn.id = 'mKbLockBtn';
    btn.className = 'm-kb-lock' + (kbLocked ? ' on' : '');
    btn.type = 'button';
    btn.setAttribute('role', 'switch');
    btn.setAttribute('aria-checked', kbLocked ? 'true' : 'false');
    btn.title = '键盘锁定：开启后编辑知识点时，任何点击都不会拉起键盘';
    btn.innerHTML = '<span class="m-kb-lock-track" aria-hidden="true"><i></i></span><span class="m-kb-lock-text">键盘锁定</span>';
    row.insertBefore(btn, row.firstChild);
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      kbLocked = !kbLocked;
      try { localStorage.setItem(KB_LOCK_KEY, kbLocked ? '1' : '0'); } catch (err) {}
      syncKbLockState();
      if (mq.matches) toast(kbLocked ? '键盘已锁定：编辑页内点击不会拉起键盘' : '键盘锁定已关闭', 'info', 1800);
    });
    document.addEventListener('focusin', function (e) {
      if (!mq.matches || !kbLocked || !isEditorOpen()) return;
      var t = e.target;
      if (t && isKeyboardEditable(t)) {
        try { t.blur(); } catch (err) {}
        syncKeyboardViewport();
      }
    }, true);
    syncKbLockState();
  }

  /* ---------- 1.41 抽背处（挖空/翻面）点击气泡：不拉键盘，点编辑按钮才编辑 ---------- */
  var chipBubbleState = { chip: null, lastTouch: 0 };

  function closeChipBubble() {
    var bubble = document.getElementById('mChipBubble');
    if (bubble) { bubble.hidden = true; bubble.classList.remove('show'); }
    chipBubbleState.chip = null;
  }

  function positionChipBubble(chip) {
    var bubble = document.getElementById('mChipBubble');
    if (!bubble || !chip) return;
    bubble.style.visibility = 'hidden';
    bubble.hidden = false;
    bubble.classList.add('show');
    var r = chip.getBoundingClientRect();
    var br = bubble.getBoundingClientRect();
    var bw = br.width || 190, bh = br.height || 42;
    var vw = window.innerWidth || document.documentElement.clientWidth || 390;
    var vh = window.innerHeight || document.documentElement.clientHeight || 800;
    var left = Math.max(8, Math.min(vw - bw - 8, r.left + r.width / 2 - bw / 2));
    var top = r.bottom + 9;
    var below = true;
    if (top + bh > vh - 10) { top = Math.max(8, r.top - bh - 9); below = false; }
    bubble.style.left = Math.round(left) + 'px';
    bubble.style.top = Math.round(top) + 'px';
    var arrow = bubble.querySelector('.m-chip-bubble-arrow');
    if (arrow) {
      var ax = Math.max(16, Math.min(bw - 16, r.left + r.width / 2 - left));
      arrow.style.left = Math.round(ax) + 'px';
      /* 1.42：气泡在抽背处下方(below=true)时箭头要朝上指向抽背处；在上方时朝下 */
      arrow.classList.toggle('up', !!below);
    }
    bubble.style.visibility = '';
  }

  function openChipBubble(chip) {
    var bubble = document.getElementById('mChipBubble');
    if (!bubble || !chip) return;
    if (!bubble.hidden && chipBubbleState.chip === chip) { closeChipBubble(); return; }
    if (typeof clearSelMode === 'function') clearSelMode();
    chipBubbleState.chip = chip;
    var pop = document.getElementById('clozePopover');
    if (pop) pop.hidden = true;
    positionChipBubble(chip);
  }

  function setupChipBubble() {
    if (document.getElementById('mChipBubble')) return;
    var bubble = document.createElement('div');
    bubble.id = 'mChipBubble';
    bubble.className = 'm-chip-bubble';
    bubble.hidden = true;
    bubble.innerHTML = '<button type="button" id="mChipBubbleBtn"><svg class="icon icon-sm"><use href="#i-spark"></use></svg><span>编辑该抽背处内容</span></button><i class="m-chip-bubble-arrow" aria-hidden="true"></i>';
    document.body.appendChild(bubble);
    var btn = bubble.querySelector('#mChipBubbleBtn');
    var editor = document.getElementById('editorContent');

    btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    btn.addEventListener('touchstart', function (e) { if (e.stopPropagation) e.stopPropagation(); }, { passive: true });
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      var chip = chipBubbleState.chip;
      closeChipBubble();
      if (!chip) return;
      var ci = document.getElementById('clozeAnswerInput');
      if (kbLocked && ci) ci.readOnly = true;
      try { window.__yb141.editChip(chip); } catch (err) {}
      if (kbLocked) {
        window.setTimeout(function () {
          var input = document.getElementById('clozeAnswerInput');
          if (input) { input.readOnly = true; try { input.blur(); } catch (err) {} }
        }, 60);
      } else {
        /* 1.42：在点击手势内同步聚焦编辑弹窗输入框，确保 iOS 键盘正常弹出且不被瞬间收起 */
        try {
          var inp = document.getElementById('clozeAnswerInput');
          var pop = document.getElementById('clozePopover');
          if (inp && pop && !pop.hidden) inp.focus({ preventScroll: true });
        } catch (err) {}
      }
    });

    if (editor) {
      var tStart = null;
      editor.addEventListener('touchstart', function (e) {
        if (!mq.matches || !isEditorOpen() || !e.touches || e.touches.length !== 1) return;
        var t = e.target;
        var chip = t && t.closest ? t.closest('[data-cloze],[data-flip]') : null;
        if (!chip || !editor.contains(chip)) return;
        if (e.cancelable) e.preventDefault();
        tStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, chip: chip, moved: false };
      }, { capture: true, passive: false });
      editor.addEventListener('touchmove', function (e) {
        if (!tStart || !e.touches || !e.touches.length) return;
        if (Math.abs(e.touches[0].clientX - tStart.x) > 12 || Math.abs(e.touches[0].clientY - tStart.y) > 12) tStart.moved = true;
      }, { capture: true, passive: true });
      editor.addEventListener('touchend', function (e) {
        if (!tStart) return;
        var st = tStart; tStart = null;
        if (st.moved) return;
        if (e.cancelable) e.preventDefault();
        chipBubbleState.lastTouch = Date.now();
        openChipBubble(st.chip);
      }, { capture: true, passive: false });
      editor.addEventListener('touchcancel', function () { tStart = null; }, { capture: true, passive: true });
      editor.addEventListener('mousedown', function (e) {
        if (!mq.matches || !isEditorOpen()) return;
        var chip = e.target && e.target.closest ? e.target.closest('[data-cloze],[data-flip]') : null;
        if (chip && editor.contains(chip)) e.preventDefault();
      }, true);
      editor.addEventListener('click', function (e) {
        if (!mq.matches || !isEditorOpen()) return;
        var chip = e.target && e.target.closest ? e.target.closest('[data-cloze],[data-flip]') : null;
        if (!chip || !editor.contains(chip)) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        if (Date.now() - chipBubbleState.lastTouch < 600) return;
        openChipBubble(chip);
      }, true);
    }

    document.addEventListener('pointerdown', function (e) {
      if (bubble.hidden) return;
      var t = e.target;
      if (t && t.closest && (t.closest('#mChipBubble') || t.closest('[data-cloze],[data-flip]'))) return;
      closeChipBubble();
    }, true);
    document.addEventListener('touchstart', function (e) {
      if (bubble.hidden) return;
      var t = e.target;
      if (t && t.closest && (t.closest('#mChipBubble') || t.closest('[data-cloze],[data-flip]'))) return;
      closeChipBubble();
    }, { capture: true, passive: true });
    window.addEventListener('scroll', function () { if (!bubble.hidden) closeChipBubble(); }, true);
    window.addEventListener('resize', function () { if (!bubble.hidden) closeChipBubble(); }, { passive: true });
  }

  /* ---------- 1.41 挖空/翻面选区模式：有选区直接转；无选区先待选 + 自动选小段 + 错行确认按钮 ---------- */
  var selMode = { kind: null, timer: 0, dragging: false, tap: null };

  function liveEditorRange() {
    var editor = document.getElementById('editorContent');
    var sel = window.getSelection();
    if (!editor || !sel || !sel.rangeCount) return null;
    var r = sel.getRangeAt(0);
    if (!editor.contains(r.startContainer) || !editor.contains(r.endContainer)) return null;
    return r;
  }

  function hideSelConfirm() {
    var btn = document.getElementById('mSelConfirm');
    if (btn) { btn.hidden = true; btn.classList.remove('show'); }
  }

  function clearSelMode() {
    if (selMode.timer) { window.clearTimeout(selMode.timer); selMode.timer = 0; }
    var wasPending = !!selMode.kind;
    selMode.kind = null;
    selMode.dragging = false;
    hideSelConfirm();
    document.body.classList.remove('m-sel-pending');
    if (wasPending) {
      var ed = document.getElementById('editorContent');
      if (ed) ed.setAttribute('contenteditable', kbLocked ? 'false' : 'true');
    }
    ['clozeBtn', 'flipBtn'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) { b.classList.remove('m-tool-pending'); b.removeAttribute('aria-pressed'); }
    });
  }

  function startSelMode(kind) {
    clearSelMode();
    selMode.kind = kind;
    document.body.classList.add('m-sel-pending');
    /* 1.51：进入待选不再把编辑区切成 contenteditable=false（会强制收起键盘）；保持原键盘状态 */
    var btn = document.getElementById(kind === 'cloze' ? 'clozeBtn' : 'flipBtn');
    if (btn) { btn.classList.add('m-tool-pending'); btn.setAttribute('aria-pressed', 'true'); }
    toast('请点击要' + (kind === 'cloze' ? '挖空' : '翻面') + '的文字位置，选好后可拖动两端微调', 'info', 2800);
  }

  function selConfirmRect() {
    var range = liveEditorRange();
    if (!range || range.collapsed) return null;
    var rects = range.getClientRects();
    var rect = null;
    for (var i = 0; i < rects.length; i++) {
      if (rects[i].width > 0 && rects[i].height > 0) rect = rects[i];
    }
    if (!rect) {
      var r = range.getBoundingClientRect();
      if (r && (r.width || r.height)) rect = r;
    }
    return rect;
  }

  function positionSelConfirm() {
    var btn = document.getElementById('mSelConfirm');
    var range = liveEditorRange();
    if (!btn || !range || range.collapsed || !range.toString().trim()) { hideSelConfirm(); return; }
    var rect = selConfirmRect();
    if (!rect || !rect.height) { hideSelConfirm(); return; }
    btn.hidden = false;
    btn.classList.add('show');
    var vw = window.innerWidth || document.documentElement.clientWidth || 390;
    var vh = window.innerHeight || document.documentElement.clientHeight || 800;
    var bw = btn.offsetWidth || 86, bh = btn.offsetHeight || 36;
    var left = Math.max(8, Math.min(vw - bw - 8, rect.right - bw / 2));
    /* 确认按钮必须与选取标错开一行：放在选区末行下方；下方空间不足放上方 */
    var top = rect.bottom + 30;
    if (top + bh > vh - 10) top = Math.max(8, rect.top - bh - 30);
    btn.style.left = Math.round(left) + 'px';
    btn.style.top = Math.round(top) + 'px';
  }

  function scheduleSelConfirm(delay) {
    if (!selMode.kind) return;
    window.clearTimeout(selMode.timer);
    var range = liveEditorRange();
    if (!range || range.collapsed || !range.toString().trim()) { hideSelConfirm(); return; }
    hideSelConfirm();
    selMode.timer = window.setTimeout(function () {
      if (!selMode.kind) return;
      positionSelConfirm();
    }, delay == null ? 260 : delay);
  }

  function selectSmallSegmentAt(x, y) {
    var editor = document.getElementById('editorContent');
    if (!editor) return false;
    var range = null;
    try {
      if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(x, y);
      else if (document.caretPositionFromPoint) {
        var pos = document.caretPositionFromPoint(x, y);
        if (pos) { range = document.createRange(); range.setStart(pos.offsetNode, pos.offset); range.collapse(true); }
      }
    } catch (e) { range = null; }
    if (!range || !editor.contains(range.startContainer)) return false;
    var node = range.startContainer;
    var off = range.startOffset;
    if (node.nodeType !== 3) {
      try {
        var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null);
        var tx = walker.nextNode();
        if (!tx) return false;
        node = tx; off = 0;
      } catch (e) { return false; }
    }
    var text = node.nodeValue || '';
    if (!text) return false;
    var p = Math.max(0, Math.min(text.length, off));
    var punct = /[\s，。、；：！？,.!?;:()（）\[\]【】“”‘’"'《》<>—\-]/;
    var isWord = function (c) { return /[A-Za-z0-9_]/.test(c); };
    var start = p, end = p;
    if ((p < text.length && isWord(text[p])) || (p > 0 && isWord(text[p - 1]))) {
      while (start > 0 && isWord(text[start - 1])) start--;
      while (end < text.length && isWord(text[end])) end++;
      if (end - start > 16) { start = Math.max(start, p - 8); end = Math.min(end, start + 16); }
    } else {
      start = Math.max(0, p - 2);
      end = Math.min(text.length, p + 2);
      while (start > 0 && !punct.test(text[start - 1]) && p - start < 3) start--;
      while (end < text.length && !punct.test(text[end]) && end - p < 3) end++;
      if (end <= start) {
        if (p > 0) { start = Math.max(0, p - 1); end = Math.min(text.length, p + 1); }
        else { start = 0; end = Math.min(text.length, 2); }
      }
      if (end - start > 8) end = start + 8;
    }
    if (end <= start) return false;
    try {
      var r = document.createRange();
      r.setStart(node, start);
      r.setEnd(node, end);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      if (window.__yb141 && window.__yb141.setSavedRange) window.__yb141.setSavedRange(r);
      scheduleSelConfirm(280);
      return true;
    } catch (e) { return false; }
  }

  function finalizeSelMode() {
    var kind = selMode.kind;
    var range = liveEditorRange();
    if (!kind) return;
    if (!range || range.collapsed || !range.toString().trim()) {
      toast('请先选取要' + (kind === 'cloze' ? '挖空' : '翻面') + '的文字', 'info', 2200);
      return;
    }
    clearSelMode();
    try { if (window.__yb141 && window.__yb141.setSavedRange) window.__yb141.setSavedRange(range); } catch (e) {}
    if (window.__yb141 && window.__yb141.baseMark) window.__yb141.baseMark(kind);
  }

  function handleChipToolbar(kind) {
    var live = liveEditorRange();
    var hasSel = !!(live && !live.collapsed && live.toString().trim());
    if (hasSel) {
      clearSelMode();
      try { if (window.__yb141 && window.__yb141.setSavedRange) window.__yb141.setSavedRange(live); } catch (e) {}
      if (window.__yb141 && window.__yb141.baseMark) window.__yb141.baseMark(kind);
      return;
    }
    if (kbLocked) {
      toast('键盘已锁定，请先关闭「键盘锁定」再选取文字', 'info', 2400);
      return;
    }
    if (selMode.kind === kind) {
      clearSelMode();
      toast('已取消，未设置抽背处', 'info', 1600);
      return;
    }
    startSelMode(kind);
  }

  function setupSelectionMode() {
    var btn = document.createElement('button');
    btn.id = 'mSelConfirm';
    btn.type = 'button';
    btn.className = 'm-sel-confirm';
    btn.hidden = true;
    btn.innerHTML = '<svg class="icon icon-sm"><use href="#i-check"></use></svg><span>确认</span>';
    document.body.appendChild(btn);

    btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    btn.addEventListener('touchstart', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    btn.addEventListener('touchend', function (e) {
      if (!selMode.kind) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      finalizeSelMode();
    }, { passive: false });
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      finalizeSelMode();
    });

    /* 1.51：点工具栏挖空/翻面时不让按钮抢走编辑区焦点（键盘开着继续开、关着仍关） */
    var lastToolbarClickAt = 0;
    var toolbarPointerDownAt = 0;
    document.addEventListener('pointerdown', function (e) {
      if (!mq.matches || !isEditorOpen() || kbLocked) return;
      var t = e.target;
      if (!t || !t.closest || !t.closest('#clozeBtn,#flipBtn')) return;
      var ed = document.getElementById('editorContent');
      var ae = document.activeElement;
      if (!ed || !ae) return;
      if (ae === ed || ed.contains(ae) || (ae.closest && ae.closest('[data-cloze],[data-flip]'))) {
        e.preventDefault();
        toolbarPointerDownAt = Date.now();
      }
    }, true);
    document.addEventListener('mousedown', function (e) {
      if (!mq.matches || !isEditorOpen() || kbLocked) return;
      var t = e.target;
      if (!t || !t.closest || !t.closest('#clozeBtn,#flipBtn')) return;
      var ed = document.getElementById('editorContent');
      var ae = document.activeElement;
      if (!ed || !ae) return;
      if (ae === ed || ed.contains(ae) || (ae.closest && ae.closest('[data-cloze],[data-flip]'))) {
        e.preventDefault();
      }
    }, true);
    /* iOS 等触屏环境：pointerdown 被阻止后可能不派发 click；若 320ms 内没有 click 则补一次 */
    document.addEventListener('pointerup', function (e) {
      if (!toolbarPointerDownAt || e.pointerType === 'mouse') return;
      var t = e.target;
      if (!t || !t.closest) return;
      var tb = t.closest('#clozeBtn,#flipBtn');
      if (!tb) return;
      var downAt = toolbarPointerDownAt;
      toolbarPointerDownAt = 0;
      window.setTimeout(function () {
        if (lastToolbarClickAt < downAt) handleChipToolbar(tb.id === 'clozeBtn' ? 'cloze' : 'flip');
      }, 320);
    }, true);

    /* 工具栏挖空/翻面键：捕获阶段先于原逻辑，决定直接转换还是进入待选 */
    document.addEventListener('click', function (e) {
      if (!mq.matches || !isEditorOpen()) return;
      var t = e.target;
      if (!t || !t.closest) return;
      var tb = t.closest('#clozeBtn,#flipBtn');
      if (!tb) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      lastToolbarClickAt = Date.now();
      toolbarPointerDownAt = 0;
      handleChipToolbar(tb.id === 'clozeBtn' ? 'cloze' : 'flip');
    }, true);

    /* 待选状态：点编辑区文字自动选一小段（不拉键盘，不触发原编辑点击） */
    document.addEventListener('click', function (e) {
      if (!mq.matches || !selMode.kind || !isEditorOpen()) return;
      var t = e.target;
      var editor = document.getElementById('editorContent');
      if (!editor || !t || !t.closest) return;
      if (!editor.contains(t)) return;
      if (t.closest('[data-cloze],[data-flip]')) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      var x = e.clientX, y = e.clientY;
      if ((!x && !y) && selMode.tap) { x = selMode.tap.x; y = selMode.tap.y; }
      if (!selectSmallSegmentAt(x, y)) scheduleSelConfirm(280);
    }, true);

    /* 选区变化/拖动时确认按钮隐藏，停下约 260ms 后再弹出 */
    document.addEventListener('selectionchange', function () {
      if (!mq.matches || !selMode.kind) return;
      var r = liveEditorRange();
      if (r && !r.collapsed && r.toString().trim()) {
        hideSelConfirm();
        scheduleSelConfirm(260);
      } else {
        hideSelConfirm();
      }
    }, { passive: true });

    ['touchstart', 'pointerdown'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        if (!mq.matches || !selMode.kind) return;
        var t = e.target;
        if (t && t.closest && t.closest('#mSelConfirm')) return;
        hideSelConfirm();
        selMode.dragging = true;
        if (selMode.timer) { window.clearTimeout(selMode.timer); selMode.timer = 0; }
      }, { capture: true, passive: true });
    });
    ['touchmove', 'pointermove'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        if (!mq.matches || !selMode.kind || !selMode.dragging) return;
        hideSelConfirm();
        if (selMode.timer) { window.clearTimeout(selMode.timer); selMode.timer = 0; }
      }, { capture: true, passive: true });
    });
    ['touchend', 'touchcancel', 'pointerup', 'pointercancel'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        if (!mq.matches || !selMode.kind) return;
        if (e.touches && e.touches.length) return;
        if (e.changedTouches && e.changedTouches[0]) {
          selMode.tap = { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
        }
        if (selMode.dragging) {
          selMode.dragging = false;
          scheduleSelConfirm(240);
        }
      }, { capture: true, passive: true });
    });
    window.addEventListener('resize', function () {
      if (selMode.kind) {
        var b = document.getElementById('mSelConfirm');
        if (b && !b.hidden) positionSelConfirm();
      }
    }, { passive: true });
  }

  /* ---------- 1.41 长按归纳夹 0.7 秒：弹出确认删除 ---------- */
  function setupFolderLongPress() {
    var press = null;
    function cancel() {
      if (press && press.timer) window.clearTimeout(press.timer);
      press = null;
    }
    function start(e, id, x, y) {
      cancel();
      press = {
        id: id, x: x, y: y,
        timer: window.setTimeout(function () {
          var cur = press;
          press = null;
          if (!cur) return;
          if (!mq.matches || isMultiSelect()) return;
          try { if (navigator.vibrate) navigator.vibrate(18); } catch (err) {}
          window.__m141FolderLongPress = { id: cur.id, at: Date.now() };
          if (window.__yb141 && window.__yb141.deleteFolder) window.__yb141.deleteFolder(cur.id);
        }, 700)
      };
    }
    document.addEventListener('pointerdown', function (e) {
      if (!mq.matches || isEditorOpen()) return;
      if (e.pointerType === 'touch') return;
      if (e.button !== undefined && e.button !== 0) return;
      var row = e.target && e.target.closest ? e.target.closest('#unitList [data-folder-row]') : null;
      if (!row || isMultiSelect() || isEditorOpen()) return;
      start(e, row.getAttribute('data-folder-row'), e.clientX, e.clientY);
    }, true);
    document.addEventListener('pointermove', function (e) {
      if (!press) return;
      if (Math.abs(e.clientX - press.x) > 10 || Math.abs(e.clientY - press.y) > 10) cancel();
    }, true);
    document.addEventListener('pointerup', cancel, true);
    document.addEventListener('pointercancel', cancel, true);

    document.addEventListener('touchstart', function (e) {
      if (!mq.matches || !e.touches || e.touches.length !== 1) { cancel(); return; }
      var row = e.target && e.target.closest ? e.target.closest('#unitList [data-folder-row]') : null;
      if (!row || isMultiSelect() || isEditorOpen()) return;
      var t = e.touches[0];
      start(e, row.getAttribute('data-folder-row'), t.clientX, t.clientY);
    }, { capture: true, passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!press || !e.touches || !e.touches.length) return;
      var t = e.touches[0];
      if (Math.abs(t.clientX - press.x) > 10 || Math.abs(t.clientY - press.y) > 10) cancel();
    }, { capture: true, passive: true });
    document.addEventListener('touchend', cancel, { capture: true, passive: true });
    document.addEventListener('touchcancel', cancel, { capture: true, passive: true });

    /* 长按触发后吞掉随后那次 click，避免同时进入归纳夹 */
    document.addEventListener('click', function (e) {
      var info = window.__m141FolderLongPress;
      var row = e.target && e.target.closest ? e.target.closest('#unitList [data-folder-row]') : null;
      if (info && row && Date.now() - info.at < 900 && row.getAttribute('data-folder-row') === info.id) {
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      }
    }, true);
    document.addEventListener('contextmenu', function (e) {
      var row = e.target && e.target.closest ? e.target.closest('#unitList [data-folder-row]') : null;
      if (row && mq.matches) e.preventDefault();
    }, true);
  }

  /* 1.45：删除应用内假通知横幅，只保留原生系统定时通知桥（设置页可开关/改时间） */
  var pushState = { lastDue: -1, lastSent: 0 };

  function showStatusPush() {
    return;
  }

  function notifyDueIfChanged(force) {
    if (!window.__yb139) return;
    var due = 0;
    try { due = window.__yb139.dueCount(); } catch (e) { due = 0; }
    if (!force && due === pushState.lastDue && Date.now() - pushState.lastSent < 60000) return;
    pushState.lastDue = due;
    pushState.lastSent = Date.now();
    try { window.__yb139.notifyDue(); } catch (e) {}
  }

  function setupStatusPush() {
    if (!mq.matches) return;
    try { var old = document.getElementById('mStatusPush'); if (old) old.remove(); } catch (e) {}
    window.setTimeout(function () { notifyDueIfChanged(true); }, 1200);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) window.setTimeout(function () { notifyDueIfChanged(true); }, 400);
      else {
        /* 进入后台前同步一次到期数量，原生壳据此重排定时通知 */
        try { window.__yb139.notifyDue(); } catch (e) {}
      }
    });
  }

  /* ---------- 主点击拦截（捕获阶段） ---------- */
  function chosen(node, selector) {
    return node && node.closest ? node.closest(selector) : null;
  }

  /* 1.42：底部导航单击当前键不刷新；快速双击刷新当前视图
     1.45：取消双击刷新（长按拖动由 hook145 接管，松手切换由本监听配合） */
  function refreshViewWithFeedback(view) {
    /* 1.45 保留空实现，避免旧调用路径意外触发刷新 */
  }

  function onDocumentClick(event) {
    if (!mq.matches) return;
    var t = event.target;
    var h = window.__yb142;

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

    /* 3) 底部导航：当前键单击不刷新（1.45 已取消双击刷新）；知识库返回态单击仍执行返回 */
    var navBtn = chosen(t, '.nav-btn[data-view]');
    if (navBtn) {
      if (window.__m145NavDragSuppressUntil && Date.now() < window.__m145NavDragSuppressUntil) {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        return;
      }
      var view = navBtn.getAttribute('data-view') || '';
      var curView = h && h.currentView ? h.currentView() : '';
      if (view === 'library' && inLibraryView() && canGoBackInLibrary()) {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        goBackInLibraryAnimated();
        return;
      }
      if (view === 'profile' && curView === 'settings') {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        popSettingsView();
        return;
      }
      if (view === curView) {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        return;
      }
      return;
    }

    /* 3.1) 设置页返回 → 我的，带平移转场 */
    if (chosen(t, '[data-settings-back]')) {
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      popSettingsView();
      return;
    }

    /* 3.2) 我的 → 设置：旧页左移、设置页从右缘左移入场 */
    if (chosen(t, '[data-profile-action="settings"]')) {
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      pushSettingsView();
      return;
    }

    /* 4) 知识库逐层浏览：进入下级/返回上级全部走双页平移转场 */
    if (!inLibraryView()) return;

    /* 长按删除归纳夹后吞掉随后的 click，不进入归纳夹 */
    var longInfo = window.__m141FolderLongPress;
    if (longInfo && Date.now() - longInfo.at < 900) {
      var pressedRow = chosen(t, '#unitList [data-folder-row]');
      if (pressedRow && pressedRow.getAttribute('data-folder-row') === longInfo.id) return;
    }

    var folderRow = chosen(t, '#unitList [data-folder-row]');
    if (folderRow) {
      if (isMultiSelect()) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      pushIntoFolder(folderRow.getAttribute('data-folder-row'));
      return;
    }

    var crumb = chosen(t, '#folderCrumbs [data-folder-nav]');
    if (crumb) {
      if (isMultiSelect()) return;
      var targetFolder = crumb.getAttribute('data-folder-nav') || null;
      var nowFolder = activeFolderId();
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      if (!targetFolder) {
        if (nowFolder) popToFolder(null, 'back');
      } else if (targetFolder !== nowFolder) {
        popToFolder(targetFolder, 'back');
      }
      return;
    }

    var backBtn = chosen(t, '[data-folder-back]');
    if (backBtn) {
      if (isMultiSelect()) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      goBackInLibraryAnimated();
      return;
    }

    var newBtn = chosen(t, '#newUnitBtn') || chosen(t, '#emptyNewBtn');
    if (newBtn) {
      if (!activeFolderId()) return; /* 没有打开归纳夹时让原逻辑给出提示 */
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      pushIntoEditor(function () { if (h) h.createUnit(); }, true);
      return;
    }

    var unitRow = chosen(t, '#unitList [data-unit-id]');
    if (unitRow && !isMultiSelect()) {
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      var uid = unitRow.getAttribute('data-unit-id');
      pushIntoEditor(function () { if (h) h.selectUnit(uid); });
      return;
    }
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
    try {
      if (window.__yb142) window.__yb142.navigateFolder(null);
      else { var root = document.querySelector('#folderCrumbs [data-folder-nav=""]'); if (root) root.click(); }
    } catch (e) {}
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
    setupKeyboardLock();
    setupChipBubble();
    setupSelectionMode();
    setupFolderLongPress();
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
  window.__yb141UI = { isKbLocked: function () { return kbLocked; }, clearSelMode: clearSelMode, openChipBubble: openChipBubble, closeChipBubble: closeChipBubble, selectSmallSegmentAt: selectSmallSegmentAt, positionSelConfirm: positionSelConfirm };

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

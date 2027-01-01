/* ==========================================================================
   医背 1.58 · 拍板版优化（用户已拍定方案后执行）
   注入顺序：hook154 → hook155 → hook156 → hook157 → hook158（主 IIFE 内、boot 之前）
   范围（严格对齐拍板口径）：
   1) 抽背图片：正文未设翻面的普通图直接清晰显示；设了翻面的图片翻面后（弹窗与行内）正常显示原图；
      点击抽背中的内容图片放大 → 支持双指缩放 → 再次单击图片退出。
   2) 剂量尺移入知识点编辑器作为药物剂量库（点 + 线段；点线段弹紧邻小窗填推荐剂量，如 20～40mg/kg）；
      功能区支持「儿童体重计算」与「年龄/体重选药计算」：输入年龄或体重 → 选药物（手动添加 或 同步知识点内剂量尺）→
      显示儿童年龄、体重、算出剂量、规格换算比例（算出剂量 ÷ 标准剂量）与每日次数。
   3) 第 2/3/5(入口在复习档案顶部)/6/8 项维持 1.57 已验收逻辑不动；第 4 项灵动岛在原生层补到点定时器。
   ========================================================================== */
(function __ybHook158Init() {
  'use strict';
  if (window.__ybV158Booted) return;
  window.__ybV158Booted = true;

  var VERSION_158 = '1.58';
  var BUILD_158 = 212;
  var SCALE_KEY_158 = 'yibei_v158_dose_scales_v1';
  var MANUAL_DRUG_KEY_158 = 'yibei_v158_manual_drugs_v1';
  var LEGACY_DRUG_KEY_157 = 'yibei_v157_med_library_v1';
  var PLACEHOLDER_A = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';
  var PLACEHOLDER_B = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  function byId(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtN(n, digits) {
    if (n == null || !isFinite(Number(n))) return '—';
    var d = digits == null ? 2 : digits;
    var s = Number(n).toFixed(d);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  }
  function toast158(text, type) {
    try { if (typeof showToast === 'function') { showToast(text, type || 'info', 2400); return; } } catch (e) {}
    try { var t = document.createElement('div'); t.textContent = text; t.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:9000;background:#183e34;color:#fff;padding:9px 15px;border-radius:12px;font-size:13px;'; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2300); } catch (e) {}
  }
  function readLS(key, fallback) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }
  function writeLS(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { toast158('浏览器存储空间不足，未能写入', 'error'); return false; }
  }
  function cloneJson(v) { return JSON.parse(JSON.stringify(v)); }
  function uid158(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
  function kbBottomOffset158() {
    var innerH = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 874;
    var vv = window.visualViewport;
    if (vv && vv.height) return Math.max(0, innerH - (vv.height + (vv.offsetTop || 0)));
    return 0;
  }
  function kbTop158() {
    var innerH = window.innerHeight || 874;
    return innerH - kbBottomOffset158();
  }

  /* ======================================================================
     PART A · 抽背图片全链路（普通正文图 + 翻面图 + 点击查看原图/双指缩放/单击退出）
     ====================================================================== */
  function isPlaceholderSrc158(src) {
    if (!src) return true;
    if (src.indexOf('yibei-media:') === 0) return true;
    if (src === PLACEHOLDER_A || src === PLACEHOLDER_B) return true;
    if (src.indexOf('data:image/gif;base64,') === 0 && src.length < 160) return true;
    return false;
  }
  function isDirectImgUrl158(u) {
    if (!u || typeof u !== 'string') return false;
    if (u.indexOf('data:image/') === 0) return !isPlaceholderSrc158(u);
    return u.indexOf('blob:') === 0 || u.indexOf('https://') === 0 || u.indexOf('http://') === 0 || u.indexOf('yibei://') === 0;
  }
  function tokenMid158(src) {
    return src && src.indexOf('yibei-media:') === 0 ? src.slice(12) : '';
  }
  function imgRefFromEl158(el) {
    if (!el) return { mid: '', src: '', blobSrc: '' };
    var raw = el.getAttribute('src') || '';
    var mid = el.getAttribute('data-media-id') || tokenMid158(raw) || '';
    var src = (!isPlaceholderSrc158(raw) && /^(data:image\/|https?:\/\/|yibei:\/\/)/i.test(raw)) ? raw : '';
    var blobSrc = raw.indexOf('blob:') === 0 ? raw : '';
    return { mid: mid, src: src, blobSrc: blobSrc };
  }

  var fullUrlCache158 = Object.create(null);
  var inflight158 = Object.create(null);

  function resolveFullUrl158(mid, cb) {
    if (!mid) return '';
    var cached = fullUrlCache158[mid];
    if (isDirectImgUrl158(cached)) { if (cb) { try { cb(cached); } catch (e) {} } return cached; }
    var syncU = '';
    try {
      if (window.__ybMedia154 && window.__ybMedia154.resolveUrl) {
        var ru = window.__ybMedia154.resolveUrl('yibei-media:' + mid, 'full');
        if (isDirectImgUrl158(ru)) syncU = ru;
      }
    } catch (e) {}
    if (syncU) {
      fullUrlCache158[mid] = syncU;
      if (cb) { try { cb(syncU); } catch (e) {} }
      return syncU;
    }
    if (cb) {
      if (!inflight158[mid]) inflight158[mid] = [];
      inflight158[mid].push(cb);
    }
    if (!inflight158[mid + '__loading']) {
      inflight158[mid + '__loading'] = true;
      var finish = function (u) {
        var okUrl = isDirectImgUrl158(u) ? u : '';
        if (okUrl) fullUrlCache158[mid] = okUrl;
        var list = inflight158[mid] || [];
        delete inflight158[mid];
        inflight158[mid + '__loading'] = false;
        list.forEach(function (fn) { try { fn(okUrl); } catch (e) {} });
      };
      try {
        if (window.__ybMedia154 && window.__ybMedia154.urlForToken) {
          Promise.resolve(window.__ybMedia154.urlForToken('yibei-media:' + mid, 'full')).then(function (u) {
            if (isDirectImgUrl158(u)) finish(u);
            else {
              Promise.resolve(window.__ybMedia154.urlForToken('yibei-media:' + mid, 'thumb')).then(finish, function () { finish(''); });
            }
          }, function () {
            Promise.resolve(window.__ybMedia154.urlForToken('yibei-media:' + mid, 'thumb')).then(finish, function () { finish(''); });
          });
        } else {
          setTimeout(function () { finish(''); }, 300);
        }
      } catch (e) { finish(''); }
    }
    return '';
  }

  function setImgFullByMid158(img, mid, u) {
    if (!img || !mid || !u) return;
    if (!img.isConnected) return;
    if (img.getAttribute('data-yb158-media') !== mid && img.getAttribute('data-media-id') !== mid) return;
    if (img.getAttribute('src') !== u) {
      img.__yb158SettingSrc = true;
      try { img.setAttribute('src', u); } finally { setTimeout(function () { img.__yb158SettingSrc = false; }, 0); }
    }
  }

  function hydrateReviewImages158() {
    var rc = byId('reviewContent');
    if (rc && rc.querySelectorAll) {
      var imgs = rc.querySelectorAll('img');
      for (var i = 0; i < imgs.length; i++) {
        (function (im) {
          var mid = im.getAttribute('data-yb158-media') || im.getAttribute('data-media-id') || tokenMid158(im.getAttribute('src'));
          if (!mid) return;
          if (im.getAttribute('data-yb158-media') !== mid) im.setAttribute('data-yb158-media', mid);
          if (!im.getAttribute('data-media-id')) im.setAttribute('data-media-id', mid);
          var cached = fullUrlCache158[mid];
          if (isDirectImgUrl158(cached)) {
            setImgFullByMid158(im, mid, cached);
            return;
          }
          var syncU = resolveFullUrl158(mid, function (u) { setImgFullByMid158(im, mid, u); });
          if (syncU && isDirectImgUrl158(syncU)) setImgFullByMid158(im, mid, syncU);
        })(imgs[i]);
      }
    }
  }

  /* 让抽背 DOM 里每张普通图、翻面图都带上可靠的 data-media-id / src */
  function buildReviewContentFixed158(unit, built) {
    if (!built || typeof built.html !== 'string' || !unit || typeof unit.html !== 'string') return built;
    try {
      var st = document.createElement('template');
      st.innerHTML = unit.html;

      var allChips = Array.from(st.content.querySelectorAll('[data-flip]'));
      var chipById = Object.create(null);
      var chipList = allChips.map(function (chip, idx) {
        var kind = chip.getAttribute('data-flip-kind') || 'text';
        var imEl = chip.tagName === 'IMG' ? chip : chip.querySelector('img');
        var info = imgRefFromEl158(imEl);
        var dsrc = chip.getAttribute('data-image-src') || '';
        if (!info.mid && tokenMid158(dsrc)) info.mid = tokenMid158(dsrc);
        if (!info.src && dsrc.indexOf('data:image/') === 0 && !isPlaceholderSrc158(dsrc)) info.src = dsrc;
        if (!info.src && dsrc.indexOf('https://') === 0) info.src = dsrc;
        if (dsrc.indexOf('blob:') === 0) info.blobSrc = dsrc;
        var ans = (chip.getAttribute('data-answer') || chip.getAttribute('data-flip') || '').trim();
        var item = {
          idx: idx,
          id: chip.getAttribute('data-id') || '',
          kind: kind,
          info: info,
          hasImg: !!(info.mid || info.src || info.blobSrc) || kind === 'image',
          ans: ans
        };
        if (item.id && !chipById[item.id]) chipById[item.id] = item;
        return item;
      });

      var plainSrcList = Array.from(st.content.querySelectorAll('img')).filter(function (im) {
        return !im.closest('[data-flip]');
      }).map(imgRefFromEl158);

      var tpl = document.createElement('template');
      tpl.innerHTML = built.html;

      var wraps = Array.from(tpl.content.querySelectorAll('.flip-wrap'));
      wraps.forEach(function (wrap, wi) {
        var fid = wrap.getAttribute('data-fid') || wrap.getAttribute('data-fid') || '';
        var srcItem = (fid && chipById[fid]) ? chipById[fid] : chipList[wi];
        if (!srcItem) return;
        if (!srcItem.hasImg && srcItem.kind !== 'image') return;

        wrap.setAttribute('data-flip-kind', 'image');
        if (wrap.dataset) wrap.dataset.flipKind = 'image';
        wrap.classList.add('image-flip', 'media-flip');
        wrap.setAttribute('data-yb158-flip-img', '1');
        if (srcItem.info.mid) {
          wrap.setAttribute('data-flip-media-id', srcItem.info.mid);
          wrap.setAttribute('data-yb158-mid', srcItem.info.mid);
        }

        var ansEl = wrap.querySelector('.flip-answer');
        if (!ansEl) {
          ansEl = document.createElement('span');
          ansEl.className = 'flip-answer';
          var badge = wrap.querySelector('.flip-rating-badge');
          if (badge) wrap.insertBefore(ansEl, badge); else wrap.appendChild(ansEl);
        }
        ansEl.textContent = '';
        var th = document.createElement('img');
        th.className = 'review-flip-image yb158-review-img';
        th.alt = '知识点图片';
        th.setAttribute('data-yb158-review-img', '1');
        if (srcItem.info.mid) {
          th.setAttribute('data-media-id', srcItem.info.mid);
          th.setAttribute('data-yb158-media', srcItem.info.mid);
        }
        var initSrc = srcItem.info.src || fullUrlCache158[srcItem.info.mid] || srcItem.info.blobSrc || PLACEHOLDER_B;
        if (!isDirectImgUrl158(initSrc)) initSrc = srcItem.info.blobSrc || PLACEHOLDER_B;
        th.setAttribute('src', initSrc);
        ansEl.appendChild(th);
        if (srcItem.kind !== 'image' && srcItem.ans && srcItem.ans !== '图片') {
          var cap = document.createElement('span');
          cap.className = 'yb158-flip-caption-text';
          cap.textContent = srcItem.ans;
          ansEl.appendChild(cap);
        }
      });

      var plainImgs = Array.from(tpl.content.querySelectorAll('img')).filter(function (im) {
        return !im.closest('.flip-wrap');
      });
      plainImgs.forEach(function (im, pi) {
        var ref = plainSrcList[pi] || { mid: '', src: '', blobSrc: '' };
        var mid = im.getAttribute('data-media-id') || ref.mid || tokenMid158(im.getAttribute('src')) || '';
        im.setAttribute('class', ((im.getAttribute('class') || '') + ' yb158-plain-img').trim());
        im.setAttribute('data-yb158-plain-img', '1');
        im.setAttribute('loading', 'eager');
        if (mid) {
          im.setAttribute('data-media-id', mid);
          im.setAttribute('data-yb158-media', mid);
          var fu = fullUrlCache158[mid];
          if (isDirectImgUrl158(fu)) im.setAttribute('src', fu);
          else {
            var cur = im.getAttribute('src') || '';
            if (!isDirectImgUrl158(cur)) im.setAttribute('src', ref.src || ref.blobSrc || PLACEHOLDER_B);
          }
        } else if (ref.src && isDirectImgUrl158(ref.src)) {
          im.setAttribute('src', ref.src);
        }
      });

      return Object.assign({}, built, { html: tpl.innerHTML });
    } catch (e) {
      return built;
    }
  }

  if (typeof buildReviewContent === 'function') {
    var __prevBuildReviewContent158 = buildReviewContent;
    buildReviewContent = function (unit) {
      var built = __prevBuildReviewContent158.apply(this, arguments);
      try { return buildReviewContentFixed158(unit, built); } catch (e) { return built; }
    };
  }

  if (typeof renderReviewUnit === 'function') {
    var __prevRenderReviewUnit158 = renderReviewUnit;
    renderReviewUnit = function () {
      var r = __prevRenderReviewUnit158.apply(this, arguments);
      try {
        hydrateReviewImages158();
        setTimeout(hydrateReviewImages158, 80);
        setTimeout(hydrateReviewImages158, 380);
      } catch (e) {}
      return r;
    };
  }

  /* 防止 storage154 的 hydrateAll 把抽背图又改回 440px thumbUrl：rAF 合并恢复全尺寸缓存 URL（幂等，不循环） */
  var guardRaf158 = 0;
  function scheduleReviewGuard158() {
    if (guardRaf158) return;
    guardRaf158 = requestAnimationFrame(function () {
      guardRaf158 = 0;
      try { hydrateReviewImages158(); } catch (e) {}
    });
  }
  try {
    var reviewStageEl = byId('reviewStage');
    if (reviewStageEl && typeof MutationObserver === 'function') {
      var obsReview158 = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          var t = m.target;
          if (m.type === 'attributes' && t && t.__yb158SettingSrc) continue;
          scheduleReviewGuard158();
          break;
        }
      });
      obsReview158.observe(reviewStageEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    }
  } catch (e) {}

  /* 翻面弹窗：翻面后在 #flipDialogAnswer 里稳定显示清晰原图（幂等：已存在目标 img 只补 src，不反复重建 DOM） */
  var modalTimers158 = [];
  var curModalFid158 = '';
  function findFlipWrapByFid158(fid) {
    var rc = byId('reviewContent');
    if (!rc) return null;
    var all = rc.querySelectorAll('.flip-wrap');
    for (var i = 0; i < all.length; i++) {
      if (String(all[i].getAttribute('data-fid') || '') === String(fid)) return all[i];
    }
    return null;
  }
  function bestImgUrlInWrap158(wrap) {
    var mid = wrap.getAttribute('data-flip-media-id') || wrap.getAttribute('data-yb158-mid') || '';
    var th = wrap.querySelector('.review-flip-image');
    if (!mid && th) mid = th.getAttribute('data-media-id') || '';
    var direct = '';
    if (th) {
      var s = th.getAttribute('src') || '';
      if (isDirectImgUrl158(s)) direct = s;
    }
    if (mid) {
      var u = resolveFullUrl158(mid, function (realU) { applyDialogImageUrl158(realU); });
      if (isDirectImgUrl158(u)) direct = u;
    }
    return { mid: mid, url: direct };
  }
  function applyDialogImageUrl158(u) {
    if (!u || !isDirectImgUrl158(u)) return;
    var root = byId('flipModalRoot');
    if (!root || root.hidden) return;
    var wrap = findFlipWrapByFid158(curModalFid158);
    if (!wrap) return;
    var ans = byId('flipDialogAnswer');
    if (!ans) return;
    var img = ans.querySelector('img.yb158-flip-full');
    if (img && img.getAttribute('src') !== u) img.setAttribute('src', u);
  }
  function syncFlipDialog158(fid) {
    var root = byId('flipModalRoot');
    if (!root || root.hidden) return;
    var wrap = findFlipWrapByFid158(fid);
    if (!wrap) return;
    var kind = wrap.getAttribute('data-flip-kind') || (wrap.dataset && wrap.dataset.flipKind) || 'text';
    var isImg = wrap.getAttribute('data-yb158-flip-img') === '1' || kind === 'image' || !!wrap.getAttribute('data-flip-media-id') || !!wrap.querySelector('.review-flip-image');
    if (!isImg) return;
    var ans = byId('flipDialogAnswer');
    if (!ans) return;
    var best = bestImgUrlInWrap158(wrap);

    var img = ans.querySelector('img.yb158-flip-full');
    if (!img) {
      ans.textContent = '';
      img = document.createElement('img');
      img.className = 'flip-dialog-image yb158-flip-full';
      img.alt = '知识点图片';
      if (best.mid) img.setAttribute('data-media-id', best.mid);
      ans.appendChild(img);
      var capSrc = wrap.querySelector('.yb158-flip-caption-text');
      if (capSrc && (capSrc.textContent || '').trim()) {
        var cap = document.createElement('div');
        cap.className = 'yb158-flip-dialog-caption';
        cap.textContent = capSrc.textContent;
        ans.appendChild(cap);
      }
    }
    if (best.url && img.getAttribute('src') !== best.url) {
      img.setAttribute('src', best.url);
    } else if (!img.getAttribute('src')) {
      img.setAttribute('src', PLACEHOLDER_B);
    }
    ans.classList.add('yb157-flip-image-ready', 'yb158-flip-ready');
    hydrateReviewImages158();
  }

  if (typeof openFlipDialog === 'function') {
    var __prevOpenFlipDialog158 = openFlipDialog;
    openFlipDialog = function (fid) {
      var ret = __prevOpenFlipDialog158.apply(this, arguments);
      try {
        curModalFid158 = String(fid == null ? '' : fid);
        modalTimers158.forEach(function (t) { clearTimeout(t); });
        modalTimers158 = [];
        syncFlipDialog158(curModalFid158);
        [120, 430, 890, 1350].forEach(function (ms) {
          modalTimers158.push(setTimeout(function () { syncFlipDialog158(curModalFid158); }, ms));
        });
      } catch (e) {}
      return ret;
    };
  }
  try {
    var ansElObs158 = byId('flipDialogAnswer');
    if (ansElObs158 && typeof MutationObserver === 'function') {
      new MutationObserver(function () {
        var ans = byId('flipDialogAnswer');
        if (!ans) return;
        var root = byId('flipModalRoot');
        if (!root || root.hidden) return;
        var img = ans.querySelector('img.yb158-flip-full');
        if (!img && curModalFid158) syncFlipDialog158(curModalFid158);
        else if (img && img.getAttribute('src') && !isPlaceholderSrc158(img.getAttribute('src'))) {
          /* 保持全尺寸 URL，不被外部 thumbUrl 覆盖 */
          var wrap = findFlipWrapByFid158(curModalFid158);
          if (wrap) {
            var mid = wrap.getAttribute('data-yb158-mid') || wrap.getAttribute('data-flip-media-id');
            var fu = mid && fullUrlCache158[mid];
            if (isDirectImgUrl158(fu) && img.getAttribute('src') !== fu) img.setAttribute('src', fu);
          }
        }
      }).observe(ansElObs158, { childList: true, subtree: true });
    }
  } catch (e) {}

  /* 抽背区所有内容图点击放大（window 捕获阶段拦截，先于各 document 监听器，防互相吞点击） */
  window.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#v151ImgViewer')) return;
    var im = t.closest('#flipDialogAnswer img, #reviewContent img');
    if (!im) return;
    if (im.closest('#flipDialogAnswer')) {
      var mr = byId('flipModalRoot');
      if (!mr || mr.hidden) return;
    }
    var cur = im.getAttribute('src') || '';
    if (!isDirectImgUrl158(cur)) {
      hydrateReviewImages158();
      var mid = im.getAttribute('data-yb158-media') || im.getAttribute('data-media-id');
      var fu = mid && (fullUrlCache158[mid] || resolveFullUrl158(mid));
      if (fu && isDirectImgUrl158(fu)) im.setAttribute('src', fu);
      cur = im.getAttribute('src') || '';
    }
    if (!isDirectImgUrl158(cur)) {
      if (im.getAttribute('data-media-id')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        toast158('图片正在加载，请稍候再点', 'info');
      }
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    try {
      if (window.__ybV151 && window.__ybV151.openImage) {
        window.__ybV151.openImage(im, { editor: false });
        return;
      }
    } catch (err) {}
    try {
      var iv = byId('v151ImgViewer'), ivi = byId('v151IvImg');
      if (iv && ivi) { ivi.src = cur; iv.hidden = false; iv.classList.add('is-open'); }
    } catch (err2) {}
  }, true);

  /* 保存源头归一：修复 hook144 绕过 serializeHtml 导致 unit.html 写入临时 blob: src 的问题 */
  function normalizeUnitHtmlMedia158(u) {
    if (!u || typeof u.html !== 'string') return false;
    if (u.html.indexOf('<img') < 0 && u.html.indexOf('data-yb-dose-scale') < 0) return false;
    var tpl = document.createElement('template');
    tpl.innerHTML = u.html;
    var changed = false;
    Array.from(tpl.content.querySelectorAll('img')).forEach(function (im) {
      var mid = im.getAttribute('data-media-id') || tokenMid158(im.getAttribute('src'));
      if (mid) {
        var want = 'yibei-media:' + mid;
        if (im.getAttribute('src') !== want) { im.setAttribute('src', want); changed = true; }
        if (im.getAttribute('data-media-id') !== mid) { im.setAttribute('data-media-id', mid); changed = true; }
      }
    });
    Array.from(tpl.content.querySelectorAll('div[data-yb-dose-scale]')).forEach(function (d) {
      if (d.innerHTML !== '<span class="yb158-ds-keep">剂量尺</span>') {
        d.innerHTML = '<span class="yb158-ds-keep">剂量尺</span>';
        changed = true;
      }
      if (d.getAttribute('contenteditable') !== 'false') { d.setAttribute('contenteditable', 'false'); changed = true; }
    });
    if (changed) u.html = tpl.innerHTML;
    return changed;
  }

  if (typeof commitCurrentUnit === 'function') {
    var __prevCommitUnit158 = commitCurrentUnit;
    commitCurrentUnit = function () {
      var r = __prevCommitUnit158.apply(this, arguments);
      if (!window.__yb158NormalizingHtml) {
        try {
          window.__yb158NormalizingHtml = true;
          var u = (typeof activeUnitId !== 'undefined' && typeof getUnit === 'function') ? getUnit(activeUnitId) : null;
          if (u && normalizeUnitHtmlMedia158(u) && typeof saveState === 'function') saveState();
        } catch (e) {} finally { window.__yb158NormalizingHtml = false; }
      }
      return r;
    };
  }

  /* ======================================================================
     PART B · 剂量尺（编辑器内药物剂量库：点 + 线段）& 数据模型与计算引擎
     ====================================================================== */
  function defaultUnitLabel158(scaleType) { return scaleType === 'weight' ? 'kg' : '岁'; }

  function parsePointInput158(text, scaleType) {
    var raw = String(text == null ? '' : text).trim();
    var m = raw.match(/(\d+(?:\.\d+)?)/);
    if (!m) return null;
    var v = Number(m[1]);
    if (!isFinite(v) || v < 0) return null;
    var unitLabel = defaultUnitLabel158(scaleType);
    var label = raw;
    if (scaleType === 'age') {
      if (/个月|月龄|个月零/.test(raw) || (/月/.test(raw) && !/岁/.test(raw))) {
        /* 用户输入如“6个月”“18个月” → 换算为岁用于尺比较，label 保留“18个月”原文 */
        v = v / 12;
      } else {
        label = v + unitLabel;
      }
    } else {
      label = v + unitLabel;
    }
    return { v: Math.round(v * 10000) / 10000, label: label };
  }

  function normalizeScale158(raw) {
    var s = raw || {};
    var scaleType = s.scaleType === 'weight' ? 'weight' : 'age';
    var unitLabel = s.unitLabel || defaultUnitLabel158(scaleType);
    var pts = Array.isArray(s.points) ? s.points.map(function (p, i) {
      var v = Number(p && p.v);
      if (!isFinite(v)) return null;
      return { id: (p && p.id) ? String(p.id) : uid158('p'), v: v, label: String((p && p.label) || (fmtN(v) + unitLabel)), __ord: i };
    }).filter(Boolean) : [];
    pts.sort(function (a, b) { return a.v !== b.v ? a.v - b.v : a.__ord - b.__ord; });
    pts.forEach(function (p) { delete p.__ord; });
    var validKeys = Object.create(null);
    for (var i = 0; i < pts.length - 1; i++) validKeys[pts[i].id + '__' + pts[i + 1].id] = true;
    var segs = {};
    if (s.segs && typeof s.segs === 'object') {
      Object.keys(s.segs).forEach(function (k) {
        if (validKeys[k] && String(s.segs[k] || '').trim() !== '') segs[k] = String(s.segs[k]);
      });
    }
    var spec = Number(s.spec);
    var freq = parseInt(s.freq, 10);
    return {
      id: s.id ? String(s.id) : uid158('ds'),
      name: String(s.name || '').trim(),
      spec: isFinite(spec) && spec > 0 ? spec : 250,
      unit: String(s.unit || '包').trim() || '包',
      freq: isFinite(freq) && freq > 0 ? freq : 3,
      scaleType: scaleType,
      unitLabel: scaleType === 'weight' ? 'kg' : unitLabel,
      points: pts,
      segs: segs,
      updatedAt: s.updatedAt || new Date().toISOString()
    };
  }

  /* 增删改点后重建相邻线段字典：新线段从包含其中点的旧线段继承剂量文字，绝不丢已输入的剂量 */
  function rebuildSegsForPoints158(oldPoints, oldSegs, newPoints) {
    var out = {};
    function segTextBetween(a, b) {
      var mid = (a.v + b.v) / 2;
      if (oldPoints && oldPoints.length > 1) {
        for (var i = 0; i < oldPoints.length - 1; i++) {
          var lo = oldPoints[i].v, hi = oldPoints[i + 1].v;
          if ((lo <= mid && mid <= hi) || (i === oldPoints.length - 2 && mid <= hi)) {
            return (oldSegs && oldSegs[oldPoints[i].id + '__' + oldPoints[i + 1].id]) || '';
          }
        }
      }
      return '';
    }
    for (var j = 0; j < newPoints.length - 1; j++) {
      var a = newPoints[j], b = newPoints[j + 1];
      var k = a.id + '__' + b.id;
      var val = (oldSegs && Object.prototype.hasOwnProperty.call(oldSegs, k)) ? oldSegs[k] : segTextBetween(a, b);
      if (val) out[k] = val;
    }
    return out;
  }

  function encodeScaleAttr158(scale) {
    return encodeURIComponent(JSON.stringify(normalizeScale158(scale)));
  }
  function decodeScaleAttr158(rawVal) {
    try {
      var s = String(rawVal || '');
      if (!s) return null;
      if (s.charAt(0) === '{') return normalizeScale158(JSON.parse(s));
      return normalizeScale158(JSON.parse(decodeURIComponent(s)));
    } catch (e) { return null; }
  }

  function getScaleIndexMap158() {
    var m = readLS(SCALE_KEY_158, {});
    return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
  }
  function saveScaleToLib158(scale) {
    var s = normalizeScale158(scale);
    var map = getScaleIndexMap158();
    map[s.id] = s;
    writeLS(SCALE_KEY_158, map);
    syncEditorScaleDivsById158(s);
    return s;
  }

  function unitTitleSafe158(u) {
    try { if (typeof deriveTitle === 'function') { var t = deriveTitle(u); if (t) return t; } } catch (e) {}
    return (u && u.title) || '未命名知识点';
  }

  /* 收集所有剂量尺：本地库 + 扫描全部知识点正文里内嵌的剂量尺（内嵌的自动带回知识点标题来源） */
  function collectScalesWithSources158(scanUnits) {
    var map = getScaleIndexMap158();
    var merged = {};
    Object.keys(map).forEach(function (id) {
      var s = normalizeScale158(map[id]);
      merged[id] = { scale: s, sources: [] };
    });
    if (scanUnits !== false) {
      try {
        if (typeof state !== 'undefined' && state && Array.isArray(state.units)) {
          var changedMap = false;
          state.units.forEach(function (u) {
            if (!u || !u.html || u.html.indexOf('data-yb-dose-scale') < 0) return;
            var tpl = document.createElement('template');
            tpl.innerHTML = u.html;
            var divs = tpl.content.querySelectorAll('div[data-yb-dose-scale]');
            Array.from(divs).forEach(function (d) {
              var s = decodeScaleAttr158(d.getAttribute('data-yb-dose-scale'));
              if (!s) return;
              var localS = map[s.id];
              var best = (localS && String(localS.updatedAt || '') >= String(s.updatedAt || '')) ? normalizeScale158(localS) : s;
              if (!localS) { map[s.id] = best; changedMap = true; }
              if (!merged[s.id]) merged[s.id] = { scale: best, sources: [] };
              var title = unitTitleSafe158(u);
              if (merged[s.id].sources.indexOf(title) < 0) merged[s.id].sources.push(title);
              merged[s.id].scale = best;
            });
          });
          if (changedMap) writeLS(SCALE_KEY_158, map);
        }
      } catch (e) {}
    }
    return Object.keys(merged).map(function (id) { return merged[id]; });
  }

  /* sanitizeHtml 哨兵保护：让 data-yb-dose-scale 占位 div 和 JSON 原样穿过严格白名单 */
  function placeholderShellHtml158(encodedAttr) {
    return '<div class="yb158-ds-block" data-yb-dose-scale="' + esc(String(encodedAttr || '').replace(/&quot;/g, '"')) + '" contenteditable="false"><span class="yb158-ds-keep">剂量尺</span></div>';
  }
  if (typeof sanitizeHtml === 'function') {
    var __prevSanitize158 = sanitizeHtml;
    sanitizeHtml = function (raw) {
      if (!raw || typeof raw !== 'string' || raw.indexOf('data-yb-dose-scale') < 0) {
        return __prevSanitize158.apply(this, arguments);
      }
      var tpl = document.createElement('template');
      tpl.innerHTML = raw;
      var saved = [];
      Array.from(tpl.content.querySelectorAll('div[data-yb-dose-scale]')).forEach(function (d) {
        if (d.parentElement && d.parentElement.closest('div[data-yb-dose-scale]')) return;
        var val = d.getAttribute('data-yb-dose-scale') || '';
        var sc = decodeScaleAttr158(val);
        saved.push(sc ? encodeScaleAttr158(sc) : val);
        var rep = document.createElement('div');
        rep.textContent = '@@YB158DS' + (saved.length - 1) + '@@';
        d.parentNode.replaceChild(rep, d);
      });
      var cleaned = __prevSanitize158.call(this, tpl.innerHTML);
      cleaned = cleaned.replace(/<div\b[^>]*>\s*@@YB158DS(\d+)@@\s*<\/div>/gi, function (m, idxStr) {
        var idx = parseInt(idxStr, 10);
        return placeholderShellHtml158(saved[idx] || '');
      });
      return cleaned;
    };
  }

  /* 渲染剂量尺占位 div 的内部卡片 DOM（编辑器可编辑态 / 抽背只读态共用展示数据） */
  function renderScaleCardInner158(div, scale, forReview) {
    if (!div || !scale) return;
    div.setAttribute('contenteditable', 'false');
    var s = scale;
    var rows = '';
    for (var i = 0; i < s.points.length - 1; i++) {
      var a = s.points[i], b = s.points[i + 1];
      var val = s.segs[a.id + '__' + b.id] || '未填剂量';
      rows += '<div class="yb158-dsc-row"><span class="yb158-dsc-range">' + esc(a.label) + ' ～ ' + esc(b.label) + '</span><b class="yb158-dsc-val">' + esc(val) + '</b></div>';
    }
    var ptsHtml = s.points.map(function (p, idx) {
      return (idx ? '<span class="yb158-dsc-arrow">→</span>' : '') + '<span class="yb158-dsc-chip">' + esc(p.label) + '</span>';
    }).join('');
    div.innerHTML =
      '<div class="yb158-dsc-card' + (forReview ? ' is-review' : '') + '">' +
        '<div class="yb158-dsc-head"><span class="yb158-dsc-badge">剂量尺</span><strong>' + esc(s.name || '未命名药物') + '</strong>' +
          '<span class="yb158-dsc-meta">' + esc(fmtN(s.spec)) + 'mg/' + esc(s.unit) + ' · 每日' + s.freq + '次</span>' +
          (forReview ? '' : '<span class="yb158-dsc-edit">编辑 ›</span>') + '</div>' +
        (ptsHtml ? '<div class="yb158-dsc-pts">' + ptsHtml + '</div>' : '') +
        '<div class="yb158-dsc-list">' + (rows || '<div class="yb158-dsc-empty">未设置分段剂量</div>') + '</div>' +
      '</div>';
  }

  function hydrateScaleDivElement158(div, forReview) {
    var raw = div.getAttribute('data-yb-dose-scale');
    var s = decodeScaleAttr158(raw);
    if (!s) return;
    var latest = getScaleIndexMap158()[s.id];
    if (latest && String(latest.updatedAt || '') >= String(s.updatedAt || '')) {
      var ls = normalizeScale158(latest);
      div.setAttribute('data-yb-dose-scale', encodeScaleAttr158(ls));
      s = ls;
    }
    renderScaleCardInner158(div, s, forReview);
  }

  function renderAllScaleCardsInScope158(scope, forReview) {
    if (!scope || !scope.querySelectorAll) return;
    var divs = scope.querySelectorAll('div[data-yb-dose-scale]');
    Array.from(divs).forEach(function (d) { hydrateScaleDivElement158(d, forReview); });
  }

  function syncEditorScaleDivsById158(s) {
    try {
      var ed = byId('editorContent');
      if (!ed) return;
      var divs = ed.querySelectorAll('div[data-yb-dose-scale]');
      Array.from(divs).forEach(function (d) {
        var ds = decodeScaleAttr158(d.getAttribute('data-yb-dose-scale'));
        if (ds && ds.id === s.id) {
          d.setAttribute('data-yb-dose-scale', encodeScaleAttr158(s));
          renderScaleCardInner158(d, s, false);
        }
      });
    } catch (e) {}
  }

  if (typeof renderEditor === 'function') {
    var __prevRenderEditor158 = renderEditor;
    renderEditor = function () {
      var r = __prevRenderEditor158.apply(this, arguments);
      try { renderAllScaleCardsInScope158(byId('editorContent'), false); } catch (e) {}
      return r;
    };
  }

  /* 编辑器中点击剂量尺卡片 → 打开编辑弹窗 */
  window.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (byId('yb158DoseModal') && !byId('yb158DoseModal').hidden) return;
    var d = t.closest('#editorContent div[data-yb-dose-scale]');
    if (!d) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    var s = decodeScaleAttr158(d.getAttribute('data-yb-dose-scale')) || getScaleIndexMap158()[d.getAttribute('data-yb-dose-scale')];
    if (s) openDoseScaleModal158('insert', cloneJson(s), d);
  }, true);

  /* 抽背里的剂量尺卡片只读渲染 */
  function renderReviewScaleCards158() {
    try { renderAllScaleCardsInScope158(byId('reviewContent'), true); } catch (e) {}
  }
  if (typeof renderReviewUnit === 'function') {
    var __prevRenderReviewUnitDs158 = renderReviewUnit;
    renderReviewUnit = function () {
      var r = __prevRenderReviewUnitDs158.apply(this, arguments);
      try { renderReviewScaleCards158(); } catch (e) {}
      return r;
    };
  }
  if (typeof buildReviewContent === 'function') {
    var __prevBuildRcDs158 = buildReviewContent;
    buildReviewContent = function (unit) {
      var built = __prevBuildRcDs158.apply(this, arguments);
      try {
        if (built && built.html && built.html.indexOf('data-yb-dose-scale') >= 0) {
          var tpl = document.createElement('template');
          tpl.innerHTML = built.html;
          Array.from(tpl.content.querySelectorAll('div[data-yb-dose-scale]')).forEach(function (d) {
            var s = decodeScaleAttr158(d.getAttribute('data-yb-dose-scale'));
            if (s) renderScaleCardInner158(d, s, true);
          });
          built = Object.assign({}, built, { html: tpl.innerHTML });
        }
      } catch (e) {}
      return built;
    };
  }

  /* 插入占位到编辑器当前块之后（作为顶层块，避免嵌进 <p> 被行规则干扰） */
  function insertScaleBlockIntoEditor158(scale) {
    var ed = byId('editorContent');
    if (!ed) return null;
    var host = document.createElement('div');
    host.className = 'yb158-ds-block m-ed-line';
    host.setAttribute('data-yb-dose-scale', encodeScaleAttr158(scale));
    host.setAttribute('contenteditable', 'false');
    renderScaleCardInner158(host, scale, false);

    var after = document.createElement('div');
    after.className = 'm-ed-line';
    after.innerHTML = '<br>';

    var inserted = false;
    try {
      var sel = window.getSelection();
      if (sel && sel.rangeCount) {
        var rg = sel.getRangeAt(0);
        if (ed.contains(rg.startContainer)) {
          var node = rg.startContainer;
          while (node && node.parentNode !== ed) node = node.parentNode;
          if (node && node.parentNode === ed) {
            node.parentNode.insertBefore(host, node.nextSibling);
            host.parentNode.insertBefore(after, host.nextSibling);
            inserted = true;
          }
        }
      }
    } catch (e) {}
    if (!inserted) {
      ed.appendChild(host);
      ed.appendChild(after);
    }
    try {
      var r2 = document.createRange();
      r2.selectNodeContents(after);
      r2.collapse(true);
      var s2 = window.getSelection();
      if (s2) { s2.removeAllRanges(); s2.addRange(r2); }
    } catch (e) {}
    try { if (typeof notifyEditorChange === 'function') notifyEditorChange(); } catch (e) {}
    setTimeout(function () { try { commitCurrentUnit({ silent: true }); } catch (e) {} }, 50);
    return host;
  }

  /* 编辑器工具栏「剂量尺」入口按钮（紧跟涂鸦 #boardBtn 后，原样式体系 .tool-btn） */
  function mountDoseToolbarBtn158() {
    if (byId('yb158DoseToolBtn')) return;
    var anchor = byId('boardBtn') || byId('insertImageBtn') || byId('flipBtn');
    if (!anchor || !anchor.parentNode) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'yb158DoseToolBtn';
    btn.className = anchor.className.replace(/\bis-active\b/g, '').trim() || 'tool-btn';
    btn.title = '药物剂量尺（分段剂量库）';
    btn.setAttribute('aria-label', '剂量尺');
    btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 8v4M11 8v2.5M15 8v4M19 8v2.5"/></svg><span>剂量尺</span>';
    anchor.parentNode.insertBefore(btn, anchor.nextSibling);
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      try { commitCurrentUnit({ silent: true }); } catch (e2) {}
      openDoseScaleModal158('insert', newBlankScale158(), null);
    });
  }
  mountDoseToolbarBtn158();
  setTimeout(mountDoseToolbarBtn158, 800);
  setTimeout(mountDoseToolbarBtn158, 2200);

  function newBlankScale158() {
    var s = normalizeScale158({
      id: uid158('ds'),
      name: '',
      spec: 250,
      unit: '包',
      freq: 3,
      scaleType: 'age',
      points: []
    });
    var p1 = { id: uid158('p'), v: 1, label: '1岁' }, p2 = { id: uid158('p'), v: 3, label: '3岁' };
    s.points = [p1, p2];
    return s;
  }

  /* ======================================================================
     PART C · 通用弹窗壳与键盘避让
     ====================================================================== */
  function ensureModalShell158(id, extraClass) {
    var m = byId(id);
    if (m) return m;
    m = document.createElement('div');
    m.id = id;
    m.className = 'yb158-modal ' + (extraClass || '');
    m.hidden = true;
    document.body.appendChild(m);
    return m;
  }

  function openModal158(m) {
    if (!m) return;
    m.hidden = false;
    m.classList.add('is-open');
    updateModalKeyboardPad158(m);
  }
  function closeModal158(m) {
    if (!m) return;
    m.hidden = true;
    m.classList.remove('is-open');
    if (document.activeElement && document.activeElement.blur) { try { document.activeElement.blur(); } catch (e) {} }
  }
  function updateModalKeyboardPad158(m) {
    if (!m || m.hidden) return;
    var kb = kbBottomOffset158();
    m.style.setProperty('--yb158-kb', kb + 'px');
    var card = m.querySelector('.yb158-mcard');
    if (card) {
      /* 键盘弹起时收紧卡片最大高度，确保整卡（含底部按钮）位于键盘上方 */
      var maxH = Math.max(240, kbTop158() - 18);
      card.style.maxHeight = Math.min(maxH, Math.round(window.innerHeight * 0.92)) + 'px';
      m.style.alignItems = kb > 0 ? 'flex-start' : '';
      m.style.paddingTop = kb > 0 ? '8px' : '';
    }
  }
  function updateAllOpenModals158() {
    Array.from(document.querySelectorAll('.yb158-modal.is-open')).forEach(updateModalKeyboardPad158);
    positionScalePop158();
  }
  try {
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateAllOpenModals158);
      window.visualViewport.addEventListener('scroll', updateAllOpenModals158);
    }
    window.addEventListener('resize', updateAllOpenModals158);
    window.addEventListener('orientationchange', function () { setTimeout(updateAllOpenModals158, 120); });
  } catch (e) {}

  /* ======================================================================
     PART D · 剂量尺编辑弹窗（支持「插入正文」与「保存到功能区药物库」两种模式）
     ====================================================================== */
  var doseDraft158 = null;
  var doseMode158 = 'insert';
  var editingDiv158 = null;
  var onScaleLibSaved158 = null;

  function datalistHtml158(id, items) {
    return '<datalist id="' + id + '">' + items.map(function (x) { return '<option value="' + esc(x) + '"></option>'; }).join('') + '</datalist>';
  }

  function openDoseScaleModal158(mode, scale, divEl, onLibSaved) {
    doseMode158 = mode || 'insert';
    doseDraft158 = normalizeScale158(scale || newBlankScale158());
    if (!doseDraft158.points.length) {
      doseDraft158.points = [{ id: uid158('p'), v: 1, label: '1岁' }, { id: uid158('p'), v: 3, label: '3岁' }];
    }
    editingDiv158 = divEl || null;
    onScaleLibSaved158 = typeof onLibSaved === 'function' ? onLibSaved : null;

    var m = ensureModalShell158('yb158DoseModal', 'yb158-dose-editor-modal');
    m.innerHTML =
      '<div class="yb158-mcard yb158-dose-mcard" role="dialog" aria-modal="true" aria-label="药物剂量尺编辑">' +
        '<div class="yb158-mhead">' +
          '<button type="button" class="yb158-mclose" data-yb158-close-modal="yb158DoseModal" aria-label="关闭">×</button>' +
          '<div class="yb158-mhead-t"><strong>药物剂量尺</strong><small>点与线段 · 知识点药物剂量库</small></div>' +
          '<button type="button" class="yb158-primary-sm" id="yb158DosePrimaryBtn">' + (doseMode158 === 'library' ? '保存到药库' : (editingDiv158 ? '保存更新' : '插入正文')) + '</button>' +
        '</div>' +
        '<div class="yb158-mbody" id="yb158DoseBody">' +
          '<div class="yb158-lib-load-row">' +
            '<select id="yb158LoadExisting" aria-label="载入已有剂量尺"><option value="">载入已有剂量尺…</option></select>' +
            '<button type="button" class="yb158-ghost-btn" id="yb158NewBlankScaleBtn">新建</button>' +
          '</div>' +
          '<div class="yb158-field-grid">' +
            '<label class="yb158-fld wide"><span>药物名</span><input id="yb158ScName" type="text" placeholder="如 阿莫西林 / 青霉素" value="' + esc(doseDraft158.name) + '"></label>' +
            '<label class="yb158-fld"><span>规格(mg)</span><input id="yb158ScSpec" type="number" inputmode="decimal" min="1" step="any" placeholder="如 250" value="' + esc(fmtN(doseDraft158.spec)) + '"></label>' +
            '<label class="yb158-fld"><span>单位</span><input id="yb158ScUnit" type="text" list="yb158UnitDl" placeholder="包/支/瓶/颗/片" value="' + esc(doseDraft158.unit) + '"></label>' +
            '<label class="yb158-fld"><span>每日次数</span><input id="yb158ScFreq" type="number" inputmode="numeric" min="1" max="12" step="1" value="' + esc(doseDraft158.freq) + '"></label>' +
          '</div>' + datalistHtml158('yb158UnitDl', ['包', '支', '瓶', '颗', '片', '袋', '粒', 'mL']) +
          '<div class="yb158-seg-row yb158-scale-type-row">' +
            '<span class="yb158-row-lab">分尺方式</span>' +
            '<div class="yb158-seg-ctl" role="group" aria-label="分尺方式">' +
              '<button type="button" data-yb158-sctype="age" class="' + (doseDraft158.scaleType === 'age' ? 'is-on' : '') + '">按年龄段</button>' +
              '<button type="button" data-yb158-sctype="weight" class="' + (doseDraft158.scaleType === 'weight' ? 'is-on' : '') + '">按体重区间</button>' +
            '</div>' +
          '</div>' +
          '<div class="yb158-ruler-panel">' +
            '<div class="yb158-ruler-tip">点线段填区间剂量（如 <b>20～40mg/kg</b>）；点圆点改值/删点</div>' +
            '<div id="yb158RulerCanvas" class="yb158-ruler-canvas"></div>' +
            '<div class="yb158-addpt-row">' +
              '<input id="yb158NewPointInput" type="text" placeholder="' + (doseDraft158.scaleType === 'weight' ? '输入体重点，如 15kg' : '输入年龄点，如 6个月 / 5岁') + '">' +
              '<button type="button" id="yb158AddPointBtn">＋ 新增点</button>' +
            '</div>' +
          '</div>' +
          '<div class="yb158-dose-foot-row">' +
            '<span class="yb158-unit-note">规格 ' + esc(fmtN(doseDraft158.spec)) + 'mg ＝ 1' + esc(doseDraft158.unit || '包') + '，功能区自动按「算出剂量 ÷ 规格」算比例</span>' +
            (editingDiv158 ? '<button type="button" class="yb158-danger-link" id="yb158RemoveScaleBtn">从本文移除</button>' : '') +
          '</div>' +
        '</div>' +
      '</div>';
    openModal158(m);
    populateScaleSelect158();
    renderRuler158();

    m.querySelectorAll('[data-yb158-sctype]').forEach(function (b) {
      b.addEventListener('click', function () {
        readDoseBasicInputs158();
        var nt = b.getAttribute('data-yb158-sctype');
        if (doseDraft158.scaleType !== nt) {
          doseDraft158.scaleType = nt;
          doseDraft158.unitLabel = defaultUnitLabel158(nt);
          doseDraft158.points.forEach(function (p) {
            p.label = p.v + doseDraft158.unitLabel;
          });
          /* 切换类型时标签按新单位展示，点值不变 */
        }
        m.querySelectorAll('[data-yb158-sctype]').forEach(function (x) { x.classList.toggle('is-on', x.getAttribute('data-yb158-sctype') === doseDraft158.scaleType); });
        var inp = byId('yb158NewPointInput');
        if (inp) inp.placeholder = nt === 'weight' ? '输入体重点，如 15kg' : '输入年龄点，如 6个月 / 5岁';
        renderRuler158();
      });
    });

    ['yb158ScName', 'yb158ScSpec', 'yb158ScUnit', 'yb158ScFreq'].forEach(function (id) {
      var el = byId(id);
      if (el) el.addEventListener('input', function () {
        readDoseBasicInputs158();
        updateDoseFootNote158();
      });
    });

    byId('yb158AddPointBtn').addEventListener('click', function () { addDraftPoint158(); });
    byId('yb158NewPointInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addDraftPoint158(); }
    });
    byId('yb158NewBlankScaleBtn').addEventListener('click', function () {
      closeScalePop158();
      doseDraft158 = newBlankScale158();
      editingDiv158 = null;
      openDoseScaleModal158(doseMode158, doseDraft158, null, onScaleLibSaved158);
    });
    byId('yb158LoadExisting').addEventListener('change', function (e) {
      var id = e.target.value;
      if (!id) return;
      var found = collectScalesWithSources158().map(function (x) { return x.scale; }).filter(function (s) { return s.id === id; })[0];
      if (found) {
        closeScalePop158();
        openDoseScaleModal158(doseMode158, cloneJson(found), editingDiv158, onScaleLibSaved158);
      }
    });

    byId('yb158DosePrimaryBtn').addEventListener('click', function () {
      readDoseBasicInputs158();
      doseDraft158 = normalizeScale158(doseDraft158);
      if (!doseDraft158.name) {
        toast158('请先填写药物名', 'error');
        byId('yb158ScName') && byId('yb158ScName').focus();
        return;
      }
      if (doseDraft158.points.length < 2) {
        toast158('请至少添加 2 个点形成一条线段', 'error');
        byId('yb158NewPointInput') && byId('yb158NewPointInput').focus();
        return;
      }
      doseDraft158.updatedAt = new Date().toISOString();
      var saved = saveScaleToLib158(doseDraft158);
      if (doseMode158 === 'library') {
        closeScalePop158();
        closeModal158(m);
        toast158('已保存「' + saved.name + '」到药物库', 'success');
        if (onScaleLibSaved158) { try { onScaleLibSaved158(saved); } catch (e) {} }
        return;
      }
      /* 插入或更新正文 */
      try { commitCurrentUnit({ silent: true }); } catch (e) {}
      if (editingDiv158 && editingDiv158.isConnected) {
        editingDiv158.setAttribute('data-yb-dose-scale', encodeScaleAttr158(saved));
        renderScaleCardInner158(editingDiv158, saved, false);
      } else {
        insertScaleBlockIntoEditor158(saved);
      }
      closeScalePop158();
      closeModal158(m);
      try { commitCurrentUnit({ silent: true }); } catch (e) {}
      toast158('剂量尺已' + (editingDiv158 ? '更新' : '插入正文') + '，并同步到功能区药物库', 'success');
    });

    var rmBtn = byId('yb158RemoveScaleBtn');
    if (rmBtn) rmBtn.addEventListener('click', function () {
      if (editingDiv158 && editingDiv158.parentNode) {
        editingDiv158.parentNode.removeChild(editingDiv158);
        closeScalePop158();
        closeModal158(m);
        try { commitCurrentUnit({ silent: true }); } catch (e) {}
        toast158('已从正文移除；剂量尺仍保留在功能区药库', 'info');
      }
    });
  }

  function readDoseBasicInputs158() {
    if (!doseDraft158) return;
    var nameEl = byId('yb158ScName'), specEl = byId('yb158ScSpec'), unitEl = byId('yb158ScUnit'), freqEl = byId('yb158ScFreq');
    if (nameEl) doseDraft158.name = nameEl.value.trim();
    if (specEl) { var sp = Number(specEl.value); if (isFinite(sp) && sp > 0) doseDraft158.spec = sp; }
    if (unitEl && unitEl.value.trim()) doseDraft158.unit = unitEl.value.trim();
    if (freqEl) { var fq = parseInt(freqEl.value, 10); if (isFinite(fq) && fq > 0) doseDraft158.freq = fq; }
  }
  function updateDoseFootNote158() {
    var note = document.querySelector('#yb158DoseBody .yb158-unit-note');
    if (note && doseDraft158) note.textContent = '规格 ' + fmtN(doseDraft158.spec) + 'mg ＝ 1' + (doseDraft158.unit || '包') + '，功能区自动按「算出剂量 ÷ 规格」算比例';
  }
  function populateScaleSelect158() {
    var sel = byId('yb158LoadExisting');
    if (!sel) return;
    var items = collectScalesWithSources158().map(function (x) { return x.scale; });
    items.sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); });
    sel.innerHTML = '<option value="">载入已有剂量尺…</option>' + items.map(function (s) {
      return '<option value="' + esc(s.id) + '">' + esc(s.name || '未命名') + '（' + s.points.length + ' 点 · ' + (s.scaleType === 'weight' ? '体重尺' : '年龄尺') + '）</option>';
    }).join('');
  }

  function addDraftPoint158() {
    if (!doseDraft158) return;
    var inp = byId('yb158NewPointInput');
    var text = inp ? inp.value.trim() : '';
    var parsed = parsePointInput158(text, doseDraft158.scaleType);
    if (!parsed) {
      toast158('请输入有效数值点，如 1岁、6个月 或 15kg', 'error');
      inp && inp.focus();
      return;
    }
    var oldPts = cloneJson(doseDraft158.points), oldSegs = cloneJson(doseDraft158.segs);
    var newPt = { id: uid158('p'), v: parsed.v, label: parsed.label };
    var nextPts = oldPts.concat([newPt]).map(function (p, i) { p.__ord = i; return p; });
    nextPts.sort(function (a, b) { return a.v !== b.v ? a.v - b.v : a.__ord - b.__ord; });
    nextPts.forEach(function (p) { delete p.__ord; });
    doseDraft158.points = nextPts;
    doseDraft158.segs = rebuildSegsForPoints158(oldPts, oldSegs, nextPts);
    if (inp) inp.value = '';
    renderRuler158();
    var cvs = byId('yb158RulerCanvas');
    if (cvs) {
      setTimeout(function () {
        try {
          var c2 = byId('yb158RulerCanvas');
          if (!c2 || byId('yb158DoseModal').hidden) return;
          var btns = c2.querySelectorAll('.yb158-dot-hit');
          for (var i = 0; i < btns.length; i++) {
            if (btns[i].getAttribute('data-yb158-pid') === newPt.id) {
              openScalePop158('point', newPt.id, btns[i]);
              break;
            }
          }
        } catch (e) {}
      }, 35);
    }
  }

  function segSummaryShort158(txt) {
    if (!txt) return '填剂量';
    return txt.length > 10 ? txt.slice(0, 9) + '…' : txt;
  }

  function renderRuler158() {
    var box = byId('yb158RulerCanvas');
    if (!box || !doseDraft158) return;
    closeScalePop158();
    var pts = doseDraft158.points;
    box.innerHTML = '';
    if (!pts.length) {
      box.innerHTML = '<div class="yb158-ruler-empty">点击「＋ 新增点」添加点值，两个点之间形成一条剂量线段</div>';
      return;
    }
    function posPct(i) { return pts.length === 1 ? 50 : 8 + (i / (pts.length - 1)) * 84; }

    var html = '<div class="yb158-rl-base"></div>';
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      var k = a.id + '__' + b.id;
      var val = doseDraft158.segs[k] || '';
      html += '<button type="button" class="yb158-seg-hit" data-yb158-segkey="' + esc(k) + '" style="left:' + posPct(i).toFixed(2) + '%;width:' + (posPct(i + 1) - posPct(i)).toFixed(2) + '%" aria-label="线段 ' + esc(a.label) + ' 到 ' + esc(b.label) + '">' +
        '<span class="yb158-seg-bar"></span><span class="yb158-seg-cap' + (val ? ' has-val' : '') + '">' + esc(segSummaryShort158(val)) + '</span></button>';
    }
    for (var j = 0; j < pts.length; j++) {
      var p = pts[j];
      html += '<button type="button" class="yb158-dot-hit" data-yb158-pid="' + esc(p.id) + '" style="left:' + posPct(j).toFixed(2) + '%" aria-label="点 ' + esc(p.label) + '"><span class="yb158-dot"></span></button>';
      html += '<div class="yb158-dot-lbl" style="left:' + posPct(j).toFixed(2) + '%">' + esc(p.label) + '</div>';
    }
    box.innerHTML = html;

    box.querySelectorAll('.yb158-seg-hit').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openScalePop158('seg', btn.getAttribute('data-yb158-segkey'), btn);
      });
    });
    box.querySelectorAll('.yb158-dot-hit').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openScalePop158('point', btn.getAttribute('data-yb158-pid'), btn);
      });
    });
  }

  var scalePopState158 = { kind: '', key: '', anchor: null };
  function ensureScalePopDom158() {
    var pop = byId('yb158ScalePop');
    if (pop) return pop;
    pop = document.createElement('div');
    pop.id = 'yb158ScalePop';
    pop.className = 'yb158-scale-pop';
    pop.hidden = true;
    document.body.appendChild(pop);
    return pop;
  }
  function openScalePop158(kind, key, anchorEl) {
    readDoseBasicInputs158();
    var pop = ensureScalePopDom158();
    scalePopState158 = { kind: kind, key: key, anchor: anchorEl };
    if (kind === 'seg') {
      var parts = key.split('__');
      var a = doseDraft158.points.filter(function (p) { return p.id === parts[0]; })[0];
      var b = doseDraft158.points.filter(function (p) { return p.id === parts[1]; })[0];
      var rangeTxt = a && b ? (a.label + ' ～ ' + b.label) : '线段';
      pop.innerHTML =
        '<div class="yb158-pop-head"><strong>' + esc(rangeTxt) + '</strong><button type="button" class="yb158-pop-x" data-yb158-pop-cancel aria-label="关闭">×</button></div>' +
        '<div class="yb158-pop-sub">该线段推荐剂量（可写 mg/kg 或固定 mg）</div>' +
        '<input id="yb158PopInput" class="yb158-pop-input" type="text" placeholder="如 20～40mg/kg" value="' + esc(doseDraft158.segs[key] || '') + '">' +
        '<div class="yb158-pop-actions"><button type="button" class="yb158-ghost-btn" data-yb158-pop-cancel>取消</button><button type="button" class="yb158-primary-sm" id="yb158PopSave">保存这段</button></div>';
    } else {
      var pt = doseDraft158.points.filter(function (p) { return p.id === key; })[0];
      if (!pt) return;
      pop.innerHTML =
        '<div class="yb158-pop-head"><strong>修改点值</strong><button type="button" class="yb158-pop-x" data-yb158-pop-cancel aria-label="关闭">×</button></div>' +
        '<div class="yb158-pop-sub">端点/节点值（如 ' + (doseDraft158.scaleType === 'weight' ? '15kg' : '3岁') + '）</div>' +
        '<input id="yb158PopInput" class="yb158-pop-input" type="text" value="' + esc(pt.label) + '">' +
        '<div class="yb158-pop-actions three">' +
          '<button type="button" class="yb158-danger-btn" id="yb158PopDelPt">删除此点</button>' +
          '<button type="button" class="yb158-ghost-btn" data-yb158-pop-cancel>取消</button>' +
          '<button type="button" class="yb158-primary-sm" id="yb158PopSave">保存</button>' +
        '</div>';
    }
    pop.hidden = false;
    pop.classList.add('is-open');
    pop.querySelectorAll('[data-yb158-pop-cancel]').forEach(function (btn) {
      btn.addEventListener('click', function (e) { e.preventDefault(); closeScalePop158(); });
    });
    byId('yb158PopSave').addEventListener('click', saveScalePop158);
    var popIn = byId('yb158PopInput');
    if (popIn) {
      popIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveScalePop158(); } });
      popIn.addEventListener('focus', function () { setTimeout(positionScalePop158, 60); setTimeout(positionScalePop158, 340); });
    }
    var delBtn = byId('yb158PopDelPt');
    if (delBtn) delBtn.addEventListener('click', function () {
      var oldPts = cloneJson(doseDraft158.points), oldSegs = cloneJson(doseDraft158.segs);
      doseDraft158.points = doseDraft158.points.filter(function (p) { return p.id !== scalePopState158.key; });
      doseDraft158.segs = rebuildSegsForPoints158(oldPts, oldSegs, doseDraft158.points);
      closeScalePop158();
      renderRuler158();
      commitDraftToExistingDivIfAny158();
    });
    positionScalePop158();
    setTimeout(function () {
      try { if (popIn) popIn.focus({ preventScroll: true }); } catch (e) { popIn && popIn.focus(); }
      positionScalePop158();
    }, 40);
  }
  function positionScalePop158() {
    var pop = byId('yb158ScalePop');
    if (!pop || pop.hidden) return;
    var vw = Math.min(window.innerWidth || 402, 1200);
    var kbTop = kbTop158();
    var anchor = scalePopState158.anchor;
    var popW = Math.min(336, vw - 24);
    pop.style.width = popW + 'px';
    pop.style.left = '-9999px';
    pop.style.top = '0px';
    var popH = pop.offsetHeight || 180;
    var r = anchor && anchor.isConnected ? anchor.getBoundingClientRect() : { left: vw / 2, right: vw / 2, top: 160, bottom: 200 };
    var cx = (r.left + r.right) / 2;
    var left = Math.max(12, Math.min(vw - popW - 12, cx - popW / 2));
    var top = r.bottom + 10;
    if (top + popH > kbTop - 8) {
      top = r.top - popH - 10;
    }
    if (top < 10 || top + popH > kbTop - 8) {
      top = Math.max(10, kbTop - popH - 8);
      /* 若线段本身被提示窗或键盘盖住，把编辑器主体滚到提示窗上方可见处 */
      var body = byId('yb158DoseBody');
      if (body && anchor && anchor.isConnected) {
        var br = body.getBoundingClientRect();
        if (r.top < br.top || r.bottom > top - 6) {
          try { body.scrollTop += (r.top - Math.max(br.top + 8, top - r.height - 24)); } catch (e) {}
          r = anchor.getBoundingClientRect();
          var t2 = r.bottom + 8;
          if (t2 + popH <= kbTop - 8) top = t2;
        }
      }
    }
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }
  function commitDraftToExistingDivIfAny158() {
    if (doseMode158 !== 'insert' || !editingDiv158 || !editingDiv158.isConnected || !doseDraft158 || !doseDraft158.name || doseDraft158.points.length < 2) return false;
    doseDraft158.updatedAt = new Date().toISOString();
    var saved = saveScaleToLib158(doseDraft158);
    doseDraft158 = saved;
    editingDiv158.setAttribute('data-yb-dose-scale', encodeScaleAttr158(saved));
    renderScaleCardInner158(editingDiv158, saved, false);
    try { if (typeof notifyEditorChange === 'function') notifyEditorChange(); } catch (e) {}
    try { commitCurrentUnit({ silent: true }); } catch (e) {}
    return true;
  }
  function saveScalePop158() {
    var inp = byId('yb158PopInput');
    if (!inp || !doseDraft158) return;
    var val = inp.value.trim();
    if (scalePopState158.kind === 'seg') {
      if (val) doseDraft158.segs[scalePopState158.key] = val;
      else delete doseDraft158.segs[scalePopState158.key];
      closeScalePop158();
      renderRuler158();
      var autoSaved = commitDraftToExistingDivIfAny158();
      if (!autoSaved) try { commitCurrentUnit({ silent: true }); } catch (e) {}
      toast158(autoSaved ? '本段剂量已保存到正文卡片与药物库' : '本段剂量已填入尺中，点右上角「插入正文」放入正文', autoSaved ? 'success' : 'info');
    } else if (scalePopState158.kind === 'point') {
      var parsed = parsePointInput158(val, doseDraft158.scaleType);
      if (!parsed) { toast158('请输入有效数值点', 'error'); inp.focus(); return; }
      var pt = doseDraft158.points.filter(function (p) { return p.id === scalePopState158.key; })[0];
      if (pt) { pt.v = parsed.v; pt.label = parsed.label; }
      doseDraft158.points.forEach(function (p, i) { p.__ord = i; });
      var ordered = doseDraft158.points.slice().sort(function (a, b) { return a.v !== b.v ? a.v - b.v : a.__ord - b.__ord; });
      ordered.forEach(function (p) { delete p.__ord; });
      doseDraft158.points = ordered;
      closeScalePop158();
      renderRuler158();
      commitDraftToExistingDivIfAny158();
    }
  }
  function closeScalePop158() {
    var pop = byId('yb158ScalePop');
    if (pop) { pop.hidden = true; pop.classList.remove('is-open'); }
    scalePopState158 = { kind: '', key: '', anchor: null };
  }

  /* ======================================================================
     PART E · 剂量与体重计算引擎（严格按用户公式与比例公式）
     ====================================================================== */
  function calcWeightLocal158(age, unit, birthWeight) {
    if (window.__ybV157 && typeof window.__ybV157.calcWeight === 'function') {
      try { return window.__ybV157.calcWeight(age, unit, birthWeight); } catch (e) {}
    }
    var a = Number(age), birth = Number(birthWeight == null || birthWeight === '' ? 3 : birthWeight);
    if (!isFinite(a) || a < 0) return { ok: false, error: '请输入有效年龄' };
    if (unit === 'month') {
      if (a > 12) return { ok: false, error: '月龄模式支持 0–12 个月，超过请切换为岁' };
      if (a <= 6) return { ok: true, kg: birth + a * 0.7, formula: fmtN(birth) + '＋' + fmtN(a) + '×0.7', ageText: fmtN(a) + ' 个月' };
      return { ok: true, kg: 6 + a * 0.25, formula: '6＋' + fmtN(a) + '×0.25', ageText: fmtN(a) + ' 个月' };
    }
    if (a < 1 || a > 12) return { ok: false, error: '岁数模式支持 1–12 岁；不足 1 岁请切换为月龄' };
    if (a <= 6) return { ok: true, kg: a * 2 + 8, formula: fmtN(a) + '×2＋8', ageText: fmtN(a) + ' 岁' };
    return { ok: true, kg: (a * 7 - 5) / 2, formula: '（' + fmtN(a) + '×7－5）÷2', ageText: fmtN(a) + ' 岁' };
  }

  function parseNumsRange158(text) {
    var s = String(text || '');
    var m = s.match(/(\d+(?:\.\d+)?)\s*(?:[～~\-—–－]|至|到)\s*(\d+(?:\.\d+)?)/);
    if (m) {
      var l = Number(m[1]), h = Number(m[2]);
      return { low: Math.min(l, h), high: Math.max(l, h), found: true };
    }
    var all = s.match(/\d+(?:\.\d+)?/g);
    if (all && all.length) {
      var n = Number(all[0]);
      return { low: n, high: n, found: true };
    }
    return { low: 0, high: 0, found: false };
  }

  /* 从自由文本解析儿童单次剂量（mg），兼容 “20～40mg/kg”、“350mg”、“0.5g”、“50mg/kg/日” */
  function parseDoseTextMg158(text, weightKg, freq) {
    var s = String(text || '');
    var r = parseNumsRange158(s);
    if (!r.found) return { found: false, raw: s };
    var low = r.low, high = r.high;
    var isG = !/mg|毫克/i.test(s) && /(?:\d|\s)g(?:\s|\/|$)|克/i.test(s);
    if (isG) { low *= 1000; high *= 1000; }
    var perKg = /\/\s*(?:kg|公斤|千克)|每公斤|\/kg/i.test(s);
    var perDay = /\/\s*(?:日|天)|每日|\/日|\/天|\/d\b/i.test(s) && !/\/d\b.*次/.test(s);
    var f = Math.max(1, Number(freq) || 1);
    var totalLow = perKg ? low * weightKg : low;
    var totalHigh = perKg ? high * weightKg : high;
    var eachLow = perDay ? totalLow / f : totalLow;
    var eachHigh = perDay ? totalHigh / f : totalHigh;
    return {
      found: true, perKg: perKg, perDay: perDay,
      periodLow: totalLow, periodHigh: totalHigh,
      eachLow: eachLow, eachHigh: eachHigh
    };
  }

  function matchScaleSegment158(scale, value) {
    var pts = scale.points;
    if (!pts || pts.length < 2) return null;
    var si = 0, outOfRange = false;
    if (value <= pts[0].v) { si = 0; outOfRange = value < pts[0].v; }
    else if (value >= pts[pts.length - 1].v) { si = pts.length - 2; outOfRange = value > pts[pts.length - 1].v; }
    else {
      for (var i = 0; i < pts.length - 1; i++) {
        if (pts[i].v <= value && value < pts[i + 1].v) { si = i; break; }
      }
    }
    var a = pts[si], b = pts[si + 1];
    return { index: si, a: a, b: b, key: a.id + '__' + b.id, segText: scale.segs[a.id + '__' + b.id] || '', outOfRange: outOfRange };
  }

  function computeScaleResultHtml158(scale, child) {
    if (!scale || !child) return '';
    var axisVal, axisName;
    if (scale.scaleType === 'weight') {
      axisVal = child.weightKg > 0 ? child.weightKg : null;
      axisName = '按体重区间匹配';
      if (!axisVal) return '<div class="yb158-res-warn">该药为体重尺，请填写儿童体重（或输入年龄自动算标准体重）。</div>';
    } else {
      axisVal = child.ageYears != null ? child.ageYears : null;
      axisName = '按年龄段匹配';
      if (axisVal == null) return '<div class="yb158-res-warn">该药为年龄尺，请在上方输入儿童年龄（可切换月龄/岁）。</div>';
    }
    var seg = matchScaleSegment158(scale, axisVal);
    if (!seg) return '<div class="yb158-res-warn">该药剂量尺点数不足 2 个，请先在编辑器中完善剂量尺。</div>';

    var spec = Number(scale.spec) || 0;
    var specDesc = fmtN(spec) + 'mg/' + esc(scale.unit);
    var parseRes = parseDoseTextMg158(seg.segText, child.weightKg || 0, scale.freq);
    var bodyHtml = '';
    if (!seg.segText) {
      bodyHtml = '<div class="yb158-res-empty">该区间线段尚未填写推荐剂量（可在编辑器中点该段补充，如 20～40mg/kg）。</div>';
    } else if (!parseRes.found) {
      bodyHtml = '<div class="yb158-res-line"><span>推荐剂量原文</span><b>' + esc(seg.segText) + '</b></div>' +
        '<div class="yb158-res-note">该段为文字说明，无明确 mg 数值，请按原文核对使用。</div>';
    } else {
      var rLow = spec > 0 ? parseRes.eachLow / spec : 0;
      var rHigh = spec > 0 ? parseRes.eachHigh / spec : 0;
      var doseStr = fmtN(parseRes.eachLow, 1) + (Math.abs(parseRes.eachHigh - parseRes.eachLow) > 0.001 ? ' ～ ' + fmtN(parseRes.eachHigh, 1) : '') + ' mg';
      var ratioStr = fmtN(rLow, 3) + (Math.abs(rHigh - rLow) > 0.0005 ? ' ～ ' + fmtN(rHigh, 3) : '') + ' ' + esc(scale.unit);
      var dailyPackLow = rLow * scale.freq, dailyPackHigh = rHigh * scale.freq;
      var traceFormula = parseRes.perKg
        ? ('算式：' + fmtN(parseNumsRange158(seg.segText).low) + (parseNumsRange158(seg.segText).high !== parseNumsRange158(seg.segText).low ? '～' + fmtN(parseNumsRange158(seg.segText).high) : '') + ' mg/kg × ' + fmtN(child.weightKg, 2) + ' kg' + (parseRes.perDay ? ' ÷ ' + scale.freq + '次/日' : ''))
        : ('算式：固定剂量（不乘体重）' + (parseRes.perDay ? '，再 ÷ ' + scale.freq + ' 次/日' : ''));
      bodyHtml =
        '<div class="yb158-res-line"><span>推荐剂量原文</span><b>' + esc(seg.segText) + '</b></div>' +
        '<div class="yb158-res-trace">' + esc(traceFormula) + '</div>' +
        '<div class="yb158-res-line"><span>该儿童算出剂量（每次）</span><b>' + doseStr + '</b></div>' +
        (parseRes.perDay ? '<div class="yb158-res-subline">（原文为每日量，每日总量 ' + fmtN(parseRes.periodLow, 1) + (parseRes.periodHigh !== parseRes.periodLow ? '～' + fmtN(parseRes.periodHigh, 1) : '') + ' mg，已按每日 ' + scale.freq + ' 次均分）</div>' : '') +
        '<div class="yb158-res-hero">' +
          '<small>标准剂量换算比例（算出剂量 ÷ 规格 ' + specDesc + '）</small>' +
          '<strong>' + ratioStr + ' / 次</strong>' +
        '</div>' +
        '<div class="yb158-res-line"><span>服用次数</span><b>每日 ' + scale.freq + ' 次</b></div>' +
        '<div class="yb158-res-subline">每次约 ' + ratioStr + '；全天合计约 ' + fmtN(dailyPackLow, 2) + (Math.abs(dailyPackHigh - dailyPackLow) > 0.001 ? '～' + fmtN(dailyPackHigh, 2) : '') + ' ' + esc(scale.unit) + '</div>';
    }
    var outWarn = seg.outOfRange ? '<span class="yb158-out-tag">超出尺范围，取最近端线段</span>' : '';
    return '<div class="yb158-res-card">' +
      '<div class="yb158-res-title">' + esc(scale.name) + '<span>' + axisName + '</span></div>' +
      '<div class="yb158-res-meta2">儿童年龄：<b>' + esc(child.ageLabel || '未填写') + '</b> ｜ 对应体重：<b>' + fmtN(child.weightKg, 2) + ' kg</b>' + (child.weightNote ? '<small>' + esc(child.weightNote) + '</small>' : '') + '</div>' +
      '<div class="yb158-res-seg">命中线段：<b>' + esc(seg.a.label) + ' ～ ' + esc(seg.b.label) + '</b>' + outWarn + '</div>' +
      bodyHtml +
      '<div class="yb158-res-disclaimer">仅供教学与核对参考，具体用药请遵医嘱并核对说明书规格与最大剂量。</div>' +
    '</div>';
  }

  function getManualDrugs158() {
    var list = readLS(MANUAL_DRUG_KEY_158, []);
    return Array.isArray(list) ? list : [];
  }
  function saveManualDrugs158(list) { writeLS(MANUAL_DRUG_KEY_158, list); }
  function getLegacyDrugs158() {
    var l = readLS(LEGACY_DRUG_KEY_157, []);
    return Array.isArray(l) ? l : [];
  }

  function computeDrugResultHtml158(drugItem, child) {
    if (!drugItem || !child) return '';
    var d = drugItem.kind === 'legacy' ? drugItem.raw : drugItem;
    var spec = Number(d.spec) || 250;
    var unit = d.unit || '包';
    var freq = Number(d.freq) || 3;
    var name = d.name || '未命名药物';
    var bodyHtml = '';
    if (drugItem.kind === 'legacy') {
      var low = Number(d.low) || 0, high = Number(d.high) || 0;
      var kg = child.weightKg || 0;
      if (!(kg > 0)) return '<div class="yb158-res-warn">请填写儿童体重后计算该已存药物。</div>';
      var dailyL = kg * low, dailyH = kg * high;
      var eachL = dailyL / freq, eachH = dailyH / freq;
      var rl = eachL / spec, rh = eachH / spec;
      bodyHtml =
        '<div class="yb158-res-line"><span>剂量范围（已存 1.57 药库）</span><b>' + fmtN(low) + (high !== low ? '～' + fmtN(high) : '') + ' mg/kg/日</b></div>' +
        '<div class="yb158-res-line"><span>算出单次剂量</span><b>' + fmtN(eachL, 1) + (eachH !== eachL ? '～' + fmtN(eachH, 1) : '') + ' mg</b></div>' +
        '<div class="yb158-res-hero"><small>标准剂量换算比例（每次剂量 ÷ ' + fmtN(spec) + 'mg/' + esc(unit) + '）</small><strong>' + fmtN(rl, 3) + (Math.abs(rh - rl) > 0.0005 ? ' ～ ' + fmtN(rh, 3) : '') + ' ' + esc(unit) + ' / 次</strong></div>' +
        '<div class="yb158-res-line"><span>服用次数</span><b>每日 ' + freq + ' 次</b></div>';
    } else {
      var parseR = parseDoseTextMg158(d.doseText, child.weightKg || 0, freq);
      if (!parseR.found) return '<div class="yb158-res-warn">未能从「' + esc(d.doseText || '') + '」解析剂量数值，请核对儿童剂量范围格式。</div>';
      var rl2 = spec > 0 ? parseR.eachLow / spec : 0;
      var rh2 = spec > 0 ? parseR.eachHigh / spec : 0;
      var ratioNote = '标准剂量换算比例（算出剂量 ÷ ' + fmtN(spec) + 'mg/' + esc(unit) + '）';
      if (d.ratioText && parseNumsRange158(d.ratioText).found) {
        var rr = parseNumsRange158(d.ratioText);
        rl2 = rr.low; rh2 = rr.high;
        ratioNote = '标准剂量换算比例（按你手动填写的比例）';
      }
      bodyHtml =
        '<div class="yb158-res-line"><span>儿童剂量范围</span><b>' + esc(d.doseText) + '</b></div>' +
        '<div class="yb158-res-line"><span>该儿童算出剂量（每次）</span><b>' + fmtN(parseR.eachLow, 1) + (parseR.eachHigh !== parseR.eachLow ? '～' + fmtN(parseR.eachHigh, 1) : '') + ' mg</b></div>' +
        '<div class="yb158-res-hero"><small>' + ratioNote + '</small><strong>' + fmtN(rl2, 3) + (Math.abs(rh2 - rl2) > 0.0005 ? ' ～ ' + fmtN(rh2, 3) : '') + ' ' + esc(unit) + ' / 次</strong></div>' +
        '<div class="yb158-res-line"><span>服用次数</span><b>每日 ' + freq + ' 次</b></div>';
    }
    return '<div class="yb158-res-card">' +
      '<div class="yb158-res-title">' + esc(name) + '<span>手动药物</span></div>' +
      '<div class="yb158-res-meta2">儿童年龄：<b>' + esc(child.ageLabel || '未填写') + '</b> ｜ 对应体重：<b>' + fmtN(child.weightKg, 2) + ' kg</b>' + (child.weightNote ? '<small>' + esc(child.weightNote) + '</small>' : '') + '</div>' +
      bodyHtml +
      '<div class="yb158-res-disclaimer">仅供教学与核对参考，具体用药请遵医嘱并核对说明书规格与最大剂量。</div>' +
    '</div>';
  }

  /* ======================================================================
     PART F · 功能区（接管复习档案顶部「功能区」入口）：两功能 + 选药弹窗
     ====================================================================== */
  var toolsRoot158 = null;
  var weightState158 = { unit: 'year', age: '2', birth: '3', weightKg: 14, weightNote: '公式标准体重（2×2＋8）', selected: null, lastWres: null };
  var calcState158 = { unit: 'year', age: '2', birth: '3', weightText: '14', selected: null };

  function childFromAgeAndWeight158(unit, ageStr, birthStr, weightStr, autoWeight) {
    var out = { ageYears: null, ageLabel: '', weightKg: 0, weightNote: '' };
    var a = parseFloat(ageStr);
    if (ageStr !== '' && ageStr != null && isFinite(a) && a >= 0) {
      out.ageYears = unit === 'month' ? a / 12 : a;
      out.ageLabel = unit === 'month' ? fmtN(a) + ' 个月' : fmtN(a) + ' 岁';
      var wres = calcWeightLocal158(a, unit, birthStr);
      if (wres && wres.ok) {
        out.formulaKg = wres.kg;
        out.formulaText = wres.formula;
      }
    }
    var wNum = parseFloat(weightStr);
    if (weightStr !== '' && weightStr != null && isFinite(wNum) && wNum > 0) {
      out.weightKg = wNum;
      out.weightNote = autoWeight && out.formulaKg ? ('标准体重公式：' + out.formulaText) : '体重来源：输入体重';
    } else if (out.formulaKg) {
      out.weightKg = out.formulaKg;
      out.weightNote = '标准体重公式：' + out.formulaText;
    }
    return out;
  }

  function selectedResultHtml158(selected, child) {
    if (!selected) return '<div class="yb158-res-placeholder">请选择药物后，这里自动显示该儿童的年龄、体重、算出剂量、规格换算比例与次数。</div>';
    if (selected.kind === 'scale') {
      var all = collectScalesWithSources158().map(function (x) { return x.scale; });
      var s = all.filter(function (x) { return x.id === selected.id; })[0] || selected.snapshot;
      if (!s) return '<div class="yb158-res-warn">未找到该剂量尺药物，请重新选择。</div>';
      return computeScaleResultHtml158(s, child);
    }
    return computeDrugResultHtml158(selected.drug, child);
  }

  function closeAllToolsModals158() {
    ['yb158WeightModal', 'yb158CalcModal', 'yb158PickerModal', 'yb158DrugEditModal'].forEach(function (id) {
      var m = byId(id); if (m) closeModal158(m);
    });
    closeScalePop158();
  }

  function openTools158() {
    try { if (window.__ybV157 && window.__ybV157.closeTools) window.__ybV157.closeTools(); } catch (e) {}
    var old = byId('yb157Tools');
    if (old) { old.hidden = true; old.classList.remove('is-open'); }
    closeAllToolsModals158();

    if (!toolsRoot158 || !toolsRoot158.isConnected) {
      toolsRoot158 = document.createElement('div');
      toolsRoot158.id = 'yb158Tools';
      toolsRoot158.className = 'yb158-tools-page';
      toolsRoot158.hidden = true;
      document.body.appendChild(toolsRoot158);
    }
    var synced = collectScalesWithSources158(true);
    toolsRoot158.innerHTML =
      '<div class="yb158-tools-topbar">' +
        '<button type="button" class="yb158-tools-back" id="yb158ToolsBack"><span aria-hidden="true">‹</span> 返回</button>' +
        '<div class="yb158-tools-tb-t"><strong>功能区</strong><small>医学工具 · 教学核对用</small></div>' +
        '<span class="yb158-tools-ver">1.58</span>' +
      '</div>' +
      '<div class="yb158-tools-scroll">' +
        '<p class="yb158-tools-kicker">FUNCTION ZONE</p>' +
        '<h1 class="yb158-tools-h1">医学小工具</h1>' +
        '<p class="yb158-tools-sub">药物剂量库来自知识点编辑器里的「剂量尺」，也可在当前界面手动添加药物。结果仅供学习核对，不替代处方。</p>' +
        '<div class="yb158-tools-cards">' +
          '<button type="button" class="yb158-tool-card" id="yb158OpenWeightCard">' +
            '<span class="yb158-tc-num">01</span><span class="yb158-tc-body"><strong>儿童体重计算</strong><small>按月龄/年龄公式算标准体重 → 选药算剂量与次数</small></span><b class="yb158-tc-arrow">›</b>' +
          '</button>' +
          '<button type="button" class="yb158-tool-card" id="yb158OpenCalcCard">' +
            '<span class="yb158-tc-num alt">02</span><span class="yb158-tc-body"><strong>年龄 / 体重选药计算</strong><small>输入年龄或体重 → 选药物 → 直接出剂量换算比例</small></span><b class="yb158-tc-arrow">›</b>' +
          '</button>' +
        '</div>' +
        '<div class="yb158-tools-lib-card">' +
          '<div class="yb158-lib-card-head"><div><strong>当前可用药物</strong><small>' + synced.length + ' 把知识点/自建剂量尺 · ' + (getManualDrugs158().length + getLegacyDrugs158().length) + ' 个手动/已存药物</small></div>' +
          '<button type="button" class="yb158-ghost-btn sm" id="yb158ToolsQuickDrug">＋ 手动加药</button></div>' +
          '<p class="yb158-lib-tip">提示：在知识点编辑器工具栏点「剂量尺」建立分段剂量，插入正文后会自动同步到这里。</p>' +
        '</div>' +
      '</div>';
    toolsRoot158.hidden = false;
    document.body.classList.add('yb158-tools-open');
    try { window.scrollTo(0, 0); } catch (e) {}

    byId('yb158ToolsBack').addEventListener('click', function () { closeTools158(); });
    byId('yb158OpenWeightCard').addEventListener('click', function () { openWeightModal158(); });
    byId('yb158OpenCalcCard').addEventListener('click', function () { openCalcModal158(); });
    byId('yb158ToolsQuickDrug').addEventListener('click', function () { openDrugEditModal158(null, function () { openTools158(); }); });
  }
  function closeTools158() {
    closeAllToolsModals158();
    var doseM = byId('yb158DoseModal');
    if (doseM && doseMode158 === 'library') closeModal158(doseM);
    if (toolsRoot158) toolsRoot158.hidden = true;
    document.body.classList.remove('yb158-tools-open');
  }

  function updateStatsEntrySubtitle158() {
    var btn = byId('yb157ToolsEntry');
    if (!btn) return;
    var small = btn.querySelector('small');
    if (small && small.textContent !== '儿童体重 · 年龄/体重选药算剂量') small.textContent = '儿童体重 · 年龄/体重选药算剂量';
  }
  updateStatsEntrySubtitle158();
  if (typeof renderStats === 'function') {
    var __prevRenderStats158 = renderStats;
    renderStats = function () {
      var r = __prevRenderStats158.apply(this, arguments);
      try { updateStatsEntrySubtitle158(); setTimeout(updateStatsEntrySubtitle158, 60); } catch (e) {}
      return r;
    };
  }

  /* 在 window 捕获阶段拦截 1.57 功能区入口点击，替换为 1.58 功能区（独立剂量尺页不再出现） */
  window.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var hit = t.closest('#yb157ToolsEntry, [data-yb157-action="open-tools"]');
    if (!hit) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openTools158();
  }, true);

  if (typeof __v154AfterView === 'function') {
    try { __v154AfterView(function (prev, view) { if (view !== 'stats') closeTools158(); }); } catch (e) {}
  }

  /* ---------- 儿童体重计算弹窗 ---------- */
  function renderWeightModalContent158() {
    var st = weightState158;
    var wres = st.lastWres || { ok: false, error: '请输入年龄后点计算标准体重' };
    var resBox = byId('yb158WeightResultBox');
    var topRes = byId('yb158WeightCalcOut');
    if (topRes) {
      topRes.innerHTML = wres.ok
        ? '<div class="yb158-w-out"><small>标准体重</small><strong>' + fmtN(wres.kg, 2) + ' <em>kg</em></strong><span>公式：' + esc(wres.formula) + '</span></div>'
        : '<div class="yb158-w-err">' + esc(wres.error || '请输入有效年龄') + '</div>';
    }
    if (resBox) {
      var child = {
        ageYears: st.wresAgeYears != null ? st.wresAgeYears : (st.unit === 'month' ? parseFloat(st.age) / 12 : parseFloat(st.age)),
        ageLabel: wres.ok ? wres.ageText : '',
        weightKg: wres.ok ? wres.kg : st.weightKg,
        weightNote: wres.ok ? ('标准体重公式：' + wres.formula) : ''
      };
      resBox.innerHTML = selectedResultHtml158(st.selected, child);
    }
  }
  function recalcWeightState158() {
    var st = weightState158;
    st.age = (byId('yb158WAge') || {}).value || '';
    st.birth = (byId('yb158WBirth') || {}).value || '3';
    st.lastWres = calcWeightLocal158(parseFloat(st.age), st.unit, parseFloat(st.birth) || 3);
    st.wresAgeYears = st.unit === 'month' ? (parseFloat(st.age) / 12) : parseFloat(st.age);
    var birthRow = byId('yb158WBirthRow');
    if (birthRow) birthRow.hidden = !(st.unit === 'month');
    renderWeightModalContent158();
  }
  function openWeightModal158() {
    var m = ensureModalShell158('yb158WeightModal', 'yb158-w-modal');
    var st = weightState158;
    st.lastWres = calcWeightLocal158(parseFloat(st.age), st.unit, parseFloat(st.birth) || 3);
    st.wresAgeYears = st.unit === 'month' ? (parseFloat(st.age) / 12) : parseFloat(st.age);
    m.innerHTML =
      '<div class="yb158-mcard" role="dialog" aria-modal="true" aria-label="儿童体重计算">' +
        '<div class="yb158-mhead"><button type="button" class="yb158-mclose" data-yb158-close-modal="yb158WeightModal" aria-label="关闭">×</button>' +
          '<div class="yb158-mhead-t"><strong>儿童体重计算</strong><small>年龄公式 → 选药 → 剂量换算</small></div><span class="yb158-head-tag">功能 01</span></div>' +
        '<div class="yb158-mbody">' +
          '<div class="yb158-seg-ctl full"><button type="button" data-yb158-wunit="month" class="' + (st.unit === 'month' ? 'is-on' : '') + '">按月龄</button><button type="button" data-yb158-wunit="year" class="' + (st.unit === 'year' ? 'is-on' : '') + '">按岁数</button></div>' +
          '<div class="yb158-field-grid">' +
            '<label class="yb158-fld"><span>儿童年龄（' + (st.unit === 'month' ? '月' : '岁') + '）</span><input id="yb158WAge" type="number" inputmode="decimal" min="0" step="any" value="' + esc(st.age) + '" placeholder="输入年龄"></label>' +
            '<label class="yb158-fld" id="yb158WBirthRow" ' + (st.unit !== 'month' ? 'hidden' : '') + '><span>出生体重(kg)</span><input id="yb158WBirth" type="number" inputmode="decimal" min="0.5" step="any" value="' + esc(st.birth) + '"></label>' +
          '</div>' +
          '<div id="yb158WeightCalcOut"></div>' +
          '<button type="button" class="yb158-pick-drug-btn" id="yb158WeightPickBtn"><span>＋ 选择药物（药库 / 知识点剂量尺）</span><b>›</b></button>' +
          '<div id="yb158WeightResultBox"></div>' +
        '</div>' +
      '</div>';
    openModal158(m);
    m.querySelectorAll('[data-yb158-wunit]').forEach(function (b) {
      b.addEventListener('click', function () {
        weightState158.unit = b.getAttribute('data-yb158-wunit');
        openWeightModal158();
      });
    });
    byId('yb158WAge').addEventListener('input', recalcWeightState158);
    var wb = byId('yb158WBirth'); if (wb) wb.addEventListener('input', recalcWeightState158);
    byId('yb158WeightPickBtn').addEventListener('click', function () {
      recalcWeightState158();
      openDrugPickerModal158(function (sel) {
        weightState158.selected = sel;
        renderWeightModalContent158();
      });
    });
    renderWeightModalContent158();
  }

  /* ---------- 年龄/体重选药计算弹窗 ---------- */
  function currentCalcChild158() {
    var ageStr = (byId('yb158CAge') || {}).value || '';
    var wText = (byId('yb158CWeight') || {}).value || '';
    return childFromAgeAndWeight158(calcState158.unit, ageStr, (byId('yb158CBirth') || {}).value || '3', wText, true);
  }
  function renderCalcResult158() {
    var box = byId('yb158CalcResultBox');
    if (!box) return;
    box.innerHTML = selectedResultHtml158(calcState158.selected, currentCalcChild158());
  }
  function autoFillWeightFromAge158() {
    var unit = calcState158.unit;
    var aStr = (byId('yb158CAge') || {}).value || '';
    var bStr = (byId('yb158CBirth') || {}).value || '3';
    var wInp = byId('yb158CWeight');
    var a = parseFloat(aStr);
    var wres = (aStr !== '' && isFinite(a)) ? calcWeightLocal158(a, unit, parseFloat(bStr) || 3) : null;
    if (wres && wres.ok && wInp) wInp.value = fmtN(wres.kg, 2);
    var bRow = byId('yb158CBirthWrap');
    if (bRow) bRow.hidden = unit !== 'month';
    var uLabel = byId('yb158CAgeUnitLabel');
    if (uLabel) uLabel.textContent = '年龄（' + (unit === 'month' ? '月' : '岁') + '）';
  }
  function openCalcModal158() {
    var m = ensureModalShell158('yb158CalcModal', 'yb158-calc-modal');
    var st = calcState158;
    m.innerHTML =
      '<div class="yb158-mcard" role="dialog" aria-modal="true" aria-label="年龄体重选药计算">' +
        '<div class="yb158-mhead"><button type="button" class="yb158-mclose" data-yb158-close-modal="yb158CalcModal" aria-label="关闭">×</button>' +
          '<div class="yb158-mhead-t"><strong>年龄 / 体重选药计算</strong><small>选药后自动算出该吃多少</small></div><span class="yb158-head-tag">功能 02</span></div>' +
        '<div class="yb158-mbody">' +
          '<div class="yb158-seg-ctl full"><button type="button" data-yb158-cunit="year" class="' + (st.unit === 'year' ? 'is-on' : '') + '">年龄按岁</button><button type="button" data-yb158-cunit="month" class="' + (st.unit === 'month' ? 'is-on' : '') + '">年龄按月龄</button></div>' +
          '<div class="yb158-field-grid">' +
            '<label class="yb158-fld"><span id="yb158CAgeUnitLabel">年龄（' + (st.unit === 'year' ? '岁' : '月') + '）</span><input id="yb158CAge" type="number" inputmode="decimal" min="0" step="any" value="' + esc(st.age) + '" placeholder="选填，可只输体重"></label>' +
            '<label class="yb158-fld"><span>对应体重(kg)</span><input id="yb158CWeight" type="number" inputmode="decimal" min="0.1" step="any" value="' + esc(st.weightText) + '" placeholder="可改，或只输体重"></label>' +
            '<label class="yb158-fld" id="yb158CBirthWrap" ' + (st.unit !== 'month' ? 'hidden' : '') + '><span>出生体重(kg)</span><input id="yb158CBirth" type="number" inputmode="decimal" min="0.5" step="any" value="' + esc(st.birth) + '"></label>' +
          '</div>' +
          '<p class="yb158-calc-hint">输入年龄会按标准体重公式自动算出体重填入上方；也可直接手改体重或只输体重。年龄尺用年龄匹配，体重尺用体重匹配。</p>' +
          '<button type="button" class="yb158-pick-drug-btn" id="yb158CalcPickBtn"><span id="yb158CalcPickLabel">' + (st.selected ? '已选：' + esc(st.selected.label || '重新选择药物') : '＋ 选择药物（手动 / 剂量尺同步）') + '</span><b>›</b></button>' +
          '<div id="yb158CalcResultBox"></div>' +
        '</div>' +
      '</div>';
    openModal158(m);
    m.querySelectorAll('[data-yb158-cunit]').forEach(function (b) {
      b.addEventListener('click', function () {
        calcState158.unit = b.getAttribute('data-yb158-cunit');
        openCalcModal158();
      });
    });
    byId('yb158CAge').addEventListener('input', function () { autoFillWeightFromAge158(); renderCalcResult158(); });
    var cb = byId('yb158CBirth'); if (cb) cb.addEventListener('input', function () { autoFillWeightFromAge158(); renderCalcResult158(); });
    byId('yb158CWeight').addEventListener('input', renderCalcResult158);
    byId('yb158CalcPickBtn').addEventListener('click', function () {
      calcState158.age = byId('yb158CAge').value;
      calcState158.weightText = byId('yb158CWeight').value;
      openDrugPickerModal158(function (sel) {
        calcState158.selected = sel;
        var lbl = byId('yb158CalcPickLabel');
        if (lbl) lbl.textContent = '已选：' + (sel.label || '药物') + '（点击更换）';
        renderCalcResult158();
      });
    });
    renderCalcResult158();
  }

  /* ---------- 选药弹窗（手动添加 + 剂量尺同步） ---------- */
  function openDrugPickerModal158(onPick) {
    var m = ensureModalShell158('yb158PickerModal', 'yb158-picker-modal');
    m.style.zIndex = '4700';
    var scaleItems = collectScalesWithSources158(true);
    var manualItems = getManualDrugs158();
    var legacyItems = getLegacyDrugs158();

    var scaleHtml = scaleItems.length
      ? scaleItems.map(function (it) {
          var s = it.scale;
          var srcTxt = it.sources.length ? ('同步自：《' + it.sources.slice(0, 2).join('》《') + '》' + (it.sources.length > 2 ? ' 等' : '')) : '来源：剂量尺药物库（编辑器同步）';
          return '<div class="yb158-pick-item" role="button" tabindex="0" data-yb158-pick-scale="' + esc(s.id) + '">' +
            '<div class="yb158-pi-main"><strong>' + esc(s.name || '未命名药物') + '</strong><span class="yb158-pi-tag">' + (s.scaleType === 'weight' ? '体重尺' : '年龄尺') + '</span></div>' +
            '<small>' + esc(fmtN(s.spec)) + 'mg/' + esc(s.unit) + ' · ' + Math.max(0, s.points.length - 1) + ' 段 · 每日' + s.freq + '次</small>' +
            '<em>' + esc(srcTxt) + '</em></div>';
        }).join('')
      : '<div class="yb158-pick-empty">还没有剂量尺药物。可在知识点编辑器点「剂量尺」创建，或点下方「＋ 新建剂量尺药」。</div>';

    var manualHtml = manualItems.map(function (d) {
      return '<div class="yb158-pick-item has-edit" role="button" tabindex="0" data-yb158-pick-manual="' + esc(d.id) + '">' +
        '<div class="yb158-pi-main"><strong>' + esc(d.name) + '</strong><span class="yb158-pi-tag soft">手动药物</span></div>' +
        '<small>' + esc(d.doseText || '') + ' · ' + esc(fmtN(d.spec)) + 'mg/' + esc(d.unit || '包') + ' · 每日' + (d.freq || 3) + '次</small>' +
        '<button type="button" class="yb158-pi-edit" data-yb158-edit-manual="' + esc(d.id) + '" aria-label="编辑药物">编辑</button></div>';
    }).join('') + legacyItems.map(function (d) {
      return '<div class="yb158-pick-item has-edit" role="button" tabindex="0" data-yb158-pick-legacy="' + esc(d.id) + '">' +
        '<div class="yb158-pi-main"><strong>' + esc(d.name) + '</strong><span class="yb158-pi-tag soft">已存药库</span></div>' +
        '<small>' + esc(fmtN(d.low)) + '～' + esc(fmtN(d.high)) + 'mg/kg/日 · ' + esc(fmtN(d.spec)) + 'mg/' + esc(d.unit || '包') + '</small>' +
        '</div>';
    }).join('');
    if (!manualHtml) manualHtml = '<div class="yb158-pick-empty">暂无手动添加的药物，点上方「＋ 手动输入药物」添加。</div>';

    m.innerHTML =
      '<div class="yb158-mcard" role="dialog" aria-modal="true" aria-label="选择药物">' +
        '<div class="yb158-mhead"><button type="button" class="yb158-mclose" id="yb158PickerClose" aria-label="返回">‹</button>' +
          '<div class="yb158-mhead-t"><strong>选择药物</strong><small>选完立即按儿童年龄/体重算剂量</small></div><span class="yb158-head-tag">药库</span></div>' +
        '<div class="yb158-mbody">' +
          '<div class="yb158-pick-actions">' +
            '<button type="button" class="yb158-pa-btn primary" id="yb158PkAddManual">＋ 手动输入药物</button>' +
            '<button type="button" class="yb158-pa-btn" id="yb158PkNewScale">＋ 新建剂量尺药</button>' +
          '</div>' +
          '<button type="button" class="yb158-sync-row" id="yb158PkSyncScales">↻ 同步知识点内含剂量尺的药物（自动同步，点此刷新）</button>' +
          '<div class="yb158-pick-sec-t">知识点剂量尺 / 剂量尺药物（' + scaleItems.length + '）</div>' +
          '<div id="yb158PickerScaleList">' + scaleHtml + '</div>' +
          '<div class="yb158-pick-sec-t">手动添加的药物（' + (manualItems.length + legacyItems.length) + '）</div>' +
          '<div>' + manualHtml + '</div>' +
        '</div>' +
      '</div>';
    openModal158(m);

    byId('yb158PickerClose').addEventListener('click', function () { closeModal158(m); });
    m.querySelectorAll('[data-yb158-pick-scale]').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-yb158-pick-scale');
        var found = scaleItems.filter(function (it) { return it.scale.id === id; })[0];
        if (!found) return;
        closeModal158(m);
        onPick && onPick({ kind: 'scale', id: id, label: found.scale.name, snapshot: found.scale });
      });
    });
    m.querySelectorAll('[data-yb158-pick-manual]').forEach(function (el) {
      el.addEventListener('click', function () {
        if (el.dataset.yb158HandledClick) return;
        var id = el.getAttribute('data-yb158-pick-manual');
        var d = getManualDrugs158().filter(function (x) { return x.id === id; })[0];
        if (!d) return;
        closeModal158(m);
        onPick && onPick({ kind: 'manual', drug: d, label: d.name });
      });
    });
    m.querySelectorAll('[data-yb158-edit-manual]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        var id = btn.getAttribute('data-yb158-edit-manual');
        var d = getManualDrugs158().filter(function (x) { return x.id === id; })[0];
        openDrugEditModal158(d || null, function () { openDrugPickerModal158(onPick); });
      }, true);
    });
    m.querySelectorAll('[data-yb158-pick-legacy]').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-yb158-pick-legacy');
        var d = getLegacyDrugs158().filter(function (x) { return x.id === id; })[0];
        if (!d) return;
        closeModal158(m);
        onPick && onPick({ kind: 'legacy', drug: { id: d.id, name: d.name, spec: d.spec, unit: d.unit, freq: d.freq }, raw: d, label: d.name });
      });
    });

    byId('yb158PkAddManual').addEventListener('click', function () {
      openDrugEditModal158(null, function (saved) {
        openDrugPickerModal158(onPick);
        if (saved && onPick) {
          closeModal158(m);
          onPick({ kind: 'manual', drug: saved, label: saved.name });
        }
      });
    });
    byId('yb158PkNewScale').addEventListener('click', function () {
      closeModal158(m);
      openDoseScaleModal158('library', newBlankScale158(), null, function (saved) {
        if (saved && onPick) {
          onPick({ kind: 'scale', id: saved.id, label: saved.name, snapshot: saved });
        } else {
          openDrugPickerModal158(onPick);
        }
      });
    });
    byId('yb158PkSyncScales').addEventListener('click', function () {
      collectScalesWithSources158(true);
      toast158('已同步知识点中的剂量尺药物', 'success');
      openDrugPickerModal158(onPick);
    });
  }

  /* ---------- 手动录入药物弹窗 ---------- */
  function openDrugEditModal158(existing, onSaved) {
    var m = ensureModalShell158('yb158DrugEditModal', 'yb158-drug-edit-modal');
    m.style.zIndex = '4750';
    var d = existing ? cloneJson(existing) : { id: uid158('md'), name: '', spec: 250, unit: '包', doseText: '20～40mg/kg', ratioText: '', freq: 3 };
    m.innerHTML =
      '<div class="yb158-mcard" role="dialog" aria-modal="true" aria-label="手动录入药物">' +
        '<div class="yb158-mhead"><button type="button" class="yb158-mclose" data-yb158-close-modal="yb158DrugEditModal" aria-label="关闭">×</button>' +
          '<div class="yb158-mhead-t"><strong>' + (existing ? '编辑手动药物' : '手动输入药物') + '</strong><small>保存后自动成为可选选项</small></div><span class="yb158-head-tag">药库</span></div>' +
        '<div class="yb158-mbody">' +
          '<label class="yb158-fld full"><span>药物名</span><input id="yb158DrName" type="text" placeholder="如 阿莫西林颗粒" value="' + esc(d.name || '') + '"></label>' +
          '<div class="yb158-field-grid">' +
            '<label class="yb158-fld"><span>药物规格（mg）</span><input id="yb158DrSpec" type="number" inputmode="decimal" min="0.1" step="any" value="' + esc(d.spec || 250) + '" placeholder="如 250"></label>' +
            '<label class="yb158-fld"><span>规格单位</span><input id="yb158DrUnit" type="text" list="yb158UnitDl2" value="' + esc(d.unit || '包') + '" placeholder="包/支/瓶/颗/片"></label>' +
          '</div>' + datalistHtml158('yb158UnitDl2', ['包', '支', '瓶', '颗', '片', '袋', '粒']) +
          '<label class="yb158-fld full"><span>儿童剂量范围</span><input id="yb158DrDose" type="text" value="' + esc(d.doseText || '') + '" placeholder="如 20～40mg/kg 或 350mg"></label>' +
          '<label class="yb158-fld full"><span>转换为标准剂量的比例（选填，留空自动算）</span><input id="yb158DrRatio" type="text" value="' + esc(d.ratioText || '') + '" placeholder="自动＝算出剂量 ÷ 标准剂量"></label>' +
          '<label class="yb158-fld full"><span>每日服用次数</span><input id="yb158DrFreq" type="number" inputmode="numeric" min="1" max="12" value="' + esc(d.freq || 3) + '"></label>' +
          '<p class="yb158-calc-hint">示例：标准剂量 250mg/包，算出儿童每次 350mg → 比例＝350÷250＝<b>1.4 包/次</b>。若剂量写「mg/kg」会自动乘儿童体重；写「/日」会再除以每日次数得到每次量。</p>' +
        '</div>' +
        '<div class="yb158-mfoot"><div class="yb158-btn-row2" style="margin-top:0">' +
            (existing ? '<button type="button" class="yb158-danger-btn tall" id="yb158DrDelete">删除</button>' : '') +
            '<button type="button" class="yb158-primary-btn" id="yb158DrSave">' + (existing ? '保存修改' : '保存药物') + '</button>' +
          '</div></div>' +
      '</div>';
    openModal158(m);
    byId('yb158DrSave').addEventListener('click', function () {
      var name = byId('yb158DrName').value.trim();
      var spec = parseFloat(byId('yb158DrSpec').value);
      var unit = byId('yb158DrUnit').value.trim() || '包';
      var doseText = byId('yb158DrDose').value.trim();
      var ratioText = byId('yb158DrRatio').value.trim();
      var freq = parseInt(byId('yb158DrFreq').value, 10) || 3;
      if (!name) { toast158('请输入药物名', 'error'); byId('yb158DrName').focus(); return; }
      if (!isFinite(spec) || spec <= 0) { toast158('请输入有效药物规格（mg）', 'error'); byId('yb158DrSpec').focus(); return; }
      if (!parseNumsRange158(doseText).found) { toast158('请输入儿童剂量范围数值，如 20～40mg/kg', 'error'); byId('yb158DrDose').focus(); return; }
      var list = getManualDrugs158().filter(function (x) { return x.id !== d.id; });
      var rec = { id: d.id, name: name, spec: spec, unit: unit, doseText: doseText, ratioText: ratioText, freq: freq };
      list.push(rec);
      saveManualDrugs158(list);
      closeModal158(m);
      toast158('已保存药物「' + name + '」，可在列表中直接选择', 'success');
      if (onSaved) onSaved(rec);
    });
    var del = byId('yb158DrDelete');
    if (del) del.addEventListener('click', function () {
      saveManualDrugs158(getManualDrugs158().filter(function (x) { return x.id !== d.id; }));
      closeModal158(m);
      toast158('已删除该手动药物', 'info');
      if (onSaved) onSaved(null);
    });
  }

  /* 通用关闭弹窗按钮 + ESC/背景关闭 */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var cb = t.closest('[data-yb158-close-modal]');
    if (cb) {
      var id = cb.getAttribute('data-yb158-close-modal');
      if (id === 'yb158DoseModal') closeScalePop158();
      var m = byId(id);
      if (m) closeModal158(m);
      return;
    }
    if (t.classList && t.classList.contains('yb158-modal')) {
      if (t.id === 'yb158DoseModal') closeScalePop158();
      closeModal158(t);
    }
    var pop = byId('yb158ScalePop');
    if (pop && !pop.hidden && !pop.contains(t) && !(t.closest && (t.closest('.yb158-seg-hit') || t.closest('.yb158-dot-hit')))) {
      closeScalePop158();
    }
  }, false);

  /* ======================================================================
     PART H · 对外自检与测试接口 + 初始挂载
     ====================================================================== */
  window.__ybV158 = {
    version: VERSION_158,
    build: BUILD_158,
    scaleKey: SCALE_KEY_158,
    manualDrugKey: MANUAL_DRUG_KEY_158,
    hydrateReviewImages: hydrateReviewImages158,
    syncFlipDialog: syncFlipDialog158,
    normalizeUnitHtmlMedia: function (u) { return normalizeUnitHtmlMedia158(u); },
    buildReviewContentFixed: function (u, b) { return buildReviewContentFixed158(u, b); },
    getFullUrl: function (mid) { return fullUrlCache158[mid] || resolveFullUrl158(mid); },
    fullUrlCache: fullUrlCache158,
    openDoseModal: function (mode, scale) { openDoseScaleModal158(mode || 'insert', scale || newBlankScale158(), null); },
    openTools: openTools158,
    closeTools: closeTools158,
    collectScales: function () { return collectScalesWithSources158(true).map(function (x) { return x.scale; }); },
    getScaleLibMap: getScaleIndexMap158,
    saveScaleToLib: function (s) { return saveScaleToLib158(s); },
    normalizeScale: function (s) { return normalizeScale158(s); },
    encodeScale: encodeScaleAttr158,
    decodeScale: decodeScaleAttr158,
    calcWeight: calcWeightLocal158,
    computeScaleResultHtml: computeScaleResultHtml158,
    computeDrugResultHtml: computeDrugResultHtml158,
    parseDoseTextMg: parseDoseTextMg158
  };

  /* 离开 stats 视图或触发底部导航时收起功能区 */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var nav = t.closest('.main-nav [data-view], .bottom-nav [data-view]');
    if (nav && toolsRoot158 && !toolsRoot158.hidden) closeTools158();
  }, true);

  setTimeout(function () {
    mountDoseToolbarBtn158();
    updateStatsEntrySubtitle158();
  }, 300);

  /* 编辑器任何 innerHTML 重写/撤销/粘贴后，自动把水合占位壳渲染成可读剂量尺卡（幂等） */
  try {
    var edObsTarget = byId('editorContent');
    if (edObsTarget && typeof MutationObserver === 'function') {
      var edRenderScheduled158 = false;
      new MutationObserver(function () {
        if (edRenderScheduled158) return;
        edRenderScheduled158 = true;
        setTimeout(function () {
          edRenderScheduled158 = false;
          try {
            var ed = byId('editorContent');
            if (!ed) return;
            Array.from(ed.querySelectorAll('div[data-yb-dose-scale]')).forEach(function (d) {
              if (!d.querySelector('.yb158-dsc-card')) hydrateScaleDivElement158(d, false);
            });
          } catch (e) {}
        }, 0);
      }).observe(edObsTarget, { childList: true, subtree: true });
    }
  } catch (e) {}
})();

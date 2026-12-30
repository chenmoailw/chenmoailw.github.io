/* ==========================================================================
 * 医背 1.54 · 统一异步存储与媒体文件层（storage154.js）
 * 设计要点：
 * 1) 结构化数据迁 IndexedDB（主方案，结构化克隆直接写入，不做同步 JSON.stringify 全量落盘）；
 *    若 iOS 自定义 scheme（yibei://app）不支持 IndexedDB，自动使用原生文件存储桥 yibeiStorage
 *    （WKScriptMessageHandlerWithReply，存 Application Support/YibeiStore，无 5MB 配额）。
 * 2) 图片与画板以 Blob 存于 media 库，正文 HTML 只保留轻量令牌 yibei-media:<id> + data-media-id；
 *    显示时由本模块把 Blob 映射为 blob: URL 并回填 DOM。
 * 3) 一次性迁移：读 localStorage → 写新存储 → 回读校验条数 → 校验通过后才移除 localStorage 大键。
 *    迁移前若原生桥支持，额外写一份原生快照备份（原生侧只保留最新一份）。
 * 4) 小配置（主题、提醒时间、抽背模式等）仍留在 localStorage，体积 <50KB。
 * ========================================================================== */
(function () {
  'use strict';
  if (window.__ybStorage154) return;

  var STATE_KEY = 'yibei_v1_state';
  var MEMO_KEY = 'yibei_v2_memo_v1';
  var FLAG_KEY = 'yibei_v154_migrated';
  var DB_NAME = 'yibei_main_154';
  var DB_VER = 1;
  var PLACEHOLDER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  var backend = null;
  var backendKind = 'none';
  var ready = false;
  var dbPromise = null;
  var mediaCache = new Map(); // id -> { blob, thumb, fullUrl, thumbUrl }
  var mediaPending = new Map();
  var saveTimer = 0;
  var flushRunning = false;
  var flushAgain = false;
  var saveSeq = 0;
  var lastSavedSnap = { units: new Map(), folders: new Map(), history: new Map(), trash: new Map(), meta: '' };
  var lastIds = { units: new Set(), folders: new Set(), history: new Set(), trash: new Set() };
  var knownMediaIds = new Set();
  var memoProvider = null; // hook148 注入 () => memoObject
  var lastSavedMemoStr = '';
  var perf154 = {
    saves: 0,
    flushes: 0,
    lastFlushMs: 0,
    maxFlushMs: 0,
    migratedAt: 0,
    backend: 'pending',
    errors: 0
  };

  function hasNativeBridge(name) {
    try { return !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers[name]); }
    catch (e) { return false; }
  }

  function postNativeAsync(handlerName, payload) {
    return new Promise(function (resolve, reject) {
      try {
        if (!hasNativeBridge(handlerName)) { reject(new Error('native bridge missing: ' + handlerName)); return; }
        var r = window.webkit.messageHandlers[handlerName].postMessage(payload);
        if (r && typeof r.then === 'function') r.then(resolve, reject);
        else resolve(r);
      } catch (e) { reject(e); }
    });
  }

  /* ---------------- IndexedDB 后端 ---------------- */
  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('no indexedDB')); return; }
      var settled = false;
      var timer = setTimeout(function () { if (!settled) { settled = true; reject(new Error('idb timeout')); } }, 1800);
      var req;
      try { req = window.indexedDB.open(DB_NAME, DB_VER); } catch (e) { clearTimeout(timer); reject(e); return; }
      req.onupgradeneeded = function () {
        var db = req.result;
        ['kv', 'units', 'folders', 'history', 'trash'].forEach(function (name) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
        });
        if (!db.objectStoreNames.contains('media')) db.createObjectStore('media', { keyPath: 'id' });
      };
      req.onsuccess = function () { if (!settled) { settled = true; clearTimeout(timer); resolve(req.result); } };
      req.onerror = function () { if (!settled) { settled = true; clearTimeout(timer); reject(req.error || new Error('idb open failed')); } };
      req.onblocked = function () { if (!settled) { settled = true; clearTimeout(timer); reject(new Error('idb blocked')); } };
    });
    return dbPromise;
  }

  function idbReq(db, storeName, mode, fn) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, mode);
      var store = tx.objectStore(storeName);
      var out = fn(store, tx);
      tx.oncomplete = function () { resolve(out && out._val !== undefined ? out._val : out); };
      tx.onerror = function () { reject(tx.error || new Error('idb tx error')); };
      tx.onabort = function () { reject(tx.error || new Error('idb tx abort')); };
    });
  }

  function idbGetAll(db, storeName) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, 'readonly');
      var req = tx.objectStore(storeName).getAll();
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function idbGetKeys(db, storeName) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, 'readonly');
      var req = tx.objectStore(storeName).getAllKeys();
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function idbGetOne(db, storeName, key) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, 'readonly');
      var req = tx.objectStore(storeName).get(key);
      req.onsuccess = function () { resolve(req.result || null); };
      req.onerror = function () { reject(req.error); };
    });
  }

  var IdbBackend = {
    kind: 'idb',
    db: null,
    init: async function () {
      this.db = await openDb();
      var self = this;
      self._kvGet = function (k) { return idbGetOne(self.db, 'kv', k); };
    },
    loadAll: async function () {
      var db = this.db;
      var all = await Promise.all([
        idbGetOne(db, 'kv', 'meta'), idbGetOne(db, 'kv', 'memo'),
        idbGetOne(db, 'kv', 'history'), idbGetOne(db, 'kv', 'trash'),
        idbGetAll(db, 'units'), idbGetAll(db, 'folders')
      ]);
      var kvMeta = all[0], kvMemo = all[1], kvHist = all[2], kvTrash = all[3];
      var units = all[4] || [], folders = all[5] || [];
      var hasAny = !!kvMeta || units.length > 0 || folders.length > 0 || !!(kvHist && kvHist.value && kvHist.value.length);
      if (!hasAny) return null;
      return {
        meta: (kvMeta && kvMeta.value) || {},
        units: units,
        folders: folders,
        history: (kvHist && kvHist.value) || [],
        trash: (kvTrash && kvTrash.value) || [],
        memo: (kvMemo && kvMemo.value) || null
      };
    },
    commit: function (ch) {
      var db = this.db;
      return new Promise(function (resolve, reject) {
        var stores = ['kv'];
        if (ch.units || ch.delUnits) stores.push('units');
        if (ch.folders || ch.delFolders) stores.push('folders');
        var tx = db.transaction(stores, 'readwrite');
        if (ch.meta) tx.objectStore('kv').put({ value: ch.meta }, 'meta');
        if (ch.memo !== undefined) tx.objectStore('kv').put({ value: ch.memo }, 'memo');
        if (ch.units) ch.units.forEach(function (u) { if (u && u.id) tx.objectStore('units').put(u, u.id); });
        if (ch.delUnits) ch.delUnits.forEach(function (id) { tx.objectStore('units').delete(id); });
        if (ch.folders) ch.folders.forEach(function (f) { if (f && f.id) tx.objectStore('folders').put(f, f.id); });
        if (ch.delFolders) ch.delFolders.forEach(function (id) { tx.objectStore('folders').delete(id); });
        if (ch.history) tx.objectStore('kv').put({ value: ch.history }, 'history');
        if (ch.trash) tx.objectStore('kv').put({ value: ch.trash }, 'trash');
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error('commit failed')); };
        tx.onabort = function () { reject(tx.error || new Error('commit abort')); };
      });
    },
    putMedia: function (rec) {
      var db = this.db;
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(['media'], 'readwrite');
        tx.objectStore('media').put(rec);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    },
    getMedia: function (id) { return idbGetOne(this.db, 'media', id); },
    getMediaByIds: function (ids) {
      var self = this;
      return Promise.all(ids.map(function (id) { return self.getMedia(id).catch(function () { return null; }); }));
    },
    clearAll: function () {
      var db = this.db;
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(['kv', 'units', 'folders', 'history', 'trash', 'media'], 'readwrite');
        ['kv', 'units', 'folders', 'history', 'trash', 'media'].forEach(function (s) { tx.objectStore(s).clear(); });
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    }
  };

  /* ---------------- iOS 原生文件存储兜底后端 ---------------- */
  var NativeBackend = {
    kind: 'native-file',
    init: async function () {
      var r = await postNativeAsync('yibeiStorage', { action: 'ping' });
      if (!r || r.ok !== true) throw new Error('native storage unavailable');
    },
    loadAll: async function () {
      var r = await postNativeAsync('yibeiStorage', { action: 'loadAll' });
      if (!r || !r.ok) throw new Error('native loadAll failed');
      if (!r.data || (!r.data.meta && !(r.data.units || []).length && !(r.data.folders || []).length)) return null;
      return r.data;
    },
    commit: async function (ch) {
      var payload = { action: 'commit' };
      Object.keys(ch).forEach(function (k) { payload[k] = ch[k]; });
      var r = await postNativeAsync('yibeiStorage', payload);
      if (!r || !r.ok) throw new Error((r && r.message) || 'native commit failed');
      return true;
    },
    putMedia: async function (rec) {
      var fullB64 = await blobToBase64(rec.blob);
      var thumbB64 = rec.thumb && rec.thumb !== rec.blob ? await blobToBase64(rec.thumb) : fullB64;
      var r = await postNativeAsync('yibeiStorage', {
        action: 'putMedia', id: rec.id, full: fullB64, thumb: thumbB64,
        fullExt: extOfType(rec.type || (rec.blob && rec.blob.type))
      });
      if (!r || !r.ok) throw new Error('native putMedia failed');
      return true;
    },
    getMedia: async function (id) {
      var r = await postNativeAsync('yibeiStorage', { action: 'getMedia', id: id });
      if (!r || !r.ok || !r.full) return null;
      var fullBlob = base64ToBlob(r.full, r.mime || 'image/jpeg');
      var thumbBlob = r.thumb ? base64ToBlob(r.thumb, r.mime || 'image/jpeg') : fullBlob;
      return { id: id, blob: fullBlob, thumb: thumbBlob, type: fullBlob.type };
    },
    getMediaByIds: function (ids) {
      var self = this;
      return Promise.all(ids.map(function (id) { return self.getMedia(id).catch(function () { return null; }); }));
    },
    clearAll: async function () {
      var r = await postNativeAsync('yibeiStorage', { action: 'clearAll' });
      return !!(r && r.ok);
    }
  };

  function extOfType(t) {
    if (t.indexOf('png') >= 0) return 'png';
    if (t.indexOf('webp') >= 0) return 'webp';
    if (t.indexOf('mp4') >= 0 || t.indexOf('m4a') >= 0) return 'm4a';
    if (t.indexOf('audio') >= 0) return 'mp4';
    return 'jpg';
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = function () { reject(fr.error); };
      fr.onload = function () {
        var s = String(fr.result || '');
        var i = s.indexOf('base64,');
        resolve(i >= 0 ? s.slice(i + 7) : s);
      };
      fr.readAsDataURL(blob);
    });
  }

  function base64ToBlob(b64, mime) {
    var bin = atob(b64);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime || 'application/octet-stream' });
  }

  function dataUrlToBlob(dataUrl) {
    if (window.fetch) {
      return fetch(dataUrl).then(function (r) { return r.blob(); }).catch(function () { return manualDataUrlToBlob(dataUrl); });
    }
    return Promise.resolve(manualDataUrlToBlob(dataUrl));
  }

  function manualDataUrlToBlob(dataUrl) {
    var m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl);
    if (!m) throw new Error('bad data url');
    var mime = m[1] || 'application/octet-stream';
    if (m[2]) return base64ToBlob(m[3], mime);
    return new Blob([decodeURIComponent(m[3])], { type: mime });
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = function () { reject(fr.error); };
      fr.onload = function () { resolve(String(fr.result || '')); };
      fr.readAsDataURL(blob);
    });
  }

  function makeId(prefix) {
    return (prefix || 'm') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  }

  /* 用 canvas 生成压缩 JPEG Blob 与缩略图 Blob（不产生 base64 字符串） */
  function compressBlobToPair(srcBlob, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(srcBlob);
      var img = new Image();
      img.onload = function () {
        try {
          var iw = img.naturalWidth || img.width || 1;
          var ih = img.naturalHeight || img.height || 1;
          var scale = Math.min(1, (maxSide || 1600) / Math.max(iw, ih));
          var w = Math.max(1, Math.round(iw * scale)), h = Math.max(1, Math.round(ih * scale));
          var c1 = document.createElement('canvas'); c1.width = w; c1.height = h;
          var ctx1 = c1.getContext('2d');
          ctx1.fillStyle = '#fffdf7'; ctx1.fillRect(0, 0, w, h);
          ctx1.drawImage(img, 0, 0, w, h);
          var tScale = Math.min(1, 440 / Math.max(w, h));
          var tw = Math.max(1, Math.round(w * tScale)), th = Math.max(1, Math.round(h * tScale));
          var c2 = document.createElement('canvas'); c2.width = tw; c2.height = th;
          var ctx2 = c2.getContext('2d');
          ctx2.fillStyle = '#fffdf7'; ctx2.fillRect(0, 0, tw, th);
          ctx2.drawImage(c1, 0, 0, tw, th);
          URL.revokeObjectURL(url);
          function toB(canvas, q) {
            return new Promise(function (res) {
              if (canvas.toBlob) canvas.toBlob(function (b) { res(b); }, 'image/jpeg', q);
              else res(null);
            });
          }
          Promise.all([toB(c1, quality || 0.80), toB(c2, 0.78)]).then(function (bs) {
            resolve({ blob: bs[0] || srcBlob, thumb: bs[1] || bs[0] || srcBlob, w: w, h: h });
          });
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image decode failed')); };
      img.src = url;
    });
  }

  /* ---------------- 媒体 API（window.__ybMedia154） ---------------- */
  function parseMediaToken(v) {
    var s = String(v || '');
    if (s.indexOf('yibei-media:') === 0) return s.slice('yibei-media:'.length);
    return '';
  }

  function cacheRecord(rec) {
    if (!rec || !rec.id) return;
    knownMediaIds.add(rec.id);
    var prev = mediaCache.get(rec.id);
    if (prev) return prev;
    var entry = {
      blob: rec.blob,
      thumb: rec.thumb || rec.blob,
      fullUrl: URL.createObjectURL(rec.blob),
      thumbUrl: URL.createObjectURL(rec.thumb || rec.blob)
    };
    mediaCache.set(rec.id, entry);
    return entry;
  }

  function refreshImgSrc(img, url) {
    if (!img || !img.isConnected || !url) return;
    if (img.getAttribute('src') !== url) img.setAttribute('src', url);
  }

  function hydrateImg(img) {
    if (!img || !img.getAttribute) return;
    var id = img.getAttribute('data-media-id') || parseMediaToken(img.getAttribute('src'));
    if (!id) return;
    img.setAttribute('data-media-id', id);
    var entry = mediaCache.get(id);
    if (entry) {
      var wantThumb = !img.classList.contains('v151-iv-img') && !img.closest('#v151ImgViewer') && !img.closest('#flipDialogAnswer');
      refreshImgSrc(img, wantThumb ? entry.thumbUrl : entry.fullUrl);
      return;
    }
    if (mediaPending.has(id)) return;
    var p = backend.getMedia(id).then(function (rec) {
      mediaPending.delete(id);
      if (!rec) return null;
      var entry = cacheRecord(rec);
      hydrateAll(document);
      return entry;
    }).catch(function () { mediaPending.delete(id); return null; });
    mediaPending.set(id, p);
  }

  function hydrate(root) {
    if (!root || !root.querySelectorAll) return;
    var imgs = root.tagName === 'IMG' ? [root] : Array.from(root.querySelectorAll('img'));
    for (var i = 0; i < imgs.length; i++) {
      var im = imgs[i];
      var src = im.getAttribute('src') || '';
      if (im.getAttribute('data-media-id') || src.indexOf('yibei-media:') === 0) hydrateImg(im);
    }
  }

  function hydrateAll() { try { hydrate(document); } catch (e) {} }

  async function putImageBlob(srcBlob, opts) {
    if (!backend) throw new Error('storage not ready');
    opts = opts || {};
    var pair;
    if (opts.rawAudio) {
      pair = { blob: srcBlob, thumb: srcBlob };
    } else {
      pair = await compressBlobToPair(srcBlob, opts.maxSide || 1600, opts.quality || 0.80);
    }
    var rec = { id: makeId(opts.prefix || 'm'), kind: opts.rawAudio ? 'audio' : 'image', blob: pair.blob, thumb: pair.thumb, type: pair.blob.type || (opts.rawAudio ? 'audio/mp4' : 'image/jpeg'), ts: Date.now() };
    await backend.putMedia(rec);
    cacheRecord(rec);
    return rec;
  }

  async function putDataUrl(dataUrl, opts) {
    var blob = await dataUrlToBlob(dataUrl);
    var rec = await putImageBlob(blob, opts);
    return { id: rec.id, token: 'yibei-media:' + rec.id, url: cacheRecord(rec).fullUrl };
  }

  function resolveUrl(tokenOrUrl, mode) {
    var id = parseMediaToken(tokenOrUrl);
    if (!id) return tokenOrUrl || '';
    var entry = mediaCache.get(id);
    if (entry) return mode === 'full' ? entry.fullUrl : entry.thumbUrl;
    hydrateAll();
    return PLACEHOLDER;
  }

  function serializeHtml(liveEl, fallbackHtml) {
    var tpl = document.createElement('template');
    var liveStr = (liveEl && typeof liveEl.innerHTML === 'string') ? liveEl.innerHTML : '';
    tpl.innerHTML = liveStr || String(fallbackHtml || '');
    var root = tpl;
    var imgs = root.querySelectorAll ? root.querySelectorAll('img') : [];
    Array.from(imgs).forEach(function (im) {
      var id = im.getAttribute('data-media-id') || parseMediaToken(im.getAttribute('src'));
      if (id) {
        im.setAttribute('src', 'yibei-media:' + id);
        im.setAttribute('data-media-id', id);
      } else if ((im.getAttribute('src') || '').indexOf('blob:') === 0) {
        /* blob: URL 不可跨会话持久化，若无 media id 则尽量找回对应记录 */
        findIdByUrl(im.getAttribute('src')).then(function (found) {
          if (found) { im.setAttribute('data-media-id', found); }
        });
      }
    });
    return root.innerHTML;
  }

  function findIdByUrl(url) {
    for (var pair of mediaCache.entries()) {
      if (pair[1].fullUrl === url || pair[1].thumbUrl === url) return Promise.resolve(pair[0]);
    }
    return Promise.resolve('');
  }

  /* 把仍留在 HTML 字符串里的 data:image/... 抽离到 media 库并替换为令牌（异步、并发限流） */
  var offloading = false;
  var offloadPendingAgain = false;
  async function offloadHtmlMedia(html) {
    var s = String(html || '');
    if (s.indexOf('data:image/') < 0) return { html: s, changed: false };
    var tpl = document.createElement('template');
    tpl.innerHTML = s;
    var imgs = Array.from(tpl.content.querySelectorAll('img')).filter(function (im) {
      return (im.getAttribute('src') || '').indexOf('data:image/') === 0 && !im.getAttribute('data-media-id');
    });
    if (!imgs.length) return { html: s, changed: false };
    for (var i = 0; i < imgs.length; i++) {
      try {
        var src = imgs[i].getAttribute('src');
        var saved = await putDataUrl(src, { prefix: 'img' });
        imgs[i].setAttribute('src', saved.token);
        imgs[i].setAttribute('data-media-id', saved.id);
      } catch (e) { console.warn('[storage154] offload image failed', e); }
    }
    return { html: tpl.innerHTML, changed: true };
  }

  async function offloadStateMedia(state) {
    if (offloading || !backend) { offloadPendingAgain = true; return false; }
    offloading = true;
    var changedUnits = [];
    try {
      var lists = [state.units || [], (state.trash || []).map(function (t) { return t && (t.unit || t); })];
      for (var li = 0; li < lists.length; li++) {
        var arr = lists[li];
        for (var i = 0; i < arr.length; i++) {
          var u = arr[i];
          if (!u || typeof u.html !== 'string' || u.html.indexOf('data:image/') < 0) continue;
          var r = await offloadHtmlMedia(u.html);
          if (r.changed) {
            u.html = r.html;
            u.updatedAt = new Date().toISOString();
            changedUnits.push(u);
          }
        }
      }
      /* 同步编辑器里正显示的旧 base64 图片 */
      if (changedUnits.length) {
        var ed = document.getElementById('editorContent');
        var activeId = null;
        try { activeId = state.units.find(function (u) { return ed && u.id && ed.innerHTML === u.html; }) ? null : null; } catch (e) {}
        void activeId;
        hydrateAll();
      }
      /* 画板 state.boards 的 base64 也外置 */
      if (state.boards && typeof state.boards === 'object') {
        var keys = Object.keys(state.boards);
        for (var k = 0; k < keys.length; k++) {
          var v = String(state.boards[keys[k]] || '');
          if (v.indexOf('data:image/') === 0) {
            try {
              var sb = await putDataUrl(v, { prefix: 'bd' });
              state.boards[keys[k]] = sb.token;
              changedUnits.push({ __metaOnly: true });
            } catch (e) {}
          }
        }
      }
      /* 备忘录画板 data:image 外置（通过 memoProvider） */
      if (memoProvider) {
        var m = memoProvider();
        if (m && Array.isArray(m.drawings)) {
          for (var di = 0; di < m.drawings.length; di++) {
            var d = m.drawings[di];
            if (d && typeof d.data === 'string' && d.data.indexOf('data:image/') === 0) {
              try {
                var dr = await putDataUrl(d.data, { prefix: 'drw' });
                d.mediaId = dr.id;
                d.data = dr.token;
              } catch (e) {}
            }
          }
        }
      }
      return changedUnits.length > 0;
    } finally {
      offloading = false;
      if (offloadPendingAgain) { offloadPendingAgain = false; setTimeout(function () { offloadStateMedia(state).then(function (ch) { if (ch) scheduleFlush(60); }); }, 400); }
    }
  }

  /* ---------------- 签名与增量提交 ---------------- */
  function unitSig(u) {
    return [u.updatedAt || '', u.reviewCount || 0, u.order || 0, u.icon || '', (u.html || '').length, u.folderId || '', u.title || '', u.nextReview || ''].join('|');
  }
  function simpleSig(o) {
    try { return JSON.stringify(o); } catch (e) { return String(Math.random()); }
  }

  function collectIds(arr) {
    var s = new Set();
    (arr || []).forEach(function (x) { if (x && x.id) s.add(x.id); });
    return s;
  }

  function diffList(list, prevMap, prevIds, sigFn, keyFn) {
    var changed = [];
    var nowIds = collectIds(list);
    (list || []).forEach(function (item) {
      if (!item || !item.id) return;
      var sig = sigFn(item);
      if (prevMap.get(item.id) !== sig) changed.push(item);
    });
    var deleted = [];
    prevIds.forEach(function (id) { if (!nowIds.has(id)) deleted.push(id); });
    void keyFn;
    return { put: changed, del: deleted, nowIds: nowIds };
  }

  function buildSnapshotSig(state) {
    var m = { units: new Map(), folders: new Map(), history: new Map(), trash: new Map() };
    (state.units || []).forEach(function (u) { m.units.set(u.id, unitSig(u)); });
    (state.folders || []).forEach(function (f) { m.folders.set(f.id, simpleSig(f)); });
    (state.history || []).forEach(function (h) { m.history.set(h.id, simpleSig(h)); });
    (state.trash || []).forEach(function (t) { m.trash.set(t.id || (t.unit && t.unit.id) || '', simpleSig(t)); });
    return m;
  }

  async function doFlush(forceOffload) {
    if (!backend || !window.__ybCurrentStateRef154) return;
    var state = window.__ybCurrentStateRef154;
    var t0 = performance.now();
    flushRunning = true;
    try {
      var offCh = await offloadStateMedia(state);
      void offCh;
      var sigs = buildSnapshotSig(state);
      var ch = {
        meta: {
          settings: state.settings || {}, boards: state.boards || {},
          createdAt: state.createdAt || null, version: state.version || '1.54', schema: state.schema || 3
        }
      };
      var u = diffList(state.units, lastSavedSnap.units, lastIds.units, unitSig);
      if (u.put.length) ch.units = u.put;
      if (u.del.length) ch.delUnits = u.del;
      lastIds.units = u.nowIds;

      var f = diffList(state.folders, lastSavedSnap.folders, lastIds.folders, simpleSig);
      if (f.put.length) ch.folders = f.put;
      if (f.del.length) ch.delFolders = f.del;
      lastIds.folders = f.nowIds;

      var hSig = simpleSig(state.history || []);
      if (hSig !== lastSavedSnap.history) { ch.history = (state.history || []).slice(); lastSavedSnap.history = hSig; }
      var trSig = simpleSig(state.trash || []);
      if (trSig !== lastSavedSnap.trash) { ch.trash = (state.trash || []).slice(); lastSavedSnap.trash = trSig; }

      var metaSig = simpleSig(ch.meta);
      if (metaSig !== lastSavedSnap.meta || forceOffload) ch.metaForce = true;
      if (metaSig === lastSavedSnap.meta) delete ch.meta; else lastSavedSnap.meta = metaSig;

      var memo = memoProvider ? memoProvider() : null;
      if (memo) {
        var memoClone = { _v: 1, notes: memo.notes || [], todos: memo.todos || [], drawings: memo.drawings || [] };
        var memoSig = simpleSig(memoClone);
        if (memoSig !== lastSavedMemoStr) { ch.memo = memoClone; lastSavedMemoStr = memoSig; }
      }

      if (ch.units || ch.delUnits || ch.folders || ch.delFolders || ch.history || ch.delHistory || ch.trash || ch.delTrash || ch.memo || ch.meta) {
        await backend.commit(ch);
      }
      lastSavedSnap.units = sigs.units;
      lastSavedSnap.folders = sigs.folders;

      perf154.flushes += 1;
      var ms = Math.round((performance.now() - t0) * 10) / 10;
      perf154.lastFlushMs = ms;
      if (ms > perf154.maxFlushMs) perf154.maxFlushMs = ms;
      if (typeof window.__ybSaveStatus154 === 'function') window.__ybSaveStatus154(true);
      hydrateAll();
    } catch (err) {
      perf154.errors += 1;
      console.warn('[storage154] flush error', err);
      if (typeof window.__ybSaveStatus154 === 'function') window.__ybSaveStatus154(false);
    } finally {
      flushRunning = false;
      if (flushAgain) {
        flushAgain = false;
        scheduleFlush(30);
      }
    }
  }

  function scheduleFlush(delayMs) {
    if (!ready || !backend) return;
    if (flushRunning) { flushAgain = true; return; }
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = 0;
      doFlush(false);
    }, typeof delayMs === 'number' ? delayMs : 220);
  }

  function flushNow() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; }
    if (flushRunning) { flushAgain = true; return Promise.resolve(); }
    return doFlush(true);
  }

  /* ---------------- 迁移与启动加载 ---------------- */
  function rawToAssembledState(loaded) {
    var m = loaded.meta || {};
    return {
      createdAt: m.createdAt || new Date().toISOString(),
      version: m.version || '1.54',
      schema: m.schema || 3,
      folders: loaded.folders || [],
      boards: m.boards || {},
      units: loaded.units || [],
      history: loaded.history || [],
      trash: loaded.trash || [],
      settings: m.settings || {}
    };
  }

  async function verifyLoaded(expectedUnits, expectedFolders, expectedHistory, expectedNotes, expectedTodos) {
    var back = await backend.loadAll();
    if (!back) return false;
    var uIds = new Set((back.units || []).map(function (u) { return u.id; }));
    for (var i = 0; i < expectedUnits.length; i++) {
      if (!uIds.has(expectedUnits[i].id)) return false;
    }
    var fIds = new Set((back.folders || []).map(function (f) { return f.id; }));
    for (var j = 0; j < expectedFolders.length; j++) {
      if (!fIds.has(expectedFolders[j].id)) return false;
    }
    if ((back.history || []).length !== expectedHistory.length) return false;
    if (expectedNotes !== null && ((back.memo && back.memo.notes) || []).length !== expectedNotes) return false;
    if (expectedTodos !== null && ((back.memo && back.memo.todos) || []).length !== expectedTodos) return false;
    return true;
  }

  async function primeMediaCacheForRaw(rawState, memoObj) {
    var ids = new Set();
    function scanHtml(html) {
      if (!html) return;
      var re = /(?:yibei-media:|data-media-id=["'])([A-Za-z0-9_:-]{3,90})/g;
      var m;
      while ((m = re.exec(String(html)))) {
        var id = m[1].indexOf('yibei-media:') === 0 ? m[1].slice(12) : m[1];
        ids.add(id);
      }
    }
    (rawState.units || []).forEach(function (u) { scanHtml(u.html); });
    (rawState.trash || []).forEach(function (t) { scanHtml(t && (t.html || (t.unit && t.unit.html))); });
    if (rawState.boards) Object.keys(rawState.boards).forEach(function (k) {
      var id = parseMediaToken(rawState.boards[k]); if (id) ids.add(id);
    });
    if (memoObj && memoObj.drawings) memoObj.drawings.forEach(function (d) {
      var id = d.mediaId || parseMediaToken(d.data); if (id) ids.add(id);
    });
    var list = Array.from(ids);
    if (!list.length) return;
    var recs = await backend.getMediaByIds(list.slice(0, 120));
    recs.forEach(function (r) { if (r && r.blob) cacheRecord(r); });
  }

  async function bootstrap() {
    var chosen = null;
    try {
      chosen = IdbBackend;
      await chosen.init();
      backendKind = 'idb';
    } catch (e1) {
      console.warn('[storage154] IndexedDB 不可用，尝试原生文件存储桥', e1);
      if (hasNativeBridge('yibeiStorage')) {
        try {
          chosen = NativeBackend;
          await chosen.init();
          backendKind = 'native-file';
        } catch (e2) { chosen = null; }
      }
    }

    if (!chosen) {
      perf154.backend = 'localStorage-fallback';
      window.__ybMemoReady154 = true;
      ready = true;
      window.__ybStorageMode154 = 'localStorage-fallback';
      return { mode: 'localStorage-fallback', migrated: false };
    }

    backend = chosen;
    perf154.backend = backendKind;
    window.__ybStorageMode154 = backendKind;

    var rawLs = null, memoLs = null, alreadyMigrated = false;
    try {
      rawLs = localStorage.getItem(STATE_KEY);
      memoLs = localStorage.getItem(MEMO_KEY);
      alreadyMigrated = localStorage.getItem(FLAG_KEY) === '1';
    } catch (e) {}

    var loaded = null;
    try { loaded = await backend.loadAll(); } catch (e) { console.warn('[storage154] loadAll err', e); }

    if (!loaded && rawLs) {
      /* 首次迁移 */
      var parsed = null;
      try { parsed = JSON.parse(rawLs); } catch (e) { console.warn('[storage154] localStorage state parse failed', e); }
      if (parsed && Array.isArray(parsed.units)) {
        /* 原生侧写一份迁移前快照（只保留最新一份） */
        if (hasNativeBridge('yibeiDataBackup')) {
          try { postNativeAsync('yibeiDataBackup', { type: 'preMigration', text: rawLs }).catch(function () {}); } catch (e) {}
        }
        var memoRaw = null;
        try { memoRaw = memoLs ? JSON.parse(memoLs) : null; } catch (e) {}
        var baseObj = rawToAssembledState({
          meta: { settings: parsed.settings, boards: parsed.boards || {}, createdAt: parsed.createdAt, version: '1.54', schema: parsed.schema || 3 },
          units: parsed.units, folders: parsed.folders || [], history: parsed.history || [], trash: parsed.trash || []
        });
        /* 先写一次再抽离 base64，避免迁移中途失败丢图 */
        window.__ybCurrentStateRef154 = baseObj;
        if (memoRaw && typeof memoRaw === 'object') {
          lastSavedMemoStr = ''; // 强制提交
          memoProvider = function () { return memoRaw; };
        }
        var tmpProvider = memoProvider;
        memoProvider = tmpProvider;
        await backend.commit({
          meta: { settings: parsed.settings || {}, boards: parsed.boards || {}, createdAt: parsed.createdAt || null, version: '1.54', schema: parsed.schema || 3 },
          units: parsed.units, folders: parsed.folders || [], history: parsed.history || [], trash: parsed.trash || [],
          memo: memoRaw || undefined
        });
        await primeMediaCacheForRaw({ units: parsed.units, boards: parsed.boards || {} }, memoRaw);
        var memoBefore = memoRaw;
        /* 抽离 base64 图片到媒体库 */
        for (var ui = 0; ui < parsed.units.length; ui++) {
          if (parsed.units[ui] && parsed.units[ui].html && parsed.units[ui].html.indexOf('data:image/') >= 0) {
            var rr = await offloadHtmlMedia(parsed.units[ui].html);
            parsed.units[ui].html = rr.html;
          }
        }
        for (var ti = 0; ti < (parsed.trash || []).length; ti++) {
          var tEl = parsed.trash[ti];
          var hEl = tEl && (tEl.html ? tEl : tEl.unit);
          if (hEl && hEl.html && hEl.html.indexOf('data:image/') >= 0) {
            var rr2 = await offloadHtmlMedia(hEl.html);
            hEl.html = rr2.html;
          }
        }
        if (memoRaw && Array.isArray(memoRaw.drawings)) {
          for (var di = 0; di < memoRaw.drawings.length; di++) {
            var d = memoRaw.drawings[di];
            if (d && typeof d.data === 'string' && d.data.indexOf('data:image/') === 0) {
              var dr = await putDataUrl(d.data, { prefix: 'drw' });
              d.mediaId = dr.id; d.data = dr.token;
            }
          }
        }
        var metaObj = { settings: parsed.settings || {}, boards: parsed.boards || {}, createdAt: parsed.createdAt || null, version: '1.54', schema: parsed.schema || 3 };
        await backend.commit({
          meta: metaObj, units: parsed.units, folders: parsed.folders || [], history: parsed.history || [], trash: parsed.trash || [],
          memo: memoRaw || undefined
        });
        var ok = await verifyLoaded(parsed.units, parsed.folders || [], parsed.history || [],
          memoBefore ? ((memoBefore.notes || []).length) : null, memoBefore ? ((memoBefore.todos || []).length) : null);
        if (ok) {
          try {
            localStorage.setItem(FLAG_KEY, '1');
            localStorage.removeItem(STATE_KEY);
            if (memoRaw) localStorage.removeItem(MEMO_KEY);
          } catch (e) {}
          perf154.migratedAt = Date.now();
          loaded = { meta: metaObj, units: parsed.units, folders: parsed.folders || [], history: parsed.history || [], trash: parsed.trash || [], memo: memoRaw };
          window.__ybMigrationInfo154 = { migrated: true, freedLocalStorage: rawLs.length + (memoLs ? memoLs.length : 0), verified: true };
        } else {
          console.warn('[storage154] 迁移回读校验未通过，保留原 localStorage 数据不删除');
          window.__ybMigrationInfo154 = { migrated: false, verified: false };
        }
      }
    } else {
      loaded = loaded || null;
      if (rawLs && (alreadyMigrated || (loaded && loaded.units && loaded.units.length >= 0))) {
        /* DB 已有数据或已迁移过：确认后清理残留大键，释放配额 */
        try {
          if (loaded && (loaded.meta || loaded.units.length || loaded.folders.length || localStorage.getItem(FLAG_KEY) === '1')) {
            localStorage.setItem(FLAG_KEY, '1');
            localStorage.removeItem(STATE_KEY);
            if (memoLs) localStorage.removeItem(MEMO_KEY);
            window.__ybMigrationInfo154 = { migrated: false, cleanedResidual: true };
          }
        } catch (e) {}
      }
    }

    var assembled = loaded ? rawToAssembledState(loaded) : null;
    await primeMediaCacheForRaw(assembled || { units: [], boards: {} }, loaded && loaded.memo);

    /* 初始化增量 diff 基线，避免首次保存把全量重写 */
    if (loaded) {
      lastSavedSnap = buildSnapshotSig(assembled);
      lastSavedSnap.history = simpleSig(assembled.history || []);
      lastSavedSnap.trash = simpleSig(assembled.trash || []);
      lastSavedSnap.meta = simpleSig({ settings: assembled.settings || {}, boards: assembled.boards || {}, createdAt: assembled.createdAt || null, version: assembled.version || '1.54', schema: assembled.schema || 3 });
      lastIds = { units: collectIds(assembled.units), folders: collectIds(assembled.folders), history: collectIds(assembled.history), trash: collectIds(assembled.trash) };
      if (loaded.memo) {
        lastSavedMemoStr = simpleSig({ _v: 1, notes: loaded.memo.notes || [], todos: loaded.memo.todos || [], drawings: loaded.memo.drawings || [] });
      }
    }

    window.__ybRawStateOverride154 = assembled;
    window.__ybPreloadedMemo154 = (loaded && loaded.memo) || null;
    window.__ybMemoReady154 = true;
    ready = true;
    perf154.backend = backendKind;
    return { mode: backendKind, migrated: !!(window.__ybMigrationInfo154 && window.__ybMigrationInfo154.migrated) };
  }

  function clearLocalMemoryAndDb() {
    lastSavedSnap = { units: new Map(), folders: new Map(), history: new Map(), trash: new Map(), meta: '' };
    lastIds = { units: new Set(), folders: new Set(), history: new Set(), trash: new Set() };
    mediaCache.forEach(function (e) { try { URL.revokeObjectURL(e.fullUrl); URL.revokeObjectURL(e.thumbUrl); } catch (err) {} });
    mediaCache.clear();
    lastSavedMemoStr = '';
    try { localStorage.setItem(FLAG_KEY, '1'); localStorage.removeItem(STATE_KEY); localStorage.removeItem(MEMO_KEY); } catch (e) {}
    return backend ? backend.clearAll() : Promise.resolve(true);
  }

  window.__v154ViewBefore = [];
  window.__v154ViewAfter = [];
  window.__v154BeforeView = function (fn) { window.__v154ViewBefore.push(fn); };
  window.__v154AfterView = function (fn) { window.__v154ViewAfter.push(fn); };

  window.__v154ViewBefore = [];
  window.__v154ViewAfter = [];
  window.__v154BeforeView = function (fn) { window.__v154ViewBefore.push(fn); };
  window.__v154AfterView = function (fn) { window.__v154ViewAfter.push(fn); };

  window.__ybStorage154 = {
    bootstrap: bootstrap,
    isReady: function () { return ready; },
    getBackendKind: function () { return backendKind; },
    save: function (state) {
      perf154.saves += 1;
      if (!backend || !ready) {
        /* IndexedDB 不可用兜底：仍写 localStorage（小概率） */
        try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
      }
      window.__ybCurrentStateRef154 = state;
      scheduleFlush(220);
      return true;
    },
    flushNow: flushNow,
    saveMemo: function (memoObj) {
      if (!backend || !ready) {
        try { localStorage.setItem(MEMO_KEY, JSON.stringify(memoObj)); } catch (e) {}
        return;
      }
      scheduleFlush(120);
    },
    flushMemo: function () { return flushNow(); },
    setMemoProvider: function (fn) { memoProvider = fn; },
    clearAll: clearLocalMemoryAndDb,
    hasNativeBridge: hasNativeBridge,
    postNativeAsync: postNativeAsync,
    getPerf: function () { return Object.assign({}, perf154); }
  };

  async function tokenToDataUrl(token) {
    var id = parseMediaToken(token);
    if (!id) return token;
    var entry = mediaCache.get(id);
    var blob = entry ? entry.blob : null;
    if (!blob) {
      var rec = await backend.getMedia(id);
      if (rec) { cacheRecord(rec); blob = rec.blob; }
    }
    if (!blob) return '';
    return await blobToDataUrl(blob);
  }

  window.__ybMedia154 = {
    getBlob: function (id) {
      var entry = mediaCache.get(id);
      if (entry) return Promise.resolve(entry.blob);
      return backend.getMedia(id).then(function (rec) {
        if (rec) { cacheRecord(rec); return rec.blob; }
        return null;
      });
    },
    tokenToDataUrl: tokenToDataUrl,
    hydrate: hydrate,
    hydrateAll: hydrateAll,
    serializeHtml: serializeHtml,
    resolveUrl: resolveUrl,
    putImageBlob: putImageBlob,
    putDataUrl: putDataUrl,
    offloadHtmlMedia: offloadHtmlMedia,
    placeholder: PLACEHOLDER,
    urlForToken: function (tokenOrUrl, mode) {
      var id = parseMediaToken(tokenOrUrl);
      if (!id) return Promise.resolve(tokenOrUrl || '');
      var entry = mediaCache.get(id);
      if (entry) return Promise.resolve(mode === 'full' ? entry.fullUrl : entry.thumbUrl);
      return backend.getMedia(id).then(function (rec) {
        if (!rec) return '';
        var e = cacheRecord(rec);
        return mode === 'full' ? e.fullUrl : e.thumbUrl;
      }).catch(function () { return ''; });
    },
    getFullUrlById: function (id) {
      var entry = mediaCache.get(id);
      if (entry) return Promise.resolve(entry.fullUrl);
      return backend.getMedia(id).then(function (rec) {
        if (!rec) return '';
        return cacheRecord(rec).fullUrl;
      });
    }
  };

  /* 启动后台生命周期：切后台/隐藏立即落盘 */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { try { flushNow(); } catch (e) {} }
  });
  window.addEventListener('pagehide', function () { try { flushNow(); } catch (e) {} });
})();

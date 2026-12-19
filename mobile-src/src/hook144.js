/* ==========================================================================
   1.44 移动端改造钩子（由 build/transform.js 注入在主 IIFE 的 boot() 之前）
   1) 标题并入编辑框第一行（.m-ed-title），隐藏 masthead 与独立标题栏
   2) 归纳夹递归删除 + 回收站树形展示 / 逐项恢复 / 连带彻底删除
   3) 抽背处就地编辑（小容器双按钮），气泡提示词颜色修复由 theme144.css 负责
   4) 工具栏三行重排、移除涂鸦入口
   ========================================================================== */

/* ---------- ① 回收站数据兼容：保留归纳夹条目及其父子关系 ---------- */
normalizeTrashList = function (rawList, activeUnits) {
  const activeIds = new Set((activeUnits || []).map((u) => u.id));
  const seen = new Set();
  const safeId = (v) => /^[A-Za-z0-9_-]{5,80}$/.test(String(v || '')) ? String(v) : null;
  const out = [];
  (Array.isArray(rawList) ? rawList : []).forEach((raw, i) => {
    if (!raw || typeof raw !== 'object') return;
    if (raw.kind === 'folder') {
      const f = normalizeFolder(raw, i);
      if (seen.has(f.id)) f.id = genId('f');
      const dt = new Date(raw.trashedAt);
      const ctx = raw.trashContext && typeof raw.trashContext === 'object' ? raw.trashContext : {};
      out.push({
        ...f,
        kind: 'folder',
        trashedAt: Number.isNaN(dt.getTime()) ? new Date().toISOString() : dt.toISOString(),
        trashContext: {
          parentId: safeId(ctx.parentId || raw.parentId),
          order: parseInt(ctx.order, 10) || parseInt(raw.order, 10) || 0,
          groupId: safeId(ctx.groupId)
        }
      });
      seen.add(f.id);
      return;
    }
    const unit = normalizeTrashEntry(raw, i, activeIds);
    if (seen.has(unit.id)) unit.id = genId('u');
    const ctx = raw.trashContext && typeof raw.trashContext === 'object' ? raw.trashContext : {};
    unit.trashContext = Object.assign({}, unit.trashContext, {
      folderId: safeId(ctx.folderId || raw.folderId),
      groupId: safeId(ctx.groupId)
    });
    out.push(unit);
    seen.add(unit.id);
  });
  return out.slice(0, MAX_TRASH);
};

/* ---------- ② 归纳夹递归删除 ---------- */
function __m144CollectFolderIds(startIds) {
  const ids = new Set();
  const queue = (Array.isArray(startIds) ? startIds : [startIds]).filter((id) => getFolder(id));
  queue.forEach((id) => ids.add(id));
  let changed = true;
  let guard = 0;
  while (changed && guard < 60) {
    changed = false;
    guard += 1;
    state.folders.forEach((f) => {
      if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
        ids.add(f.id);
        changed = true;
      }
    });
  }
  return ids;
}

function __m144MoveFoldersToTrash(folderIds, extraUnitIds) {
  const ids = __m144CollectFolderIds(Array.from(folderIds));
  const unitIds = new Set((extraUnitIds || []).filter((id) => getUnit(id)));
  state.units.forEach((u) => { if (u.folderId && ids.has(u.folderId)) unitIds.add(u.id); });
  if (!ids.size && !unitIds.size) return { folders: 0, units: 0 };
  const now = new Date().toISOString();
  const groupId = genId('g');
  const before = sortedUnits();
  const folderEntries = [];
  const unitEntries = [];
  const activeFolders = state.folders.filter((f) => ids.has(f.id));
  activeFolders.forEach((f) => {
    const entry = JSON.parse(JSON.stringify(f));
    entry.kind = 'folder';
    entry.trashedAt = now;
    entry.trashContext = { parentId: f.parentId || null, order: f.order || 0, groupId };
    folderEntries.push(entry);
  });
  state.units.forEach((u) => {
    if (!unitIds.has(u.id)) return;
    const idx = before.findIndex((x) => x.id === u.id);
    const entry = JSON.parse(JSON.stringify(u));
    entry.kind = 'unit';
    entry.trashedAt = now;
    entry.trashContext = {
      prevId: before[idx - 1]?.id || null,
      nextId: before[idx + 1]?.id || null,
      folderId: u.folderId || null,
      groupId
    };
    unitEntries.push(entry);
  });
  const activeFolderBefore = activeFolderId ? state.folders.find((f) => f.id === activeFolderId) : null;
  let nextActiveFolder = activeFolderId;
  if (activeFolderBefore && ids.has(activeFolderId)) {
    let parent = activeFolderBefore.parentId || null;
    let guard = 0;
    while (parent && ids.has(parent) && guard < 40) {
      const pf = state.folders.find((f) => f.id === parent);
      parent = pf ? (pf.parentId || null) : null;
      guard += 1;
    }
    nextActiveFolder = parent && !ids.has(parent) ? parent : null;
  }
  state.folders = state.folders.filter((f) => !ids.has(f.id));
  state.units = state.units.filter((u) => !unitIds.has(u.id));
  normalizeOrder(state.folders);
  normalizeOrder(state.units);
  state.trash = [...folderEntries, ...unitEntries, ...(state.trash || [])].slice(0, MAX_TRASH);
  activeFolderId = nextActiveFolder && getFolder(nextActiveFolder) ? nextActiveFolder : null;
  if (activeUnitId && !getUnit(activeUnitId)) {
    activeUnitId = sortedUnits().find((u) => (u.folderId || null) === (activeFolderId || null))?.id || sortedUnits()[0]?.id || null;
  }
  return { folders: folderEntries.length, units: unitEntries.length };
}

async function __m144DeleteFolder(folderId) {
  const folder = getFolder(folderId);
  if (!folder) return false;
  const ids = __m144CollectFolderIds([folderId]);
  const subCount = Math.max(0, ids.size - 1);
  const unitCount = state.units.filter((u) => ids.has(u.folderId)).length;
  const confirmText = '归纳夹「' + folder.name + '」会被删除，连同它里面的 '
    + (subCount ? subCount + ' 个子归纳夹、' : '')
    + unitCount + ' 条知识点一起移入回收站。恢复这个归纳夹时，未被彻底删除的内容会一起回到原位置。';
  const ok = await confirmDialog({
    title: '删除归纳夹？',
    message: confirmText,
    confirmText: '移入回收站',
    danger: true,
    extra: '在回收站里会以树形显示它和所有子内容，可逐项恢复或彻底删除。'
  });
  if (!ok) return false;
  const oldParent = folder.parentId || null;
  const moved = __m144MoveFoldersToTrash([folderId], []);
  if (activeFolderId && !getFolder(activeFolderId)) activeFolderId = oldParent && getFolder(oldParent) ? oldParent : null;
  saveState();
  updateHeader();
  renderSidebar();
  renderEditor();
  showToast('已把「' + folder.name + '」及 ' + (moved.folders - 1) + ' 个子夹、' + moved.units + ' 条知识点移入回收站', 'success', 2800);
  return true;
}
deleteFolder = __m144DeleteFolder;

/* 多选删除：归纳夹同样递归带入子夹与知识点 */
deleteSelectedItems = async function () {
  if (!multiSelect) return;
  const folderIds = Array.from(selectedFolderIds).filter((id) => getFolder(id));
  const unitIds = Array.from(selectedIds).filter((id) => getUnit(id));
  if (!folderIds.length && !unitIds.length) return;
  const allFolderIds = __m144CollectFolderIds(folderIds);
  const allUnitIds = new Set(unitIds);
  state.units.forEach((u) => { if (u.folderId && allFolderIds.has(u.folderId)) allUnitIds.add(u.id); });
  const subCount = Math.max(0, allFolderIds.size - folderIds.length);
  const ok = await confirmDialog({
    title: '删除选中的内容？',
    message: '将把 ' + folderIds.length + ' 个归纳夹'
      + (subCount ? '（连同其中 ' + subCount + ' 个子归纳夹）' : '')
      + '和 ' + allUnitIds.size + ' 条知识点一起移入回收站。恢复归纳夹时，未被彻底删除的内容会一起回到原位置。',
    confirmText: '移入回收站',
    danger: true,
    extra: '归纳夹会连同里面的所有内容一起删除；在回收站里会以树形显示，可逐项恢复或彻底删除。'
  });
  if (!ok) return;
  multiSelect = false;
  selectedIds.clear();
  selectedFolderIds.clear();
  disarmQuickDelete();
  const moved = __m144MoveFoldersToTrash(folderIds, Array.from(allUnitIds));
  saveState();
  updateHeader();
  renderSidebar();
  renderEditor();
  showToast('已移入回收站：' + moved.folders + ' 个归纳夹、' + moved.units + ' 条知识点', 'success', 2600);
};

/* ---------- ③ 回收站树形展示 / 恢复 / 彻底删除 ---------- */
const __m144TrashCollapsed = Object.create(null);
let __m144TrashDepthGuard = 0;

function __m144TrashIndex() {
  const trash = state.trash || [];
  const folders = new Map();
  const units = new Map();
  trash.forEach((item) => {
    if (item.kind === 'folder') folders.set(item.id, item);
    else units.set(item.id, item);
  });
  const childFolders = new Map();
  const childUnits = new Map();
  const roots = [];
  const parentOf = (item) => {
    if (item.kind === 'folder') {
      const p = (item.trashContext && item.trashContext.parentId) || item.parentId || null;
      return p && p !== item.id && folders.has(p) ? p : null;
    }
    const p = (item.trashContext && item.trashContext.folderId) || item.folderId || null;
    return p && folders.has(p) ? p : null;
  };
  trash.forEach((item) => {
    const p = parentOf(item);
    if (!p) { roots.push(item); return; }
    if (item.kind === 'folder') {
      if (!childFolders.has(p)) childFolders.set(p, []);
      childFolders.get(p).push(item);
    } else {
      if (!childUnits.has(p)) childUnits.set(p, []);
      childUnits.get(p).push(item);
    }
  });
  const sortSiblings = (a, b) => {
    if (a.kind === 'folder' && b.kind !== 'folder') return -1;
    if (b.kind === 'folder' && a.kind !== 'folder') return 1;
    const ao = parseInt(a.kind === 'folder' ? a.trashContext?.order : (a.order || a.trashContext?.order), 10) || 0;
    const bo = parseInt(b.kind === 'folder' ? b.trashContext?.order : (b.order || b.trashContext?.order), 10) || 0;
    if (ao !== bo) return ao - bo;
    return String(a.trashedAt || '').localeCompare(String(b.trashedAt || ''));
  };
  roots.sort((a, b) => {
    if (a.kind === 'folder' && b.kind !== 'folder') return -1;
    if (b.kind === 'folder' && a.kind !== 'folder') return 1;
    return String(b.trashedAt || '').localeCompare(String(a.trashedAt || ''));
  });
  childFolders.forEach((arr) => arr.sort(sortSiblings));
  childUnits.forEach((arr) => arr.sort(sortSiblings));
  const countTree = (folderId, guard = 0) => {
    if (guard > 40) return { folders: 0, units: 0 };
    let folders = 0;
    let units = 0;
    (childFolders.get(folderId) || []).forEach((f) => {
      folders += 1;
      const c = countTree(f.id, guard + 1);
      folders += c.folders;
      units += c.units;
    });
    units += (childUnits.get(folderId) || []).length;
    return { folders, units };
  };
  return { folders, units, childFolders, childUnits, roots, countTree };
}

function __m144CollectTrashSubtree(folderEntry) {
  const idx = __m144TrashIndex();
  const folders = [];
  const units = [];
  const walk = (fid, depth) => {
    if (depth > 50) return;
    const f = idx.folders.get(fid);
    if (!f) return;
    folders.push(f);
    (idx.childFolders.get(fid) || []).forEach((c) => walk(c.id, depth + 1));
    (idx.childUnits.get(fid) || []).forEach((u) => units.push(u));
  };
  walk(folderEntry.id, 0);
  return { folders, units, index: idx };
}

function __m144RestoreSingleUnit(entry, trashIndexToRemove) {
  if (state.units.length >= MAX_UNITS) {
    showToast('知识点数量已达上限，请先清理一些内容', 'error', 3200);
    return null;
  }
  const unit = normalizeUnit(entry, 0);
  delete unit.draft;
  if (getUnit(unit.id)) unit.id = genId('u');
  if (unit.folderId && !getFolder(unit.folderId)) unit.folderId = null;
  const active = sortedUnits();
  const prevId = entry.trashContext?.prevId;
  const nextId = entry.trashContext?.nextId;
  let insertIndex = active.length;
  const prevIndex = prevId ? active.findIndex((u) => u.id === prevId) : -1;
  const nextIndex = nextId ? active.findIndex((u) => u.id === nextId) : -1;
  if (prevIndex >= 0) insertIndex = prevIndex + 1;
  else if (nextIndex >= 0) insertIndex = nextIndex;
  const arranged = active.slice();
  arranged.splice(clamp(insertIndex, 0, arranged.length), 0, unit);
  arranged.forEach((u, i) => { u.order = i + 1; });
  state.units = arranged;
  return unit;
}

const __m144OrigRestoreTrashEntry = restoreTrashEntry;
restoreTrashEntry = function (id) {
  const trash = state.trash || [];
  const item = trash.find((x) => x.id === id);
  if (!item) return;
  if (item.kind !== 'folder') {
    const restored = __m144RestoreSingleUnit(item, id);
    if (!restored) return;
    state.trash = trash.filter((x) => x !== item);
    activeUnitId = restored.id;
    saveState();
    updateHeader();
    renderSidebar();
    renderEditor();
    if (!state.trash.length) closeTrashModal();
    else renderTrashModal();
    const row = $(`.unit-item[data-unit-id="${CSS.escape(restored.id)}"]`, $('#unitList'));
    row?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    showToast('已恢复「' + deriveTitle(restored) + '」', 'success', 2200);
    return;
  }

  const sub = __m144CollectTrashSubtree(item);
  const removeSet = new Set([...sub.folders.map((f) => f.id), ...sub.units.map((u) => u.id)]);
  const idMap = new Map();
  const maxFolders = MAX_FOLDERS;
  const foldersSorted = sub.folders.slice().sort((a, b) => {
    const depth = (f) => {
      let d = 0; let p = f.trashContext?.parentId || f.parentId || null; let g = 0;
      while (p && g < 40) { d += 1; p = sub.index.folders.get(p)?.trashContext?.parentId || null; g += 1; }
      return d;
    };
    return depth(a) - depth(b);
  });
  // 先建 id 映射（避免 id 冲突）
  foldersSorted.forEach((f) => {
    let nid = f.id;
    if (state.folders.some((x) => x.id === nid)) nid = genId('f');
    while (state.folders.some((x) => x.id === nid) || Array.from(idMap.values()).includes(nid)) nid = genId('f');
    idMap.set(f.id, nid);
  });
  foldersSorted.forEach((f) => {
    if (state.folders.length >= maxFolders) return;
    const copy = JSON.parse(JSON.stringify(f));
    delete copy.kind;
    delete copy.trashedAt;
    delete copy.trashContext;
    copy.id = idMap.get(f.id) || f.id;
    if (!copy.name) copy.name = '未命名归纳夹';
    const origParent = (f.trashContext && f.trashContext.parentId) || f.parentId || null;
    if (origParent && idMap.has(origParent)) copy.parentId = idMap.get(origParent);
    else if (origParent && getFolder(origParent)) copy.parentId = origParent;
    else copy.parentId = null;
    // 尽量回到原先的相对位置：若同级已有占位序号则不晚于它们
    const origOrder = parseInt(f.trashContext?.order ?? f.order, 10) || 1;
    const siblings = state.folders.filter((x) => (x.parentId || null) === (copy.parentId || null));
    const activeGe = siblings.filter((x) => (parseInt(x.order, 10) || 0) >= origOrder).map((x) => parseInt(x.order, 10) || 0);
    copy.order = activeGe.length ? Math.min(origOrder, ...activeGe) - 0.5 : origOrder;
    state.folders.push(copy);
  });
  normalizeOrder(state.folders);

  let restoredUnits = 0;
  const unitEntries = sub.units.slice().sort((a, b) => String(a.trashedAt || '').localeCompare(String(b.trashedAt || '')));
  unitEntries.forEach((u) => {
    if (state.units.length >= MAX_UNITS) return;
    const unit = normalizeUnit(u, 0);
    delete unit.draft;
    if (getUnit(unit.id)) unit.id = genId('u');
    const origFolder = (u.trashContext && u.trashContext.folderId) || u.folderId || null;
    if (origFolder && idMap.has(origFolder)) unit.folderId = idMap.get(origFolder);
    else if (origFolder && getFolder(origFolder)) unit.folderId = origFolder;
    else unit.folderId = idMap.get(item.id) || null;
    if (unit.order == null) unit.order = state.units.length + 1;
    state.units.push(unit);
    restoredUnits += 1;
  });
  normalizeOrder(state.units);
  state.trash = trash.filter((x) => !removeSet.has(x.id));

  const restoredRootId = idMap.get(item.id) || item.id;
  if (!activeFolderId || !getFolder(activeFolderId)) activeFolderId = null;
  if (!activeUnitId || !getUnit(activeUnitId)) {
    activeUnitId = sortedUnits().find((u) => u.folderId === restoredRootId)?.id || sortedUnits()[0]?.id || null;
  }
  saveState();
  updateHeader();
  renderSidebar();
  renderEditor();
  if (!state.trash.length) closeTrashModal();
  else renderTrashModal();
  const restoredFolders = Math.max(0, sub.folders.length - 1);
  showToast('已恢复归纳夹「' + (item.name || '未命名归纳夹') + '」'
    + (restoredFolders ? '及 ' + restoredFolders + ' 个子夹' : '')
    + (restoredUnits ? '、' + restoredUnits + ' 条知识点' : ''), 'success', 2600);
};

purgeTrashEntry = async function (id) {
  const entry = (state.trash || []).find((item) => item.id === id);
  if (!entry) return;
  if (entry.kind === 'folder') {
    const sub = __m144CollectTrashSubtree(entry);
    const subFolders = Math.max(0, sub.folders.length - 1);
    const subUnits = sub.units.length;
    const ok = await confirmDialog({
      title: '彻底删除这个归纳夹？',
      message: (subFolders || subUnits)
        ? '彻底删除后无法恢复。「' + (entry.name || '未命名归纳夹') + '」连同里面的 '
          + (subFolders ? subFolders + ' 个子归纳夹、' : '') + subUnits
          + ' 条知识点都会被一起永久删除。'
        : '彻底删除后无法恢复，归纳夹条目会永久消失。',
      confirmText: '彻底删除',
      danger: true,
      extra: (subFolders || subUnits)
        ? '包含内容将一并永久移出本机数据，无法再找回。'
        : '「' + escapeHtml(entry.name || '未命名归纳夹') + '」将永久移出本机数据。'
    });
    if (!ok) return;
    const removeIds = new Set([...sub.folders.map((f) => f.id), ...sub.units.map((u) => u.id)]);
    state.trash = (state.trash || []).filter((x) => !removeIds.has(x.id));
    saveState();
    renderTrashModal();
    renderSidebar();
    showToast('已彻底删除归纳夹及其内容', 'info', 2000);
    if (!state.trash.length) closeTrashModal();
    return;
  }
  const ok = await confirmDialog({
    title: '彻底删除这条知识点？',
    message: '彻底删除后无法继续恢复，其中的挖空和翻面也会一起消失。',
    confirmText: '彻底删除',
    danger: true,
    extra: '「' + escapeHtml(deriveTitle(entry)) + '」将永久移出本机数据。'
  });
  if (!ok) return;
  state.trash = (state.trash || []).filter((x) => x.id !== id);
  saveState();
  renderTrashModal();
  renderSidebar();
  showToast('已彻底删除', 'info', 1800);
  if (!state.trash.length) closeTrashModal();
};

clearTrash = async function () {
  const trash = state.trash || [];
  if (!trash.length) return;
  const folders = trash.filter((x) => x.kind === 'folder').length;
  const units = trash.length - folders;
  const ok = await confirmDialog({
    title: '清空回收站？',
    message: '回收站中的归纳夹、子归纳夹和知识点都会被永久删除，无法再恢复。',
    confirmText: '清空回收站',
    danger: true,
    extra: '当前有 <strong>' + trash.length + '</strong> 条回收记录（' + folders + ' 个归纳夹、' + units + ' 条知识点）。'
  });
  if (!ok) return;
  state.trash = [];
  saveState();
  renderTrashModal();
  renderSidebar();
  showToast('回收站已清空', 'info', 1800);
  closeTrashModal();
};

renderTrashModal = function () {
  const root = $('#trashModalRoot');
  if (!root) return;
  const list = $('#trashList');
  const foot = $('#trashFoot');
  if (!list || !foot) return;
  const trash = state.trash || [];
  const headSub = root.querySelector('.trash-head > div > p:not(.modal-kicker)');
  if (headSub) headSub.textContent = '归纳夹和知识点都保留在本机。归纳夹按树形展开，可单独恢复或彻底删除；恢复父夹时，未被彻底删除的子内容会一起回到原位置。';
  if (!trash.length) {
    list.innerHTML = '<div class="trash-empty">'
      + '<svg class="icon"><use href="#i-check"></use></svg>'
      + '<p>回收站是空的。</p>'
      + '<small>在列表里删除知识点、长按归纳夹或使用多选删除，内容会先来到这里。</small>'
      + '</div>';
    foot.innerHTML = '<span>删掉的内容不会立刻消失，先在这里留一步后悔药。</span>';
    return;
  }
  const idx = __m144TrashIndex();
  const html = [];
  const renderNode = (item, depth) => {
    const isFolder = item.kind === 'folder';
    const trashedKey = toKey(new Date(item.trashedAt));
    const title = isFolder ? (item.name || '未命名归纳夹') : deriveTitle(item);
    const timeStr = escapeHtml(dateLabel(trashedKey, true)) + ' ' + escapeHtml(timeLabel(item.trashedAt));
    const indent = Math.min(depth, 6);
    if (isFolder) {
      const counts = idx.countTree(item.id);
      const hasKids = (idx.childFolders.get(item.id) || []).length + (idx.childUnits.get(item.id) || []).length > 0;
      const collapsed = !!__m144TrashCollapsed[item.id];
      html.push('<div class="trash-item m-trash-folder" data-trash-id="' + escapeAttr(item.id) + '" style="--trash-depth:' + indent + '">'
        + (hasKids
          ? '<button class="m-trash-toggle' + (collapsed ? ' collapsed' : '') + '" type="button" data-trash-toggle="' + escapeAttr(item.id) + '" aria-expanded="' + (collapsed ? 'false' : 'true') + '" aria-label="展开或收起子内容"><svg class="icon icon-xs"><use href="#i-arrow-down"></use></svg></button>'
          : '<span class="m-trash-toggle m-trash-toggle-leaf" aria-hidden="true"></span>')
        + '<span class="m-trash-folder-ic" aria-hidden="true"><svg class="icon icon-sm"><use href="#i-folder"></use></svg></span>'
        + '<span class="trash-item-copy">'
        + '<strong>' + escapeHtml(title) + '</strong>'
        + '<span><em class="m-trash-kind">归纳夹</em>'
        + ([counts.folders ? counts.folders + ' 个子夹' : '', counts.units ? counts.units + ' 条知识点' : ''].filter(Boolean).join(' · ') || '空归纳夹')
        + ' · ' + timeStr + '</span>'
        + '</span>'
        + '<span class="trash-item-actions">'
        + '<button class="trash-restore" type="button" data-trash-restore="' + escapeAttr(item.id) + '"><svg class="icon icon-xs"><use href="#i-undo"></use></svg>恢复</button>'
        + '<button class="trash-purge" type="button" data-trash-purge="' + escapeAttr(item.id) + '" aria-label="彻底删除" title="彻底删除"><svg class="icon"><use href="#i-trash"></use></svg></button>'
        + '</span>'
        + '</div>');
      if (hasKids) {
        html.push('<div class="m-trash-children" data-trash-children="' + escapeAttr(item.id) + '"' + (collapsed ? ' hidden' : '') + '>');
        (idx.childFolders.get(item.id) || []).forEach((f) => renderNode(f, depth + 1));
        (idx.childUnits.get(item.id) || []).forEach((u) => renderNode(u, depth + 1));
        html.push('</div>');
      }
      return;
    }
    html.push('<div class="trash-item m-trash-unit" data-trash-id="' + escapeAttr(item.id) + '" style="--trash-depth:' + indent + '">'
      + '<span class="m-trash-toggle m-trash-toggle-leaf" aria-hidden="true"></span>'
      + '<span class="m-trash-unit-ic" aria-hidden="true"><svg class="icon icon-sm"><use href="#i-book"></use></svg></span>'
      + '<span class="trash-item-copy">'
      + '<strong>' + escapeHtml(title) + '</strong>'
      + '<span><em class="m-trash-kind m-trash-kind-unit">知识点</em>' + escapeHtml(unitItemSummary(item)) + ' · ' + timeStr + '</span>'
      + '</span>'
      + '<span class="trash-item-actions">'
      + '<button class="trash-restore" type="button" data-trash-restore="' + escapeAttr(item.id) + '"><svg class="icon icon-xs"><use href="#i-undo"></use></svg>恢复</button>'
      + '<button class="trash-purge" type="button" data-trash-purge="' + escapeAttr(item.id) + '" aria-label="彻底删除" title="彻底删除"><svg class="icon"><use href="#i-trash"></use></svg></button>'
      + '</span>'
      + '</div>');
  };
  idx.roots.forEach((item) => renderNode(item, 0));
  list.innerHTML = html.join('');
  foot.innerHTML = '<span>保留最近 ' + Math.min(trash.length, MAX_TRASH) + ' 条 · 归纳夹恢复时连带恢复未彻底删除的子内容</span>'
    + '<button class="btn btn-danger-soft btn-sm" type="button" data-trash-clear><svg class="icon icon-sm"><use href="#i-trash"></use></svg>清空回收站</button>';
};

/* ---------- ④ 标题并入编辑框第一行 ---------- */
function __m144TitleBlock() {
  const editor = $('#editorContent');
  if (!editor) return null;
  let tb = editor.querySelector(':scope > [data-ed-title]');
  if (!tb) {
    tb = document.createElement('div');
    tb.className = 'm-ed-line m-ed-title';
    tb.setAttribute('data-ed-title', '1');
    tb.innerHTML = '<br>';
    editor.insertBefore(tb, editor.firstChild);
  }
  return tb;
}
function __m144TitleText() {
  const tb = __m144TitleBlock();
  if (!tb) return '';
  return String(tb.textContent || '').replace(/[\u200B\uFEFF]/g, '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}
function __m144SyncTitleEmpty() {
  const tb = __m144TitleBlock();
  if (!tb) return;
  const isEmpty = !String(tb.textContent || '').replace(/[\u200B\uFEFF\u00a0]/g, '').trim() && !tb.querySelector('[data-cloze],[data-flip],img,table');
  tb.classList.toggle('is-empty', isEmpty);
}
function __m144FocusTitleBlock() {
  const tb = __m144TitleBlock();
  if (!tb) return;
  try {
    tb.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(tb);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    if (window.__yb141 && window.__yb141.setSavedRange) window.__yb141.setSavedRange(range);
  } catch (e) {}
}

const __m144OrigRenderEditor = renderEditor;
renderEditor = function () {
  __m144OrigRenderEditor();
  const unit = getUnit(activeUnitId);
  const editor = $('#editorContent');
  if (!unit || !editor) return;
  editor.querySelectorAll(':scope > [data-ed-title]').forEach((n) => n.remove());
  const tb = document.createElement('div');
  tb.className = 'm-ed-line m-ed-title';
  tb.setAttribute('data-ed-title', '1');
  if (unit.title) tb.textContent = unit.title;
  else tb.innerHTML = '<br>';
  editor.insertBefore(tb, editor.firstChild);
  __m144SyncTitleEmpty();
  const ti = $('#titleInput');
  if (ti) ti.value = unit.title || '';
  // 标题行不参与旧状态统计
  try { updateEditorStats(); } catch (e) {}
  try { updatePlaceholder(); } catch (e) {}
};

const __m144OrigUpdateStats = updateEditorStats;
updateEditorStats = function () {
  const content = $('#editorContent');
  if (!content) return;
  const clone = content.cloneNode(true);
  clone.querySelectorAll('[data-ed-title]').forEach((n) => n.remove());
  const text = (clone.textContent || '').replace(/\s+/g, '');
  const blanks = $$('[data-cloze][data-answer]', content).length;
  const flips = $$('[data-flip][data-answer]', content).length;
  const stats = $('#editorStats');
  if (stats) stats.innerHTML = `${text.length} 字 · <span class="blank-count ${blanks === 0 ? 'warn' : ''}">${blanks} 处挖空</span> · <span class="blank-count ${flips === 0 ? 'warn' : ''}">${flips} 张翻面</span>`;
  const hint = $('#editorFootHint');
  if (hint) hint.textContent = (blanks + flips) === 0
    ? '还没有设题：选中重点内容，点工具栏「挖空」或「翻面」'
    : `已设置 ${blanks} 处挖空、${flips} 张翻面；抽背时会分别变成填空题和翻面卡`;
};

const __m144OrigUpdatePlaceholder = updatePlaceholder;
updatePlaceholder = function () {
  const content = $('#editorContent');
  const placeholder = $('#editorPlaceholder');
  if (!content || !placeholder) return;
  const clone = content.cloneNode(true);
  clone.querySelectorAll('[data-ed-title]').forEach((n) => n.remove());
  const hasBody = (clone.textContent || '').replace(/[\u200B\uFEFF\u00a0]/g, '').trim().length > 0 || !!clone.querySelector('img,table,[data-cloze],[data-flip]');
  const titleEmpty = !__m144TitleText();
  placeholder.style.opacity = hasBody || titleEmpty || document.activeElement === content ? '0' : '';
  placeholder.style.pointerEvents = 'none';
};

const __m144OrigScheduleSave = scheduleSave;
scheduleSave = function () {
  if (__m144Inline.chip) {
    currentEditorDirty = true;
    try { setSaveStatus('saving', '正在保存…'); } catch (e) {}
    return;
  }
  return __m144OrigScheduleSave.apply(this, arguments);
};

commitCurrentUnit = function ({ silent = false } = {}) {
  // 就地编辑进行中：自动保存必须让路，否则 repairChipsIn 会把正在输入的抽背处重绘覆盖
  if (__m144Inline.chip) return false;
  const unit = getUnit(activeUnitId);
  if (!unit) return true;
  if (isLoadingEditor) return false;
  window.clearTimeout(saveTimer);
  saveTimer = null;
  const content = $('#editorContent');
  const title = __m144TitleText();
  const titleInput = $('#titleInput');
  if (titleInput) titleInput.value = title;
  const folderSelect = $('#folderSelect');
  if (folderSelect) unit.folderId = folderSelect.value && getFolder(folderSelect.value) ? folderSelect.value : null;
  repairChipsIn(content);
  const clone = content.cloneNode(true);
  clone.querySelectorAll('[data-ed-title]').forEach((n) => n.remove());
  const html = clone.innerHTML;
  const chips = $$('[data-cloze][data-answer]', content);
  const stats = {};
  chips.forEach((chip) => {
    const cid = chip.getAttribute('data-id');
    const answer = (chip.getAttribute('data-answer') || '').trim();
    if (!cid || !answer) return;
    const previous = unit.blankStats?.[cid] || {};
    stats[cid] = {
      errors: clamp(parseInt(previous.errors, 10) || 0, 0, 100000),
      hints: clamp(parseInt(previous.hints, 10) || 0, 0, 100000),
      lastWrong: previous.lastWrong || null,
      lastHint: previous.lastHint || null
    };
  });
  unit.title = title;
  unit.html = html;
  unit.blankStats = stats;
  if (unit.draft) {
    const plainDraft = String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').trim();
    if (title || plainDraft || /<img|<table|<canvas|<svg|data-cloze|data-flip|data-image|board/i.test(String(html || ''))) delete unit.draft;
  }
  unit.updatedAt = new Date().toISOString();
  if (!unit.nextReview) unit.nextReview = todayKey();
  currentEditorDirty = false;
  const ok = saveState();
  if (ok) setSaveStatus('saved', `已保存 ${timeLabel(unit.updatedAt)}`);
  else setSaveStatus('error', '保存失败');
  updateEditorStats();
  updateOrderControls();
  updatePlaceholder();
  renderSidebar();
  updateHeader();
  if (!silent) showToast('已保存', 'success', 1600);
  return ok;
};

/* 行归一保持标题块在首行，并阻止行内容并回标题 */
const __m144OrigNormalizeEditorLines = normalizeEditorLines;
normalizeEditorLines = function () {
  if (__m144Inline.chip) return;
  const editor = $('#editorContent');
  if (!editor) { __m144OrigNormalizeEditorLines(); return; }
  __m144OrigNormalizeEditorLines();
  let blocks = Array.from(editor.querySelectorAll(':scope > [data-ed-title]'));
  let tb = blocks[0];
  if (!tb) {
    tb = document.createElement('div');
    tb.className = 'm-ed-line m-ed-title';
    tb.setAttribute('data-ed-title', '1');
    tb.innerHTML = '<br>';
    editor.insertBefore(tb, editor.firstChild);
  }
  blocks.forEach((b, i) => {
    if (i === 0) return;
    b.removeAttribute('data-ed-title');
    b.classList.remove('m-ed-title');
    if (!b.classList.contains('m-ed-line')) b.classList.add('m-ed-line');
  });
  if (editor.firstChild !== tb) editor.insertBefore(tb, editor.firstChild);
  Array.from(editor.children).forEach((el) => {
    if (el === tb) return;
    if (/^(DIV|P)$/.test(el.tagName) && !el.classList.contains('m-ed-line')) el.classList.add('m-ed-line');
  });
  __m144SyncTitleEmpty();
};
window.__yb140 = Object.assign({}, window.__yb140 || {}, {
  normalizeEditorLines: function () { try { normalizeEditorLines(); } catch (e) {} },
  scheduleNormalizeEditorLines: function () { try { scheduleNormalizeEditorLines(); } catch (e) {} }
});

function __m144RangeInTitle(range) {
  const tb = __m144TitleBlock();
  if (!tb || !range) return false;
  return tb.contains(range.startContainer) || tb.contains(range.endContainer);
}
const __m144OrigMarkSelection = markSelectionAsChip;
markSelectionAsChip = function (kind = 'cloze') {
  let range = null;
  try { range = restoreEditorRange(); } catch (e) {}
  if (__m144RangeInTitle(range)) {
    showToast('标题行不能设为' + (kind === 'flip' ? '翻面' : '挖空'), 'info', 2400);
    return;
  }
  return __m144OrigMarkSelection.apply(this, arguments);
};

/* ---------- ⑤ 抽背处就地编辑 ---------- */
const __m144Inline = { chip: null, origHtml: '', kind: '', answer: '', raf: 0 };

function __m144InlineBar() {
  let bar = document.getElementById('mInlineActions');
  if (bar) return bar;
  bar = document.createElement('div');
  bar.id = 'mInlineActions';
  bar.hidden = true;
  bar.innerHTML = '<button id="mInlineCancelBtn" type="button"></button><button id="mInlineSaveBtn" type="button">保存修改</button>';
  document.body.appendChild(bar);
  const btnC = bar.querySelector('#mInlineCancelBtn');
  const btnS = bar.querySelector('#mInlineSaveBtn');
  btnC.addEventListener('mousedown', (e) => e.preventDefault());
  btnC.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  btnS.addEventListener('mousedown', (e) => e.preventDefault());
  btnS.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  btnC.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); __m144InlineUnset(); });
  btnS.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); __m144InlineSave(); });
  return bar;
}

function __m144PositionInlineBar() {
  const st = __m144Inline;
  const bar = document.getElementById('mInlineActions');
  if (!bar || bar.hidden || !st.chip || !st.chip.isConnected) return;
  const r = st.chip.getBoundingClientRect();
  const bw = bar.offsetWidth || 240;
  const bh = bar.offsetHeight || 46;
  const vw = window.innerWidth || document.documentElement.clientWidth || 390;
  let vh = window.innerHeight || document.documentElement.clientHeight || 800;
  try { if (window.visualViewport && window.visualViewport.height) vh = Math.min(vh, Math.round(window.visualViewport.height)); } catch (e) {}
  let left = r.left + r.width / 2 - bw / 2;
  left = Math.max(8, Math.min(vw - bw - 8, left));
  let top = r.bottom + 8;
  if (top + bh > vh - 10) top = Math.max(8, r.top - bh - 8);
  bar.style.left = Math.round(left) + 'px';
  bar.style.top = Math.round(top) + 'px';
}
function __m144ScheduleInlinePosition() {
  if (__m144Inline.raf) return;
  __m144Inline.raf = window.requestAnimationFrame(() => {
    __m144Inline.raf = 0;
    __m144PositionInlineBar();
  });
}

function __m144InlineCleanup() {
  const st = __m144Inline;
  const chip = st.chip;
  if (chip) {
    chip.__m144Cleanup && chip.__m144Cleanup();
  }
  const bar = document.getElementById('mInlineActions');
  if (bar) bar.hidden = true;
  if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; }
  st.chip = null; st.origHtml = ''; st.kind = ''; st.answer = '';
  document.body.classList.remove('m-inline-editing');
}

function __m144InlineCancelEdit(restore) {
  const st = __m144Inline;
  const chip = st.chip;
  if (!chip || !chip.isConnected) { __m144InlineCleanup(); return; }
  if (restore && st.origHtml != null) {
    chip.innerHTML = st.origHtml;
    chip.classList.remove('m-chip-editing');
    chip.setAttribute('contenteditable', 'false');
  }
  __m144InlineCleanup();
  try { if (window.__yb140 && window.__yb140.scheduleNormalizeEditorLines) window.__yb140.scheduleNormalizeEditorLines(); } catch (e) {}
  try { notifyEditorChange(); } catch (e) {}
}

function __m144InlineSave() {
  const st = __m144Inline;
  const chip = st.chip;
  if (!chip || !chip.isConnected) { __m144InlineCleanup(); return; }
  const isFlip = st.kind === 'flip';
  let answer = String(chip.innerText || chip.textContent || '').replace(/\r/g, '');
  if (!isFlip) answer = answer.replace(/\s*\n\s*/g, ' ');
  answer = answer.replace(/\u00a0/g, ' ').trim();
  if (!answer) {
    showToast(isFlip ? '翻面原文不能为空；如果不需要翻面，可以点“取消翻面”' : '答案不能为空；如果不需要挖空，可以点“取消挖空”', 'error');
    return;
  }
  const maxLength = isFlip ? 600 : 240;
  if (answer.length > maxLength) {
    showToast((isFlip ? '翻面原文' : '答案') + '最多 ' + maxLength + ' 个字符', 'error');
    return;
  }
  chip.setAttribute('data-answer', answer);
  chip.classList.remove('m-chip-editing');
  chip.setAttribute('contenteditable', 'false');
  renderChipInner(chip, answer);
  __m144InlineCleanup();
  try { chip.blur(); } catch (e) {}
  notifyEditorChange();
  showToast(isFlip ? '翻面原文已更新' : '挖空答案已更新', 'success', 1700);
  try { scheduleNormalizeEditorLines(); } catch (e) {}
}

function __m144InlineUnset() {
  const st = __m144Inline;
  const chip = st.chip;
  if (!chip || !chip.isConnected) { __m144InlineCleanup(); return; }
  const isFlip = st.kind === 'flip';
  const answer = st.answer || chip.getAttribute('data-answer') || '';
  const display = isFlip ? answer : (answer.split(/[|｜]/)[0].trim() || answer);
  const textNode = document.createTextNode(display);
  chip.replaceWith(textNode);
  __m144InlineCleanup();
  notifyEditorChange();
  showToast(isFlip ? '已取消翻面，原文恢复为正文' : '已取消挖空，答案恢复为正文', 'success', 1800);
  try { scheduleNormalizeEditorLines(); } catch (e) {}
}

function __m144InlineEditChip(chip) {
  if (!chip || !chip.isConnected) return;
  if (!window.matchMedia('(max-width: 820px)').matches) {
    try { __m141OrigOpenCloze(chip); } catch (e) {}
    return;
  }
  const kind = chip.hasAttribute('data-flip') ? 'flip' : 'cloze';
  if ((chip.getAttribute('data-flip-kind') || '') === 'image' || (chip.getAttribute('data-flip-kind') || '') === 'board') {
    // 图片/涂鸦板翻面卡不适用文字就地编辑，沿用原编辑浮层以保留「取消翻面」能力
    try { __m141OrigOpenCloze(chip); } catch (e) {}
    return;
  }
  if (__m144Inline.chip) __m144InlineCancelEdit(true);
  window.clearTimeout(saveTimer);
  saveTimer = null;
  const editor = $('#editorContent');
  const bar = __m144InlineBar();
  const answer = chip.getAttribute('data-answer') || '';
  __m144Inline.chip = chip;
  __m144Inline.kind = kind;
  __m144Inline.answer = answer;
  __m144Inline.origHtml = chip.innerHTML;
  chip.classList.add('m-chip-editing');
  chip.setAttribute('contenteditable', 'true');
  chip.textContent = answer;
  if (editor && document.body.classList.contains('m-kb-lock-on')) {
    chip.dataset.m144EditorEditable = editor.getAttribute('contenteditable') || '';
    editor.setAttribute('contenteditable', 'true');
  }
  document.body.classList.add('m-inline-editing');
  bar.hidden = false;
  const cancelBtn = bar.querySelector('#mInlineCancelBtn');
  if (cancelBtn) cancelBtn.textContent = kind === 'flip' ? '取消翻面' : '取消挖空';
  const onInput = (e) => {
    e.stopPropagation();
    __m144ScheduleInlinePosition();
  };
  const onKeyDown = (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      __m144InlineCancelEdit(true);
      try { chip.blur(); } catch (err) {}
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      __m144InlineSave();
    }
  };
  const onKeyUp = (e) => e.stopPropagation();
  chip.addEventListener('input', onInput);
  chip.addEventListener('keydown', onKeyDown);
  chip.addEventListener('keyup', onKeyUp);
  chip.addEventListener('paste', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const text = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
    try { document.execCommand('insertText', false, text); } catch (err) {}
  });
  chip.__m144Cleanup = () => {
    chip.removeEventListener('input', onInput);
    chip.removeEventListener('keydown', onKeyDown);
    chip.removeEventListener('keyup', onKeyUp);
    if (chip.dataset.m144EditorEditable != null && editor) {
      editor.setAttribute('contenteditable', chip.dataset.m144EditorEditable || (document.body.classList.contains('m-kb-lock-on') ? 'false' : 'true'));
      delete chip.dataset.m144EditorEditable;
    }
    delete chip.__m144Cleanup;
  };
  try {
    chip.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(chip);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  } catch (e) {}
  __m144PositionInlineBar();
  __m144ScheduleInlinePosition();
}

/* 气泡按钮在 1.44 走就地编辑；键盘锁定时仍允许就地编辑（拦截 mobile.js 的 blur / 键盘态收起） */
if (window.__yb141) {
  window.__yb141.editChip = __m144InlineEditChip;
  window.__yb141.deleteFolder = __m144DeleteFolder;
  window.__yb141.baseMark = function (kind) {
    try {
      if (__m144RangeInTitle(restoreEditorRange())) {
        showToast('标题行不能设为' + (kind === 'flip' ? '翻面' : '挖空'), 'info', 2400);
        return;
      }
    } catch (e) {}
    try { __m141BaseMark(kind); } catch (e) {}
  };
}

/* 点击就地编辑中的 chip 不触发气泡；点外部取消并还原；按钮容器跟随滚动/键盘定位 */
document.addEventListener('focusin', function (e) {
  if (!__m144Inline.chip) return;
  const t = e.target;
  // 键盘锁定时 mobile.js 的捕获监听会对任何可编辑元素 blur()；
  // 就地编辑期间必须拦住它（焦点可能落在 chip 或其所在的 editorContent 上）。
  const host = $('#editorContent');
  if (t === __m144Inline.chip || (t && t.closest && t.closest('.m-chip-editing')) || (host && t === host)) {
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
  }
}, true);
document.addEventListener('pointerdown', function (e) {
  if (!__m144Inline.chip) return;
  const t = e.target;
  if (t && t.closest && (t.closest('#mInlineActions') || t.closest('.m-chip-editing'))) return;
  __m144InlineCancelEdit(true);
}, true);
document.addEventListener('keydown', function (e) {
  if (!__m144Inline.chip) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    __m144InlineCancelEdit(true);
  }
}, true);

const __m144EditorEl = $('#editorContent');
if (__m144EditorEl) {
  __m144EditorEl.addEventListener('click', function (e) {
    if (!__m144Inline.chip) return;
    const t = e.target;
    if (t && t.closest && t.closest('.m-chip-editing')) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  __m144EditorEl.addEventListener('touchstart', function (e) {
    if (!__m144Inline.chip) return;
    const t = e.target;
    if (t && t.closest && t.closest('.m-chip-editing')) {
      // 不 preventDefault：允许在正在编辑的抽背处内点按移动光标
      e.stopImmediatePropagation();
    }
  }, { capture: true, passive: true });
  __m144EditorEl.addEventListener('mousedown', function (e) {
    if (!__m144Inline.chip) return;
    const t = e.target;
    if (t && t.closest && t.closest('.m-chip-editing')) {
      // 拦住 mobile.js 对抽背处的 mousedown preventDefault，保留光标定位
      e.stopImmediatePropagation();
    }
  }, true);
  __m144EditorEl.addEventListener('keydown', function (e) {
    if (!(e.key === 'Backspace' || e.key === 'Delete')) return;
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const tb = __m144TitleBlock();
    if (!tb) return;
    const node = range.startContainer;
    const offset = range.startOffset;
    // 防止第二行开头退格并进标题，或标题末尾删除并到下一行
    if (e.key === 'Backspace') {
      let block = node.nodeType === 1 ? node : node.parentElement;
      while (block && block.parentElement !== __m144EditorEl) block = block.parentElement;
      if (block && block !== tb) {
        const r2 = document.createRange();
        const first = block.firstChild;
        if (first && (node === first || (first.textContent && offset === 0))) {
          r2.setStart(first, 0); r2.collapse(true);
          const rr = window.getSelection().getRangeAt(0);
          if (rr.compareBoundaryPoints(Range.START_TO_START, r2) <= 0) e.preventDefault();
        }
      }
    } else if (e.key === 'Delete' && tb.contains(node)) {
      const r = document.createRange();
      r.selectNodeContents(tb);
      r.setEnd(node, offset);
      if ((r.toString() || '').length >= (tb.textContent || '').length) {
        // caret at end of title: delete should not pull next line into title
        e.preventDefault();
      }
    }
  }, true);
}

window.addEventListener('scroll', function () { if (__m144Inline.chip) __m144ScheduleInlinePosition(); }, true);
window.addEventListener('resize', function () { if (__m144Inline.chip) __m144ScheduleInlinePosition(); }, { passive: true });
try {
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () { if (__m144Inline.chip) __m144ScheduleInlinePosition(); });
    window.visualViewport.addEventListener('scroll', function () { if (__m144Inline.chip) __m144ScheduleInlinePosition(); });
  }
} catch (e) {}
// 标题输入焦点重定向到编辑框第一行
function __m144BindTitleFocus() {
  const ti = $('#titleInput');
  if (!ti || ti.__m144Bound) return;
  ti.__m144Bound = true;
  ti.addEventListener('focus', function () {
    window.setTimeout(function () {
      if (document.body.classList.contains('m-kb-lock-on')) { try { ti.blur(); } catch (e) {} return; }
      __m144FocusTitleBlock();
    }, 0);
  });
}

/* ---------- ⑥ 工具栏重排 / 文件夹胶囊 / 隐藏涂鸦 ---------- */
let __m144ToolbarTries = 0;
function __m144MoveElementsToGroup(group, els) {
  els.forEach((el) => { if (el) group.appendChild(el); });
  return group;
}
function __m144BuildToolbar() {
  const tb = $('#editorToolbar');
  if (!tb) return;
  if (tb.dataset.m144Built === '1') return;
  const kb = $('#mKbLockBtn');
  if (!kb) {
    __m144ToolbarTries += 1;
    if (__m144ToolbarTries < 40) window.setTimeout(__m144BuildToolbar, 40);
    return;
  }
  const $id = (id) => document.getElementById(id);
  const $cmd = (cmd) => tb.querySelector('[data-cmd="' + cmd + '"]');
  const mkGroup = (els) => {
    const g = document.createElement('div');
    g.className = 'tool-group';
    els.forEach((el) => { if (el) g.appendChild(el); });
    return g;
  };
  const row1 = document.createElement('div');
  row1.className = 'tool-row m-tool-row-144';
  row1.appendChild(mkGroup([$cmd('undo'), $cmd('redo')]));
  row1.appendChild(mkGroup([$cmd('bold'), $cmd('italic'), $cmd('underline'), $cmd('strikeThrough')]));
  row1.appendChild(mkGroup([$id('colorBtn'), $id('highlightBtn'), $id('clearFormatBtn')]));

  const row2 = document.createElement('div');
  row2.className = 'tool-row m-tool-row-144';
  row2.appendChild(mkGroup([$id('fontSizeSelect')]));
  row2.appendChild(mkGroup([$id('ulBtn'), $id('olBtn'), $id('indentBtn'), $id('outdentBtn')]));
  row2.appendChild(mkGroup([$id('revealBtn')]));

  const row3 = document.createElement('div');
  row3.className = 'tool-row m-tool-row-144';
  row3.appendChild(mkGroup([kb]));
  row3.appendChild(mkGroup([$id('insertTableBtn'), $id('clozeBtn'), $id('flipBtn'), $id('insertImageBtn')]));

  Array.from(tb.querySelectorAll(':scope > .tool-row')).forEach((r) => r.remove());
  const tools = $('#tableTools');
  tb.insertBefore(row1, tools || null);
  tb.insertBefore(row2, tools || null);
  tb.insertBefore(row3, tools || null);
  tb.dataset.m144Built = '1';
  const board = $('#boardBtn');
  if (board) board.remove();
  const drawer = $('#boardDrawer');
  if (drawer) drawer.hidden = true;
}

function __m144SetupLayout() {
  __m144BindTitleFocus();
  const titleRow = document.querySelector('#editorWorkspace .title-row');
  const titleInput = $('#titleInput');
  if (titleInput && !$('#mHiddenTitleHost')) {
    const host = document.createElement('span');
    host.id = 'mHiddenTitleHost';
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;';
    host.appendChild(titleInput);
    document.body.appendChild(host);
  }
  if (titleRow) {
    const folderPick = titleRow.querySelector('.title-folder-pick');
    let bar = $('#mFolderBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'mFolderBar';
      const label = document.createElement('span');
      label.className = 'm-folder-bar-label';
      label.textContent = '归纳夹';
      const note = document.createElement('span');
      note.className = 'm-folder-bar-note';
      note.textContent = '抽背卡片显示标题';
      bar.appendChild(label);
      if (folderPick) bar.appendChild(folderPick);
      bar.appendChild(note);
      const toolbar = $('#editorToolbar');
      if (toolbar && toolbar.parentNode) toolbar.parentNode.insertBefore(bar, toolbar.nextSibling);
      else $('#editorWorkspace')?.appendChild(bar);
    } else if (folderPick && folderPick.parentNode !== bar) {
      bar.insertBefore(folderPick, bar.children[1] || null);
    }
    titleRow.hidden = true;
  }
  const board = $('#boardBtn');
  if (board && board.parentNode) board.remove();
  const drawer = $('#boardDrawer');
  if (drawer) drawer.hidden = true;
  __m144BuildToolbar();
  __m144SyncTitleEmpty();
}

// 回收站：树节点展开/收起
function __m144BindTrashToggle() {
  const root = $('#trashModalRoot');
  if (!root || root.__m144ToggleBound) return;
  root.__m144ToggleBound = true;
  root.addEventListener('click', function (e) {
    const t = e.target && e.target.closest ? e.target.closest('[data-trash-toggle]') : null;
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    const id = t.getAttribute('data-trash-toggle');
    const box = root.querySelector('[data-trash-children="' + CSS.escape(id) + '"]');
    if (!box) return;
    const open = box.hidden;
    box.hidden = !open;
    __m144TrashCollapsed[id] = !open;
    t.classList.toggle('collapsed', !open);
    t.setAttribute('aria-expanded', open ? 'true' : 'false');
  }, true);
}

/* ==========================================================================
   1.44 · 底部导航「果冻 / 液态弹簧」动画（2026-12-20 原地优化，版本号仍为 1.44）
   - 点击瞬间更新目标，不再等 rAF 合并目标；保留位置与速度做可打断弹簧
   - 极速点回原导航键时，先强制向中间目标冲出约 46ms 再折返，保证肉眼看到「先过去、停住、返回」
   - 逐帧仅修改 pill 的 transform（translate3d + scale）与高光变量，不对 width/left 做动画
   ========================================================================== */
const __m144Nav = {
  ready: false, nav: null, pill: null,
  targetKey: null, fromKey: null, targetAt: 0, targetX: 0, targetW: 0,
  baseLeft: 0, baseTop: 0, baseW: 0, baseH: 0, navW: 0,
  x: 0, v: 0, w: 0, vw: 0,
  jx: 0, vjx: 0, jy: 0, vjy: 0,
  raf: 0, lastT: 0,
  kickOriginX: 0, pendingFinalKey: null, kickUntil: 0,
  lastGlint: null, lastShine: null
};
const __m144NavReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

function __m144NavClamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function __m144NavGetPill() { return __m144Nav.pill || (__m144Nav.pill = $('#navPill')); }
function __m144NavGetEl() { return __m144Nav.nav || (__m144Nav.nav = $('.main-nav')); }
function __m144NavActiveKey() {
  const a = $('.main-nav .nav-btn.active');
  return a ? (a.dataset.view || '') : '';
}
function __m144NavBtn(key) { return $('.main-nav .nav-btn[data-view="' + key + '"]'); }

function __m144NavMeasure(key) {
  const nav = __m144NavGetEl();
  const btn = __m144NavBtn(key);
  if (!nav || !btn) return null;
  const nr = nav.getBoundingClientRect();
  const br = btn.getBoundingClientRect();
  if (nr.width < 10 || br.width < 10) return null;
  const left = br.left - nr.left - (nav.clientLeft || 0);
  const top = br.top - nr.top - (nav.clientTop || 0);
  const width = br.width;
  const height = br.height;
  return { left: left, top: top, width: width, height: height, cx: left + width / 2 };
}

function __m144NavSetBase(rect) {
  const S = __m144Nav;
  const pill = __m144NavGetPill();
  if (!pill) return;
  const nav = __m144NavGetEl();
  if (nav) S.navW = nav.clientWidth || nav.getBoundingClientRect().width || 0;
  S.baseLeft = rect.left; S.baseTop = rect.top; S.baseW = rect.width; S.baseH = rect.height;
  pill.style.left = rect.left + 'px';
  pill.style.top = rect.top + 'px';
  pill.style.width = rect.width + 'px';
  pill.style.height = rect.height + 'px';
  pill.style.bottom = 'auto';
}

function __m144NavRender() {
  const S = __m144Nav;
  const pill = __m144NavGetPill();
  if (!pill || !S.baseW || !S.baseH) return;
  const sx = (S.w / S.baseW) * (1 + S.jx);
  const sy = 1 + S.jy;
  /* 果冻可以回弹/拉伸，但胶囊外沿始终收在导航条内（左右各留 4px），
     到两端时由「撞墙挤压」代替越出容器，避免被屏幕或导航边框裁切。 */
  const drawW = S.baseW * sx;
  const half = drawW / 2;
  const inset = 4;
  let drawX = S.x;
  if (S.navW > 0) {
    const minCx = inset + half;
    const maxCx = S.navW - inset - half;
    if (maxCx >= minCx) drawX = __m144NavClamp(drawX, minCx, maxCx);
  }
  const dx = drawX - (S.baseLeft + S.baseW / 2);
  pill.style.transform = 'translate3d(' + dx.toFixed(2) + 'px,0,0) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')';
  const glint = Math.round(__m144NavClamp(S.jx / 0.12, -1, 1) * 14 * 10) / 10;
  const shine = Math.round(__m144NavClamp(Math.abs(S.v) / 1900, 0, 1) * 100) / 100;
  if (S.lastGlint !== glint) {
    S.lastGlint = glint;
    pill.style.setProperty('--nav-glint', glint + 'px');
  }
  if (S.lastShine !== shine) {
    S.lastShine = shine;
    pill.style.setProperty('--nav-shine', String(shine));
  }
}

function __m144NavRectDiff(rect) {
  const S = __m144Nav;
  return Math.abs(rect.left - S.baseLeft) > 0.35 || Math.abs(rect.top - S.baseTop) > 0.35
    || Math.abs(rect.width - S.baseW) > 0.35 || Math.abs(rect.height - S.baseH) > 0.35;
}

function __m144NavSnapTo(key, rect) {
  const S = __m144Nav;
  const pill = __m144NavGetPill();
  if (!pill) return;
  if (S.raf) { window.cancelAnimationFrame(S.raf); S.raf = 0; }
  S.fromKey = S.targetKey;
  S.targetKey = key;
  S.targetX = rect.cx;
  S.targetW = rect.width;
  S.targetAt = performance.now();
  S.kickOriginX = rect.cx;
  S.pendingFinalKey = null;
  S.kickUntil = 0;
  S.x = rect.cx; S.v = 0; S.w = rect.width; S.vw = 0;
  S.jx = 0; S.vjx = 0; S.jy = 0; S.vjy = 0;
  S.lastGlint = 0; S.lastShine = 0;
  __m144NavSetBase(rect);
  pill.style.transform = 'translate3d(0,0,0) scale(1,1)';
  pill.style.setProperty('--nav-glint', '0px');
  pill.style.setProperty('--nav-shine', '0');
  pill._navX = rect.left;
  pill._navW = rect.width;
  S.ready = true;
}

/* 只改目标中心/宽度（保留当前 x/v/jx 等状态），同步写一次基础框与 transform，避免换目标瞬间闪跳 */
function __m144NavApplyTarget(key, rect, now) {
  const S = __m144Nav;
  const pill = __m144NavGetPill();
  if (!pill) return;
  S.fromKey = S.targetKey;
  S.targetKey = key;
  S.targetX = rect.cx;
  S.targetW = rect.width;
  S.targetAt = now;
  S.kickOriginX = S.x;
  __m144NavSetBase(rect);
  __m144NavRender();
  pill._navX = rect.left;
  pill._navW = rect.width;
}

function __m144NavTick() {
  const S = __m144Nav;
  S.raf = 0;
  if (!S.ready || !__m144NavGetPill() || !__m144NavGetEl()) return;
  /* 用真实墙钟而不是 rAF 时间戳：掉帧/首帧绘制后 rAF 时间戳可能滞后，会导致先慢后猛追（闪现感）。
     同时单帧最多推进 1/50s：即使主线程偶发卡顿，胶囊也只是稍慢一点，绝不跳帧瞬移。 */
  const now = performance.now();
  let dt = (now - S.lastT) / 1000;
  S.lastT = now;
  if (!(dt > 0)) dt = 1 / 60;
  if (dt > 1 / 50) dt = 1 / 50;

  /* 极速往返：先让方块朝中间目标冲出约 46ms，再切换回最终目标（保留冲出速度，先减速再折返） */
  if (S.pendingFinalKey && now >= S.kickUntil) {
    const finalKey = S.pendingFinalKey;
    S.pendingFinalKey = null;
    const rect = __m144NavMeasure(finalKey);
    if (rect) __m144NavApplyTarget(finalKey, rect, now);
  }

  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  const KX = 520, CX = 27.5;      /* 位移弹簧：ζ≈0.60，约 9% 回弹，0.5s 左右稳定 */
  const KW = 420, CW = 24;        /* 宽度弹簧：仅按钮不等宽时参与 */
  const KJ = 290, CJ = 13.5;      /* 果冻形变弹簧：滞后于速度，带来拉伸/挤压与余韵 */
  for (let i = 0; i < steps; i++) {
    S.v += (-KX * (S.x - S.targetX) - CX * S.v) * h;
    S.x += S.v * h;
    S.vw += (-KW * (S.w - S.targetW) - CW * S.vw) * h;
    S.w += S.vw * h;
    const stretchTarget = 0.105 * Math.tanh(S.v / 1500);
    const compressTarget = -0.62 * stretchTarget;
    S.vjx += (-KJ * (S.jx - stretchTarget) - CJ * S.vjx) * h;
    S.jx += S.vjx * h;
    S.vjy += (-KJ * (S.jy - compressTarget) - CJ * S.vjy) * h;
    S.jy += S.vjy * h;
  }
  S.v = __m144NavClamp(S.v, -6200, 6200);
  S.vw = __m144NavClamp(S.vw, -5000, 5000);
  S.jx = __m144NavClamp(S.jx, -0.16, 0.16);
  S.jy = __m144NavClamp(S.jy, -0.12, 0.12);
  __m144NavRender();

  const settled = !S.pendingFinalKey
    && Math.abs(S.x - S.targetX) < 0.06 && Math.abs(S.v) < 1.2
    && Math.abs(S.w - S.targetW) < 0.06 && Math.abs(S.vw) < 1.2
    && Math.abs(S.jx) < 0.0008 && Math.abs(S.vjx) < 0.02
    && Math.abs(S.jy) < 0.0008 && Math.abs(S.vjy) < 0.02;
  if (settled) {
    S.x = S.targetX; S.v = 0; S.w = S.targetW; S.vw = 0;
    S.jx = 0; S.vjx = 0; S.jy = 0; S.vjy = 0;
    const pill = __m144NavGetPill();
    if (pill) {
      pill.style.transform = 'translate3d(0,0,0) scale(1,1)';
      pill.style.setProperty('--nav-glint', '0px');
      pill.style.setProperty('--nav-shine', '0');
    }
    S.lastGlint = 0; S.lastShine = 0;
    return;
  }
  S.raf = window.requestAnimationFrame(__m144NavTick);
}

function __m144NavKickLoop() {
  const S = __m144Nav;
  if (S.raf) return;
  if (__m144NavReduce.matches) {
    const key = __m144NavActiveKey();
    const rect = key ? __m144NavMeasure(key) : null;
    if (rect) __m144NavSnapTo(key, rect);
    return;
  }
  S.lastT = performance.now();
  S.raf = window.requestAnimationFrame(__m144NavTick);
}

function __m144NavGo(key) {
  const S = __m144Nav;
  if (!key) return;
  const rect = __m144NavMeasure(key);
  if (!rect) return;
  const now = performance.now();
  if (!S.ready || __m144NavReduce.matches) { __m144NavSnapTo(key, rect); return; }

  if (S.pendingFinalKey) {
    if (key === S.targetKey) {
      /* 又点回正在冲出的中间目标：取消折返，继续前往它 */
      S.pendingFinalKey = null;
    } else {
      S.pendingFinalKey = null;
      __m144NavApplyTarget(key, rect, now);
      __m144NavKickLoop();
      return;
    }
  }

  if (key === S.targetKey) {
    if (__m144NavRectDiff(rect)) __m144NavSnapTo(key, rect);
    return;
  }

  const targetDist = Math.abs(S.targetX - S.kickOriginX);
  const isBounceBack = key === S.fromKey && S.targetKey && S.targetKey !== key
    && (now - S.targetAt) < 60
    && Math.abs(S.x - S.kickOriginX) < 20
    && targetDist > 24;
  if (isBounceBack) {
    /* 极速点回：目标仍指向中间按钮，先冲出约 46ms，由 tick 切回最终按钮 */
    S.pendingFinalKey = key;
    S.kickUntil = now + 46;
    __m144NavKickLoop();
    return;
  }

  __m144NavApplyTarget(key, rect, now);
  __m144NavKickLoop();
}

function __m144NavSync(animate) {
  const S = __m144Nav;
  const nav = __m144NavGetEl();
  const pill = __m144NavGetPill();
  if (!nav || !pill) return;
  const key = __m144NavActiveKey();
  if (!key) return;
  const rect = __m144NavMeasure(key);
  if (!rect) return;
  if (!S.ready) { __m144NavSnapTo(key, rect); return; }

  if (S.pendingFinalKey === key) return; /* 折返等待期：不要被 updateHeader 的 sync(false) 打断 */
  if (S.targetKey !== key) {
    if (animate === true && !S.pendingFinalKey) __m144NavGo(key);
    else if (!S.raf && !S.pendingFinalKey) __m144NavSnapTo(key, rect);
    return;
  }
  if (__m144NavRectDiff(rect)) __m144NavSnapTo(key, rect);
}

function __m144NavResync() {
  const S = __m144Nav;
  if (!S.ready) { __m144NavSync(false); return; }
  const key = __m144NavActiveKey();
  const rect = key ? __m144NavMeasure(key) : null;
  if (!rect) return;
  /* 只有几何真的发生变化（横竖屏 / 视口变化）才落位；初始化延时回调或 ResizeObserver
     在尺寸未变时不得打断正在播放的切换动画 */
  if (__m144NavRectDiff(rect) || (S.targetKey && S.targetKey !== key)) {
    __m144NavSnapTo(key, rect);
  }
}

function __m144NavBind() {
  if (window.__m144NavBound) return;
  window.__m144NavBound = true;
  window.addEventListener('resize', function () {
    window.requestAnimationFrame(__m144NavResync);
  }, { passive: true });
  if (window.visualViewport) {
    try {
      window.visualViewport.addEventListener('resize', function () {
        window.requestAnimationFrame(__m144NavResync);
      }, { passive: true });
    } catch (e) {}
  }
  const nav = __m144NavGetEl();
  if (nav && typeof ResizeObserver !== 'undefined') {
    try {
      new ResizeObserver(function () {
        if (__m144Nav.ready) __m144NavResync();
      }).observe(nav);
    } catch (e) {}
  }
}

/* 覆盖激活导航键：同步切换 active 并立刻把目标交给弹簧引擎（不等待 rAF，避免极速连点时目标被合并丢失） */
activateNav = function (view) {
  const navView = view === 'settings' ? 'profile' : view;
  $$('.nav-btn').forEach(function (btn) {
    btn.classList.toggle('active', btn.dataset.view === navView);
  });
  __m144NavGo(navView);
};

/* 覆盖 syncNavPill：animate=false 只做布局校准，不打断正在进行的果冻动画 */
syncNavPill = function (animate = true) {
  __m144NavSync(animate === true);
};

/* 初始化：等 main boot + mobile.js boot 完成后执行布局调整 */
function __m144Init() {
  try { __m144SetupLayout(); } catch (e) { console.warn('[医背1.44] layout init failed', e); }
  try { __m144BindTrashToggle(); } catch (e) {}
  try { __m144NavBind(); __m144NavSync(false); } catch (e) {}
  window.setTimeout(function () { try { __m144SetupLayout(); } catch (e) {} try { __m144NavBind(); __m144NavSync(false); } catch (e) {} }, 180);
  window.setTimeout(function () { try { __m144SetupLayout(); } catch (e) {} try { __m144NavResync(); } catch (e) {} }, 700);
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function () { window.setTimeout(__m144Init, 0); });
} else {
  window.setTimeout(__m144Init, 0);
}
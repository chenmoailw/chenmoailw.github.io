'use strict';
/* 从线上 1.33 页面取回源码，注入移动端适配与 PWA 元信息，生成 index.html */
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SRC = process.env.SOURCE_URL || 'https://4mf5ux2hrmn3a.doubao.link/app/app_17kym7c29z8';
const LOCAL_BASE = path.join(ROOT, 'build', 'base-1.33.html');

function get(url, depth = 0) {
  if (depth > 5) return Promise.reject(new Error('重定向过多'));
  const mod = url.startsWith('https') ? https : http;
  return new Promise((resolve, reject) => {
    const req = mod.get(url, { headers: { 'User-Agent': 'yibei-pages-builder' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        resolve(get(new URL(res.headers.location, url).toString(), depth + 1));
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      const chunks = [];
      res.on('data', (d) => chunks.push(d));
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });
    req.on('error', reject);
    req.setTimeout(30000, () => req.destroy(new Error('请求超时')));
  });
}

const BRIEF_SECTION = `
医背 · AI 工作必读（基线 1.55 · PWA + iOS WebView）
读取：#ai-work-brief 的 textContent（无 __YIBEI_AI_BRIEF__）；源：build/transform.js 的 BRIEF_SECTION。
约定：搜「【编号】」只命中标题行一次，只读该段；交叉引用写 →编号。base=build/base-1.33.html；transform/verify 在 build/；未标目录的 js/css 均在 src/。函数锚点省略数字后缀，按子串搜即中。

【目录】速查（R 规则｜M CRUD｜C 版本｜D 数据｜B 原生｜P 构建验收）
R1–R6 协作/备份轮换/版本/改码/性能验证/迁移 ｜ C 版本索引 ｜ D1–D4 键名/字段白名单/保存链/导出
M01 编辑器｜M02 图标未设题｜M03 抽背FSRS｜M04 存储媒体库｜M05 备忘语音｜M06 灵动岛通知｜M07 果冻切页｜M08 图片拍照｜M09 主题角标｜M10 我的信息
B1–B3 原生文件/桥表/禁回退 ｜ P1–P4 构建/自检/发布/边界
高频直达：卡顿满存 →M04 →M07｜灵动岛异常 →M06｜拍照变相册/丢图 →M08｜字段丢失 →D2｜语音闪退/报错 →M05｜图片键盘锁/转场 →M01/M07。

【R】硬规则
【R1】先理解需求；关键分歧先出选择题+可选方案(1–4题标推荐与后果)，用户选定后自主执行到底，里程碑汇报、少打扰；做不到直说边界；大改版出完整 UI 真实截图。
【R2】删数据/清 localStorage/发布先确认；严禁删除手机里的应用数据。IPA 本地数据备份轮换：改前备份 iPhone 数据，下次先删除上一份备份再备份当前，只留一份。
【R3】版本默认 +0.01(注明不改除外)：同步 transform 版本、sw.js 缓存 yibei-<版本>-v1、manifest 与 iOS project/build.yml。
【R4】只改 mobile-src/ 源码禁改产物 index.html；saveState/switchView/normalizeUnit/sanitizeHtml 在 base(不在 mobile.js)，新全局键用 __yb*。
【R5】改完跑 verify+E2E(0报错)并更新本必读；动画只动 transform/opacity 尊重 reduced-motion；禁二次包 switchView(→M07)与全量写 localStorage(→M04)。
【R6】兼容 schema 3；迁移写新库→回读校验→原生快照→通过才删旧键(→M04)。

【M】功能 CRUD 卡
【M01】编辑器（挖空/翻面/上下级/字色）
- 查：base(sanitizeHtml)；hook145(__m145Wrap)；hook149(__yb149Indent)；图片键盘锁/禁键盘删图在 hook155.js。
- 增：按钮在 base 加；新标签进 sanitizeHtml 白名单。
- 改：缩进改 MAX_INDENT_LEVEL/INDENT_UNIT(≤3级全角空格×2)；退格在 hook151；跳标点/保键盘在 mobile.js(标题列表不缩进)。
- 删：删格式须在 sanitizeHtml 转纯文本，勿清空旧正文。
- 联：→M03(无挖空无翻面=未设题)；→M08(翻面图)。
【M02】知识点图标与未设题红字
- 查：hook152.js(ICON_DEFS 5键、unitIsEmpty、editorFolderColor)。
- 增：ICON_DEFS 加键即入新建门(名改 hook154 labels)。
- 改：新建门在 hook154(openIconGate/#v154IconGate，5选1无不显示)，编辑用 openIconSheet；色随父归纳夹；未设题=无挖空无翻面。
- 删：删图标键会被 normalizeIconKey 归 ''。
- 联：→D2(icon 靠包装 normalizeUnit 留)；→M09(角标)。
【M03】抽背（普通/快速/上一题）与统计
- 查：base(startReview)；hook154(reviewMode)；FSRS 在 hook148(__m148FSRS)。
- 增：挂 #v154ReviewBar 或 __v154AfterView。
- 改：ensureModeDialog(#v154ModeModal) 快速=仅手动下一题(无特效/自动跳)；goPrevReview 只读不计次；到期清单/隐结算卡/ticker 在 hook152(applyDueLimit)。
- 删：删模式须清 body 的 v154-fast-mode / v154-review-session 类与 theme154 对应隐藏规则。
- 联：→M04(history 增量存)；→M06(完卷重排通知)。
【M04】存储与 Blob 媒体库（治卡顿核心）
- 查：storage154.js(__ybStorage154/__ybMedia154)；saveState 见 transform 补丁。
- 增：新集合同改 buildSnapshotSig/doFlush 与原生读写。
- 改：IndexedDB→yibeiStorage→localStorage；220ms 防抖增量、隐藏 flushNow；令牌 yibei-media:<id> 转 blob:；按 →R6 才删旧键。
- 删：禁全量 JSON 写 localStorage；全清走 clearAllData。
- 联：→B2(文件布局)；→D4(导出内联)；→M05 →M08(Blob)。
【M05】备忘录（筛选/选取/语音）
- 查：主体 hook148(memoUi/#v2TodoFilters)；语音选取在 hook154。
- 增：新 memo 字段进 lastSavedMemoStr 比对才保存。
- 改：todoFilter 仅 'todo'/'done'(勿混 memoUi.tab)；选取 #v154MemoSelBar；语音在 hook154(桥门禁 isIosAppShell/showBridgeGate155/防连点 audioStarting/speechStarting)。
- 删：删功能须去 __v154VoiceOnOpenNote 包装与监听。
- 联：→M06(关岛不受 todoFilter 筛选影响)；→B2(权限桥)。
【M06】通知与灵动岛
- 查：hook152(pendingTodoItems152)；hook149(buildNotifySchedule)；原生 Controller/Widget。
- 增：ContentState 字段同改 Attributes/构造/Widget 3 处。
- 改：未完成且 now>=due-5分钟显(T-5 过滤、离开窗口即关闭)见 visibleWindowTodos；展开两侧只小图标、文字收 bottom(锁屏 YibeiLockCardView 勿混)；30天/5秒测试通知走 yibeiNotify / yibeiNotifyTest。
- 删：删发 yibeiLiveActivity 会留旧岛；勿改通知 id 前缀。
- 联：→M05(岛只取未完成)；→P4(无 APNs/8h 上限)。
【M07】果冻与切页包装
- 查：唯一 switchView 在 hook154；钩子 __v154BeforeView/AfterView(storage154 定义)。
- 增：切页逻辑挂上述钩子，禁再包 switchView。
- 改：切页过渡挂钩子禁另包 switchView；上下级视差转场在 mobile.js(animateParallaxPair 400ms)，禁在 hook154 叠 animateEnter；果冻在 hook150(v150-orb-morph)。
- 删：删动画须置终态(防卡透明)。
- 联：→M04(切页保存防抖合并)；→P2(包装深度=1)。
【M08】图片与原生拍照
- 查：插入 hook149(__v154InsertImageBlob/insertImageBlockNoFocus155)；悬浮组 hook154(showImgBar)；点图防键盘/禁删图 hook155.js。
- 增：新插图统一走 __v154InsertImageBlob 禁拼 base64。
- 改：插图走 insertImageBlockNoFocus155 产 <p><img></p><p><br></p> 不 focus；openImagePicker 先 blur 收键盘；App 内拍照无 yibeiCamera 桥弹 showBridgeGate155(禁静默开相册冒充相机)，浏览器才点 #v149CameraInput。
- 删：删组须复位 __yb154ImgCapture 留放大回落。
- 联：→M04(Blob 水合)；→B3(相册强转已删)。
【M09】主题、角标与开机图
- 查：主题属性 [data-yb-theme]（键 yibei_v147_style，值 classic/folio/qinglan/aurora/paper）；配色属性 [data-yb-palette]。
- 增：新主题改 48ThemeNames(hook148) 及各 css 中 [data-yb-theme=...] 规则；新 css 在 transform 登记。
- 改：胶囊圆角/角标右上(题数除外)/登录居中/14天数字在 theme152.css；开机图 splash-night.b64.txt 替换 __YB_SPLASH_SRC__(先压缩)。
- 删：删 theme152 覆盖会放出旧样式；改配色注意两属性组合。
- 联：→M07(胶囊与果冻共存)。
【M10】我的信息与账号
- 查：hook152.js(openMyInfo/saveMyProfile/levelParts152)。
- 增：新字段同改 getMyProfile 与 readGuestProfile 两路。
- 改：账号 yibei_v131_users(不动密码)、访客 yibei_v152_guest_profile；头像裁 256²JPEG(handleAvatarFile)；昵称≤24签名≤30；等级现固定 Lv.1 起、4 进 1 只改 levelParts152。
- 删：字段读取给默认值防 undefined.trim。
- 联：→M04(头像只准小图，大图入 Blob 库)；→M09(入口显隐)。

【C】版本索引（细节见上方卡）
1.55 改了什么：目录版必读替换(基线 1.55)、旧壳热更新缺原生桥门禁与 __ybNativeShell 标识、原生语音防重入防任务裂变、拍照顶层 present 与权限引导、插图下一行回车/点图不弹键盘/禁键盘删图、归纳夹视差转场 →M01/M05/M07/M08/B2；1.54 方案 / 1.54 改了什么 →M03–M06、M08–M10；1.53 改了什么：知识点图标(24随机徽章已删勿恢复)/未设题红字/我的信息/到期清单/14 天 →M02/M09/M10；1.52 改了什么(待办绑岛旧空闲卡已废)与 1.51 改了什么(挖空/三级/放大/通知) →M01/M06。FSRS 在 M03。

【D】数据契约
【D1】键：yibei_v1_state 与 yibei_v2_memo_v1 仅迁移前或 localStorage 兜底用；提醒 yibei_v149_todo_reminders_v1；外观 yibei_v147_style；抽背 yibei_v154_review_mode。
【D2】白名单：base 的 normalizeUnit 只留固定字段！unit 新字段(如 icon)须在 hook152 包装层保留否则重载丢。schema=3。
【D3】链路：saveState→__ybStorage154.save；loadState 读 __ybRawStateOverride154；memo 经 setMemoProvider；boot 在 storage154 bootstrap 后跑(异常兜底)。
【D4】导出：offloadHtmlMedia 跳过带 data-media-id 占位 gif；导出前必调 __v154InlineForBackup(tag 154-export-inline-media)把令牌还原 base64，新导出入口须复用。

【B】iOS 原生壳与桥（仓 chenmoailw/yibei-ios）
【B1】iOS 文件(Yibei/ 下除注明)：WebViewController.swift、StorageBridge154.swift(含 BackupBridge154，无 DataBackup154)、MediaVoiceBridge154.swift(Camera/Audio/SpeechBridge154)、LiveActivityController.swift；YibeiLiveWidget/YibeiLiveWidget.swift 与 Yibei/Shared/YibeiLiveAttributes.swift；Info.plist、project.yml。
【B2】桥表（消息→原生回调 JS）：
- yibeiStorage(WithReply，Swift 名 addScriptMessageHandler)：loadAll/commit/putMedia/getMedia/clearAll → Application Support/YibeiStore。
- yibeiDataBackup(preMigration)：写 yibei-latest-backup.json(只留一份)，另按版本轮换备份 WebKit 目录。
- yibeiCamera → __ybNativeCameraEvent；yibeiAudio → __ybNativeAudioEvent(recordStop 带 mp4 dataUrl/duration)。
- yibeiSpeech → __ybNativeSpeechEvent(partial 带 isFinal / transcribe 带 mediaId / error)。
- yibeiLiveActivity / yibeiTodoNotify / yibeiNotify / yibeiOpenSettings 在 WebViewController 分发；壳 atDocumentStart 注 window.__ybNativeShell{ver,build,bridges}；热更受 <meta name="yb-web-build"> 比较与 min-shell-build 门禁保护(→B3)。
【B3】禁回退：①已删 runOpenPanelWith 强转 PHPicker(.json 走文件选择器)；②热更只缓存不立即 loadLocal 且写前比 yb-web-build/min-shell-build、读缓存前比 bundle build；③requestMediaCapturePermissionFor 只放 yibei://app；④回前台跑 __v154SyncLive154 与 flushNow；⑤LocalSchemeHandler 优先加载 build 更高者。

【P】构建、自检与发布验收
【P1】构建：mobile-src 下 npm run build(patchMobile)：base→注 CSS(末位 theme155)/storage154→boot 前按序注 hook137…152、hook154 再注 hook155→bootstrap 后 boot 回调 __ybAfterBoot154。
【P2】自检：verify 查本必读 2000–10000 字与短语(删短语须同步改 verify)及 vm.Script 门禁；E2E 因 CSP 禁 eval 用 page.evaluate。探针 __ybMeasurePerf154() 查 __ybSwitchViewWrapDepth154(恒=1)。
【P3】发布：仓 chenmoailw.github.io 与 yibei-ios 均 push main 触发 Actions：Web 发 https://chenmoailw.github.io/(换 SW 重开)，iOS 用 macos-15-intel 出未签名 IPA 发 Release(失败回写 ios-build-error.log)。查状态用 git ls-remote。
【P4】边界：五主题×日夜查对比度；无真机不虚报 60fps 或原生已验(iPhone 权限/灵动岛/自签覆盖须真机验，覆盖前先导出 JSON 备份)。个人签名无 APNs：App 被杀后 T-5 岛不自醒，靠前台 Timer/通知/回前台兜底；灵动岛活跃约 8h、锁屏约 12h 上限。
`;

function injectBrief(html) {
  /* 壳网页构建门禁：供 LocalSchemeHandler 与 WebContent 比较版本 */
  if (!/name="yb-web-build"/.test(html)) {
    html = html.replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n<meta name="yb-web-build" content="209">\n<meta name="yb-min-shell-build" content="1">');
  }
  html = html.replace(/<title>医背 1\.\d+ · 医学生的抽背备忘录(?:（移动端）)?<\/title>/, '<title>医背 1.55 · 医学生的抽背备忘录（移动端）</title>');
  html = html.replace(/医背 1\.\d+ (?:移动端 )?— 面向医学生的知识点备忘录/, '医背 1.55 移动端 — 面向医学生的知识点备忘录');
  html = html.replace(/医背 1\.\d+ · 为医学生而作/, '医背 1.55 · 为医学生而作');
  html = html.replace(/SETTINGS · V 1\.\d+/g, 'SETTINGS · V 1.55');
  html = html.replace(/<span class="version-pill">V [\d.]+<\/span>/, '<span class="version-pill">V 1.55</span>');
  html = html.replace(/<span>VERSION [\d.]+<\/span>/, '<span>VERSION 1.55</span>');
  html = html.replace(/const APP_VERSION = '[^']*';/, "const APP_VERSION = '1.55';");
  html = html.replace(/V 1\.\d+<\/span>/g, 'V 1.55</span>');
  const open = /<script type="text\/plain" id="ai-work-brief"[^>]*>/;
  const m = html.match(open);
  must(!!m, '找不到 AI 必读块');
  const head = m[0]
    .replace(/data-version="[^"]*"/, 'data-version="1.55"')
    .replace(/data-updated="[^"]*"/, 'data-updated="2026-12-30"');
  html = html.replace(m[0], head);
  const start = html.indexOf(head) + head.length;
  const end = html.indexOf('</script>', start);
  must(end > start, 'AI 必读块结构异常');
  /* 1.55：BRIEF_SECTION 已内置完整 R1 协作规则，不再额外拼接 WORK_RULE 造成重复 */
  return html.slice(0, start) + '\n' + BRIEF_SECTION.trim() + '\n' + html.slice(end);
}
function must(cond, msg) {
  if (!cond) throw new Error('转换失败：' + msg);
}

function replaceOnce(html, from, to, label) {
  const i = html.indexOf(from);
  must(i >= 0, '找不到锚点：' + label);
  must(html.indexOf(from, i + 1) < 0, '锚点不唯一：' + label);
  return html.slice(0, i) + to + html.slice(i + from.length);
}

/* ============================================================
   1.37 · 只在「移动端构建产物」上做的定点改写（源文件 医背1.33.html 不动）
   ============================================================ */
const HOOK_137 = `
  /* ========== 1.37 移动端外壳钩子（由 build/transform.js 注入；桌面端 1.33 不含） ========== */
  let folderDeleteArmId = null;
  let folderDeleteArmTimer = 0;

  function draftUnitIsEmpty(u) {
    if (!u) return false;
    const html = String(u.html || '');
    const plain = html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').trim();
    if (String(u.title || '').trim() || plain) return false;
    if (/<img|<table|<canvas|<svg|data-cloze|data-flip|data-image|board/i.test(html)) return false;
    return true;
  }

  function purgeDraftUnits(exceptId = null, opts = {}) {
    if (isLoadingEditor) return false;
    let removed = false;
    const keep = [];
    state.units.forEach((u) => {
      if (u && u.draft && u.id !== exceptId && draftUnitIsEmpty(u)) {
        removed = true;
        if (activeUnitId === u.id) activeUnitId = null;
      } else {
        keep.push(u);
      }
    });
    if (!removed) return false;
    state.units = keep;
    normalizeOrder(state.units);
    if (!activeUnitId || !getUnit(activeUnitId)) {
      activeUnitId = sortedUnits().find((u) => (u.folderId || null) === (activeFolderId || null))?.id || null;
    }
    saveState();
    if (!opts.skipRender) {
      renderSidebar();
      renderEditor();
      updateHeader();
    }
    return true;
  }

  function disarmFolderDelete() {
    window.clearTimeout(folderDeleteArmTimer);
    folderDeleteArmTimer = 0;
    folderDeleteArmId = null;
    $$('.folder-row-del.armed').forEach((btn) => {
      btn.classList.remove('armed');
      btn.setAttribute('aria-label', '删除归纳夹：连续点击两次');
      const copy = btn.querySelector('.delete-copy');
      if (copy) copy.textContent = '删除';
    });
    $$('.folder-row.delete-armed').forEach((row) => row.classList.remove('delete-armed'));
  }

  function folderBlockReason(folderId) {
    const kids = folderChildren(folderId).length;
    const units = countUnitsInFolder(folderId, true);
    if (!kids && !units) return '';
    return (kids ? kids + ' 个子归纳夹' : '') + (kids && units ? '、' : '') + (units ? units + ' 个知识点' : '');
  }

  function deleteEmptyFolderNow(id) {
    const folder = getFolder(id);
    if (!folder) return false;
    const blocked = folderBlockReason(id);
    if (blocked) {
      showToast('「' + folder.name + '」里还有 ' + blocked + '，无法删除，请先将内部内容清空后再试', 'info', 3200);
      return false;
    }
    state.folders = state.folders.filter((f) => f.id !== id);
    normalizeOrder(state.folders);
    if (activeFolderId === id) {
      const parent = folder.parentId || null;
      activeFolderId = parent && getFolder(parent) ? parent : null;
    }
    if (activeUnitId && !getUnit(activeUnitId)) activeUnitId = null;
    saveState();
    renderSidebar();
    renderEditor();
    updateHeader();
    showToast('已删除归纳夹「' + folder.name + '」', 'success', 2200);
    return true;
  }

  function armOrDeleteFolder(id, button) {
    if (multiSelect) return;
    const folder = getFolder(id);
    if (!folder) return;
    const blocked = folderBlockReason(id);
    if (blocked) {
      disarmFolderDelete();
      showToast('「' + folder.name + '」里还有 ' + blocked + '，无法删除，请先将内部内容清空后再试', 'info', 3200);
      return;
    }
    if (folderDeleteArmId !== id) {
      disarmFolderDelete();
      folderDeleteArmId = id;
      if (button) {
        button.classList.add('armed');
        const row = button.closest('.folder-row');
        if (row) row.classList.add('delete-armed');
        button.setAttribute('aria-label', '再次点击确认删除归纳夹');
        const copy = button.querySelector('.delete-copy');
        if (copy) copy.textContent = '再点删除';
      }
      folderDeleteArmTimer = window.setTimeout(disarmFolderDelete, 3200);
      return;
    }
    disarmFolderDelete();
    const btn = button || document.querySelector('.folder-row-del[data-folder-del="' + id + '"]');
    const row = btn ? btn.closest('.folder-row') : null;
    if (row) row.classList.add('deleting');
    window.setTimeout(() => { deleteEmptyFolderNow(id); }, 320);
  }

  function folderDescendantIds(rootId) {
    const out = new Set();
    const walk = (pid, guard = 0) => {
      if (guard > 30) return;
      folderChildren(pid).forEach((f) => {
        if (out.has(f.id)) return;
        out.add(f.id);
        walk(f.id, guard + 1);
      });
    };
    walk(rootId);
    return out;
  }

  function moveSelectedTo(targetFolderId) {
    const targetId = targetFolderId || null;
    if (targetId && !getFolder(targetId)) return { ok: false, error: '目标归纳夹不存在' };
    const unitIds = Array.from(selectedIds).filter((id) => getUnit(id));
    const folderIds = Array.from(selectedFolderIds).filter((id) => getFolder(id));
    if (!unitIds.length && !folderIds.length) return { ok: false, error: '还没有勾选要转移的内容' };
    for (let i = 0; i < folderIds.length; i += 1) {
      const fid = folderIds[i];
      if (targetId && fid === targetId) return { ok: false, error: '不能把归纳夹转移到它自己里面' };
      if (targetId && folderDescendantIds(fid).has(targetId)) return { ok: false, error: '不能把归纳夹转移到它自己的子归纳夹里' };
    }
    commitCurrentUnit({ silent: true });
    let moved = 0;
    unitIds.forEach((id) => {
      const u = getUnit(id);
      if (!u) return;
      if ((u.folderId || null) !== targetId) { u.folderId = targetId; u.updatedAt = new Date().toISOString(); moved += 1; }
    });
    folderIds.forEach((id) => {
      const f = getFolder(id);
      if (!f) return;
      if ((f.parentId || null) !== targetId) { f.parentId = targetId; moved += 1; }
    });
    if (!moved) return { ok: false, error: '所选内容已经在目标位置了' };
    normalizeOrder(state.units);
    normalizeOrder(state.folders);
    saveState();
    multiSelect = false;
    selectedIds.clear();
    selectedFolderIds.clear();
    disarmQuickDelete();
    disarmFolderDelete();
    renderFolderSelect(getUnit(activeUnitId)?.folderId || '');
    renderSidebar();
    renderEditor();
    updateHeader();
    return { ok: true, moved, targetName: targetId ? getFolder(targetId).name : '最外层' };
  }

  window.__yb137 = {
    commit: () => commitCurrentUnit({ silent: true }),
    purgeDraft: purgeDraftUnits,
    moveSelection: moveSelectedTo,
    folders: () => state.folders.map((f) => ({ id: f.id, name: f.name, parentId: f.parentId || null })),
    selection: () => ({ units: Array.from(selectedIds), folders: Array.from(selectedFolderIds) })
  };
`;

/* ============================================================
   1.38 · 只在「移动端构建产物」上做的定点改写
   - 导航胶囊过渡更顺、更跟手
   - 备份导入改为合并（保留现有，只追加新内容）
   - 翻面支持跨行选区
   ============================================================ */
const HOOK_138 = String.raw`
  /* ========== 1.38 移动端外壳钩子（由 build/transform.js 注入；桌面端 1.33 不含） ========== */
  function selectionTextForFlip(range, fragment) {
    const box = document.createElement('div');
    try { box.appendChild(fragment.cloneNode(true)); } catch (e) {}
    const out = [];
    const blockRe = /^(P|DIV|LI|TR|H[1-6]|BLOCKQUOTE|PRE|TABLE|UL|OL)$/;
    const walk = (node) => {
      if (!node) return;
      if (node.nodeType === 3) { out.push(node.nodeValue || ''); return; }
      if (node.nodeType !== 1) return;
      const tag = node.tagName;
      if (tag === 'BR') { out.push('\n'); return; }
      const isBlock = blockRe.test(tag);
      if (isBlock && out.length && out[out.length - 1] !== '\n') out.push('\n');
      const isCell = tag === 'TD' || tag === 'TH';
      if (isCell && out.length && out[out.length - 1] !== '\n' && out[out.length - 1] !== ' ') out.push(' ');
      node.childNodes.forEach(walk);
      if (isBlock && out.length && out[out.length - 1] !== '\n') out.push('\n');
    };
    box.childNodes.forEach(walk);
    let text = out.join('')
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!text) {
      try { text = String(range.toString() || '').replace(/\r/g, '').trim(); } catch (e) {}
    }
    return text;
  }

  /* 导航胶囊：快速连点时从当前动画位置接续，时长更短更跟手 */
  syncNavPill = function (animate = true) {
    const nav = $('.main-nav');
    const pill = $('#navPill');
    if (!nav || !pill) return;
    const active = $('.nav-btn.active', nav);
    if (!active) return;
    const navRect = nav.getBoundingClientRect();
    const btnRect = active.getBoundingClientRect();
    /* 1.42：导航隐藏或尚未布局时矩形为 0，不能用 0 覆盖胶囊有效宽度（否则返回按钮消失） */
    if (navRect.width < 10 || btnRect.width < 10) return;
    const toX = btnRect.left - navRect.left - nav.clientLeft;
    const toW = btnRect.width;
    let fromX = Number.isFinite(pill._navX) ? pill._navX : toX;
    let fromW = Number.isFinite(pill._navW) ? pill._navW : toW;
    if (pill._navAnimation) {
      try {
        const computed = getComputedStyle(pill);
        const matrix = new DOMMatrixReadOnly(computed.transform);
        fromX = matrix.m41;
        fromW = parseFloat(computed.width) || fromW;
      } catch (e) {}
      pill._navAnimation.cancel();
      pill._navAnimation = null;
    }
    const distance = Math.abs(toX - fromX) + Math.abs(toW - fromW);
    const shouldAnimate = animate && pill._navReady && distance > .5
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      && typeof pill.animate === 'function';
    pill.style.transition = 'none';
    pill.style.width = toW + 'px';
    pill.style.transform = 'translate3d(' + toX + 'px,0,0)';
    if (shouldAnimate) {
      const duration = Math.round(Math.min(330, Math.max(230, 200 + distance * .16)));
      const animation = pill.animate([
        { transform: 'translate3d(' + fromX + 'px,0,0)', width: fromW + 'px', offset: 0 },
        { transform: 'translate3d(' + toX + 'px,0,0)', width: toW + 'px', offset: 1 }
      ], { duration, easing: 'cubic-bezier(.22,.86,.24,1)', fill: 'none' });
      pill._navAnimation = animation;
      animation.onfinish = () => {
        if (pill._navAnimation === animation) pill._navAnimation = null;
      };
    }
    pill._navX = toX;
    pill._navW = toW;
    pill._navReady = true;
  };

  /* 备份合并导入：现有内容全部保留，只追加本机没有的知识点 / 归纳夹 / 画板 / 复习记录 */
  async function importBackupMerge(file) {
    if (!file) return { ok: false };
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.units)) throw new Error('缺少 units');
      const inFoldersCount = Array.isArray(parsed.folders) ? parsed.folders.length : 0;
      const ok = await confirmDialog({
        title: '合并导入这份备份？',
        message: '本机现有内容会全部保留，只把备份里本机没有的知识点和归纳夹加进来；相同内容不会重复，也不会覆盖现有内容。',
        confirmText: '保留现有并合并',
        danger: false,
        extra: '备份中有 <strong>' + parsed.units.length + '</strong> 条知识点、<strong>' + inFoldersCount + '</strong> 个归纳夹；本机现有 <strong>' + state.units.length + '</strong> 条知识点、<strong>' + state.folders.length + '</strong> 个归纳夹。'
      });
      if (!ok) return { ok: false, cancelled: true };

      commitCurrentUnit({ silent: true });
      if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null, { skipRender: true });

      let addedUnits = 0;
      let skippedUnits = 0;
      let addedFolders = 0;
      const unitIdMap = new Map();

      /* ---- 归纳夹：同 id / 同父同名复用；父级先解析，缺的追加 ---- */
      const normFolders = inFoldersCount
        ? parsed.folders.slice(0, MAX_FOLDERS * 2).map((f, i) => normalizeFolder(f, i))
        : [];
      const folderIdMap = new Map();
      const pending = normFolders.slice();
      let guard = 0;
      while (pending.length && guard < 600) {
        guard += 1;
        let progressed = false;
        for (let i = 0; i < pending.length; ) {
          const nf = pending[i];
          const oldId = nf.id;
          const rawParentId = nf.parentId || null;
          const parentStillPending = rawParentId && pending.some((x) => x.id === rawParentId && x !== nf);
          if (parentStillPending && !folderIdMap.has(rawParentId)) { i += 1; continue; }
          const mappedParent = rawParentId ? (folderIdMap.get(rawParentId) || null) : null;
          const existingById = state.folders.find((f) => f.id === oldId);
          if (existingById) {
            folderIdMap.set(oldId, existingById.id);
            pending.splice(i, 1); progressed = true; continue;
          }
          const existingSame = state.folders.find((f) => String(f.name || '').trim() === nf.name && (f.parentId || null) === mappedParent);
          if (existingSame) {
            folderIdMap.set(oldId, existingSame.id);
            pending.splice(i, 1); progressed = true; continue;
          }
          if (state.folders.length >= MAX_FOLDERS) {
            folderIdMap.set(oldId, null);
            pending.splice(i, 1); progressed = true; continue;
          }
          let newId = oldId;
          while (state.folders.some((f) => f.id === newId)) newId = genId('f');
          state.folders.push({
            ...nf, id: newId, parentId: mappedParent,
            order: state.folders.length + 1
          });
          folderIdMap.set(oldId, newId);
          addedFolders += 1;
          pending.splice(i, 1); progressed = true;
        }
        if (!progressed) {
          const nf = pending.shift();
          const oldId = nf.id;
          if (state.folders.length < MAX_FOLDERS) {
            let newId = oldId;
            while (state.folders.some((f) => f.id === newId)) newId = genId('f');
            state.folders.push({ ...nf, id: newId, parentId: null, order: state.folders.length + 1 });
            addedFolders += 1;
            folderIdMap.set(oldId, newId);
          } else {
            folderIdMap.set(oldId, null);
          }
        }
      }
      normalizeOrder(state.folders);

      /* ---- 画板：只补本机没有的 id ---- */
      if (!state.boards || typeof state.boards !== 'object') state.boards = {};
      if (parsed.boards && typeof parsed.boards === 'object' && !Array.isArray(parsed.boards)) {
        let boardSlots = MAX_BOARDS - Object.keys(state.boards).length;
        Object.keys(parsed.boards).forEach((id) => {
          if (boardSlots <= 0) return;
          if (!/^[A-Za-z0-9_-]{5,80}$/.test(id)) return;
          if (state.boards[id]) return;
          const data = String(parsed.boards[id] || '');
          if (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(data) && data.length < 1800000) {
            state.boards[id] = data;
            boardSlots -= 1;
          }
        });
      }

      /* ---- 知识点：按 标题 + 归属夹 + 正文 去重；同内容跳过，冲突 id 换新 id 保留两边 ---- */
      const unitPrint = (u) => String(u.title || '').trim() + '\u0001' + (u.folderId || '') + '\u0001' + String(u.html || '');
      const existingByPrint = new Map();
      state.units.forEach((u) => {
        const k = unitPrint(u);
        if (!existingByPrint.has(k)) existingByPrint.set(k, u.id);
      });
      const existingUnitIds = new Set(state.units.map((u) => u.id));
      const incomingUnits = parsed.units.slice(0, MAX_UNITS);
      incomingUnits.forEach((raw, i) => {
        const nu = normalizeUnit(raw, i);
        const oldId = nu.id;
        nu.folderId = nu.folderId ? (folderIdMap.get(nu.folderId) || null) : null;
        const key = unitPrint(nu);
        const dupId = existingByPrint.get(key);
        if (dupId) {
          skippedUnits += 1;
          if (oldId && !unitIdMap.has(oldId)) unitIdMap.set(oldId, dupId);
          return;
        }
        if (state.units.length >= MAX_UNITS) { skippedUnits += 1; return; }
        let newId = nu.id;
        if (existingUnitIds.has(newId)) newId = genId('u');
        while (existingUnitIds.has(newId)) newId = genId('u');
        nu.id = newId;
        nu.order = state.units.length + 1;
        state.units.push(nu);
        existingUnitIds.add(newId);
        existingByPrint.set(key, newId);
        if (oldId) unitIdMap.set(oldId, newId);
        addedUnits += 1;
      });
      normalizeOrder(state.units);

      /* ---- 复习记录：去重后追加，不影响现有记录 ---- */
      const histIds = new Set(state.history.map((h) => h.id));
      const histKey = (h) => [h.unitId, h.date, h.at, h.errors, h.blanks].join('|');
      const histKeys = new Set(state.history.map(histKey));
      let addedHistory = 0;
      const incomingHist = (Array.isArray(parsed.history) ? parsed.history : []).slice(0, MAX_HISTORY);
      incomingHist.forEach((raw) => {
        const nh = normalizeHistory(raw);
        if (!nh) return;
        if (nh.unitId && unitIdMap.has(nh.unitId)) nh.unitId = unitIdMap.get(nh.unitId);
        const hk = histKey(nh);
        if (histKeys.has(hk)) return;
        if (state.history.length >= MAX_HISTORY) return;
        let hid = nh.id;
        if (histIds.has(hid)) hid = genId('h');
        while (histIds.has(hid)) hid = genId('h');
        nh.id = hid;
        histIds.add(hid);
        histKeys.add(hk);
        state.history.push(nh);
        addedHistory += 1;
      });

      reviewSession = null;
      multiSelect = false;
      selectedIds.clear();
      selectedFolderIds.clear();
      disarmQuickDelete();
      if (typeof disarmFolderDelete === 'function') disarmFolderDelete();
      if (!activeUnitId || !getUnit(activeUnitId)) activeUnitId = state.units[0]?.id || null;
      saveState();
      updateHeader();
      renderSidebar();
      renderEditor();
      switchView('library', { force: true });
      if (typeof window.__yb138AfterImport === 'function') {
        try { window.__yb138AfterImport(); } catch (e) {}
      }
      const skippedText = skippedUnits ? '，跳过重复 ' + skippedUnits + ' 条' : '';
      showToast('已合并导入：新增 ' + addedUnits + ' 条知识点、' + addedFolders + ' 个归纳夹' + skippedText, 'success', 3600);
      return { ok: true, addedUnits, skippedUnits, addedFolders, addedHistory };
    } catch (err) {
      console.warn('[医背] 合并导入失败', err);
      showToast('导入失败：文件不是有效的医背备份', 'error', 4000);
      return { ok: false, error: String((err && err.message) || err) };
    }
  }

  window.__yb138 = {
    importBackupMerge
  };
`;

/* ============================================================
   1.39 · 只在移动端构建产物上做的定点改写 / 钩子
   ============================================================ */
const HOOK_139 = String.raw`
  /* ========== 1.39 移动端外壳钩子（由 build/transform.js 注入；桌面端 1.33 不含） ========== */
  function __m139Esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* 1.39 挖空/翻面显示：按实际字数占位；多行用 pre-wrap，挖空是主题色下划线，翻面是虚线框 */
  renderChipInner = function (chip, answer) {
    if (!chip) return;
    if (chip.hasAttribute('data-flip')) {
      const kind = chip.getAttribute('data-flip-kind') || 'text';
      if (kind === 'image' || kind === 'board') {
        chip.classList.remove('m-chip-single', 'm-chip-multi');
        const source = chip.querySelector('.flip-media-content') || chip.querySelector('.flip-hidden');
        let inner = source ? source.innerHTML : '';
        if (kind === 'image') {
          const img = chip.querySelector('img');
          if (img && img.getAttribute('src')) inner = img.outerHTML;
          else {
            const src = chip.getAttribute('data-image-src') || '';
            inner = src ? '<img src="' + __m139Esc(src) + '" alt="知识点图片">' : __m139Esc(answer || '图片');
          }
        }
        if (kind === 'board' && !inner.trim()) inner = __m139Esc('涂鸦板');
        chip.innerHTML = '<span class="flip-chip-icon"><svg class="icon"><use href="#i-' + (kind === 'image' ? 'image' : 'brush') + '"></use></svg></span><span class="flip-visible">' + (kind === 'image' ? '图片' : '涂鸦板') + '</span><span class="flip-hidden">' + inner + '</span>';
        return;
      }
      const str = String(answer == null ? '' : answer);
      const multi = str.indexOf('\n') >= 0;
      chip.classList.toggle('m-chip-multi', multi);
      chip.classList.toggle('m-chip-single', !multi);
      chip.innerHTML = '<span class="flip-chip-icon"><svg class="icon"><use href="#i-flip"></use></svg></span><span class="flip-visible">翻面</span><span class="flip-hidden">' + __m139Esc(str) + '</span>';
      return;
    }
    const str = String(answer == null ? '' : answer);
    const multi = str.indexOf('\n') >= 0;
    chip.classList.toggle('m-chip-multi', multi);
    chip.classList.toggle('m-chip-single', !multi);
    chip.innerHTML = '<span class="cloze-visible">空</span><span class="cloze-hidden">' + __m139Esc(str) + '</span>';
  };

  function __m139IsEmptyBlock(el) {
    if (!el || el.nodeType !== 1) return false;
    if (!/^(DIV|P|LI|H1|H2|H3|H4|BLOCKQUOTE)$/.test(el.tagName)) return false;
    if (el.querySelector('[data-cloze],[data-flip],img,table,canvas,svg,ul,ol')) return false;
    return !String(el.textContent || '').replace(/\u00a0/g, ' ').trim();
  }

  function __m139EnsureChipBlock(editor, chip) {
    let block = chip.parentElement;
    if (!block || block === editor || !block.matches || !block.matches('div,p,li,h1,h2,h3,h4,blockquote')) {
      const d = document.createElement('div');
      d.className = 'm-ed-line';
      if (chip.parentNode) chip.parentNode.insertBefore(d, chip);
      else editor.appendChild(d);
      d.appendChild(chip);
      block = d;
    }
    return block;
  }

  function __m139CleanupAroundChip(chip, block, multi) {
    try {
      let n = block.nextElementSibling;
      let guard = 0;
      while (n && guard < 8 && __m139IsEmptyBlock(n)) {
        const next = n.nextElementSibling;
        n.remove();
        n = next;
        guard += 1;
      }
      if (multi) {
        let p = block.previousElementSibling;
        let pg = 0;
        while (p && pg < 6 && __m139IsEmptyBlock(p)) {
          const prev = p.previousElementSibling;
          p.remove();
          p = prev;
          pg += 1;
        }
      }
    } catch (e) {}
  }

  function __m139CaretBelowChip(editor, chip, block) {
    const host = block || chip.closest('div,p,li,h1,h2,h3,h4,blockquote') || chip;
    let next = host.nextElementSibling;
    let guard = 0;
    while (next && guard < 8 && __m139IsEmptyBlock(next)) {
      const t = next;
      next = next.nextElementSibling;
      t.remove();
      guard += 1;
    }
    if (!next || !/^(DIV|P)$/.test(next.tagName) || (next.textContent || '').trim() || next.querySelector('[data-cloze],[data-flip],img,table')) {
      const fresh = document.createElement('div');
      fresh.className = 'm-ed-line';
      fresh.innerHTML = '<br>';
      const parent = host.parentNode;
      if (next) parent.insertBefore(fresh, next);
      else parent.insertBefore(fresh, host.nextSibling);
      next = fresh;
    }
    const r = document.createRange();
    const first = next.firstChild;
    if (first && first.nodeType === 3) r.setStart(first, 0);
    else {
      const br = next.querySelector('br');
      if (br) r.setStartBefore(br);
      else r.selectNodeContents(next);
    }
    r.collapse(true);
    return r;
  }

  /* 1.39 选区挖空/翻面：多行都支持；翻面多行成块，光标放到板块下方新行 */
  markSelectionAsChip = function (kind = 'cloze') {
    const editor = $('#editorContent');
    const unit = getUnit(activeUnitId);
    const isFlip = kind === 'flip';
    if (!editor || !unit) {
      showToast('请先新建或选择一条知识点', 'info');
      return;
    }
    const range = restoreEditorRange();
    if (!range || range.collapsed) {
      showToast('先选中要' + (isFlip ? '翻面' : '挖空') + '的文字，再点「' + (isFlip ? '翻面' : '挖空') + '」', 'info', 2600);
      return;
    }
    const fragment = range.cloneContents();
    if (fragment.querySelector && fragment.querySelector('[data-cloze],[data-flip]')) {
      showToast('选区里有已经挖空或翻面的内容，请分开处理', 'error');
      return;
    }
    let selected = '';
    try {
      selected = (typeof selectionTextForFlip === 'function') ? selectionTextForFlip(range, fragment) : range.toString();
    } catch (e) { selected = range.toString(); }
    const answer = String(selected || '')
      .replace(/\u00a0/g, ' ')
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!answer) {
      showToast('没有选中可设置的文字', 'info');
      return;
    }
    if (answer.length > 1200) {
      showToast('一次' + (isFlip ? '翻面' : '挖空') + '最多 1200 个字符', 'error', 2800);
      return;
    }
    const multi = answer.indexOf('\n') >= 0;
    const chip = document.createElement('span');
    chip.className = (isFlip ? 'flip-chip' : 'cloze-chip') + (multi ? ' m-chip-multi' : ' m-chip-single');
    chip.setAttribute('contenteditable', 'false');
    chip.setAttribute(isFlip ? 'data-flip' : 'data-cloze', '');
    chip.setAttribute('data-id', genId(isFlip ? 'f' : 'c'));
    chip.setAttribute('data-answer', answer);
    renderChipInner(chip, answer);
    try {
      range.deleteContents();
      range.insertNode(chip);
    } catch (insertErr) {
      showToast('这处选区无法设置，请换一段文字试试', 'error');
      return;
    }
    const block = __m139EnsureChipBlock(editor, chip);
    if (isFlip && multi) block.classList.add('m-flip-block-line');
    __m139CleanupAroundChip(chip, block, multi);
    let after;
    if (isFlip && multi) {
      after = __m139CaretBelowChip(editor, chip, block);
    } else {
      /* 同行后仍可输入：若 chip 后没有可放光标的文本，补一个不可见占位文本节点，光标停在同行 */
      let nextNode = chip.nextSibling;
      if (!nextNode || (nextNode.nodeType === 1 && nextNode.tagName === 'BR') || (nextNode.nodeType === 3 && !nextNode.nodeValue)) {
        const pad = document.createTextNode('\u200B');
        chip.parentNode.insertBefore(pad, chip.nextSibling);
        after = document.createRange();
        after.setStart(pad, 1);
        after.collapse(true);
      } else {
        after = document.createRange();
        after.setStartAfter(chip);
        after.collapse(true);
      }
    }
    try {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(after);
      savedRange = after.cloneRange();
    } catch (e) {}
    notifyEditorChange();
    updateToolbarState();
    if (typeof scheduleNormalizeEditorLines === 'function') scheduleNormalizeEditorLines();
    showToast('已' + (isFlip ? '设为翻面' : '挖空') + '「' + (answer.length > 18 ? answer.slice(0, 18) + '…' : answer) + '」', 'success', 1800);
    window.setTimeout(() => {
      editor.focus({ preventScroll: true });
      try {
        const sel = window.getSelection();
        if (sel && savedRange) { sel.removeAllRanges(); sel.addRange(savedRange); }
      } catch (e) {}
    }, 0);
  };

  /* 1.39 编辑态行结构归一：顶层裸文本 / BR 都变成行块，便于每行显示回车符；不改已保存文本内容 */
  let __m139Normalizing = false;
  let __m139NormRaf = 0;
  let __m139Composing = false;

  function normalizeEditorLines() {
    const editor = $('#editorContent');
    if (!editor || __m139Normalizing || __m139Composing) return;
    const sel = window.getSelection();
    let saved = null;
    if (sel && sel.rangeCount && editor.contains(sel.anchorNode)) {
      try {
        const rg = sel.getRangeAt(0);
        saved = { sc: rg.startContainer, so: rg.startOffset, ec: rg.endContainer, eo: rg.endOffset };
      } catch (e) {}
    }
    const blockRe = /^(P|DIV|LI|UL|OL|TABLE|H1|H2|H3|H4|BLOCKQUOTE|PRE|HR|FIGURE|SECTION)$/;
    __m139Normalizing = true;
    let changed = false;
    try {
      const nodes = Array.from(editor.childNodes);
      if (!nodes.length) return;
      let run = [];
      const flush = () => {
        if (!run.length) return;
        const meaningful = run.some((n) => {
          if (n.nodeType === 3) return String(n.nodeValue || '').replace(/\u00a0/g, ' ').trim() !== '';
          return n.nodeType === 1;
        });
        const onlySpace = run.every((n) => n.nodeType === 3 && !String(n.nodeValue || '').trim());
        if (!meaningful && onlySpace) {
          const next = run[run.length - 1].nextSibling;
          if (next && next.nodeType === 1 && blockRe.test(next.tagName)) {
            run.forEach((n) => n.remove());
            run = [];
            changed = true;
            return;
          }
        }
        const d = document.createElement('div');
        d.className = 'm-ed-line';
        run[0].parentNode.insertBefore(d, run[0]);
        run.forEach((n) => d.appendChild(n));
        if (!d.childNodes.length || (String(d.textContent || '').trim() === '' && !d.querySelector('br,img,[data-cloze],[data-flip]'))) {
          d.innerHTML = '<br>';
        }
        run = [];
        changed = true;
      };
      nodes.forEach((n) => {
        if (!n.parentNode) return;
        if (n.nodeType === 8) { n.remove(); changed = true; return; }
        if (n.nodeType === 1 && blockRe.test(n.tagName)) {
          flush();
          if (/^(DIV|P)$/.test(n.tagName) && (!n.childNodes.length || (String(n.textContent || '').trim() === '' && !n.querySelector('br,img,[data-cloze],[data-flip]')))) {
            if (!n.querySelector('br')) { n.innerHTML = '<br>'; changed = true; }
          }
          return;
        }
        if (n.nodeType === 1 && n.tagName === 'BR') {
          flush();
          const d = document.createElement('div');
          d.className = 'm-ed-line';
          d.innerHTML = '<br>';
          editor.insertBefore(d, n);
          n.remove();
          changed = true;
          return;
        }
        run.push(n);
      });
      flush();
      /* 1.42：涂鸦板抽背处视为多行翻面块，所在行不显示行末回车符；自动在其下方补一行可输入行 */
      const boardChips = Array.from(editor.querySelectorAll('.flip-chip.flip-media[data-flip-kind="board"]'));
      boardChips.forEach((chip) => {
        let line = chip.parentElement;
        while (line && line.parentElement !== editor && line !== editor) line = line.parentElement;
        if (!line || line === editor) return;
        if (!line.classList.contains('m-board-line')) { line.classList.add('m-board-line'); changed = true; }
        const next = line.nextElementSibling;
        if (!next || !/^(DIV|P|LI|H1|H2|H3|H4|BLOCKQUOTE)$/.test(next.tagName)) {
          const fresh = document.createElement('div');
          fresh.className = 'm-ed-line';
          fresh.innerHTML = '<br>';
          editor.insertBefore(fresh, line.nextSibling);
          changed = true;
        } else if (!next.querySelector('br,[data-cloze],[data-flip],img,table') && String(next.textContent || '').trim() === '') {
          next.innerHTML = '<br>';
          changed = true;
        }
      });
      if (saved && changed) {
        try {
          if (editor.contains(saved.sc) && editor.contains(saved.ec)) {
            const r = document.createRange();
            r.setStart(saved.sc, saved.so);
            r.setEnd(saved.ec, saved.eo);
            if (sel) { sel.removeAllRanges(); sel.addRange(r); }
          }
        } catch (e) {}
      }
    } finally {
      __m139Normalizing = false;
    }
  }

  function scheduleNormalizeEditorLines() {
    if (__m139NormRaf) return;
    __m139NormRaf = window.requestAnimationFrame(() => {
      __m139NormRaf = 0;
      normalizeEditorLines();
    });
  }

  const __m139EditorEl = $('#editorContent');
  if (__m139EditorEl) {
    __m139EditorEl.addEventListener('compositionstart', () => { __m139Composing = true; });
    __m139EditorEl.addEventListener('compositionend', () => {
      __m139Composing = false;
      window.setTimeout(scheduleNormalizeEditorLines, 0);
    });
    __m139EditorEl.addEventListener('input', () => { if (!__m139Composing) scheduleNormalizeEditorLines(); });
    __m139EditorEl.addEventListener('keyup', () => { if (!__m139Composing) scheduleNormalizeEditorLines(); });
    __m139EditorEl.addEventListener('focus', () => { window.setTimeout(scheduleNormalizeEditorLines, 0); });
    try {
      new MutationObserver(() => { if (!__m139Composing) scheduleNormalizeEditorLines(); })
        .observe(__m139EditorEl, { childList: true });
    } catch (e) {}
    window.setTimeout(scheduleNormalizeEditorLines, 120);
  }

  /* 1.39 滚动位置记忆：主 tab 切回保留；进入下级（编辑页/设置子页/抽背会话）不记忆 */
  const __m139ScrollMem = Object.create(null);

  function __m139ScrollKey(view) {
    if (view === 'library') {
      if (document.body.classList.contains('m-focus-editor')) return null;
      const fid = (typeof activeFolderId !== 'undefined' && activeFolderId) ? activeFolderId : null;
      return fid ? ('library:' + fid) : 'library';
    }
    if (view === 'review') return reviewSession ? null : 'review';
    if (view === 'stats') return 'stats';
    if (view === 'profile') return 'profile';
    return null;
  }

  /* 1.39 附带修正：未填标题时自动标题不泄露挖空/翻面隐藏答案，并去掉占位零宽字符 */
  function __m139DeriveTitle(unit) {
    if (!unit) return '未命名知识点';
    if (unit.title && unit.title.trim()) return unit.title.trim();
    try {
      const tpl = document.createElement('template');
      tpl.innerHTML = String(unit.html || '');
      tpl.content.querySelectorAll('.cloze-hidden,.flip-hidden').forEach((n) => n.remove());
      const text = (tpl.content.textContent || '').replace(/[\u200B\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
      if (text) return text.slice(0, 26) + (text.length > 26 ? '…' : '');
    } catch (e) {}
    return '未命名知识点';
  }
  deriveTitle = __m139DeriveTitle;

  /* 1.54：窗口滚动记忆并入统一单一 switchView，不再包装 switchView */
  try { window.__m139ScrollMemRef = __m139ScrollMem; window.__m139ScrollKeyRef = __m139ScrollKey; } catch (e) {}

  /* 1.39 状态栏提醒数据：今日还有多少条知识点待复习 */
  function __m139DueCount() {
    try {
      if (typeof getDueUnits === 'function') return getDueUnits().length;
    } catch (e) {}
    return 0;
  }
  function __m139NotifyDue() {
    const due = __m139DueCount();
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiNotify) {
        window.webkit.messageHandlers.yibeiNotify.postMessage({ due: due, total: (state && state.units ? state.units.length : 0) });
      }
    } catch (e) {}
    return due;
  }

  window.__yb139 = {
    dueCount: __m139DueCount,
    notifyDue: __m139NotifyDue,
    scrollMem: __m139ScrollMem,
    normalizeEditorLines: normalizeEditorLines,
    scheduleNormalizeEditorLines: scheduleNormalizeEditorLines
  };
  window.__yb140 = Object.assign({}, window.__yb139);
`;


const HOOK_141 = String.raw`
  /* ========== 1.41 移动端外壳钩子（仍在本 IIFE 闭包内） ========== */
  const __m141BaseMark = markSelectionAsChip;
  const __m141OrigOpenCloze = openClozePopover;

  function __m141SetSavedRange(range) {
    if (range && range.cloneRange) savedRange = range.cloneRange();
  }

  function __m141EditChip(chip) {
    if (!chip) return;
    if (currentView !== 'library') return;
    try { __m141OrigOpenCloze(chip); } catch (e) {}
  }

  /* 1.41 删除归纳夹：确认后删除，归纳夹本身进回收站；子夹上移父级、直属知识点回未归类 */
  async function __m141DeleteFolder(folderId) {
    const folder = getFolder(folderId);
    if (!folder) return false;
    const kids = folderChildren(folderId);
    const directUnits = state.units.filter((u) => u.folderId === folderId);
    const confirmText = '归纳夹「' + folder.name + '」会被删除。'
      + (kids.length ? '它的 ' + kids.length + ' 个子归纳夹会移到上一层；' : '')
      + (directUnits.length ? '里面的 ' + directUnits.length + ' 条知识点会回到“未归类”，不会丢；' : '')
      + '被删除的归纳夹会先放进回收站，可从回收站恢复。';
    const ok = await confirmDialog({
      title: '删除归纳夹？',
      message: confirmText,
      confirmText: '移入回收站',
      danger: true
    });
    if (!ok) return false;
    const oldParent = folder.parentId || null;
    kids.forEach((child) => { child.parentId = oldParent; });
    directUnits.forEach((u) => { u.folderId = null; });
    state.folders = state.folders.filter((f) => f.id !== folderId);
    normalizeOrder(state.folders);
    const entry = JSON.parse(JSON.stringify(folder));
    entry.kind = 'folder';
    entry.trashedAt = new Date().toISOString();
    entry.trashContext = { parentId: oldParent, order: folder.order || 0 };
    state.trash = [entry, ...(state.trash || [])].slice(0, MAX_TRASH);
    if (activeFolderId === folderId) activeFolderId = oldParent;
    if (activeFolderId && !getFolder(activeFolderId)) activeFolderId = null;
    saveState();
    updateHeader();
    renderSidebar();
    renderEditor();
    showToast('归纳夹已移入回收站，可随时恢复', 'success', 2400);
    return true;
  }
  deleteFolder = __m141DeleteFolder;

  /* 1.41 回收站支持归纳夹条目 */
  const __m141OrigRestoreTrashEntry = restoreTrashEntry;
  restoreTrashEntry = function (id) {
    const trash = state.trash || [];
    const idx = trash.findIndex((item) => item.id === id);
    if (idx < 0) return;
    const entry = trash[idx];
    if (entry.kind !== 'folder') return __m141OrigRestoreTrashEntry(id);
    const folder = JSON.parse(JSON.stringify(entry));
    delete folder.kind;
    delete folder.trashedAt;
    delete folder.trashContext;
    if (!folder.name) folder.name = '未命名归纳夹';
    let parentId = entry.trashContext && entry.trashContext.parentId ? entry.trashContext.parentId : null;
    if (parentId && !getFolder(parentId)) parentId = null;
    folder.parentId = parentId;
    if (getFolder(folder.id)) folder.id = genId('f');
    state.folders.push(folder);
    normalizeOrder(state.folders);
    state.trash.splice(idx, 1);
    saveState();
    updateHeader();
    renderSidebar();
    renderEditor();
    if (!state.trash.length) closeTrashModal(); else renderTrashModal();
    showToast('已恢复归纳夹「' + folder.name + '」', 'success', 2200);
  };

  const __m141OrigPurgeTrashEntry = purgeTrashEntry;
  purgeTrashEntry = async function (id) {
    const entry = (state.trash || []).find((item) => item.id === id);
    if (!entry) return;
    if (entry.kind !== 'folder') return __m141OrigPurgeTrashEntry(id);
    const ok = await confirmDialog({
      title: '彻底删除这个归纳夹？',
      message: '彻底删除后无法恢复，归纳夹条目会永久消失。里面的知识点已回到“未归类/上层归纳夹”，不会一起丢失。',
      confirmText: '彻底删除',
      danger: true,
      extra: '「' + escapeHtml(entry.name || '未命名归纳夹') + '」将永久移出本机数据。'
    });
    if (!ok) return;
    state.trash = (state.trash || []).filter((item) => item.id !== id);
    saveState();
    renderTrashModal();
    renderSidebar();
    showToast('已彻底删除归纳夹', 'info', 1800);
  };

  clearTrash = async function () {
    const trash = state.trash || [];
    if (!trash.length) return;
    const folderCount = trash.filter((item) => item.kind === 'folder').length;
    const unitCount = trash.length - folderCount;
    const ok = await confirmDialog({
      title: '清空回收站？',
      message: '回收站中的归纳夹和知识点会被永久删除，无法再恢复。',
      confirmText: '清空回收站',
      danger: true,
      extra: '当前有 <strong>' + trash.length + '</strong> 条（' + folderCount + ' 个归纳夹、' + unitCount + ' 条知识点）。'
    });
    if (!ok) return;
    state.trash = [];
    saveState();
    renderTrashModal();
    renderSidebar();
    showToast('回收站已清空', 'info', 1800);
  };

  renderTrashModal = function () {
    const root = $('#trashModalRoot');
    if (!root) return;
    const list = $('#trashList');
    const foot = $('#trashFoot');
    if (!list || !foot) return;
    const trash = state.trash || [];
    if (!trash.length) {
      list.innerHTML = '<div class="trash-empty">'
        + '<svg class="icon"><use href="#i-check"></use></svg>'
        + '<p>回收站是空的。</p>'
        + '<small>在列表里删除知识点、长按归纳夹删除，内容会先来到这里。</small>'
        + '</div>';
      foot.innerHTML = '<span>删掉的内容不会立刻消失，先在这里留一步后悔药。</span>';
      return;
    }
    list.innerHTML = trash.map((item) => {
      const isFolder = item.kind === 'folder';
      const trashedKey = toKey(new Date(item.trashedAt));
      const title = isFolder ? (item.name || '未命名归纳夹') : deriveTitle(item);
      const summary = isFolder ? '' : unitItemSummary(item);
      return '<div class="trash-item">'
        + '<span class="trash-item-copy">'
        + '<strong>' + escapeHtml(title) + '</strong>'
        + '<span>' + (isFolder ? '<em class="m-trash-kind">归纳夹</em>' : '') + (summary ? escapeHtml(summary) + ' · ' : '') + escapeHtml(dateLabel(trashedKey, true)) + ' ' + escapeHtml(timeLabel(item.trashedAt)) + '</span>'
        + '</span>'
        + '<span class="trash-item-actions">'
        + '<button class="trash-restore" type="button" data-trash-restore="' + escapeAttr(item.id) + '"><svg class="icon icon-xs"><use href="#i-undo"></use></svg>恢复</button>'
        + '<button class="trash-purge" type="button" data-trash-purge="' + escapeAttr(item.id) + '" aria-label="彻底删除" title="彻底删除"><svg class="icon"><use href="#i-trash"></use></svg></button>'
        + '</span>'
        + '</div>';
    }).join('');
    foot.innerHTML = '<span>保留最近 ' + Math.min(trash.length, MAX_TRASH) + ' 条 · 恢复后回到原位置</span>'
      + '<button class="btn btn-danger-soft btn-sm" type="button" data-trash-clear><svg class="icon icon-sm"><use href="#i-trash"></use></svg>清空回收站</button>';
  };

  window.__yb141 = {
    baseMark: function (kind) { try { __m141BaseMark(kind); } catch (e) {} },
    setSavedRange: __m141SetSavedRange,
    editChip: __m141EditChip,
    deleteFolder: __m141DeleteFolder
  };
`;



const HOOK_142 = String.raw`
  /* ========== 1.42 移动端外壳钩子（仍在本 IIFE 闭包内） ========== */
  function __m142RefreshView(view) {
    if (!view) return;
    try {
      if (view === 'library') {
        commitCurrentUnit({ silent: true });
        updateHeader();
        renderSidebar();
        renderEditor();
      } else if (view === 'review') {
        renderReviewView();
      } else if (view === 'stats') {
        renderStats();
      } else if (view === 'settings') {
        renderSettings();
      } else if (view === 'profile') {
        renderProfile();
      }
    } catch (e) {}
  }

  window.__yb142 = {
    navigateFolder: function (folderId) { navigateFolder(folderId); },
    selectUnit: function (id) { selectUnit(id); },
    createUnit: function () { createUnit(); },
    switchView: function (view, options) { return switchView(view, options); },
    refreshView: __m142RefreshView,
    currentView: function () { return currentView; },
    activeFolderId: function () { return activeFolderId; },
    activeUnitId: function () { return activeUnitId; },
    folderDepth: function (id) {
      let d = 0; let f = id ? getFolder(id) : null;
      while (f) { d++; f = f.parentId ? getFolder(f.parentId) : null; }
      return d;
    },
    commitCurrentUnit: function () { try { commitCurrentUnit({ silent: true }); } catch (e) {} },
    purgeDraft: function (keepId) { try { if (typeof purgeDraftUnits === 'function') purgeDraftUnits(keepId || null); } catch (e) {} },
    renderSidebar: function () { try { renderSidebar(); } catch (e) {} },
    renderEditor: function () { try { renderEditor(); } catch (e) {} },
    updateHeader: function () { try { updateHeader(); } catch (e) {} },
    syncNavPill: function (animate) { try { if (typeof syncNavPill === 'function') syncNavPill(animate === true); } catch (e) {} },
    getFolder: function (id) { return getFolder(id); }
  };

  /* 1.42：抽背首页 → 答题卡 也走「旧页左移、新页从右缘左移入场」的平移转场 */
  const __m142OrigStartReviewSession = startReviewSession;
  startReviewSession = function (options) {
    let ctx = null;
    try { if (typeof window.__m142BeforeReviewPush === 'function') ctx = window.__m142BeforeReviewPush(); } catch (e) {}
    const ret = __m142OrigStartReviewSession.apply(this, arguments);
    try { if (typeof window.__m142AfterReviewPush === 'function') window.__m142AfterReviewPush(ctx); } catch (e) {}
    return ret;
  };

  /* 1.42：涂鸦板 chip 插入后立即归一行：当前行隐藏回车符，并在下一行生成新的可输入行 */
  const __m142OrigEnsureBoardChip = ensureBoardChip;
  ensureBoardChip = function () {
    const r = __m142OrigEnsureBoardChip.apply(this, arguments);
    try {
      if (typeof scheduleNormalizeEditorLines === 'function') scheduleNormalizeEditorLines();
      else if (window.__yb140 && typeof window.__yb140.scheduleNormalizeEditorLines === 'function') window.__yb140.scheduleNormalizeEditorLines();
    } catch (e) {}
    return r;
  };
`;

function patchMobile(html) {
  // 1) 视口：禁止手势/双击放大
  html = replaceOnce(html,
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover">',
    'viewport');

  // 2) 搜索框文案
  html = replaceOnce(html,
    '<input class="search-input" id="searchInput" type="search" autocomplete="off" placeholder="搜索知识点标题…" aria-label="搜索知识点标题">',
    '<input class="search-input" id="searchInput" type="search" autocomplete="off" placeholder="搜索全部知识点 / 归纳夹…" aria-label="搜索全部知识点标题或归纳夹名称">',
    'searchInput');

  // 3) 搜索范围：全部知识点标题 + 全部归纳夹
  html = replaceOnce(html,
`  function visibleFolderIds() {
    if (($('#searchInput')?.value || '').trim()) return [];
    return folderChildren(activeFolderId).map((f) => f.id);
  }`,
`  function visibleFolderIds() {
    const q = ($('#searchInput')?.value || '').trim().toLowerCase();
    if (q) return state.folders.filter((f) => String(f.name || '').toLowerCase().includes(q)).map((f) => f.id);
    return folderChildren(activeFolderId).map((f) => f.id);
  }`,
    'visibleFolderIds');

  html = replaceOnce(html,
`    let visible = unitsForActiveFolder();
    if (query) {
      visible = visible.filter((unit) => deriveTitle(unit).toLowerCase().includes(query));
    }
    const childFolders = query ? [] : folderChildren(activeFolderId);`,
`    let visible = unitsForActiveFolder();
    let childFolders = folderChildren(activeFolderId);
    if (query) {
      visible = units.filter((unit) => deriveTitle(unit).toLowerCase().includes(query));
      childFolders = state.folders.filter((folder) => String(folder.name || '').toLowerCase().includes(query));
    }`,
    'renderSidebar-search');

  html = replaceOnce(html,
`  function visibleUnitIds() {
    const query = ($('#searchInput')?.value || '').trim().toLowerCase();
    return unitsForActiveFolder()
      .filter((unit) => !query || deriveTitle(unit).toLowerCase().includes(query))
      .map((unit) => unit.id);
  }`,
`  function visibleUnitIds() {
    const query = ($('#searchInput')?.value || '').trim().toLowerCase();
    if (query) return sortedUnits().filter((unit) => deriveTitle(unit).toLowerCase().includes(query)).map((unit) => unit.id);
    return unitsForActiveFolder().map((unit) => unit.id);
  }`,
    'visibleUnitIds');

  // 4) 归纳夹行右侧「打开 →」删除：1.41 改为长按删除，不再渲染行内删除按钮
  html = replaceOnce(html,
    '          <span class="folder-row-arrow"><span>打开</span><svg class="icon"><use href="#i-arrow-right"></use></svg></span>',
    '',
    'folder-row-arrow-removed');

  // 4.1) 1.41 子归纳夹包裹为方块栅格；知识点列表仍在其后单独排版
  html = replaceOnce(html,
    '      parts.push(folderHtml);',
    "      parts.push('<div class=\"m-folder-grid\">' + folderHtml + '</div>');",
    'folder-grid-wrap');

  // 5) 搜索结果里知识点行显示所属归纳夹路径
  html = replaceOnce(html,
    '            <span class="unit-sub"><span>${escapeHtml(unitItemSummary(unit))}</span><span>·</span><span>${escapeHtml(scheduleText(unit))}</span></span>',
    '            <span class="unit-sub">${query \u0026\u0026 folder ? `<span class="m-search-path"><svg class="icon"><use href="#i-folder"></use></svg>${escapeHtml(folderPath(unit.folderId).map((p) => p.name).join(\' / \'))}</span><span>·</span>` : \'\'}<span>${escapeHtml(unitItemSummary(unit))}</span><span>·</span><span>${escapeHtml(scheduleText(unit))}</span></span>',
    'unit-sub-path');

  html = replaceOnce(html,
    "      if (!activeFolderId) parts.push('<div class=\"list-section-label list-section-muted\">未归类知识点 · 可在编辑区归入归纳夹</div>');",
    "      if (query) parts.push('<div class=\"list-section-label list-section-muted\">全库匹配的知识点 · 不限当前归纳夹</div>');\n      else if (!activeFolderId) parts.push('<div class=\"list-section-label list-section-muted\">未归类知识点 · 可在编辑区归入归纳夹</div>');",
    'search-unit-label');

  html = replaceOnce(html,
    "query ? '没有找到匹配的知识点。<br>换一个关键词试试。'",
    "query ? '没有找到匹配的知识点或归纳夹。<br>换一个关键词试试。'",
    'search-empty-text');

  // 6) 点搜索结果里的归纳夹 / 面包屑：先清空搜索框再下钻
  html = replaceOnce(html,
`        if (multiSelect) {
          toggleSelectFolder(folderId);
        } else {
          commitCurrentUnit({ silent: true });
          activeFolderId = folderId;`,
`        if (multiSelect) {
          toggleSelectFolder(folderId);
        } else {
          const si = $('#searchInput'); if (si && si.value) si.value = '';
          commitCurrentUnit({ silent: true });
          activeFolderId = folderId;`,
    'folder-click-clear-search');

  html = replaceOnce(html,
`          if (multiSelect) toggleSelectFolder(folderId);
          else {
            commitCurrentUnit({ silent: true });
            activeFolderId = folderId;`,
`          if (multiSelect) toggleSelectFolder(folderId);
          else {
            const si = $('#searchInput'); if (si && si.value) si.value = '';
            commitCurrentUnit({ silent: true });
            activeFolderId = folderId;`,
    'folder-keydown-clear-search');

  html = replaceOnce(html,
`  function navigateFolder(nextFolderId) {
    const normalized = nextFolderId || null;
    if (normalized && !getFolder(normalized)) return;
    commitCurrentUnit({ silent: true });`,
`  function navigateFolder(nextFolderId) {
    const normalized = nextFolderId || null;
    if (normalized && !getFolder(normalized)) return;
    const si = $('#searchInput'); if (si && si.value) si.value = '';
    commitCurrentUnit({ silent: true });
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);`,
    'navigateFolder');

  // 7) 空知识点草稿：createUnit 打 draft 标记；commit 有内容后摘掉标记；离开时清理空草稿
  //    编辑页自带的垃圾桶删除空草稿时：不弹确认、不进回收站，直接清除
  html = replaceOnce(html,
`  async function deleteActiveUnit() {
    const unit = getUnit(activeUnitId);
    if (!unit) return;
    const ok = await confirmDialog({`,
`  async function deleteActiveUnit() {
    const unit = getUnit(activeUnitId);
    if (!unit) return;
    if (unit.draft && typeof draftUnitIsEmpty === 'function' && draftUnitIsEmpty(unit)) {
      if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);
      return;
    }
    const ok = await confirmDialog({`,
    'deleteActiveUnit-draft');

  html = replaceOnce(html,
`      lastResult: null,
      blankStats: {}
    };
    state.units.push(unit);`,
`      lastResult: null,
      blankStats: {},
      draft: true
    };
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);
    state.units.push(unit);`,
    'createUnit-draft');

  html = replaceOnce(html,
`    unit.title = title;
    unit.html = html;
    unit.blankStats = stats;`,
`    unit.title = title;
    unit.html = html;
    unit.blankStats = stats;
    if (unit.draft) {
      const plainDraft = String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').trim();
      if (title || plainDraft || /<img|<table|<canvas|<svg|data-cloze|data-flip|data-image|board/i.test(String(html || ''))) delete unit.draft;
    }`,
    'commitCurrentUnit-draft');

  html = replaceOnce(html,
`  function selectUnit(id) {
    disarmQuickDelete();
    if (id === activeUnitId) return;
    if (id !== null) commitCurrentUnit({ silent: true });
    if (id !== null && !getUnit(id)) return;`,
`  function selectUnit(id) {
    disarmQuickDelete();
    if (id === activeUnitId) return;
    if (id !== null) commitCurrentUnit({ silent: true });
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(id);
    if (id !== null && !getUnit(id)) return;`,
    'selectUnit-purge');

  html = replaceOnce(html,
`      commitCurrentUnit({ silent: true });
    }
    currentView = view;`,
`      commitCurrentUnit({ silent: true });
    }
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);
    currentView = view;`,
    'switchView-purge');

  html = replaceOnce(html,
`    state = loadState();
    activeUnitId = sortedUnits()[0]?.id || null;`,
`    state = loadState();
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null, { skipRender: true });
    activeUnitId = sortedUnits()[0]?.id || null;`,
    'boot-purge');

  html = replaceOnce(html,
`      blankStats: cleanStats(unit.blankStats)
    };
  }

  function normalizeTrashEntry`,
`      blankStats: cleanStats(unit.blankStats),
      ...(unit.draft === true ? { draft: true } : {})
    };
  }

  function normalizeTrashEntry`,
    'normalizeUnit-draft');

  html = replaceOnce(html,
`      entries.push(entry);
    });`,
`      if (!(unit.draft && typeof draftUnitIsEmpty === 'function' && draftUnitIsEmpty(unit))) entries.push(entry);
    });`,
    'trashUnitsNow-skip-draft');

  // 8) 归纳夹删除按钮的点击委托（必须排在 app 的 [data-folder-row] 判断之前）
  html = replaceOnce(html,
`    $('#unitList').addEventListener('click', (event) => {
      const folderRow = event.target.closest('[data-folder-row]');`,
`    $('#unitList').addEventListener('click', (event) => {
      const folderDelBtn = event.target.closest('[data-folder-del]');
      if (folderDelBtn) {
        event.preventDefault();
        event.stopPropagation();
        armOrDeleteFolder(folderDelBtn.dataset.folderDel, folderDelBtn);
        return;
      }
      const folderRow = event.target.closest('[data-folder-row]');`,
    'unitList-folder-del');

  // 9) 游客不能订阅会员：未登录时 currentMembership 恒为免费版，入口与激活都拦下
  html = replaceOnce(html,
`  function currentMembership() {
    const saved = readMembershipStore()[membershipOwnerKey()] || {};`,
`  function currentMembership() {
    if (!currentLocalUser()) return { tier: 'free', billing: 'monthly', activatedAt: null };
    const saved = readMembershipStore()[membershipOwnerKey()] || {};`,
    'currentMembership-guest');

  html = replaceOnce(html,
`  function openMembershipModal() {
    const root = $('#membershipModalRoot');
    if (!root) return;`,
`  function openMembershipModal() {
    if (!currentLocalUser()) {
      showToast('请先登录 / 注册，登录后才能选择订阅会员', 'info', 3000);
      openAuthModal('login');
      return;
    }
    const root = $('#membershipModalRoot');
    if (!root) return;`,
    'openMembershipModal-guest');

  html = replaceOnce(html,
`  function activateMembership() {
    const plan = getMembershipPlan(membershipSelectedTier);`,
`  function activateMembership() {
    if (!currentLocalUser()) {
      closeMembershipModal();
      showToast('请先登录 / 注册，登录后才能选择订阅会员', 'info', 3000);
      openAuthModal('login');
      return;
    }
    const plan = getMembershipPlan(membershipSelectedTier);`,
    'activateMembership-guest');

  // 9.0) 1.42：移动端新建知识点后不抢在转场动画中聚焦标题（由 mobile.js 在转场结束后再聚焦）
  html = replaceOnce(html,
    "    window.setTimeout(() => $('#titleInput')?.focus(), 80);",
    "    if (!window.matchMedia('(max-width: 820px)').matches) window.setTimeout(() => $('#titleInput')?.focus(), 80);",
    'createUnit-mobile-focus');

  // 9.1) 1.42：移动端键盘弹出会触发 resize/scroll，不得因此关闭抽背处编辑弹窗（否则键盘瞬间收起）
  html = replaceOnce(html,
`    window.addEventListener('resize', () => {
      closeColorPopover();
      closeClozePopover();
    });
    window.addEventListener('scroll', () => {
      closeColorPopover();
      closeClozePopover();
    }, { passive: true });`,
`    window.addEventListener('resize', () => {
      closeColorPopover();
      if (!window.matchMedia('(max-width: 820px)').matches) closeClozePopover();
    });
    window.addEventListener('scroll', () => {
      closeColorPopover();
      if (!window.matchMedia('(max-width: 820px)').matches) closeClozePopover();
    }, { passive: true });`,
    'mobile-popover-keep');

  // 9.2) 1.42：单击当前主 tab 不刷新（由移动端双击逻辑接管刷新）
  html = replaceOnce(html,
`    if (view === currentView && !options.force) {
      if (view === 'review') renderReviewView();
      if (view === 'stats') renderStats();
      if (view === 'settings') renderSettings();
      if (view === 'profile') renderProfile();
      return;
    }`,
`    if (view === currentView && !options.force) {
      /* 1.42：同视图单击不刷新；移动端快速双击才刷新当前视图 */
      return;
    }`,
    'same-view-no-single-refresh');

  // 10) 注入 1.37 / 1.38 / 1.39 / 1.40 钩子（在 boot() 之前，仍在同一个 IIFE 内，能直接访问闭包里的 state / 函数）
  html = replaceOnce(html,
    '\n  boot();\n})();\n</script>',
    '\n' + HOOK_137 + '\n' + HOOK_138 + '\n' + HOOK_139 + '\n' + HOOK_141 + '\n' + HOOK_142 + '\n  boot();\n})();\n</script>',
    'hook-137-138');

  // 11) 1.38 翻面支持跨行选区：仅取消 isFlip 的多行拦截，选区含已有挖空/翻面仍在前面拒绝
  html = replaceOnce(html,
    '    if (selectionLooksMultiline(range, fragment)) {',
    '    if (!isFlip && selectionLooksMultiline(range, fragment)) {',
    'flip-multiline-guard');

  html = replaceOnce(html,
`    const selected = range.toString();
    const answer = selected.trim();`,
`    const selected = isFlip && typeof selectionTextForFlip === 'function'
      ? selectionTextForFlip(range, fragment)
      : range.toString();
    const answer = selected.replace(/\\r/g, '').replace(/[ \\t]+\\n/g, '\\n').replace(/\\n{3,}/g, '\\n\\n').trim();`,
    'flip-multiline-text');

  // 跨行翻面后，清掉被删空的相邻段落，避免多出空行
  html = replaceOnce(html,
`      range.insertNode(chip);
    } catch (e) {`,
`      range.insertNode(chip);
      if (isFlip) {
        try {
          [chip.previousElementSibling, chip.nextElementSibling].forEach((el) => {
            if (el && /^(P|DIV|LI)$/.test(el.tagName) && !el.textContent.trim() && !el.querySelector('[data-cloze],[data-flip],img,table,br')) el.remove();
          });
        } catch (e) {}
      }
    } catch (e) {`,
    'flip-multiline-cleanup');

  // 11.5) 1.45：sanitizeHtml 保留抽背处富文本答案属性（renderChipInner 会再次严格白名单清洗）
  html = replaceOnce(html,
    "if (tag === 'span' && (name === 'data-cloze' || name === 'data-flip' || name === 'data-flip-kind' || name === 'data-id' || name === 'data-answer' || name === 'data-board-id' || name === 'data-image-src')) {",
    "if (tag === 'span' && (name === 'data-cloze' || name === 'data-flip' || name === 'data-flip-kind' || name === 'data-id' || name === 'data-answer' || name === 'data-answer-html' || name === 'data-board-id' || name === 'data-image-src')) {",
    'answer-html-attr');

  // 12) 1.44 行为改造钩子（读取 src/hook144.js，在主 IIFE 的 boot() 之前注入）
  //     冷启动开机图「夜航」以 JPEG data URI 内嵌进单文件 index.html，避免新增外链与 iOS 壳缺文件
  const hook144Path = path.join(ROOT, 'src', 'hook144.js');
  if (fs.existsSync(hook144Path)) {
    const splashPath = path.join(ROOT, 'src', 'splash-night.b64.txt');
    must(fs.existsSync(splashPath), '找不到开机图 src/splash-night.b64.txt');
    const splashB64 = fs.readFileSync(splashPath, 'utf8').replace(/\s+/g, '');
    must(/^\/9j\//.test(splashB64) && splashB64.length > 100000, '开机图 base64 内容异常');
    const splashDataUri = 'data:image/jpeg;base64,' + splashB64;
    let hook144 = fs.readFileSync(hook144Path, 'utf8');
    must(hook144.includes('__YB_SPLASH_SRC__'), 'hook144.js 缺少开机图占位符 __YB_SPLASH_SRC__');
    hook144 = hook144.replace('__YB_SPLASH_SRC__', splashDataUri);
    html = replaceOnce(html,
      '\n  boot();\n})();\n</script>',
      '\n' + hook144 + '\n  boot();\n})();\n</script>',
      'hook-144');
  }
  // 13) 1.45 行为改造钩子（插在 hook144 之后、boot() 之前，同一 IIFE 内）
  const hook145Path = path.join(ROOT, 'src', 'hook145.js');
  if (fs.existsSync(hook145Path)) {
    let hook145 = fs.readFileSync(hook145Path, 'utf8');
    html = replaceOnce(html,
      '\n  boot();\n})();\n</script>',
      '\n' + hook145 + '\n  boot();\n})();\n</script>',
      'hook-145');
  }
  // 14) 1.47 行为钩子（主题体系 / 记忆分排期 / 设置文案 / 导航图标），插在 hook145 之后、boot() 之前
  const hook147Path = path.join(ROOT, 'src', 'hook147.js');
  if (fs.existsSync(hook147Path)) {
    const hook147 = fs.readFileSync(hook147Path, 'utf8');
    html = replaceOnce(html,
      '\n  boot();\n})();\n</script>',
      '\n' + hook147 + '\n  boot();\n})();\n</script>',
      'hook-147');
  }

  // 14b) 1.48 行为钩子（三主题日夜 / 新评分与 FSRS / 备忘录），在 hook147 之后、boot() 之前
  const hook148Path = path.join(ROOT, 'src', 'hook148.js');
  must(fs.existsSync(hook148Path), '找不到 src/hook148.js');
  const hook148 = fs.readFileSync(hook148Path, 'utf8');
  html = replaceOnce(html,
    '\n  boot();\n})();\n</script>',
    '\n' + hook148 + '\n  boot();\n})();\n</script>',
    'hook-148');

  // 14c) 1.49 行为钩子（工具栏/缩进/图片/编号/提醒/统计/全局日夜），在 hook148 之后、boot() 之前
  const hook149Path = path.join(ROOT, 'src', 'hook149.js');
  if (fs.existsSync(hook149Path)) {
    const hook149 = fs.readFileSync(hook149Path, 'utf8');
    html = replaceOnce(html,
      '\n  boot();\n})();\n</script>',
      '\n' + hook149 + '\n  boot();\n})();\n</script>',
      'hook-149');
  }

  // 14d) 1.50 行为钩子（三级上下级/回车同级/标题卡文案/日夜变形 Orb），在 hook149 之后、boot() 之前
  const hook150Path = path.join(ROOT, 'src', 'hook150.js');
  if (fs.existsSync(hook150Path)) {
    const hook150 = fs.readFileSync(hook150Path, 'utf8');
    html = replaceOnce(html,
      '\n  boot();\n})();\n</script>',
      '\n' + hook150 + '\n  boot();\n})();\n</script>',
      'hook-150');
  }

  // 14e) 1.51 行为钩子（徽章/缩进退格/图片放大/未设题角标/备忘录悬浮/字体色A/灵动岛设置等），在 hook150 之后、boot() 之前
  const hook151Path = path.join(ROOT, 'src', 'hook151.js');
  if (fs.existsSync(hook151Path)) {
    const hook151 = fs.readFileSync(hook151Path, 'utf8');
    html = replaceOnce(html,
      '\n  boot();\n})();\n</script>',
      '\n' + hook151 + '\n  boot();\n})();\n</script>',
      'hook-151');
  }

  // 14f) 1.53 行为钩子 + 1.54 总装钩子（最后一个 hook154 内含唯一 switchView 包装与异步 boot 启动门）
  const hook152Path = path.join(ROOT, 'src', 'hook152.js');
  if (fs.existsSync(hook152Path)) {
    const hook152 = fs.readFileSync(hook152Path, 'utf8');
    html = replaceOnce(html,
      '\n  boot();\n})();\n</script>',
      '\n' + hook152 + '\n  boot();\n})();\n</script>',
      'hook-152');
  }

  // 14g) 1.54 总装行为钩子（普通/快速抽背、上一题、强制图标、图片悬浮组、备忘录选取、单一 switchView）
  const hook154Path = path.join(ROOT, 'src', 'hook154.js');
  must(fs.existsSync(hook154Path), '找不到 src/hook154.js');
  const hook154 = fs.readFileSync(hook154Path, 'utf8');
  const bootGate154 = [
    '',
    '  /* 1.54 异步存储就绪后再 boot()，避免先渲染空壳再重绘 */',
    '  var __boot154Done = false;',
    '  var __runBoot154 = function () {',
    '    if (__boot154Done) return;',
    '    __boot154Done = true;',
    '    try { APP_VER = "1.55"; if (typeof bumpVersionText === "function") bumpVersionText(); } catch (e) {}',
    '    boot();',
    '    window.__ybCurrentStateRef154 = state;',
    '    window.__ybBootDone154 = true;',
    '    try { if (typeof bumpVersionText === "function") bumpVersionText(); } catch (e) {}',
    '    try { window.__ybAfterBoot154 && window.__ybAfterBoot154(); } catch (e) { console.error(e); }',
    '  };',
    '  if (window.__ybStorage154 && typeof window.__ybStorage154.bootstrap === "function") {',
    '    window.__ybStorage154.bootstrap().then(__runBoot154, function (err) {',
    '      console.error("[医背] 新存储初始化异常，回退兼容启动", err);',
    '      window.__ybMemoReady154 = true;',
    '      __runBoot154();',
    '    });',
    '  } else { __runBoot154(); }',
    '})();',
    '</script>'
  ].join('\n');
  const hook155Path = path.join(ROOT, 'src', 'hook155.js');
  must(fs.existsSync(hook155Path), '找不到 src/hook155.js');
  const hook155 = fs.readFileSync(hook155Path, 'utf8');
  html = replaceOnce(html,
    '\n  boot();\n})();\n</script>',
    '\n' + hook154 + '\n' + hook155 + '\n' + bootGate154,
    'hook-154-and-boot-gate');

  // 15) 1.47 记忆分排期：替换 finalizeCurrentUnit 旧公式，并把记忆分写入 sched / lastResult / history / 结果卡
  html = replaceOnce(html,
`    const X = unit.reviewCount || 0;
    let interval = 1;
    if (errors === 0) interval = X + 3;
    else if (errors === 1) interval = X + 1;
    else interval = 1;
    const today = todayKey();`,
`    const X = unit.reviewCount || 0;
    const __sched = __m147ScheduleAfterReview(unit, counts, errors);
    let interval = __sched.interval;
    const __score = __sched.score;
    const today = todayKey();`,
    'finalize-sched-147');

  html = replaceOnce(html,
`    unit.lastResult = {
      date: today,
      errors,
      interval,
      nextReview,
      blanks: totalBlanks,`,
`    unit.lastResult = {
      date: today,
      errors,
      interval,
      nextReview,
      score: __score,
      blanks: totalBlanks,`,
    'finalize-lastResult-score');

  html = replaceOnce(html,
`      interval,
      nextReview,
      durationSec,
      hints: current.hintCount
    };
    state.history.unshift(record);`,
`      interval,
      nextReview,
      score: __score,
      durationSec,
      hints: current.hintCount
    };
    state.history.unshift(record);`,
    'finalize-history-score');

  html = replaceOnce(html,
`      interval,
      nextReview,
      hints: current.hintUsed.size,
      durationSec
    });`,
`      interval,
      nextReview,
      score: __score,
      hints: current.hintUsed.size,
      durationSec
    });`,
    'finalize-completed-score');

  html = replaceOnce(html,
`              <p>本知识点已记录 · \${errors === 0 ? '本次没有错误' : escapeHtml(breakdown.join(' · '))} · \${hintText}</p>`,
`              <p>本知识点已记录 · \${errors === 0 ? '本次没有错误' : escapeHtml(breakdown.join(' · '))} · \${hintText}</p>
              <div class="m147-result-score"><span class="m147-score-num">\${__score}</span><span class="m147-score-meta">记忆分 · \${__sched.band}</span><span class="m147-score-next">\${interval} 天后复习</span></div>`,
    'finalize-result-score-ui');

  // 16) 1.47 数据兼容：normalizeUnit / normalizeHistory 保留 sched 与 score
  html = replaceOnce(html,
`        blanks: clamp(parseInt(unit.lastResult.blanks, 10) || 0, 0, 5000),
        flips: clamp(parseInt(unit.lastResult.flips, 10) || 0, 0, 5000)
      } : null,`,
`        score: clamp(parseInt(unit.lastResult.score, 10) || 0, 0, 100),
        blanks: clamp(parseInt(unit.lastResult.blanks, 10) || 0, 0, 5000),
        flips: clamp(parseInt(unit.lastResult.flips, 10) || 0, 0, 5000)
      } : null,`,
    'normalizeUnit-lastResult-score');

  html = replaceOnce(html,
`      blankStats: cleanStats(unit.blankStats),
      ...(unit.draft === true ? { draft: true } : {})
    };
  }

  function normalizeTrashEntry`,
`      blankStats: cleanStats(unit.blankStats),
      sched: normalizeSched(unit.sched, unit),
      ...(unit.draft === true ? { draft: true } : {})
    };
  }

  function normalizeTrashEntry`,
    'normalizeUnit-sched');

  html = replaceOnce(html,
`      durationSec: clamp(parseInt(raw.durationSec, 10) || 0, 0, 86400),
      hints: clamp(parseInt(raw.hints, 10) || 0, 0, 5000)
    };
  }`,
`      durationSec: clamp(parseInt(raw.durationSec, 10) || 0, 0, 86400),
      hints: clamp(parseInt(raw.hints, 10) || 0, 0, 5000),
      score: clamp(parseInt(raw.score, 10) || 0, 0, 100)
    };
  }`,
    'normalizeHistory-score');

  /* ==================== 1.54 基础层定点补丁 ==================== */
  // (1) 存储写入：同步 localStorage 全量 stringify -> 异步增量 IndexedDB/原生文件桥
  html = replaceOnce(html,
`  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.warn('[医背] 保存失败', err);
      setSaveStatus('error', '保存失败');
      showToast('本地存储空间不足或被浏览器限制，建议导出备份。', 'error', 5000);
      return false;
    }
  }`,
`  function saveState() {
    window.__ybCurrentStateRef154 = state;
    if (window.__ybStorage154 && window.__ybStorageMode154 !== 'localStorage-fallback') {
      window.__ybStorage154.save(state);
      return true;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.warn('[医背] 保存失败', err);
      setSaveStatus('error', '保存失败');
      showToast('本地存储空间不足或被浏览器限制，建议导出备份。', 'error', 5000);
      return false;
    }
  }`,
  '154-saveState-async');

  // (2) loadState：优先从已加载的新存储快照读取；boards 允许媒体令牌
  html = replaceOnce(html,
`      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);`,
`      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw && !window.__ybRawStateOverride154) return defaultState();
      const parsed = window.__ybRawStateOverride154 || JSON.parse(raw);`,
  '154-loadState-preloaded');

  html = html.split("if (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(data) && data.length < 1800000)")
    .join("if ((/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(data) && data.length < 1800000) || /^yibei-media:[A-Za-z0-9_-]{4,80}$/.test(data))");

  // (3) sanitizeHtml：允许 yibei-media: 图片令牌和 data-media-id 属性
  html = replaceOnce(html,
String.raw`          if (tag === 'img' && name === 'src') {
            if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(attr.value)) return;
            el.removeAttribute(attr.name);
            return;
          }`,
String.raw`          if (tag === 'img' && name === 'src') {
            const __mTok = /^yibei-media:([A-Za-z0-9_-]{4,80})$/.exec(attr.value);
            if (__mTok) {
              el.setAttribute('data-media-id', __mTok[1]);
              attr.value = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';
              el.setAttribute('src', attr.value);
              return;
            }
            if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(attr.value)) return;
            el.removeAttribute(attr.name);
            return;
          }
          if (tag === 'img' && name === 'data-media-id' && /^[A-Za-z0-9_-]{4,90}$/.test(attr.value)) return;`,
  '154-sanitizeHtml-media');

  // (3b) exportBackup：导出前把媒体令牌还原为内嵌 base64，备份文件可跨设备/跨容器完整恢复
  html = replaceOnce(html,
`    const payload = {
      ...state,
      app: '医背',`,
`    const __inlined154 = (window.__v154InlineForBackup ? await window.__v154InlineForBackup(state) : state);
    const payload = {
      ...__inlined154,
      app: '医背',`,
  '154-export-inline-media');
  html = html.split('医背1.33备份-').join('医背1.54备份-').split('医背1.53备份-').join('医背1.54备份-');

  // (4) commitCurrentUnit：正文图片序列化回媒体令牌；不在知识库页时不重建归纳夹树
  html = replaceOnce(html,
`    window.addEventListener('beforeunload', () => {
      if (activeUnitId && currentView === 'library') {
        try { commitCurrentUnit({ silent: true }); } catch (e) { /* ignore */ }
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && activeUnitId && currentView === 'library') {
        try { commitCurrentUnit({ silent: true }); } catch (e) { /* ignore */ }
      }
    });`,
`    window.addEventListener('beforeunload', () => {
      if (activeUnitId && currentView === 'library') {
        try { if (!(window.__ybCommitLight155 && window.__ybCommitLight155())) commitCurrentUnit({ silent: true }); } catch (e) { /* ignore */ }
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && activeUnitId && currentView === 'library') {
        try { if (!(window.__ybCommitLight155 && window.__ybCommitLight155())) commitCurrentUnit({ silent: true }); } catch (e) { /* ignore */ }
      }
    });`,
  '155-beforeunload-light-commit');
  html = replaceOnce(html,
`    unit.title = title;
    unit.html = html;`,
`    unit.title = title;
    unit.html = window.__ybMedia154 ? window.__ybMedia154.serializeHtml(content, html) : html;`,
  '154-commit-html-serialize');

  html = replaceOnce(html,
`    updatePlaceholder();
    renderSidebar();
    updateHeader();`,
`    updatePlaceholder();
    if (currentView === 'library') renderSidebar();
    updateHeader();`,
  '154-commit-skip-sidebar-off-library');

  // (5) 快速抽背：不自动弹确认框、不自动 900ms 收束、不做震动动画与 reflow、完成时不放特效与 2 秒计时
  html = replaceOnce(html,
`    const unratedFlips = $$('.flip-wrap:not(.rated)', $('#reviewContent')).length;
    if (empty > 0 || unratedFlips > 0) {`,
`    const unratedFlips = $$('.flip-wrap:not(.rated)', $('#reviewContent')).length;
    if ((empty > 0 || unratedFlips > 0) && (!window.__v154GetReviewMode || window.__v154GetReviewMode() !== 'fast')) {`,
  '154-fast-skip-confirm');

  html = replaceOnce(html,
`    if (allAssessed && !reviewSession.current.finalized) {`,
`    if (allAssessed && !reviewSession.current.finalized && (!window.__v154GetReviewMode || window.__v154GetReviewMode() !== 'fast')) {`,
  '154-fast-skip-autofinalize');

  html = replaceOnce(html,
`    wrap.classList.remove('shake');
    void wrap.offsetWidth;
    wrap.classList.add('shake');
    window.setTimeout(() => wrap.classList.remove('shake'), 380);`,
`    if (!window.__v154GetReviewMode || window.__v154GetReviewMode() !== 'fast') {
      wrap.classList.remove('shake');
      void wrap.offsetWidth;
      wrap.classList.add('shake');
      window.setTimeout(() => wrap.classList.remove('shake'), 380);
    }`,
  '154-fast-skip-shake');

  html = replaceOnce(html,
`    const isLast = reviewSession.index + 1 >= reviewSession.queue.length;
    const result = $('#unitResult');`,
`    const isLast = reviewSession.index + 1 >= reviewSession.queue.length;
    if (window.__v154GetReviewMode && window.__v154GetReviewMode() === 'fast') {
      const resultFast = $('#unitResult');
      if (resultFast) { resultFast.innerHTML = ''; resultFast.classList.add('hidden'); resultFast.setAttribute('hidden', ''); }
      $('#reviewActions')?.setAttribute('hidden', '');
      if (window.__v154AfterFinalize) window.__v154AfterFinalize(errors);
      return;
    }
    const result = $('#unitResult');`,
  '154-fast-finalize-branch');

  html = replaceOnce(html,
`    clearReviewTimers();
    saveState();
    updateHeader();
    renderSidebar();
    updateReviewProgress();`,
`    clearReviewTimers();
    saveState();
    updateHeader();
    if (currentView === 'library') renderSidebar();
    updateReviewProgress();`,
  '154-finalize-skip-sidebar-off-library');

  // (6) 非知识库页切页不做平滑滚动（统一 switchView 负责恢复记忆位置）
  html = replaceOnce(html,
`    hideStartModeMenu();
    window.scrollTo({ top: 0, behavior: 'smooth' });`,
`    hideStartModeMenu();
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });`,
  '154-switchView-instant-scroll');

  // (7) 清空全部数据同时清空新存储与备忘录，避免重载后从 IDB 复活旧数据
  html = replaceOnce(html,
`    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    state = defaultState();`,
`    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    window.__ybRawStateOverride154 = null;
    if (window.__ybStorage154 && typeof window.__ybStorage154.clearAll === 'function') { try { window.__ybStorage154.clearAll(); } catch (e) {} }
    if (window.__v148MemoApi154) { try { window.__v148MemoApi154.set(null); } catch (e) {} }
    state = defaultState();`,
  '154-clearAllData-idb');

  // (8) 翻面无图片 base64：插入图片翻面卡也直接走媒体库 Blob
  html = replaceOnce(html,
    '      const data = await prepareImageDataUrl(file);',
`      let data;
      if (window.__ybMedia154 && window.__ybStorage154 && window.__ybStorageMode154 !== 'localStorage-fallback') {
        const mRec = await window.__ybMedia154.putImageBlob(file, { prefix: 'img', maxSide: 1600, quality: 0.80 });
        data = 'yibei-media:' + mRec.id;
      } else {
        data = await prepareImageDataUrl(file);
      }`,
    '154-insertImageFlip-blob');

  return html;
}

async function main() {
  let css = fs.readFileSync(path.join(ROOT, 'src', 'mobile.css'), 'utf8');
  const themePath = path.join(ROOT, 'src', 'theme143.css');
  if (fs.existsSync(themePath)) css += '\n' + fs.readFileSync(themePath, 'utf8');
  const theme144Path = path.join(ROOT, 'src', 'theme144.css');
  if (fs.existsSync(theme144Path)) css += '\n' + fs.readFileSync(theme144Path, 'utf8');
  const theme145Path = path.join(ROOT, 'src', 'theme145.css');
  if (fs.existsSync(theme145Path)) css += '\n' + fs.readFileSync(theme145Path, 'utf8');
  const theme147Path = path.join(ROOT, 'src', 'theme147.css');
  if (fs.existsSync(theme147Path)) css += '\n' + fs.readFileSync(theme147Path, 'utf8');
  const theme148Path = path.join(ROOT, 'src', 'theme148.css');
  if (fs.existsSync(theme148Path)) css += '\n' + fs.readFileSync(theme148Path, 'utf8');
  const theme149Path = path.join(ROOT, 'src', 'theme149.css');
  if (fs.existsSync(theme149Path)) css += '\n' + fs.readFileSync(theme149Path, 'utf8');
  const theme150Path = path.join(ROOT, 'src', 'theme150.css');
  if (fs.existsSync(theme150Path)) css += '\n' + fs.readFileSync(theme150Path, 'utf8');
  const theme151Path = path.join(ROOT, 'src', 'theme151.css');
  if (fs.existsSync(theme151Path)) css += '\n' + fs.readFileSync(theme151Path, 'utf8');
  const theme152Path = path.join(ROOT, 'src', 'theme152.css');
  if (fs.existsSync(theme152Path)) css += '\n' + fs.readFileSync(theme152Path, 'utf8');
  const theme154Path = path.join(ROOT, 'src', 'theme154.css');
  if (fs.existsSync(theme154Path)) css += '\n' + fs.readFileSync(theme154Path, 'utf8');
  const theme155Path = path.join(ROOT, 'src', 'theme155.css');
  if (fs.existsSync(theme155Path)) css += '\n' + fs.readFileSync(theme155Path, 'utf8');
  let js = fs.readFileSync(path.join(ROOT, 'src', 'mobile.js'), 'utf8');
  const jsThemePath = path.join(ROOT, 'src', 'theme143.js');
  if (fs.existsSync(jsThemePath)) js += '\n' + fs.readFileSync(jsThemePath, 'utf8');
  const jsTheme144Path = path.join(ROOT, 'src', 'theme144.js');
  if (fs.existsSync(jsTheme144Path)) js += '\n' + fs.readFileSync(jsTheme144Path, 'utf8');
  const jsTheme145Path = path.join(ROOT, 'src', 'theme145.js');
  if (fs.existsSync(jsTheme145Path)) js += '\n' + fs.readFileSync(jsTheme145Path, 'utf8');
  const jsTheme147Path = path.join(ROOT, 'src', 'theme147.js');
  if (fs.existsSync(jsTheme147Path)) js += '\n' + fs.readFileSync(jsTheme147Path, 'utf8');

  let raw;
  if (fs.existsSync(LOCAL_BASE)) {
    raw = fs.readFileSync(LOCAL_BASE, 'utf8');
    console.log('读取本地基线 ' + LOCAL_BASE + ' ' + raw.length + ' 字符');
  } else {
    console.log('抓取源码 ' + SRC);
    raw = await get(SRC);
    console.log('原始大小 ' + raw.length);
  }

  // 先去掉平台编辑器注入的调试属性，否则标签匹配不上
  raw = raw.replace(/ data-inspector-id="[^"]*"/g, '');

  // 线上链接外面套了一层预览宿主（base、统计脚本、悬浮工具条），把内嵌的应用文档整段取出来
  const start = raw.indexOf('<meta charset="UTF-8">');
  const end = raw.lastIndexOf('</html>');
  must(start > 0 && end > start + 300000, '未能从宿主页面中定位应用文档 start=' + start + ' end=' + end);
  let html = '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n' + raw.slice(start, end) + '</html>';
  console.log('剥离宿主后 ' + html.length + ' 字符');

  // 1~10. 移动端定点改写（视口、搜索、草稿、删夹、转移钩子、游客会员门禁）
  html = patchMobile(html);

  // 2. 线上字体改为非阻塞（用模板字符串避开嵌套引号）
  html = html.replace(
    /<link rel="stylesheet" href="https:\/\/miaoda\.feishu\.cn\/fonts\/css2[^"]*">/,
    (m) => m.replace('<link rel="stylesheet"', `<link rel="stylesheet" media="print" onload="this.media='all'"`)
  );

  // 3. 头部：CSP + manifest + 图标
  const head = `
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://miaoda.feishu.cn https://*.feishucdn.com; img-src 'self' data: blob:; font-src 'self' data: https://miaoda.feishu.cn https://*.feishucdn.com; connect-src 'self' data:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#FBF6E8">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="医背">
<link rel="apple-touch-icon" href="icon-192.png">
`;
  must(html.includes('</head>'), '找不到 </head>');
  const storage154Path = path.join(ROOT, 'src', 'storage154.js');
  must(fs.existsSync(storage154Path), '找不到 src/storage154.js');
  const storage154Js = fs.readFileSync(storage154Path, 'utf8');
  html = html.replace('</head>', '<script id="yb-storage-154">\n' + storage154Js + '\n</script>\n' + head + '<style id="yibei-mobile-adapt">\n' + css + '\n</style>\n</head>');

  // 3.5 版本号 / 标题 / AI 必读声明（1.37 移动端）
  html = injectBrief(html);

  // 4. 行为补丁
  must(html.includes('</body>'), '找不到 </body>');
  html = html.replace('</body>', '<script id="yibei-mobile-patch">\n' + js + '\n</script>\n</body>');

  fs.writeFileSync(path.join(ROOT, 'index.html'), html, 'utf8');
  console.log('生成 index.html ' + html.length + ' 字符');

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  console.log('manifest: ' + manifest.name + ' / icons=' + manifest.icons.length);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e && e.stack || e);
    process.exit(1);
  });
}

module.exports = { get, must, injectBrief, patchMobile };

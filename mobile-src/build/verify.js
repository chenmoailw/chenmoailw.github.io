#!/usr/bin/env node
'use strict';
/* 轻量交接自检（1.53）：不依赖浏览器；行为验收走 ../qa/qa153.cjs 的无头浏览器回归 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
let failed = 0;
function ok(cond, msg) {
  if (cond) console.log('  PASS  ' + msg);
  else { failed++; console.log('  FAIL  ' + msg); }
}
function read(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }

const index = read('index.html');
const sw = read('sw.js');
const manifest = JSON.parse(read('manifest.webmanifest'));
const briefMatch = index.match(/<script type="text\/plain" id="ai-work-brief"[^>]*>([\s\S]*?)<\/script>/);
const brief = briefMatch ? briefMatch[1] : '';
ok(brief.includes('先理解需求') && brief.includes('可选方案') && brief.includes('用户选定') && brief.includes('自主执行'), 'AI 必读含新协作规则：先理解→可选方案→用户选定→自主执行');
ok(!brief.includes('最小决策单') && !brief.includes('默认执行'), 'AI 必读已删除旧的“最小决策单 / 默认执行”规则');
ok(brief.includes('+0.01'), 'AI 必读含版本号每次 +0.01 规则');
ok(brief.includes('IPA 本地数据备份轮换') && brief.includes('先删除上一份备份') && brief.includes('严禁删除手机里的应用数据'), 'AI 必读含 IPA 本地数据备份轮换规则');

console.log('== 医背 1.58 自检 ==');
ok(index.includes('<title>医背 1.58 · 医学生的抽背备忘录（移动端）</title>'), '页面标题为医背 1.58 移动端');
ok(index.includes('content="212"') && index.includes('name="yb-web-build"'), '壳网页构建 meta yb-web-build=212 已注入');
ok(index.includes('data-version="1.58"'), 'AI 必读声明 data-version=1.58');
ok(/id="ai-work-brief"[^>]*data-updated="2027-01-01"/.test(index), 'AI 必读日期 2027-01-01');
ok(!!briefMatch && brief.length >= 2000 && brief.length <= 10000, 'AI 必读为精简交接版（' + brief.length + ' 字符，范围 2000–10000）');
ok(brief.includes('1.54 改了什么') && brief.includes('知识点图标') && brief.includes('未设题红字') && brief.includes('我的信息') && brief.includes('到期清单') && brief.includes('14 天'), 'AI 必读记录 1.54 优化要点');
ok(brief.includes('1.54 方案') && brief.includes('T-5 过滤') && brief.includes('离开窗口即关闭'), 'AI 必读记录 1.54 灵动岛 T-5 规则');
ok(brief.includes('1.53 改了什么') && brief.includes('1.52 改了什么') && brief.includes('1.51 改了什么'), 'AI 必读保留 1.53 / 1.52 / 1.51 历史章节');
ok(brief.includes('FSRS') && brief.includes('yibei_v2_memo_v1') && brief.includes('yibei_v149_todo_reminders_v1') && brief.includes('yibei_v152_guest_profile'), 'AI 必读保留 FSRS、备忘录、待办提醒与访客档案键');

// 1.53 十项优化
ok(index.includes('__ybV152') && index.includes('__ybV152Booted') && index.includes("var V152 = '1.58'"), 'hook152 图标层已注入（版本号已升至 1.57）');
ok(index.includes('v152-unit-icon') && index.includes('v152IconBtn') && index.includes('v152IconSheet') && index.includes("ICON_KEYS = ['capsule', 'book', 'brain', 'list', 'computer']"), '知识点 5 种自选图标 + 编辑页图标选择已注入');
ok(index.includes('v152-unset-title') && index.includes('#c23a2b') && index.includes('#ff8f7d'), '未设题标题红色（昼夜两套主题安全红）已注入');
ok(index.includes('pendingTodoItems152') && index.includes('临近到期待办显示到灵动岛') && index.includes('到点前 5 分钟'), '1.53 灵动岛设置卡与 pending 待办计算已注入');
ok(index.includes('v152-mi-avatar') && index.includes('yibei_v152_guest_profile') && index.includes('levelParts152') && index.includes('v152-mi-save'), '我的信息二级页（头像/昵称/签名/账号/等级/会员）已注入');
ok(index.includes('v152DueMore') && index.includes('v152DueModalRoot') && index.includes('全部到期知识点'), '到期清单仅显示 3 条 + 查看更多弹窗已注入');
ok(index.includes('body.yb152 #unitResult') || index.includes('#unitResult{display:none'), '删除抽背错误/全对结算卡样式已注入');
ok(index.includes('body.yb152 .v151-folder-badge') && index.includes('right:-7px!important') && index.includes('left:auto!important'), '数字角标统一右上角样式已注入');
ok(index.includes('restartTicker152') && index.includes('data-v152-clone') && index.includes('bar-value'), '14 天数字与知识点安排滚动修复已注入');
ok(index.includes('v152-mi-avatar') && index.includes('border-radius:999px') && index.includes('auth-dialog'), '登录弹窗居中与导航胶囊样式已注入');

// 1.52 / 1.51 与历史层回归
ok(index.includes('function dueTodoItems()') && index.includes('dueTodos: dueTodoItems') && index.includes('liveOnly: !!liveOnly'), '1.52 到期待办计算与 liveOnly 桥接保留');
ok(index.includes('__ybV151') && index.includes('v151-badge-svg') && index.includes('v151-iv-backdrop') && index.includes('v151-note-float') && index.includes('v151-live-card'), '1.51 补丁层保留（徽章/图片层/悬浮钮/灵动岛卡）');
ok(index.includes('__yb151TestNotifyResult') && index.includes('yibeiNotifyTest') && index.includes('buildNotifySchedule'), '1.51 测试通知桥与 30 天排期标记保留');
ok(index.includes('__yb151ApplyLiveState') && index.includes('yibeiLiveActivity'), '1.51 灵动岛桥接标记保留');
ok(index.includes('--v150-orb-moon') && index.includes('data-yb-orb-icon') && /日间显示深色月牙/.test(index), '1.50 修订：日间深色月牙/浅底，夜间浅色太阳/深底');
ok(index.includes('__ybV150Booted') && index.includes('v150-orb-morph') && index.includes('v150-orb-core') && index.includes('v150-hier-txt'), '1.50 补丁层保留（日月变形 Orb / 下级上级文字 / 回车同级）');
ok(index.includes('MAX_INDENT_LEVEL = 2') && index.includes('__yb149Indent'), '三级上下级（MAX_INDENT_LEVEL=2）已注入');
ok(index.includes('m148-tcard') && index.includes("card('aurora'") && index.includes("card('paper'"), '五主题注册含 aurora / paper');
ok(index.includes('prev-aurora') && index.includes('prev-paper'), '主题弹窗包含极光/手账预览卡');
ok(index.includes('body.yb150[data-yb-theme="aurora"] #editorContent .cloze-chip'), '极光/手账挖空与翻面卡片皮肤优先级修复保留');
ok(index.includes('__v148ApplyStyle') && index.includes('__v148RenderThemeGrid') && index.includes('__ybV149Booted'), '1.48 外观层与 1.49 补丁层保留');
ok(index.includes('__m148ScheduleAfterReview') && index.includes('__m148ScoreAttempt') && index.includes('__m148FSRS'), 'FSRS 评分与排期保留');
ok(index.includes('yibei_v2_memo_v1') && index.includes('v2-memo-view') && index.includes('v2Board'), '备忘录存储与视图结构保留');
ok(index.includes('__m145UpcomingDue') && index.includes('__m147UpdateNotifyStatus') && index.includes('m145-notify-switch'), '通知/待办/复习提醒兜底结构保留');
ok(index.includes('yibei_v149_todo_reminders_v1') && index.includes('v149-global-orb') && index.includes('v149-folder-current-rename'), '1.49 待办提醒、全局日夜、唯一改名入口保留');
ok(index.includes('data-answer-html') && index.includes('yibei_splash_seen_v1'), '既有功能标记保留（多行翻面答案 / 夜航开机图）');
ok(!index.includes('legacy-1.47'), '未引入旧版 legacy-1.47 回退副本');


// 1.54 核心功能断言
ok(index.includes('__ybStorage154') && index.includes('yibei_main_154') && index.includes('yibei-media:'), '1.54 IndexedDB 增量存储与媒体令牌库已注入');
ok(index.includes('__v154GetReviewMode') && index.includes('快速抽背') && index.includes('普通抽背') && index.includes('v154-fast-mode'), '1.54 抽背普通/快速模式与底部条已注入');
ok(index.includes('v154IconGate') && index.includes('v154MemoSelBar') && index.includes('yibeiSpeech') && index.includes('yibeiAudio') && index.includes('yibeiCamera'), '1.54 图标必选门、文本选取胶囊与原生相机/语音桥已注入');
ok(index.includes('__v154InlineForBackup') && index.includes('__inlined154'), '1.54 备份导出媒体令牌还原 base64 已注入');
ok(index.includes('到点前 5 分钟') && index.includes('__ybSwitchViewWrapDepth154'), '1.54 灵动岛 T-5 规则与单层 switchView 已注入');


// 1.55 核心升级断言
ok(brief.includes('1.56 改了什么') && brief.includes('hook155') && brief.includes('【目录】'), 'AI 必读已切换为目录定稿并记录 1.56 要点');
ok(index.includes('insertImageBlockNoFocus155') && index.includes('__ybHook155') && index.includes('wouldDeleteImage'), '1.55 图片块级插入、点图不弹键盘与禁键盘删图已注入');
ok(index.includes('isIosAppShell') && index.includes('showBridgeGate155') && index.includes('__ybNativeShell'), '1.55 旧壳桥门禁与壳版本标识已注入');
ok(index.includes('runLiveSlide156') && !index.includes('function makePanelSnapshot') && index.includes('m-page-layer'), '1.56 无快照克隆纯位移转场已注入（旧 makePanelSnapshot 已删）');


// 1.56 七项专项断言
const srcMobile = read('src/mobile.js');
const srcH154 = read('src/hook154.js');
const srcH155 = read('src/hook155.js');
ok(brief.includes('1.56 改了什么') && brief.includes('hook156') && brief.includes('【目录】') && brief.includes('__ybNavJelly156'), 'AI 必读含 1.56 目录、hook156 与果冻接口说明');
ok(index.includes('yb-min-shell-build" content="212"'), '热更最低壳构建门禁 yb-min-shell-build=212');
ok(index.includes('.yb156-fps-seg') && index.includes('__ybMountJellyFps156') && index.includes('data-yb-jelly-fps="60"') && index.includes('data-yb-jelly-fps="120"') && index.includes('yibei_nav_jelly_fps_v1'), '设置页 60/120 帧率调节器与持久化键已注入');
ok(index.includes('__m144NavEnterBrake') && index.includes("phase: 'idle'") && index.includes("S.phase = 'brake'") && index.includes('__ybNavJelly156'), '果冻惯性刹车+滑停折返+对外控制接口已注入');
ok(!srcH155.match(/isLockedScope\(\)[\s\S]{0,180}v154-review-session/), '抽背会话不再锁外层页面滚动（isLockedScope 只管编辑器）');
ok(index.includes('html body.v154-review-session .session-shell') && index.includes('bottom: calc(var(--m-safe-b, env(safe-area-inset-bottom, 0px)) + 84px) !important'), '抽背宽卡与上下题固定条样式已注入');
const chipTouchIdx = srcMobile.indexOf('/* 1.56：touchstart');
const chipTouchStartBack = srcMobile.lastIndexOf("editor.addEventListener('touchstart'", chipTouchIdx);
const chipTouchSlice = srcMobile.slice(chipTouchStartBack, chipTouchIdx + 360);
const chipCodeClean = chipTouchSlice.replace(/\/\*[\s\S]*?\*\//g, '');
ok(chipTouchIdx > 0 && chipTouchStartBack > 0 && chipCodeClean.includes('passive: true') && !chipCodeClean.includes('preventDefault'), '挖空/翻面 chip touchstart 不拦截滚动手势');
const hvIdx = srcH154.indexOf('function handleVoiceChipAction154(');
const hvSlice = srcH154.slice(hvIdx, hvIdx + 4200);
ok(hvIdx > 0 && index.includes('handleVoiceChipAction154') && hvSlice.includes('findAudioOwner154(chipId)') && !hvSlice.includes('m.notes') && index.includes('audioPlay') && index.includes('audioStop'), '语音条捕获委托/单笔记数据修复/原生播放事件已注入');
ok(index.includes('window.__ybSwitchViewWrapDepth154 = 1;') && index.includes('window.__ybRenderSettingsWrapDepth156 = 1'), 'switchView 单层与 renderSettings 单层包装标记已注入');

// 1.57 专项：抽背图片、备忘录键盘、医学工具、剂量尺与版本化 AI 必读
ok(index.includes('__ybV157Booted') && index.includes('window.__ybV157 =') && index.includes('calcWeight157') && index.includes('calcDose157'), '1.57 hook 与体重/药物换算接口已注入');
ok(index.includes('hydrateReviewImages157') && index.includes('yb157-flip-image-ready') && index.includes('viewerGesture157'), '抽背图片水合与查看器手势补丁已注入');
ok(index.includes('positionMemoBar157') && index.includes('keepMemoCaret157') && index.includes('scheduleEditorConfirm157'), '备忘录光标/选取键与抽背确认键键盘避让已注入');
ok(index.includes('yb157ToolsEntry') && index.includes('yb157ScaleStage') && index.includes('data-yb157-scale-segment') && index.includes('data-yb157-scale-point'), '复习档案功能区与点/区间剂量尺已注入');
ok(brief.includes('【M11】') && brief.includes('【M12】') && brief.includes('1.57') && brief.includes('yibei_v157_med_library_v1'), 'AI 必读含 1.57 医学工具、键盘规则与数据键');

// 1.58 拍板版专项断言
ok(brief.trim().indexOf('【R0 · 最高铁律') === 0, 'AI 必读首行即为 R0 工作前必须先讨论铁律');
ok(index.includes('__ybV158Booted') && index.includes('window.__ybV158 =') && index.includes('__ybV158'), '1.58 hook158 主模块与对外接口已注入');
ok(index.includes('data-yb-dose-scale') && index.includes('yibei_v158_dose_scales_v1') && index.includes('yb158ScalePop') && index.includes('openDoseScaleModal158'), '编辑器内嵌剂量尺、持久化索引与线段紧邻提示窗已注入');
ok(index.includes('buildReviewContentFixed158') && index.includes('yb158-plain-img') && index.includes('yb158-flip-full') && index.includes('hydrateReviewImages158'), '抽背普通图/翻面图全尺寸显示与放大接管逻辑已注入');
ok(brief.includes('1.58 改了什么') && brief.includes('hook158') && brief.includes('yibei_v158_dose_scales_v1') && brief.includes('yibei_v158_manual_drugs_v1'), 'AI 必读已记录 1.58 改动与新存储键');

// 发布外壳
ok(sw.includes("CACHE = 'yibei-1.58-v1'"), 'Service Worker 缓存名 yibei-1.58-v1');
ok(manifest.name.includes('医背 1.58') && manifest.short_name === '医背', 'manifest 版本与短名正确');
ok(manifest.description.includes('到点前 5 分钟') && manifest.description.includes('快速抽背') && manifest.description.includes('语音'), 'manifest 描述同步 1.54 特性');
ok(JSON.parse(read('package.json')).version === '1.58.0', 'package.json 版本 1.58.0');

for (const f of ['icon-192.png', 'icon-512.png', 'build/base-1.33.html', 'src/splash-night.b64.txt', 'build/sim-scheduler.js', 'build/sim-report-1.47.txt']) {
  ok(fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).size > 500, '静态资源存在：' + f);
}
for (const f of ['src/mobile.css', 'src/theme143.css', 'src/theme144.css', 'src/theme145.css', 'src/theme147.css', 'src/theme148.css', 'src/theme149.css', 'src/theme150.css', 'src/theme151.css', 'src/theme152.css', 'src/mobile.js', 'src/hook144.js', 'src/hook145.js', 'src/hook147.js', 'src/hook148.js', 'src/hook149.js', 'src/hook150.js', 'src/hook151.js', 'src/hook152.js', 'src/theme147.js', 'src/hook154.js', 'src/theme154.css', 'src/storage154.js', 'src/hook155.js', 'src/theme155.css', 'src/hook156.js', 'src/theme156.css', 'src/hook157.js', 'src/theme157.css', 'src/hook158.js', 'src/theme158.css', 'build/brief157.html']) {
  ok(fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).size > 200, '源模块存在：' + f);
}

// 所有非 text/plain / application-json 内联 <script> 的语法编译检查（防注入补丁破坏 IIFE 闭包）
const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
let mScript, scriptCount = 0, syntaxErr = 0;
while ((mScript = scriptRe.exec(index))) {
  const attrs = mScript[1] || '';
  if (/type=["']text\/plain["']/i.test(attrs) || /application\/json/i.test(attrs)) continue;
  const body = mScript[2] || '';
  if (!body.trim()) continue;
  scriptCount++;
  try { new vm.Script(body, { filename: 'inline-' + scriptCount + '.js' }); }
  catch (e) { syntaxErr++; console.log('  FAIL  内联脚本 #' + scriptCount + ' 语法错误: ' + e.message); }
}
ok(scriptCount >= 2 && syntaxErr === 0, '全部 ' + scriptCount + ' 个内联 <script> 均通过 vm.Script 语法编译检查');

if (failed) { console.error('\n自检失败：' + failed + ' 项'); process.exit(1); }
console.log('\n自检通过。下一步：浏览器行为验收（qa/qa153.cjs 91 项）→ node build/prepare-web.js ../app-web。');

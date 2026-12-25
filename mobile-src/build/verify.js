#!/usr/bin/env node
'use strict';
/* 轻量交接自检（1.51）：不依赖浏览器；行为验收走 ../qa/e2e151.cjs 的无头浏览器回归 */
const fs = require('fs');
const path = require('path');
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

console.log('== 医背 1.52 自检 ==');
ok(index.includes('<title>医背 1.52 · 医学生的抽背备忘录（移动端）</title>'), '页面标题为医背 1.52 移动端');
ok(index.includes('data-version="1.52"'), 'AI 必读声明 data-version=1.52');
ok(/id="ai-work-brief"[^>]*data-updated="2026-12-25"/.test(index), 'AI 必读日期 2026-12-25');
ok(!!briefMatch && brief.length >= 2000 && brief.length <= 9500, 'AI 必读为精简交接版（' + brief.length + ' 字符，范围 2000–9500）');
ok(brief.includes('1.52 改了什么') && brief.includes('待办到期绑定灵动岛') && brief.includes('liveOnly') && brief.includes('待办到期'), 'AI 必读记录 1.52 待办到期绑定灵动岛与前台/后台边界');
ok(brief.includes('极光') && brief.includes('青岚') && brief.includes('三级') && brief.includes('灵动岛') && brief.includes('未设题'), 'AI 必读记录 1.51 未设题/三主题导航/灵动岛/通知修复');
ok(brief.includes('FSRS') && brief.includes('yibei_v2_memo_v1') && brief.includes('yibei_v149_todo_reminders_v1'), 'AI 必读保留 FSRS、备忘录与待办提醒键');

// 1.52 待办到期绑定灵动岛
ok(index.includes('function dueTodoItems()') && index.includes('dueTodos: dueTodoItems') && index.includes('liveOnly: !!liveOnly'), '1.52 到期待办计算与 liveOnly 桥接已注入');
ok(index.includes('待办到期显示到灵动岛') && index.includes('灵动岛正在显示到期待办：') && index.includes("liveState.mode = st.mode || ''"), '1.52 灵动岛设置卡文案与待办状态回传已注入');

// 1.50 新增能力标记
ok(index.includes('--v150-orb-moon') && index.includes('data-yb-orb-icon') && /日间显示深色月牙/.test(index), '1.50 修订：日间深色月牙/浅底，夜间浅色太阳/深底');
ok(index.includes('__ybV150Booted') && index.includes('v150-orb-morph') && index.includes('v150-orb-core') && index.includes('v150-hier-txt'), '1.50 补丁层保留（日月变形 Orb / 下级上级文字 / 回车同级）');
ok(index.includes('__ybV151') && index.includes('v151-badge-svg') && index.includes('v151-iv-backdrop') && index.includes('v151-note-float') && index.includes('v151-live-card'), '1.51 补丁层已注入（徽章/图片层/悬浮钮/灵动岛卡）');
ok(index.includes('__yb151TestNotifyResult') && index.includes('yibeiNotifyTest') && index.includes('buildNotifySchedule'), '1.51 测试通知桥与 30 天排期标记已注入');
ok(index.includes('__yb151ApplyLiveState') && index.includes('yibeiLiveActivity'), '1.51 灵动岛桥接标记已注入');
ok(index.includes('v151-folio-bookmark') || index.includes('m151Folio') || index.includes('data-yb-palette="qinglan"'), '1.51 三主题专属导航样式已注入');
ok(!index.includes("ID <span class=\"v149-code-inline\">"), '1.51 排期表不再输出可见编码 ID');
ok(index.includes('MAX_INDENT_LEVEL = 2') && index.includes('__yb149Indent'), '三级上下级（MAX_INDENT_LEVEL=2）已注入');
ok(index.includes('m148-tcard') && index.includes("card('aurora'") && index.includes("card('paper'"), '五主题注册含 aurora / paper');
ok(index.includes('prev-aurora') && index.includes('prev-paper'), '主题弹窗包含极光/手账预览卡');
ok(index.includes('v150-hier-btn') && index.includes('data-yb-theme="paper"'), 'theme150 全局标题卡、按钮与两套新主题样式保留');
ok(index.includes('body.yb150[data-yb-theme="aurora"] #editorContent .cloze-chip'), '极光/手账挖空与翻面卡片皮肤优先级修复已注入');

// 历史层回归
ok(index.includes('__v148ApplyStyle') && index.includes('__v148RenderThemeGrid') && index.includes('__ybV149Booted'), '1.48 外观层与 1.49 补丁层保留');
ok(index.includes('__m148ScheduleAfterReview') && index.includes('__m148ScoreAttempt') && index.includes('__m148FSRS'), 'FSRS 评分与排期保留');
ok(index.includes('yibei_v2_memo_v1') && index.includes('v2-memo-view') && index.includes('v2Board'), '备忘录存储与视图结构保留');
ok(index.includes('__m145UpcomingDue') && index.includes('__m147UpdateNotifyStatus') && index.includes('m145-notify-switch'), '通知/待办/复习提醒兜底结构保留');
ok(index.includes('yibei_v149_todo_reminders_v1') && index.includes('v149-global-orb') && index.includes('v149-folder-current-rename'), '1.49 待办提醒、全局日夜、唯一改名入口保留');
ok(index.includes('data-answer-html') && index.includes('yibei_splash_seen_v1'), '既有功能标记保留（多行翻面答案 / 夜航开机图）');
ok(!index.includes('legacy-1.47'), '未引入旧版 legacy-1.47 回退副本');

// 发布外壳
ok(sw.includes("CACHE = 'yibei-1.52-v1'"), 'Service Worker 缓存名 yibei-1.52-v1');
ok(manifest.name.includes('医背 1.52') && manifest.short_name === '医背', 'manifest 版本与短名正确');
ok(manifest.description.includes('待办到期绑定灵动岛') && manifest.description.includes('极光') && manifest.description.includes('手账') && manifest.description.includes('未设题'), 'manifest 描述同步 1.52 特性');
ok(JSON.parse(read('package.json')).version === '1.52.0', 'package.json 版本 1.52.0');

for (const f of ['icon-192.png', 'icon-512.png', 'build/base-1.33.html', 'src/splash-night.b64.txt', 'build/sim-scheduler.js', 'build/sim-report-1.47.txt']) {
  ok(fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).size > 500, '静态资源存在：' + f);
}
for (const f of ['src/mobile.css', 'src/theme143.css', 'src/theme144.css', 'src/theme145.css', 'src/theme147.css', 'src/theme148.css', 'src/theme149.css', 'src/theme150.css', 'src/theme151.css', 'src/mobile.js', 'src/hook144.js', 'src/hook145.js', 'src/hook147.js', 'src/hook148.js', 'src/hook149.js', 'src/hook150.js', 'src/hook151.js', 'src/theme147.js']) {
  ok(fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).size > 200, '源模块存在：' + f);
}
if (failed) { console.error('\n自检失败：' + failed + ' 项'); process.exit(1); }
console.log('\n自检通过。下一步：浏览器行为验收（qa/e2e151.cjs + 1.52 待办灵动岛用例）→ node build/prepare-web.js ../app-web。');

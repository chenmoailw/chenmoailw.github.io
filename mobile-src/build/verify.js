#!/usr/bin/env node
'use strict';
/* 轻量交接自检（1.49）：不依赖浏览器；行为验收走 qa/ 的无头浏览器回归 */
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
ok(brief.includes('最小决策单') && brief.includes('默认执行') && brief.includes('+0.01'), 'AI 必读含预审+最小决策单+默认执行与版本 +0.01 规则');

console.log('== 医背 1.49 自检 ==');
ok(index.includes('<title>医背 1.49 · 医学生的抽背备忘录（移动端）</title>'), '页面标题为医背 1.49 移动端');
ok(index.includes('data-version="1.49"'), 'AI 必读声明 data-version=1.49');
ok(!!briefMatch && brief.length >= 2000 && brief.length <= 9000, 'AI 必读为精简交接版（' + brief.length + ' 字符，范围 2000–9000）');
ok(brief.includes('1.49') && brief.includes('FSRS') && brief.includes('yibei_v2_memo_v1'), 'AI 必读包含 1.49、FSRS、备忘录与决策单规则');
ok(/id="ai-work-brief"[^>]*data-updated="2026-12-23"/.test(index), 'AI 必读日期 2026-12-23');
ok(index.includes('__m148ScheduleAfterReview') && index.includes('__m148ScoreAttempt') && brief.includes('FSRS'), '1.48 新评分与 FSRS 排期已注入');
ok(index.includes('__m148FSRS') && index.includes('var __m148FSRS') === false || index.includes('__m148FSRS'), 'FSRS 参数对象存在');
ok(index.includes('normalizeSched(unit.sched, unit)') && index.includes('m147-result-score'), '1.47 的结果卡与数据规范化入口保留');
ok(!index.includes('if (errors === 0) interval = X + 3;'), '旧排期公式（X+3/1+X/1）已不在结算函数体内');
ok(index.includes('__v148ApplyStyle') && index.includes('__v148RenderThemeGrid') && index.includes('m148-tcard'), '1.48 三主题 × 日夜外观层已注入');
ok(index.includes('__m147ApplyStyle') && index.includes('m147-nav-ico') && index.includes('--f-primary'), '1.47 主题体系与导航线性图标保留');
ok(index.includes('data-yb-palette="qinglan"') && index.includes('body.yb148[data-yb-mode="night"]'), '青岚与夜间配色样式已注入');
ok(index.includes('data-view="memo"') && index.includes('view-memo') && index.includes('__v148SwitchToMemo'), '备忘录入口与视图已注入');
ok(index.includes('yibei_v2_memo_v1') && index.includes('v2-memo-view') && index.includes('v2Board'), '备忘录存储与视图结构已注入');
ok(index.includes('__m145UpcomingDue') && index.includes('dueToday') && index.includes('nextDue'), '1.47 通知兜底字段（dueToday/nextDue/nextDate）已注入');
ok(index.includes('__m147UpdateNotifyStatus') && index.includes('m145NotifyStatus'), '设置页提醒状态文字可随原生授权状态更新');
ok(index.includes('function animateParallaxPair') && index.includes('translate3d(46px,0,0)') && !index.includes('m146-front-cover\')'), '1.47 轻量交叉淡切转场保留');
ok(index.includes('data-answer-html') && index.includes('yibei_splash_seen_v1') && index.includes('m145-notify-switch'), '既有功能标记保留（就地编辑 / 夜航开机图 / 提醒开关结构）');
ok(index.includes('__ybV149Booted') && index.includes('yibei_v149_todo_reminders_v1') && index.includes('v149-global-orb') && index.includes('v149-folder-rename'), '1.49 补丁层已注入（提醒/全局日夜/改名/图片/统计）');
ok(sw.includes("CACHE = 'yibei-1.49-v1'"), 'Service Worker 缓存名 yibei-1.49-v1');
ok(manifest.name.includes('医背 1.49') && manifest.short_name === '医背', 'manifest 版本与短名正确');
for (const f of ['icon-192.png', 'icon-512.png', 'build/base-1.33.html', 'src/splash-night.b64.txt', 'build/sim-scheduler.js', 'build/sim-report-1.47.txt']) {
  ok(fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).size > 500, '静态资源存在：' + f);
}
for (const f of ['src/mobile.css', 'src/theme143.css', 'src/theme144.css', 'src/theme145.css', 'src/theme147.css', 'src/theme148.css', 'src/theme149.css', 'src/mobile.js', 'src/hook144.js', 'src/hook145.js', 'src/hook147.js', 'src/hook148.js', 'src/hook149.js', 'src/theme147.js']) {
  ok(fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).size > 200, '源模块存在：' + f);
}
if (failed) { console.error('\n自检失败：' + failed + ' 项'); process.exit(1); }
console.log('\n自检通过。下一步：浏览器行为验收（qa/e2e.mjs）→ node build/prepare-web.js ../app-web。');

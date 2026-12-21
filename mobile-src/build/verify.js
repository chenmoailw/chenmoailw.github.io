#!/usr/bin/env node
'use strict';
/* 轻量交接自检（1.47）：不依赖浏览器；Playwright/真机行为验收仍需另行执行 */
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

console.log('== 医背 1.47 自检 ==');
ok(index.includes('<title>医背 1.47 · 医学生的抽背备忘录（移动端）</title>'), '页面标题为医背 1.47 移动端');
ok(index.includes('data-version="1.47"'), 'AI 必读声明 data-version=1.47');
ok(!!briefMatch && brief.length >= 3000 && brief.length <= 8000, 'AI 必读为精简交接版（' + brief.length + ' 字符，范围 3000–8000）');
ok(brief.includes('1.46 专项') && brief.includes('AI_HANDOFF.md'), 'AI 必读包含 1.46 专项沿革与交接入口（兼容线上 workflow 校验）');
ok(brief.includes('记忆分') && brief.includes('yibei_v147_style') && brief.includes('静笺'), 'AI 必读包含 1.47 记忆分排期与静笺主题约定');
ok(/id="ai-work-brief"[^>]*data-updated="2026-12-21"/.test(index), 'AI 必读日期 2026-12-21');
ok(index.includes('__m147ScheduleAfterReview') && index.includes('normalizeSched(unit.sched, unit)') && index.includes('m147-result-score'), '1.47 记忆分排期已接入 finalizeCurrentUnit 与数据规范化');
ok(!index.includes('if (errors === 0) interval = X + 3;'), '旧排期公式（X+3/1+X/1）已从结算中移除');
ok(index.includes('__m147ApplyStyle') && index.includes('__m147RenderThemeGrid') && index.includes('m147-nav-ico') && index.includes('--f-primary'), '1.47 主题体系（静笺 6 色 + 经典）与导航线性图标已注入');
ok(index.includes('__m145UpcomingDue') && index.includes('dueToday') && index.includes('nextDue'), '1.47 通知兜底字段（dueToday/nextDue/nextDate）已注入');
ok(index.includes('__m147UpdateNotifyStatus') && index.includes('m145NotifyStatus'), '设置页提醒状态文字可随原生授权状态更新');
ok(index.includes('function animateParallaxPair') && index.includes('translate3d(46px,0,0)') && !index.includes('m146-front-cover\')'), '1.47 轻量交叉淡切转场已替换方案 B 全屏封面');
ok(index.includes('data-answer-html') && index.includes('yibei_splash_seen_v1') && index.includes('m145-notify-switch'), '既有功能标记保留（就地编辑 / 夜航开机图 / 提醒开关结构）');
ok(index.includes('.m147-tcard') && index.includes('.m147-accent'), '新主题弹窗（外观卡片 + 强调色）样式已注入');
ok(sw.includes("CACHE = 'yibei-1.47-v1'"), 'Service Worker 缓存名 yibei-1.47-v1');
ok(manifest.name.includes('医背 1.47') && manifest.short_name === '医背', 'manifest 版本与短名正确');
for (const f of ['icon-192.png', 'icon-512.png', 'build/base-1.33.html', 'src/splash-night.b64.txt', 'build/sim-scheduler.js', 'build/sim-report-1.47.txt']) {
  ok(fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).size > 500, '静态资源存在：' + f);
}
for (const f of ['src/mobile.css', 'src/theme143.css', 'src/theme144.css', 'src/theme145.css', 'src/theme147.css', 'src/mobile.js', 'src/hook144.js', 'src/hook145.js', 'src/hook147.js', 'src/theme147.js']) {
  ok(fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).size > 200, '源模块存在：' + f);
}
if (failed) { console.error('\n自检失败：' + failed + ' 项'); process.exit(1); }
console.log('\n自检通过。下一步：node build/sim-scheduler.js（排期模拟应全 PASS）→ node build/prepare-web.js ../app-web → 浏览器验收。');

#!/usr/bin/env node
'use strict';
/* 轻量交接自检（2.0「青岚」网页先行版）：不依赖浏览器；真实交互由 ../qa/e2e.mjs 验收 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const RELEASE = path.resolve(ROOT, '..');
let failed = 0;
function ok(cond, msg) {
  if (cond) console.log('  PASS  ' + msg);
  else { failed++; console.log('  FAIL  ' + msg); }
}
function read(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }
function readRel(p) { return fs.readFileSync(p, 'utf8'); }
function has(rel, min) {
  const p = path.join(ROOT, rel);
  return fs.existsSync(p) && fs.statSync(p).isFile() && fs.statSync(p).size > min;
}

const index = read('index.html');
const sw = read('sw.js');
const manifest = JSON.parse(read('manifest.webmanifest'));
const briefMatch = index.match(/<script type="text\/plain" id="ai-work-brief"[^>]*>([\s\S]*?)<\/script>/);
const brief = briefMatch ? briefMatch[1] : '';

console.log('== 医背 2.0「青岚」网页先行版 · 自检 ==');
ok(index.includes('<title>医背 2.0 · 医学生的抽背备忘录（网页先行版）</title>'), '静态页面标题为医背 2.0 网页先行版');
ok(index.includes('data-version="2.0"'), 'AI 必读声明 data-version=2.0');
ok(!!briefMatch && brief.length >= 3000 && brief.length <= 8000, 'AI 必读为 2.0 精简交接版（' + brief.length + ' 字符，范围 3000–8000）');
ok(/id="ai-work-brief"[^>]*data-updated="2026-12-21"/.test(index), 'AI 必读日期 2026-12-21');
ok(brief.includes('2.0「青岚」') && brief.includes('AI_HANDOFF.md') && brief.includes('硬规则'), '新 AI 必读包含 2.0 身份、硬规则与交接入口');
ok(brief.includes('yibei_v2_memo_v1') && brief.includes('画板') && brief.includes('待办'), '新 AI 必读包含 2.0 备忘录数据键与画板/待办约定');
ok(brief.includes('FSRS-4.5') && brief.includes('yibei_v2_style_v1') && brief.includes('legacy-1.47') && brief.includes('回退'), '新 AI 必读包含 FSRS-4.5、青岚外观键与 legacy 回退约定');
ok(brief.includes('__v2ScoreAttempt') && brief.includes('__v2ScheduleAfterReview') && brief.includes('__v2ApplySkin'), '新 AI 必读列出 2.0 关键锚点');
ok(!brief.includes('yibei_v147_style') && !brief.includes('一、硬规则（每轮先讨论）'), '旧 1.47 必读正文已替换，不残留旧专项约定');
ok(index.includes('__m147ScheduleAfterReview') && index.includes('normalizeSched(unit.sched, unit)') && index.includes('m147-result-score'), '复习结算接入钩子与评分结果标记保留');
ok(index.includes('__v2ScoreAttempt') && index.includes('__v2ScoreParts') && index.includes('V2_FSRS_CFG'), '2.0 评分与 FSRS 排期已注入');
ok(index.includes('__v2ScheduleAfterReview = __v2FsrsSchedule') || (index.includes('__m147ScheduleAfterReview = __v2ScheduleAfterReview') && index.includes('__m147ScoreAttempt = __v2ScoreAttempt')), '2.0 覆盖了 1.47 评分/排期入口');
ok(index.includes('yibei_v2_memo_v1') && index.includes("sec.id = 'view-memo'") && index.includes('data-v2-skin'), '2.0 备忘录视图、数据键与外观 skin 已注入');
ok(index.includes('data-v2-skin-pick="day"') && index.includes('data-v2-skin-pick="night"') && index.includes('function pickSkin'), '2.0 青岚/墨青双卡与延迟落定切换逻辑已注入');
ok(index.includes('回退 1.47') && index.includes('legacy-1.47/index.html') && index.includes('返回 2.0'), '回退 1.47 入口与返回 2.0 按钮标记已注入');
ok(index.includes('data-answer-html') && index.includes('yibei_splash_seen_v1') && index.includes('m145-notify-switch'), '既有功能标记保留（就地编辑 / 夜航开机图 / 提醒开关结构）');
ok(index.includes('function animateParallaxPair') && index.includes('--f-primary'), '既有页面转场与主题变量入口保留');
ok(sw.includes("CACHE = 'yibei-2.0-v1'"), 'Service Worker 缓存名 yibei-2.0-v1');
ok(manifest.name.includes('医背 2.0') && manifest.short_name === '医背', 'manifest 版本与短名正确');
ok(manifest.description.includes('画板') && manifest.description.includes('FSRS'), 'manifest 描述包含 2.0 新功能');
const legacyDir = path.join(RELEASE, 'legacy-1.47');
const legacy = fs.existsSync(path.join(legacyDir, 'index.html')) ? readRel(path.join(legacyDir, 'index.html')) : '';
ok(legacy.length > 500000 && legacy.includes('1.47') && !legacy.includes('__ybV2Debug'), 'legacy-1.47 原版完整保留且未被 2.0 注入');
for (const f of ['icon-192.png', 'icon-512.png', 'build/base-1.33.html', 'src/splash-night.b64.txt', 'build/sim-scheduler-v2.js', 'build/brief-200.txt']) {
  ok(has(f, 500), '静态资源存在：' + f);
}
for (const f of ['src/mobile.css', 'src/theme143.css', 'src/theme144.css', 'src/theme145.css', 'src/theme147.css', 'src/theme200.css', 'src/mobile.js', 'src/hook144.js', 'src/hook145.js', 'src/hook147.js', 'src/hook200.js', 'src/theme147.js']) {
  ok(has(f, 200), '源模块存在：' + f);
}
for (const f of ['qa/cdp.mjs', 'qa/e2e.mjs']) {
  const p = path.join(RELEASE, f);
  ok(fs.existsSync(p) && fs.statSync(p).size > 500, '端到端验收文件存在：../' + f);
}
const appWebLegacy = path.join(RELEASE, 'app-web', 'legacy-1.47', 'index.html');
ok(!fs.existsSync(path.join(RELEASE, 'app-web', 'index.html')) || fs.existsSync(appWebLegacy), '已打包的 app-web 携带 legacy-1.47 回退副本');
if (failed) { console.error('\n自检失败：' + failed + ' 项'); process.exit(1); }
console.log('\n自检通过。下一步：node build/sim-scheduler-v2.js（6 项校验应全 PASS）→ node build/prepare-web.js ../app-web → 在发布目录运行 node qa/e2e.mjs（72 项应全 PASS）。');

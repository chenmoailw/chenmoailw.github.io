#!/usr/bin/env node
'use strict';
/* ============================================================
   医背 2.0 · 排期与评分同题对照模拟（离线自检，不参与网页构建）
   对比：A 原始规则 / B 1.47 记忆分排期 / C 2.0 FSRS-4.5 排期
   合成学习者模型（与 1.47 模拟器一致）：
   - 每个知识点有“真实半衰期”H；到期日回忆概率 p = 2^(-elapsed/H)
   - 每次作答按 p 采样 3 个填空 + 1 个翻面；记忆随作答表现增强或回落
   - 所有模式使用同一批学生/知识点（同一随机种子与同一随机数流设计），
     属于思想试验式的离线对照，并非人体试验或效果承诺
   运行：node build/sim-scheduler-v2.js [--n=12000] [--days=365]
   ============================================================ */
const args = Object.fromEntries(process.argv.slice(2).map((s) => {
  const m = s.match(/^--([^=]+)=(.*)$/);
  return m ? [m[1], m[2]] : [s.replace(/^--/, ''), '1'];
}));
const N = Number(args.n || 12000);
const DAYS = Number(args.days || 365);
const SEED = Number(args.seed || 20261221);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function makeRng(s) {
  let seed = s | 0;
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- A. 原始规则 ---------- */
function oldSchedule(prev, counts) {
  const X = prev ? prev.reps : 0;
  const errors = counts.clozeErrors + counts.flipFuzzy + counts.flipForgot * 2;
  let interval;
  if (errors === 0) interval = X + 3;
  else if (errors === 1) interval = X + 1;
  else interval = 1;
  return { reps: X + 1, interval: Math.max(1, Math.round(interval)), errors };
}

/* ---------- B. 1.47 的评分 + 记忆分排期（保持不变，作为对照） ---------- */
function scoreAttempt147(counts) {
  const total = counts.clozeTotal + counts.flipTotal;
  if (!total) return 0;
  let sum = 0;
  sum += counts.clozeFirst * 1.0;
  sum += counts.clozeRetry * 0.4;
  sum += counts.flipRemember * 1.0;
  sum += counts.flipFuzzy * 0.5;
  return Math.round((sum / total) * 100);
}
function bandOf147(score) {
  if (score >= 90) return '稳固';
  if (score >= 75) return '良好';
  if (score >= 60) return '及格';
  if (score >= 40) return '薄弱';
  return '生疏';
}
function newSchedule147(prev, score, daysLate) {
  const reps = (prev && prev.reps) || 0;
  let d = prev ? prev.d : 5;
  let s = prev ? prev.s : 0;
  if (score >= 85) d -= 0.2;
  else if (score >= 60) d -= 0.03;
  else d += 0.25 + 0.75 * (60 - score) / 60;
  d = clamp(Math.round(d * 100) / 100, 1, 10);
  const q = score / 100;
  let sNew;
  if (reps === 0) {
    sNew = score >= 60 ? 0.4 + 2.3 * Math.pow(q, 2) : 0.8;
  } else if (score >= 60) {
    const sMax = Math.max(8, 23 - 1.35 * d);
    let grow = Math.pow(q, 1.5) * (2.05 - 0.11 * d) * Math.max(0, 1 - s / sMax);
    if (score < 75) grow *= 0.3;
    const latePenalty = 1 - Math.min(0.30, 0.07 * Math.max(0, daysLate || 0));
    sNew = s * Math.max(1, (1 + grow) * latePenalty);
  } else {
    sNew = clamp(s * (0.25 + 0.002 * score), 0.5, 1.2);
  }
  sNew = clamp(sNew, 0.5, 365);
  return { s: Math.round(sNew * 100) / 100, d, reps: reps + 1, interval: clamp(Math.round(sNew), 1, 365) };
}

/* ---------- C. 2.0 的评分：区分“独立提取 / 提示后提取 / 订正重学 / 直接看答案” ----------
   与 1.47 相比：独立答对、答错后订正、翻面自评保持原权重（便于沿用已被验证的部分），
   但“看过提示才答对”和“直接展开答案”不再与“订正后答对”拿同样的分。
   提示后答对属于有线索的提取（提取练习的线索支持），给部分分；
   直接看答案没有发生提取，只保留极少的“看过材料”分。 */
function scoreV2(counts) {
  const total = counts.clozeTotal + counts.flipTotal;
  if (!total) return 0;
  let sum = 0;
  sum += counts.clozeFirst * 1.0;          // 独立、首次答对：最强提取练习证据
  sum += (counts.clozeTry || 0) * 0.6;     // 借助提示/线索后首次答对
  sum += counts.clozeRetry * 0.4;          // 答错后订正：有反馈的重新提取
  sum += (counts.clozeShown || 0) * 0.1;   // 直接展开答案：几乎没有提取
  sum += counts.flipRemember * 1.0;
  sum += counts.flipFuzzy * 0.5;
  sum += (counts.flipHint || 0) * 0.6;     // 借助提示后记起（翻面自评）
  return Math.round((sum / total) * 100);
}
function bandV2(score) {
  if (score >= 90) return '稳固';
  if (score >= 75) return '良好';
  if (score >= 60) return '及格';
  if (score >= 40) return '薄弱';
  return '生疏';
}

/* ---------- C. 2.0 的排期：FSRS-4.5（开源间隔重复模型） ---------- */
const FSRS_W = [0.4072, 1.1829, 3.1262, 15.4722, 7.2102, 0.5316, 1.0651, 0.0234, 1.616, 0.1544, 1.0824, 1.9813, 0.0953, 0.2975, 2.2042, 0.2407, 2.9466];
/* 本地校准（用同题合成模拟对比 1.47 后确定；不是直接从真实用户数据训练）：
   - 初始稳定性下调为 Again .35 / Hard 1.0 / Good 2.0 天，避免“初学就排很久”；
   - 成功复习增长率权重 w8 从 1.616 下调到 0.8；
   - 稳定性上限 S≤18 天，对应最长间隔 18 天（目标保持率 90% 时间隔≈S）；
   - 只使用 Again/Hard/Good 三档（Easy 档阈值设为 101，不出现）：卷面分高不等于“毫不费力”，
     保守地不给 Easy 奖励；难度项 D0(3) 仍用 FSRS-4.5 原始指数式。 */
const FSRS_CFG = {
  pass: Number(args.pass || 60),
  good: Number(args.good || 75),
  easy: Number(args.easy || 101),
  initGood: Number(args.initGood || 2.0),
  initEasy: Number(args.initEasy || FSRS_W[3]),
  initHard: Number(args.initHard || 1.0),
  initAgain: Number(args.initAgain || 0.35),
  d0: args.d0 || 'exp',            // 'exp' = FSRS-4.5 原始公式；'linear' = 新版文档写法
  req: Number(args.req || 0.9),    // 目标保持率
  maxInterval: Number(args.maxI || 365),
  easyCap: args.easyCap === '0' ? false : true,
  w8: Number(args.w8 || 0.8),
  w15: Number(args.w15 || FSRS_W[15]),
  w16: Number(args.w16 || FSRS_W[16]),
  w6: Number(args.w6 || FSRS_W[6]),
  sMax: Number(args.sMax || 18)
};
function fsrsDifficultyInit(G, d0mode) {
  if (d0mode === 'linear') return clamp(FSRS_W[4] - FSRS_W[5] * (G - 3), 1, 10);
  return clamp(FSRS_W[4] - Math.exp(FSRS_W[5] * (G - 1)) + 1, 1, 10);
}
function makeFsrs(cfg) {
  const initS = [cfg.initAgain, cfg.initHard, cfg.initGood, cfg.initEasy];
  function schedule(prev, score, elapsed) {
    const reps = (prev && prev.reps) || 0;
    const G = score < cfg.pass ? 1 : (score < cfg.good ? 2 : (score < cfg.easy ? 3 : 4));
    const oldD = prev ? prev.d : 5;
    const oldS = prev ? prev.s : 0;
    let s = oldS, d = oldD;
    if (reps === 0) {
      s = initS[G - 1];
      d = fsrsDifficultyInit(G, cfg.d0);
    } else {
      const R = clamp(Math.pow(1 + 19 * elapsed / (81 * oldS), -0.5), 0, 1);
      if (G === 1) {
        s = Math.min(oldS, FSRS_W[11] * Math.pow(oldD, -FSRS_W[12]) * (Math.pow(oldS + 1, FSRS_W[13]) - 1) * Math.exp(FSRS_W[14] * (1 - R)));
      } else {
        const hard = G === 2 ? cfg.w15 : 1;
        const easy = G === 4 ? cfg.w16 : 1;
        s = oldS * (1 + Math.exp(cfg.w8) * (11 - oldD) * Math.pow(oldS, -FSRS_W[9]) * (Math.exp(FSRS_W[10] * (1 - R)) - 1) * hard * easy);
      }
      d = FSRS_W[7] * fsrsDifficultyInit(3, cfg.d0) + (1 - FSRS_W[7]) * (oldD - cfg.w6 * (G - 3));
      d = clamp(d, 1, 10);
    }
    s = Math.min(s, cfg.sMax);
    if (cfg.easyCap) s = Math.min(s, cfg.maxInterval);
    s = clamp(s, 0.1, 36500);
    const interval = clamp(Math.round((81 * s / 19) * (Math.pow(cfg.req, -2) - 1)), 1, cfg.maxInterval);
    const Rpred = reps === 0 ? 1 : clamp(Math.pow(1 + 19 * elapsed / (81 * oldS), -0.5), 0, 1);
    return { s: Math.round(s * 100) / 100, d: Math.round(d * 100) / 100, reps: reps + 1, interval, G, Rpred };
  }
  return { schedule, cfg };
}

function simulate(mode, opt) {
  const rng = makeRng(SEED);
  const units = [];
  for (let i = 0; i < N; i++) {
    const z = (rng() + rng() + rng() + rng() - 2) / 0.58;
    const theta = clamp(Math.exp(0.27 * z), 0.55, 1.6);
    const H0 = 3.4 / theta;
    const createdDay = Math.floor(rng() * 30);
    units.push({
      theta, H: H0, lastDay: createdDay, nextDay: createdDay, reps: 0,
      sched: null, oldSched: null,
      reviews: 0, lapses: 0, lastScore: 0, lastInterval: 0, stream: (Math.floor(rng() * 0xffffffff) | 0)
    });
  }
  const dailyReviews = new Array(DAYS + 1).fill(0);
  let totalReviews = 0, totalLapses = 0;
  let retSum = 0, retN = 0, tailSum = 0, tailN = 0, lastWindowSum = 0, lastWindowN = 0, predSum = 0, predN = 0;
  let earlyLapses = 0; // 首次复习低分
  let firstN = 0;

  for (let day = 0; day <= DAYS; day++) {
    let dayCount = 0;
    for (let i = 0; i < N; i++) {
      const u = units[i];
      if (u.nextDay > day) continue;
      const elapsed = Math.max(0, day - u.lastDay);
      const pRecall = clamp(Math.exp(-Math.LN2 * elapsed / u.H), 0.02, 0.98);
      retSum += pRecall; retN++;
      if (day >= 120) { tailSum += pRecall; tailN++; }
      if (day >= DAYS - 60) { lastWindowSum += pRecall; lastWindowN++; }

      let st = u.stream;
      const nextRand = () => { st = (st + 0x6D2B79F5) | 0; let t = Math.imul(st ^ (st >>> 15), 1 | st); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      let clozeFirst = 0, clozeRetry = 0, clozeErrors = 0;
      for (let k = 0; k < 3; k++) {
        if (nextRand() < pRecall) clozeFirst++;
        else { clozeErrors++; if (nextRand() < 0.74) clozeRetry++; }
      }
      let flipRemember = 0, flipFuzzy = 0, flipForgot = 0;
      const fr = nextRand();
      if (fr < pRecall * 0.92) flipRemember++;
      else if (fr < pRecall * 0.92 + (1 - pRecall * 0.92) * 0.38) flipFuzzy++;
      else flipForgot++;
      u.stream = st;
      const counts = { clozeTotal: 3, flipTotal: 1, clozeFirst, clozeRetry, clozeErrors, flipRemember, flipFuzzy, flipForgot };
      const score = mode === 'fsrs' && opt.score !== 'old' ? scoreV2(counts) : scoreAttempt147(counts);
      u.reviews++; totalReviews++; dayCount++;
      if (score < 60) { u.lapses++; totalLapses++; }
      if (u.reviews === 1) { firstN++; if (score < 60) earlyLapses++; }

      const q = score / 100;
      const hMax = 150 / u.theta;
      if (score >= 60) u.H = clamp(u.H + u.H * 2.6 * Math.pow(q, 1.2) * (1.12 - 0.32 * u.theta) * Math.max(0, 1 - u.H / hMax), 0.6, hMax);
      else u.H = clamp(u.H * (0.35 + 0.25 * q), 0.6, hMax);
      u.lastScore = score;

      let interval;
      if (mode === 'old') {
        const out = oldSchedule(u.oldSched, counts);
        u.oldSched = { reps: out.reps };
        interval = out.interval;
      } else if (mode === 'v147') {
        const daysLate = Math.max(0, day - u.nextDay);
        const out = newSchedule147(u.sched, score, daysLate);
        u.sched = { s: out.s, d: out.d, reps: out.reps };
        interval = out.interval;
      } else {
        const out = opt.fsrs.schedule(u.sched, score, elapsed);
        if (out.Rpred != null && out.reps > 1) { predSum += out.Rpred; predN++; }
        u.sched = { s: out.s, d: out.d, reps: out.reps };
        interval = out.interval;
      }
      u.lastDay = day;
      u.lastInterval = interval;
      u.nextDay = day + interval;
    }
    dailyReviews[day] = dayCount;
  }

  let endRetSum = 0, avgInterval = 0, mastered = 0, sSum = 0, dSum = 0, sN = 0;
  for (const u of units) {
    endRetSum += clamp(Math.exp(-Math.LN2 * Math.max(0, DAYS - u.lastDay) / u.H), 0.02, 0.98);
    avgInterval += u.lastInterval;
    if (u.lastScore >= 75) mastered++;
    if (u.sched) { sSum += u.sched.s; dSum += u.sched.d; sN++; }
  }
  const warm = dailyReviews.slice(31);
  const sorted = warm.slice().sort((a, b) => a - b);
  return {
    mode, units: N, days: DAYS,
    totalReviews, perUnitPerMonth: totalReviews / N / (DAYS / 30),
    avgDailyLoad: warm.reduce((a, b) => a + b, 0) / Math.max(1, warm.length),
    p95DailyLoad: sorted[Math.floor(sorted.length * 0.95)] || 0,
    maxDailyLoad: Math.max(...warm),
    preReviewRetention: retSum / Math.max(1, retN),
    tailRetention: tailN ? tailSum / tailN : 0,
    last2mRetention: lastWindowSum / Math.max(1, lastWindowN),
    endOfYearRetention: endRetSum / N,
    lapseRate: totalLapses / Math.max(1, totalReviews),
    firstLapseRate: earlyLapses / Math.max(1, firstN),
    avgLastInterval: avgInterval / N,
    masteredRate: mastered / N,
    avgStability: sN ? sSum / sN : 0,
    avgDifficulty: sN ? dSum / sN : 0,
    avgPredRetention: predN ? predSum / predN : 0
  };
}

const A = simulate('old');
const B = simulate('v147');
const fsrsObj = makeFsrs(FSRS_CFG);
const C = simulate('fsrs', { fsrs: fsrsObj, score: args.score || 'v2' });
const pct = (v) => (v * 100).toFixed(1) + '%';
const rows = [
  ['指标', '旧规则', '1.47 记忆分', '2.0 FSRS-4.5'],
  ['知识点数 × 模拟天数', `${A.units} × ${A.days}`, `${B.units} × ${B.days}`, `${C.units} × ${C.days}`],
  ['总复习次数', A.totalReviews, B.totalReviews, C.totalReviews],
  ['每知识点每月复习次数', A.perUnitPerMonth.toFixed(2), B.perUnitPerMonth.toFixed(2), C.perUnitPerMonth.toFixed(2)],
  ['日均复习量', A.avgDailyLoad.toFixed(1), B.avgDailyLoad.toFixed(1), C.avgDailyLoad.toFixed(1)],
  ['日复习量 P95', A.p95DailyLoad, B.p95DailyLoad, C.p95DailyLoad],
  ['日复习量峰值', A.maxDailyLoad, B.maxDailyLoad, C.maxDailyLoad],
  ['到期时平均回忆概率（全程）', pct(A.preReviewRetention), pct(B.preReviewRetention), pct(C.preReviewRetention)],
  ['到期时平均回忆概率（第 120 天后稳态）', pct(A.tailRetention), pct(B.tailRetention), pct(C.tailRetention)],
  ['到期时平均回忆概率（最后 60 天）', pct(A.last2mRetention), pct(B.last2mRetention), pct(C.last2mRetention)],
  ['年末任意时刻回忆概率', pct(A.endOfYearRetention), pct(B.endOfYearRetention), pct(C.endOfYearRetention)],
  ['低分率（<60 分）', pct(A.lapseRate), pct(B.lapseRate), pct(C.lapseRate)],
  ['首次复习低分率', pct(A.firstLapseRate), pct(B.firstLapseRate), pct(C.firstLapseRate)],
  ['年末平均间隔（天）', A.avgLastInterval.toFixed(1), B.avgLastInterval.toFixed(1), C.avgLastInterval.toFixed(1)],
  ['掌握率（最近得分 ≥75）', pct(A.masteredRate), pct(B.masteredRate), pct(C.masteredRate)],
  ['平均稳定性 S（天）', '—', B.avgStability.toFixed(1), C.avgStability.toFixed(1)],
  ['平均难度 D（1–10）', '—', B.avgDifficulty.toFixed(2), C.avgDifficulty.toFixed(2)],
  ['模型预测保持率均值（R>0）', '—', '—', C.avgPredRetention ? pct(C.avgPredRetention) : '—']
];
if (args.brief) {
  const f = (x) => (x * 100).toFixed(1) + '%';
  console.log([
    'w8=' + FSRS_CFG.w8, 'easy=' + FSRS_CFG.easy, 'initEasy=' + FSRS_CFG.initEasy, 'w16=' + FSRS_CFG.w16, 'sMax=' + FSRS_CFG.sMax,
    'C last2m=' + f(C.last2mRetention), 'end=' + f(C.endOfYearRetention), 'P95=' + C.p95DailyLoad, 'lapse=' + f(C.lapseRate),
    'total=' + C.totalReviews, 'int=' + C.avgLastInterval.toFixed(1), 'D=' + C.avgDifficulty.toFixed(2), 'predR=' + f(C.avgPredRetention),
    'first=' + f(C.firstLapseRate), 'mastered=' + f(C.masteredRate),
    '| B last2m=' + f(B.last2mRetention), 'end=' + f(B.endOfYearRetention), 'P95=' + B.p95DailyLoad, 'lapse=' + f(B.lapseRate), 'total=' + B.totalReviews
  ].join(' '));
  process.exit(0);
}
console.log('== 医背 2.0 · 排期与评分同题对照模拟（N=' + N + '，' + DAYS + ' 天）==');
console.log('FSRS 配置: ' + JSON.stringify(FSRS_CFG));
const w = [38, 16, 16, 16];
rows.forEach((r, i) => {
  console.log(String(r[0]).padEnd(w[0]) + String(r[1]).padEnd(w[1]) + String(r[2]).padEnd(w[2]) + String(r[3]));
  if (i === 0) console.log('-'.repeat(w[0] + w[1] + w[2] + w[3]));
});
const checks = [
  ['2.0 稳态保持率（最后60天）≥ 1.47', C.last2mRetention >= B.last2mRetention - 0.005],
  ['2.0 稳态保持率不低于旧规则', C.last2mRetention >= A.last2mRetention - 0.005],
  ['2.0 年末任意时刻回忆概率 ≥ 1.47', C.endOfYearRetention >= B.endOfYearRetention - 0.005],
  ['2.0 日复习 P95 ≤ 1.47 的 1.10 倍且 ≤ 旧规则', C.p95DailyLoad <= B.p95DailyLoad * 1.10 && C.p95DailyLoad <= A.p95DailyLoad * 1.02],
  ['2.0 低分率不高于 1.47（≤ +0.5pp）', C.lapseRate <= B.lapseRate + 0.005],
  ['2.0 总复习次数 ≤ 1.47 的 1.15 倍', C.totalReviews <= B.totalReviews * 1.15]
];
console.log('\n校验（相对 1.47）：');
checks.forEach(([t, ok]) => console.log('  ' + (ok ? 'PASS' : 'FAIL') + '  ' + t));
module.exports = { scoreAttempt147, scoreV2, bandOf147, bandV2, newSchedule147, oldSchedule, makeFsrs, FSRS_CFG, FSRS_W, simulate };

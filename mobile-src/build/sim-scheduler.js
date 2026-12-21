#!/usr/bin/env node
'use strict';
/* ============================================================
   医背 1.47 · 记忆分排期模拟器（离线自检脚本，不参与网页构建）
   - 12,000 个知识点 × 365 天，同一批“学生/知识点”配对比较：
     A) 旧规则：errors=0 → X+3；1 → X+1；≥2 → 1
     B) 新系统：作答百分制评分 + 稳定性/难度双状态排期（与网页端 __m147 同一公式）
   - 学生记忆模型：每个知识点有真实半衰期 H（天），到期日回忆概率
     p = 2^(-elapsed/H)；每次作答按 p 采样 3 空 + 1 翻面；高分使 H 增长、低分回落。
   运行：node build/sim-scheduler.js [--n=12000] [--days=365] [--seed=20261221]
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

/* ---------- 评分：与网页端 __m147ScoreAttempt 同一公式 ---------- */
function scoreAttempt(counts) {
  const total = counts.clozeTotal + counts.flipTotal;
  if (!total) return 0;
  let sum = 0;
  sum += counts.clozeFirst * 1.0;      // 填空一次答对
  sum += counts.clozeRetry * 0.4;      // 答错后本遍补对 / 看过提示
  sum += counts.flipRemember * 1.0;    // 翻面：记得
  sum += counts.flipFuzzy * 0.5;       // 翻面：模糊
  // 翻面忘记 / 未评价 / 填错未补 => 0
  return Math.round((sum / total) * 100);
}
function bandOf(score) {
  if (score >= 90) return '稳固';
  if (score >= 75) return '良好';
  if (score >= 60) return '及格';
  if (score >= 40) return '薄弱';
  return '生疏';
}

/* ---------- 新排期：与网页端 __m147ScheduleNext 同一公式 ---------- */
function newSchedule(prev, score, daysLate) {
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
    /* 饱和式增长：接近各自难度对应的稳定上限时增速放缓（Smax 随难度 D 下降）；
       60–74 分的“勉强及格”只给很小的增长，避免把不稳的记忆推得太远 */
    const sMax = Math.max(8, 23 - 1.35 * d);
    let grow = Math.pow(q, 1.5) * (2.05 - 0.11 * d) * Math.max(0, 1 - s / sMax);
    if (score < 75) grow *= 0.3;
    const latePenalty = 1 - Math.min(0.30, 0.07 * Math.max(0, daysLate || 0));
    sNew = s * Math.max(1, (1 + grow) * latePenalty);
  } else {
    /* 不及格：稳性回落到很小、次日重来 */
    sNew = clamp(s * (0.25 + 0.002 * score), 0.5, 1.2);
  }
  sNew = clamp(sNew, 0.5, 365);
  const interval = clamp(Math.round(sNew), 1, 365);
  return { s: Math.round(sNew * 100) / 100, d, reps: reps + 1, interval };
}

/* ---------- 旧规则排期 ---------- */
function oldSchedule(prev, counts) {
  const X = prev ? prev.reps : 0;
  const errors = counts.clozeErrors + counts.flipFuzzy + counts.flipForgot * 2;
  let interval;
  if (errors === 0) interval = X + 3;
  else if (errors === 1) interval = X + 1;
  else interval = 1;
  return { reps: X + 1, interval: Math.max(1, Math.round(interval)), errors };
}

function simulate(mode) {
  const rng = makeRng(SEED);
  const units = [];
  for (let i = 0; i < N; i++) {
    // theta：越大越难（0.55~1.6，近似对数正态）
    const z = (rng() + rng() + rng() + rng() - 2) / 0.58; // sum of 4 uniforms: std ≈ 0.577
    const theta = clamp(Math.exp(0.27 * z), 0.55, 1.6);
    const H0 = 3.4 / theta;                        // 初始真实半衰期（天）：均值约 3.4 天
    const createdDay = Math.floor(rng() * 30);     // 前 30 天陆续录入
    units.push({
      theta, H: H0, lastDay: createdDay, nextDay: createdDay, reps: 0,
      sched: null, oldSched: null,
      reviews: 0, lapses: 0, lastScore: 0, lastInterval: 0, stream: (Math.floor(rng() * 0xffffffff) | 0)
    });
  }
  // 每个单位一条作答随机数流：第 k 次复习时 A/B 消耗同一组随机数（公共随机数配对比较）
  const dailyReviews = new Array(DAYS + 1).fill(0);
  let totalReviews = 0, totalLapses = 0;
  let retSum = 0, retN = 0;
  let tailSum = 0, tailN = 0;
  let lastWindowSum = 0, lastWindowN = 0;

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

      // ---- 采样本次作答（3 空 + 1 翻面）----
      let st = u.stream;
      const nextRand = () => { st = (st + 0x6D2B79F5) | 0; let t = Math.imul(st ^ (st >>> 15), 1 | st); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      let clozeFirst = 0, clozeRetry = 0, clozeErrors = 0;
      for (let k = 0; k < 3; k++) {
        if (nextRand() < pRecall) clozeFirst++;
        else {
          clozeErrors++;
          if (nextRand() < 0.74) clozeRetry++;   // 多数人会回头改对（但本次仍计错）
        }
      }
      let flipRemember = 0, flipFuzzy = 0, flipForgot = 0;
      const fr = nextRand();
      if (fr < pRecall * 0.92) flipRemember++;
      else if (fr < pRecall * 0.92 + (1 - pRecall * 0.92) * 0.38) flipFuzzy++;
      else flipForgot++;
      u.stream = st;
      const counts = { clozeTotal: 3, flipTotal: 1, clozeFirst, clozeRetry, clozeErrors, flipRemember, flipFuzzy, flipForgot };
      const score = scoreAttempt(counts);
      u.reviews++; totalReviews++; dayCount++;
      if (score < 60) { u.lapses++; totalLapses++; }

      // ---- 学生真实记忆更新（半衰期）：越接近该知识点的记忆上限，增长越慢 ----
      const q = score / 100;
      const hMax = 150 / u.theta;
      if (score >= 60) u.H = clamp(u.H + u.H * 2.6 * Math.pow(q, 1.2) * (1.12 - 0.32 * u.theta) * Math.max(0, 1 - u.H / hMax), 0.6, hMax);
      else u.H = clamp(u.H * (0.35 + 0.25 * q), 0.6, hMax);
      u.lastScore = score;
      u.lastDay = day;

      // ---- 排期 ----
      let interval;
      if (mode === 'old') {
        const out = oldSchedule(u.oldSched, counts);
        u.oldSched = { reps: out.reps };
        interval = out.interval;
      } else {
        const daysLate = Math.max(0, day - u.nextDay);
        const out = newSchedule(u.sched, score, daysLate);
        u.sched = { s: out.s, d: out.d, reps: out.reps };
        interval = out.interval;
      }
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
    totalReviews,
    perUnitPerMonth: totalReviews / N / (DAYS / 30),
    avgDailyLoad: warm.reduce((a, b) => a + b, 0) / Math.max(1, warm.length),
    p95DailyLoad: sorted[Math.floor(sorted.length * 0.95)] || 0,
    maxDailyLoad: Math.max(...warm),
    preReviewRetention: retSum / Math.max(1, retN),
    tailRetention: tailSum / Math.max(1, tailN),
    last2mRetention: lastWindowSum / Math.max(1, lastWindowN),
    endOfYearRetention: endRetSum / N,
    lapseRate: totalLapses / Math.max(1, totalReviews),
    avgLastInterval: avgInterval / N,
    masteredRate: mastered / N,
    avgStability: sN ? sSum / sN : 0,
    avgDifficulty: sN ? dSum / sN : 0
  };
}

const A = simulate('old');
const B = simulate('new');
const pct = (v) => (v * 100).toFixed(1) + '%';
const rows = [
  ['指标', '旧规则（X+3 / 1+X / 1）', '新系统（记忆分 + 稳定性）'],
  ['知识点数 × 模拟天数', `${A.units} × ${A.days} 天`, `${B.units} × ${B.days} 天`],
  ['总复习次数', A.totalReviews, B.totalReviews],
  ['每知识点每月复习次数', A.perUnitPerMonth.toFixed(2), B.perUnitPerMonth.toFixed(2)],
  ['日均复习量', A.avgDailyLoad.toFixed(1), B.avgDailyLoad.toFixed(1)],
  ['日复习量 P95', A.p95DailyLoad, B.p95DailyLoad],
  ['日复习量峰值', A.maxDailyLoad, B.maxDailyLoad],
  ['到期时平均回忆概率（全程）', pct(A.preReviewRetention), pct(B.preReviewRetention)],
  ['到期时平均回忆概率（第 120 天后稳态）', pct(A.tailRetention), pct(B.tailRetention)],
  ['到期时平均回忆概率（最后 60 天）', pct(A.last2mRetention), pct(B.last2mRetention)],
  ['年末任意时刻回忆概率', pct(A.endOfYearRetention), pct(B.endOfYearRetention)],
  ['低分率（<60 分）', pct(A.lapseRate), pct(B.lapseRate)],
  ['年末平均间隔（天）', A.avgLastInterval.toFixed(1), B.avgLastInterval.toFixed(1)],
  ['掌握率（最近得分 ≥75）', pct(A.masteredRate), pct(B.masteredRate)],
  ['平均稳定性 S（天）', '—', B.avgStability.toFixed(1)],
  ['平均难度 D（1–10）', '—', B.avgDifficulty.toFixed(2)]
];
console.log('== 医背 1.47 · 记忆分排期模拟（N=' + N + '，' + DAYS + ' 天）==');
const w = [36, 24, 26];
rows.forEach((r, i) => {
  console.log(String(r[0]).padEnd(w[0]) + String(r[1]).padEnd(w[1]) + String(r[2]));
  if (i === 0) console.log('-'.repeat(w[0] + w[1] + w[2]));
});
const checks = [
  ['稳态保持率（最后60天）不低于旧规则', B.last2mRetention >= A.last2mRetention - 0.005],
  ['年末任意时刻回忆概率更高', B.endOfYearRetention >= A.endOfYearRetention],
  ['日复习 P95 不高于旧规则的 1.08 倍', B.p95DailyLoad <= A.p95DailyLoad * 1.08],
  ['低分率与旧规则基本持平（差值 ≤ 0.5 个百分点）', B.lapseRate <= A.lapseRate + 0.005],
  ['总复习次数不多于旧规则', B.totalReviews <= A.totalReviews]
];
console.log('\n校验：');
checks.forEach(([t, ok]) => console.log('  ' + (ok ? 'PASS' : 'FAIL') + '  ' + t));
module.exports = { scoreAttempt, bandOf, newSchedule, oldSchedule };

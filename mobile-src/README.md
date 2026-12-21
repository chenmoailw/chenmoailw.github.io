# 医背 · 移动端 PWA（1.47）

面向 iPhone（CSS 402×874，兼容 ≤820px）的移动端壳工程。以 `build/base-1.33.html` 为只读基线，由 `build/transform.js` 注入各层适配，生成单文件 PWA `index.html`。

**AI 工作前必读在 `build/transform.js` 的 `BRIEF_SECTION`（也会内嵌到生成的 index.html 的 `#ai-work-brief`）。交接总说明见外层 `AI_HANDOFF.md`。**

## 快速命令（Node ≥ 18，无第三方依赖）

```bash
npm run build                     # 读取 build/base-1.33.html → index.html（离线可构建）
npm run verify                    # 静态自检：版本 / AI 必读 / 主题·排期·通知标记 / manifest / sw
node build/sim-scheduler.js       # 记忆分排期模拟（12000 条 × 365 天，应全 PASS；最近报告 build/sim-report-1.47.txt）
npm run pack:web -- ../app-web    # 生成可直接部署的 web 目录（manifest.json）
python3 -m http.server 8080 -d ../app-web   # 本地预览
```

## 目录

- `build/base-1.33.html`：只读基线，不直接改。
- `build/transform.js`：构建脚本；负责 patchMobile、注入 CSS/JS、AI 必读、版本/标题/缓存号同步，以及 1.47 排期结算与数据规范化补丁。
- `build/prepare-web.js`：整理部署目录，把 manifest 引用统一为 `manifest.json`。
- `build/verify.js`：无依赖自检（1.47）。
- `build/sim-scheduler.js` / `build/sim-report-1.47.txt`：排期模拟脚本与报告（不参与构建）。
- `src/mobile.css`、`src/mobile.js`：基础适配、知识库/编辑/抽背/转场/滑动等；1.47 改写页面转场与左缘右滑曲线。
- `src/theme143.*`、`theme144.*`、`theme145.*`：1.43–1.46 各视觉/行为层；1.47 起作为「经典」外观基础保留。
- `src/theme147.css`：静笺 Quiet Folio 外观层（默认主题）+ 两主题共用新动效 + 新主题弹窗 UI。
- `src/theme147.js`：版本串统一补丁。
- `src/hook147.js`：外观主题管理（静笺 6 色 / 经典）、记忆分与稳定性排期、设置文案、导航线性图标。
- `src/hook144.js`、`src/hook145.js`：导航果冻引擎、长按拖动、切页状态、通知桥（1.47 通知 payload 增加 dueToday/nextDue/nextDate 兜底）。
- `sw.js` / `manifest.webmanifest` / `icon-192.png` / `icon-512.png`：PWA 外壳与图标。缓存名 `yibei-1.47-v1`。

## 当前不可回退要点（1.47）

1. 两套外观：folio「静笺」（默认；6 种强调色 teal/indigo/plum/clay/olive/ink）与 classic「经典」（原圆章波普 + 3D 果冻导航）；存储 `yibei_v147_style`；原 7 套颜色主题已删除。
2. 页面转场=轻量交叉淡切（无全屏封面/整页压暗）；左缘右滑=子层跟手右移、上级层 −24px→0 浮现；Tab 切换淡入上浮；开关标准结构保留（folio 松青轨）。
3. 记忆分排期：评分（填空 1 / 补对 0.4 / 未对 0；翻面 1 / 0.5 / 0；百分制）与稳定性/难度公式见 `hook147.js.__m147ScheduleAfterReview`，与 `sim-scheduler.js` 完全一致；不要擅自改公式。
4. 用户数据不清；版本 1.47；改完必须真实运行验证；1.47 只发网页版，IPA 等用户通知再上。

## 发布

源码同步于 `chenmoailw/chenmoailw.github.io` 的 `mobile-src/`，推 `main` 由 Actions 重建并发布 GitHub Pages。iOS 壳每次启动自动从线上拉取新版 `index.html`，只改网页无需重打 IPA。详细步骤与验收清单见外层 `AI_HANDOFF.md`。

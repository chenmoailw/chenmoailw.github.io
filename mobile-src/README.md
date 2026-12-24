# 医背 · 移动端 PWA 源码（1.51）

面向 iPhone（CSS 402×874，兼容 ≤820px）的移动端壳工程。以 `build/base-1.33.html` 为只读基线，由 `build/transform.js` 注入各层适配，生成单文件 PWA `index.html`。

**AI 工作前必读在 `build/transform.js` 的 `BRIEF_SECTION`（也会内嵌到生成的 index.html 的 `#ai-work-brief`）。**

## 快速命令（Node ≥ 18，无第三方依赖）

```bash
npm run build                     # 读取 build/base-1.33.html → index.html（离线可构建）
npm run verify                    # 静态自检：版本 / AI 必读 / 五主题 / 三级上下级 / 通知等标记
node build/sim-scheduler.js       # 记忆分排期模拟（12000 条 × 365 天，应全 PASS）
npm run pack:web -- ../app-web    # 生成可直接部署的 web 目录（manifest.json）
python3 -m http.server 4173 -d .  # 本地预览 http://127.0.0.1:4173/index.html
```

浏览器端回归位于外层 `../qa/e2e151.cjs`（175 项断言，含 A–F 历史回归与 1.51 专项）、`../qa/shoot150.cjs`（五主题截图）——需要 Playwright 与 Chromium，不在本目录内。

## 目录

- `build/base-1.33.html`：只读基线，不直接改。
- `build/transform.js`：构建脚本；注入 CSS/JS、AI 必读、五主题能力、标题卡与版本/标题/缓存号同步。
- `build/prepare-web.js`：整理部署目录，把 manifest 引用统一为 `manifest.json`。
- `build/verify.js`：无依赖自检（1.51）。
- `build/sim-scheduler.js` / `build/sim-report-1.47.txt`：排期模拟脚本与报告（不参与构建）。
- `src/mobile.css`、`src/mobile.js`：基础适配、知识库/编辑/抽背/转场/滑动等。
- `src/theme143.*`、`theme144.*`、`theme145.*`：1.43–1.46 各视觉/行为层；1.47 起作为「经典」外观基础保留。
- `src/theme147.css` / `theme147.js`：静笺 Quiet Folio 外观层 + 新动效 + 主题弹窗基础 UI。
- `src/hook147.js`：外观主题管理（静笺/经典）、记忆分与稳定性排期、导航线性图标。
- `src/hook144.js`、`src/hook145.js`：导航果冻引擎、通知桥（1.50 继续复用）。
- `src/hook148.js`：五主题注册（静笺/青岚/经典/极光/手账）、日夜切换、FSRS 评分、备忘录；1.50 新主题接入。
- `src/hook149.js`：1.49 行为层（提醒/统计/唯一编号/图片手动翻面），1.50 改为三级缩进与唯一改名入口。
- `src/hook150.js`（1.50 新增）：回车同级、上下级按钮「下级/上级」文字、日月变形 SVG 结构与状态监听。
- `src/theme148.css`、`theme149.css`：青岚/夜间与 1.49 视觉层。
- `src/theme150.css`（1.50 新增，约 1700 行）：全局大标题卡、上下级按钮、太阳/月牙 Orb 全局动画 + 极光、手账两套完整皮肤 + 对比度修复。
- `src/hook151.js` / `src/theme151.css`（1.51 新增）：知识点随机徽章、未设题递归角标、图片放大层、行首整级退格、挖空跳过标点、备忘录悬浮按钮与待办角标、字体颜色 A 联动、静笺/青岚/极光三主题专属导航与灵动岛设置卡。
- `sw.js` / `manifest.webmanifest` / `icon-192.png` / `icon-512.png`：PWA 外壳与图标。缓存名 `yibei-1.51-v1`（版本号 1.51）。

## 当前不可回退要点（1.51）

1. **五套外观**：`folio` 静笺（6 种强调色）、`qinglan` 青岚、`classic` 经典、`aurora` 极光、`paper` 手账；存储键 `yibei_v147_style`（`{theme, accent, mode}`），`body.dataset.ybTheme` 对 `qinglan` 映射回 `folio` 以复用旧样式，而 `aurora/paper` 使用真实 theme id。
2. **主题是完整 UI 设计差异**，不允许只换配色；新增组件需在五主题 × 日/夜下检查对比度。
3. **三级上下级**：`MAX_INDENT_LEVEL=2`（0/1/2 对应第 1/2/3 级），每级 2 个全角空格 `\u3000\u3000`；只作用于顶层正文行，标题行与列表项除外；回车默认同级；按钮 disabled 状态由选区实时同步。
4. **日夜按钮**：`#v2SkinOrb.v150-orb` 内 `.v150-orb-core`（日间深色月牙 / 夜间浅色太阳）、`.v150-orb-bite`（用按键底色切出月牙）、`.v150-orb-rays`、`.v150-orb-morph`；日间浅色按键底、夜间深色按键底；过渡约 0.62s；只在五个主界面显示。`data-yb-orb-icon="moon|sun"` 标记当前图标。
5. **唯一改名入口**：`#folderLocation .v149-folder-current-rename`；`#unitList .folder-row` 内不得再生成 `.v149-folder-rename`（`renderSidebar` 中按行排除 `.folder-current` 清理）。
6. **记忆分排期**：评分与稳定性公式见 `hook147.js.__m147ScheduleAfterReview`，与 `sim-scheduler.js` 一致；不要擅自改公式。
7. **数据兼容**：不清理 `yibei_v1_state`（schema 3）、`yibei_v2_memo_v1`、`yibei_v149_todo_reminders_v1` 等用户数据。
8. **版本规则**：每次迭代默认 +0.01；同步标题、胶囊、manifest、sw 缓存名、package.json、README 与 AI 必读。

## 发布

推送到 `chenmoailw/chenmoailw.github.io` 的 `main` 后，Actions 用本目录重建并发布 Pages；根目录成品由工作流生成回写。iOS 仓库每次启动从线上拉取最新 `index.html`，仅改网页无需重打 IPA；原生壳需要随版本打新 IPA 时再改 `yibei-ios`。

# 医背 2.0「青岚」· 移动端 PWA 源码（网页先行版）

面向 iPhone（CSS 402×874，兼容 ≤820px）的单文件网页应用。以 `build/base-1.33.html` 为只读基线，由 `build/transform.js` 注入各层适配，生成 `index.html`。2.0 在 1.47 基础上重做视觉、交互与排期，新增「备忘录」（待办 / 备忘 / 画板），并保留**回退 1.47 原版**的入口。

**工作前必读**：`build/brief-200.txt`（会被构建注入 `#ai-work-brief`，约 6200 字符）。外层说明：`../AI_HANDOFF.md`。旧 1.47 与它的 AI 必读原样保存在 `../legacy-1.47/` 与旧交接包；legacy 页尾仅追加独立「← 返回 2.0」按钮（不改旧逻辑/旧必读）。

## 快速命令（Node ≥ 18，无第三方依赖）

```bash
npm run build          # node build/transform.js → index.html（离线可构建）
npm run verify         # 2.0 静态自检（标题/必读/评分/FSRS/回退/legacy/sw/manifest/qa）
npm run sim            # FSRS-4.5 评分排期模拟（12000 条 × 365 天，6 项应全 PASS）
npm run pack:web      # 生成 ../app-web（含 legacy-1.47/；manifest → manifest.json）
cd .. && node qa/serve-web.mjs      # 本地预览 http://127.0.0.1:8765/
cd .. && node ./qa/e2e.mjs          # 端到端（需要 Node ≥ 22 + Edge/Chrome）
```

本机若没有全局 Node，可用 DSH 自带：`C:\Users\辰辰北\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。

## 目录

| 路径 | 作用 |
| --- | --- |
| `build/base-1.33.html` | 只读基线（468 KB），不要直接改。 |
| `build/transform.js` | 定点改写基线：注入全部 CSS/JS 层（含 `theme200.css` / `hook200.js`）、PWA 元信息、标题版本与 AI 必读。 |
| `build/brief-200.txt` | **2.0 版 AI 必读**（旧的 1.47 内联必读已随之替换；旧原件在 legacy 页里）。 |
| `build/prepare-web.js` | 打包 `app-web/`，校验并携带 `../legacy-1.47/`。 |
| `build/verify.js` | 2.0 静态断言。 |
| `build/sim-scheduler-v2.js` | 新旧评分与 FSRS-4.5 同题对照模拟（输出见外层 `qa`/交接文档）。 |
| `build/sim-scheduler.js`、`sim-report-1.47.txt` | 1.47 历史模拟与报告，仅存档参考。 |
| `src/mobile.css`、`src/mobile.js` | 基础适配、知识库/编辑/抽背/转场（`PAGE_DUR=340`）等；保留。 |
| `src/theme143.*` ~ `theme145.*`、`theme147.*`、`hook147.js`、`hook144.js`、`hook145.js` | 1.4x 基线层；`hook200.js` 运行期覆盖外观/评分/排期。 |
| `src/theme200.css` | **2.0「青岚」视觉**：日/夜双皮肤、五 Tab 导航胶囊、知识库/抽背/统计/设置/我的重绘、备忘录三页签 + 画板 UI、动效与夜间可读性补丁。 |
| `src/hook200.js` | **2.0 行为**：外观切换（延迟落定修复）、评分 2.0、FSRS-4.5 排期、备忘录数据/DOM/画板、版本串、导航注入 `备忘` 入口与调试接口。 |
| `sw.js` / `manifest.webmanifest` / `icon-*.png` | PWA 外壳；缓存 `yibei-2.0-v1`，manifest 2.0 名称/描述/主题色。 |

## 2.0 关键约定

1. **五 Tab**：知识库 / 抽背 / 复习档案 / **备忘** / 我的；Tab 等分（非中央加号）。备忘入口用铅笔图标与「备忘」文字，点击切换 `body[data-view="memo"]`。
2. **外观**：青岚·日间 + 墨青·夜间，同一语义变量 `--f-*` 双值；`localStorage['yibei_v2_style_v1']`。切换点选后先播卡片落定动画，约 380ms 才一次性写皮肤并应用（修复「未点完背面已换肤」）；460ms 收尾。默认无记录时按当地时段 19:00–06:00 夜间、其余日间。
3. **备忘数据**（新键，不混入 `yibei_v1_state`）：`yibei_v2_memo_v1 = {v:1, notes:[], todos:[], drawings:[]}`；首次写入 1 条欢迎备忘 + 3 条示例待办。画板 720×960 canvas，Pointer Events + 5 色 3 粗细 + 橡皮/撤销/清空，自动 dataURL 保存。旧备份导出/导入不覆盖该键（已知边界）。
4. **评分 2.0**：填空一次对 1.0 / 提示后对 0.6 / 错后补对 0.4 / 直接看答案 0.1；翻面记得 1.0 / 模糊 0.5 / 忘记或未评价 0 / 提示后记得 0.6；百分制。替换 `__m147ScoreAttempt` 等入口。
5. **FSRS-4.5 排期**：`__v2FsrsSchedule` / `__v2ScheduleAfterReview` 覆盖 hook147；`unit.sched={s,d,reps,last}` 兼容旧 `last` 缺省；S≤18、desired retention 0.9、间隔 1–365 天；默认权重与公式在 `hook200.js` §2 与必读。离线模拟 6/6 PASS（换得更高长期保持率，代价是总复习约 +5.5% vs 1.47；不是真人实验）。
6. **可回退**：`app-web/legacy-1.47/index.html` 是原版独立副本（无 2.0 注入）；我的 →「回退 1.47」在新标签打开它；原版数据键、知识数据、外观原样留在同源 localStorage。新版本 2.0 的备忘录/皮肤只用新键，回退不丢。原版页尾新增独立 `#yibeiBackTo20`「← 返回 2.0」按钮（`location.href='../index.html'`），回退后有明确回路；旧内容逐字节不变（仅追加）。
7. **版本**：标题/角标/设置/备份文件名全部统一 2.0；`sw.js` 缓存号 2.0。**iOS 2.0 build 200 已构建成功**（`chenmoailw/yibei-ios` 提交 `2f14fe8`，Actions run `50827974470` success，Release [`v2.0-21`](https://github.com/chenmoailw/yibei-ios/releases/tag/v2.0-21)）：`yibei-2.0-ios-unsigned.ipa` 3,933,327 字节，SHA-256 `384d85df…2d4fc985f`；已解包确认 IPA 同时内置根 2.0 页面（与线上同 SHA-256）与 `legacy-1.47/index.html`（与本地回退副本同 SHA-256），`Info.plist` 2.0/200，离线回退和返回按钮可用（真机安装需用户自签复核）。

## 验证

- 静态：`npm run verify` 全 PASS；`npm run sim` 6/6 PASS。
- 端到端：`../qa/e2e.mjs` → **74 PASS / 0 FAIL**（真实无头 Edge；本地静态服务器；覆盖主题延迟切换、抽背 FSRS、备忘/画板、回退 1.47 与真实点击原版「← 返回 2.0」返回 2.0）。报告与截图见 `../qa/e2e-output.txt`、`../qa/shots/`。

## 发布（已上线）

推 `main` 由 GitHub Actions 重建发布 GitHub Pages；2.0 专用工作流为 `.github/workflows/deploy.yml`。已被用户批准并推送到 `chenmoailw/chenmoailw.github.io` main：`2103b63`（2.0 首发）→ `0c74c8b`（Actions bot 构建回写）→ `6263cf5`（回退按钮 + e2e 74 + README，部署验证 head）。Actions run `50827825692` 与 Pages run `50827823789` 均 success；线上 <https://chenmoailw.github.io/> 已是 2.0，`legacy-1.47/index.html` 已含返回按钮，离线回退页已随 IPA 打包并逐文件校验。其后 `09c9e04` 仅同步本 README 的上线状态（`[skip ci]` 文档提交，不改成品）。不要在未更新 workflow 校验时用旧 1.47 断言发布 2.0。详见 `../AI_HANDOFF.md` §6。

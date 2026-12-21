# 医背 · 移动端 PWA（线上站点仓库）

线上地址：<https://chenmoailw.github.io/>

当前版本：**2.0「青岚」**（2026-12-21）

- 根目录的 `index.html` / `sw.js` / `manifest.json` / 图标 是已构建好的可部署成品（与 `mobile-src/` 一致）。
- `legacy-1.47/` 是完整保留的 1.47 原版，用于从 2.0「我的 → 回退 1.47」随时回退；原版底部也可返回 2.0。
- `mobile-src/` 是完整源码（自包含离线构建：`build/base-1.33.html` 随仓携带，无需联网取基线）。2.0 的新增逻辑在 `src/hook200.js`、`src/theme200.css`，新 AI 必读在 `build/brief-200.txt`。
- `qa/` 是零依赖的本地预览与真实浏览器端到端验收脚本（`serve-web.mjs` / `e2e.mjs` / `cdp.mjs`）。
- 推送到 `main` 后，`.github/workflows/deploy.yml` 会用 `mobile-src/` 重新构建、校验并提交回根目录，再由 GitHub Pages 发布（提交带 `[skip ci]` 防止循环）。
- `yibei-ios` 仓库的未签名 IPA 构建会在构建时从本仓库线上地址拉取最新移动端网页。

## 2.0「青岚」要点

- **五 Tab 导航**：知识库 / 抽背 / 复习档案 / **备忘** / 我的。备忘录含可勾选待办、可搜索编辑的笔记、可自由手绘的画板（多色、粗细、橡皮、撤销、自动保存）。
- **青岚 · 日间 / 墨青 · 夜间** 两套完整外观；主题切换先完成落定动画（约 380ms）再整体换肤，期间防连点；夜间逐屏修过对比度。
- **评分 2.0 + FSRS-4.5 排期**：按「一次答对 / 提示后对 / 错后补对 / 看答案、翻面记忆程度」给 0–100 记忆分；FSRS 以 0.9 目标保持率估算稳定度 S、难度 D 与下次间隔；带旧数据兼容字段，可回退。
- 重排归纳夹 → 知识点的层级与版面、按钮尺寸/位置与按压反馈、页面转场与底部导航胶囊动效；精简多处冗长文案。
- 备忘录/画板保存在本机 `localStorage['yibei_v2_memo_v1']`，外观保存在 `yibei_v2_style_v1`，不写入、不修改原版 `yibei_v1_state`。旧备份导出/导入只处理 `yibei_v1_state`；回退 1.47 不会删除 2.0 新键。
- FSRS 使用公开预训练权重与 0.9 目标保持率；离线模拟是合成数据，不代表临床或真人实验结论。

## 本地命令（Node ≥ 18；端到端需 Node ≥ 22 + 本机 Edge/Chrome）

```bash
cd mobile-src
node build/transform.js      # 重建 index.html
node build/verify.js         # 静态自检
node build/sim-scheduler-v2.js  # FSRS 排期模拟（6 项应全 PASS）
```

在仓库根目录：`node qa/serve-web.mjs` 本地预览；`node qa/e2e.mjs` 真实无头浏览器 74 项验收（日/夜切换、备忘、抽背评分、主题时序、回退 1.47 及原版「← 返回 2.0」入口等，全部应 PASS）。

# 医背 · 移动端 PWA（线上站点仓库）

线上地址：<https://chenmoailw.github.io/>

当前版本：**1.48**（2026-12-22）

- 根目录的 `index.html` / `sw.js` / `manifest.json` / 图标是已构建好的可部署成品（与 `mobile-src/` 一致）。
- `mobile-src/` 是完整源码（自包含离线构建：`build/base-1.33.html` 随仓携带，无需联网取基线）。1.48 从 1.47 原版出发，新增逻辑在 `src/hook148.js`、`src/theme148.css`，由 `build/transform.js` 在构建时注入。
- 推送到 `main` 后，`.github/workflows/deploy.yml` 会用 `mobile-src/` 重新构建、校验并提交回根目录，再由 GitHub Pages 发布（提交带 `[skip ci]` 防止循环）。
- `yibei-ios` 仓库的未签名 IPA 构建会在构建时从本仓库线上地址拉取最新移动端网页（仅根 `index.html` 单文件即可离线运行）。
- 2.0 的旧状态保留在 Git 历史与 tag `archive-v2.0-web` 中；线上自 1.48 起只保留旧版式主线。

## 1.48 要点

- **回到 1.47 的版式与交互**：知识库、抽背、复习档案、我的沿用熟悉布局，底部导航为「知识库 / 抽背 / 复习档案 / 备忘 / 我的」。
- **保留新评分 + FSRS-4.5 排期**：0–100 记忆分、稳定度 S、难度 D、到期间隔与目标保持率 90%；结果卡会显示记忆分、档位与下次复习。
- **备忘录**：待办（增删改、勾选、筛选）、笔记（搜索、编辑、自动保存）、画板（多色、粗细、橡皮、撤销、自动保存）全部保留。数据存 `localStorage['yibei_v2_memo_v1']`，与 2.0 兼容。
- **主题**：主题弹窗中可选「静笺 / 青岚 / 经典」，三套都有日间 / 夜间切换；静笺保留 6 个强调色。选择存 `yibei_v147_style`。
- **数据兼容**：核心数据仍是 `localStorage['yibei_v1_state']`。升级只读原键，不删 2.0 备忘录/主题键。网页与未签名 IPA 共用同一份 1.48 单文件。

## 本地命令（Node ≥ 18）

```bash
cd mobile-src
node build/transform.js   # 重建 index.html
node build/verify.js      # 静态自检（全部 PASS）
node build/prepare-web.js ../app-web  # 可选：整理出静态部署目录
```

如需本地预览，可把根目录（本仓库）或 `mobile-src/` 用任意静态服务器打开。1.48 的端到端验收 80/0、六种主题各完成一次完整抽背 6/6，详见随发布交付的 QA 报告。

## 1.48 验收与发布记录

- 网页成品：`index.html` 1,609,906 bytes，SHA-256 `05195DF7893D201FE2F3765D3E6E8D636A7344B1034B02E26AC5C359666829CB`（`app-web/index.html`，与构建产物一致）。
- Service Worker 缓存名 `yibei-1.48-v1`；根页面为单文件离线应用（1.37 MB 左右纯文本），不依赖 `mobile-src/` 在线加载。
- 版本号：页面标题 `医背 1.48 · 医学生的抽背备忘录（移动端）`，manifest `1.48`。

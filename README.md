# 医背 · 移动端 PWA（线上站点仓库）

线上地址：https://chenmoailw.github.io/

当前版本：**1.47**（2026-12-21）

- 根目录的 `index.html` / `sw.js` / `manifest.json` / 图标 是已构建好的可部署成品（与 `mobile-src/` 一致）。
- `mobile-src/` 是完整源码（1.47 起自包含离线构建：`build/base-1.33.html` 随仓携带，无需联网取基线）。
- 推送到 `main` 后，`.github/workflows/deploy.yml` 会用 `mobile-src/` 重新构建、校验并提交回根目录，再由 GitHub Pages 发布（提交带 `[skip ci]` 防止循环）。

## 1.47 要点

- 双外观主题：静笺 Quiet Folio（默认，6 种强调色可换）与经典圆章波普；原 7 套颜色主题删除。
- 全站新动效：轻量交叉淡切转场、左缘右滑跟手、答题判定、翻面 3D 翻入、开关回弹、柱图生长。
- 新评分与排期：0–100 记忆分 + 稳定性/难度双状态排期（模拟见 `mobile-src/build/sim-report-1.47.txt`）。
- 复习提醒修复：通知 payload 增加 `dueToday/nextDue/nextDate` 兜底，当天清空不再导致次日无通知。
- 本地命令（Node ≥ 18，无第三方依赖）：

```bash
cd mobile-src
node build/transform.js      # 重建 index.html
node build/verify.js         # 静态自检
node build/sim-scheduler.js  # 排期模拟（应全 PASS）
node build/prepare-web.js ../dist   # 可选：整理为部署目录
```

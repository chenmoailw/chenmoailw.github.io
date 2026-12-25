# 医背 · 移动端 PWA（线上站点仓库）

线上地址：<https://chenmoailw.github.io/>

当前版本：**1.53**（2026-12-26）

- 根目录的 `index.html` / `sw.js` / `manifest.json` / 图标是已构建好的可部署成品（与 `mobile-src/` 一致）。
- `mobile-src/` 是完整源码（自包含离线构建：`build/base-1.33.html` 随仓携带，无需联网取基线）。1.53 新增逻辑在 `src/hook152.js`、`src/theme152.css`，并修改 `src/hook149.js`、`src/hook151.js`、`build/transform.js`、`build/verify.js`、`sw.js`、`manifest.webmanifest`、`package.json`。
- 推送到 `main` 后，`.github/workflows/deploy.yml` 会用 `mobile-src/` 重新构建、校验并提交回根目录，再由 GitHub Pages 发布（提交带 `[skip ci]` 防止循环）。
- `yibei-ios` 仓库的未签名 IPA 构建会在构建时从本仓库线上地址拉取最新移动端网页（仅根 `index.html` 单文件即可离线运行）；已安装的旧 IPA 启动时也会静默刷新线上页面。
- 2.0 的旧状态保留在 Git 历史与 tag `archive-v2.0-web` 中；线上主线为 1.53。

## 1.53 要点（10 项）

1. **知识点自选图标**：删除知识点前的随机徽章/编码，默认留空；编辑页归纳夹选择栏新增「图标」按钮，可选药物胶囊 / 翻开的书 / 大脑线条轮廓 / 清单 / 电脑 5 种轮廓图标（或不显示），图标基色实时跟随父归纳夹颜色，保存在 `unit.icon`。
2. **未设题标题红色**：知识库列表中未设题（无挖空且无翻面）知识点标题显示主题安全红色（夜间亮红），编辑时实时刷新。
3. **灵动岛只显示未完成且设提醒的待办**：去掉「应用图标已显示在灵动岛」的空闲态与系统通知；没有这类待办时不启动/不显示空闲图标；全部完成 / 删除 / 清除提醒后同步关闭。最大化采用「待办卡片」方案 A：顶部左图标 +「待办提醒」、右到期/剩余时间，中间正文最多 2 行，底部橙条「还有 N 项未完成 · 最早 xx:xx 到期」；紧凑态图标 + 感叹号/数量，最小态仅图标。网页端 hook152 更新设置卡与 `pendingTodoItems152()`；原生侧在 iOS 1.53 build 207 实现。
4. **登录弹窗垂直居中**：移动端登录/注册弹窗从贴顶改为居中，兼容安全区与限高滚动。
5. **非经典主题导航胶囊**：静笺 / 青岚 / 极光 / 手账选中 `nav-pill` 轮廓统一为经典胶囊圆角，保留原颜色、材质、图标层、高光与 WAAPI 果冻动画。
6. **我的信息二级页**：我的页「我的信息」行可点击进入：头像（点击选图，canvas 居中裁 256×256 JPEG 压缩存本机）、昵称（≤24 字）、个性签名（≤30 字）、账号、等级（暂固定 Lv.1 = 1★；星星/月亮/太阳/皇冠 4 进 1 升级，后续接学习经验）、会员小图标与会员中心入口；未登录用访客档案 `yibei_v152_guest_profile`，登录用户写入本机账号对象。iOS 原生侧 1.53 增加 PHPicker 支持头像选图。
7. **到期清单仅显示 3 条**：抽背页到期清单只显示前 3 条，下方新增主题风格「查看更多 · 共 N 项」按钮，点开主题色弹窗滚动查看全部。
8. **删除抽背结算卡**：错误与全对结算卡整卡移除（`#unitResult` 隐藏并清空），保留顶部鼓励条、全对彩带、2 秒自动流转与 toast。
9. **数字角标统一右上角**：导航、归纳夹、未设题、备忘/到期等所有数字角标从左上角改到右上角；不含「N 空」题数胶囊。
10. **未来 14 天复习量 + 知识点安排滚动**：柱状图数字放大加粗、主题色（夜间高对比金色）；知识点安排恢复三行匀速自动滚动（rAF + setInterval 双驱动、切回统计强制重启、触屏不暂停、鼠标移入暂停）。

## 1.52 / 1.51 要点（保留）

- **1.52**：待办到期绑定灵动岛（1.53 已取消空闲图标，改为只显示未完成且设提醒的待办）；iOS 限制：Live Activity 仅前台可发起/更新，后台到点由本地通知提醒，活跃约 8 小时/锁屏约 12 小时。
- **1.51**：未设题递归角标、30 天复习通知与 5 秒测试通知、挖空跳过标点、图片全屏放大、备忘录待办角标与悬浮返回/删除、三主题专属导航、保持键盘状态、字体颜色 A 联动。
- **1.50 及以前**：五套主题（静笺 folio / 青岚 qinglan / 经典 classic / 极光 aurora / 手账 paper）各自独立 UI；全域日夜切换；编辑区大标题卡；三级上下级；FSRS 排期与复习档案；备忘录与本地账号；数据键 `yibei_v1_state`（schema 3）、`yibei_v147_style`、`yibei_v2_memo_v1`、`yibei_v149_todo_reminders_v1`、`yibei_v152_guest_profile` 等。

## 本地命令（Node ≥ 18）

```bash
cd mobile-src
node build/transform.js   # 重建 index.html
node build/verify.js      # 静态自检（全部 PASS）
node build/prepare-web.js ../app-web  # 可选：整理出静态部署目录
```

本地预览：把仓库根目录（或 `mobile-src/`）用任意静态服务器打开；或 `python3 -m http.server 4173 -d mobile-src`。

## 1.53 验收与发布记录

- 网页成品：由 GitHub Actions 部署工作流基于 `mobile-src/` 重建后写入根目录（构建日志记录字节数与校验结果）。
- Service Worker 缓存名 `yibei-1.53-v1`；根页面为单文件离线应用，不依赖 `mobile-src/` 在线加载。
- 版本号：页面标题 `医背 1.53 · 医学生的抽背备忘录（移动端）`，界面版本胶囊 `V 1.53`，manifest `1.53`，`package.json` `1.53.0`，AI 必读 `data-version="1.53"` / `data-updated="2026-12-26"`。
- 无头浏览器回归 `../qa/qa153.cjs`：91 PASS / 0 FAIL，控制台 0 error；覆盖主流程 10 项、登录用户、原生桥模拟、五主题 × 日夜导航循环、抽背真实结算与自动流转；`build/verify.js` 静态自检全 PASS。
- iOS 侧：`LiveActivityController` / `WebViewController` / `YibeiLiveAttributes` / `YibeiLiveWidget` 同步升级 1.53 build 207（pending 合并 + 方案 A 待办卡片三态 + 无待办不启动/同步关闭 + PHPicker 头像选图），由 `yibei-ios` 的 GitHub Actions 在 macOS runner 上编译并产出 `yibei-1.53-ios-unsigned.ipa`。
- 测试截图位于交付包 `../qa/shots/`（不进入部署仓库，避免增大站点体积）。

# 医背 · 移动版站点

站点：https://chenmoailw.github.io/

当前版本：**1.34（移动端 PWA 专项优化）**

Pages 源是 main 分支根目录；`.github/workflows/deploy.yml` 从 `chenmoailw/yibei-mobile` 拉取构建物料，生成 index.html、manifest.json、sw.js 与图标后提交回 main，由 Pages 自动发布。

1.34 变更：抽背卡改为卡内滚动 + 操作条常驻（修复正文被压住、填空框只露上边框），内容区底部加渐隐提示；所有输入控件字号 ≥16px（修复 iOS 聚焦整页放大）；隐藏手机端顶部品牌条；按 iPhone 17 调优触控尺寸；Service Worker 文档改网络优先，发版后不会卡在旧页；移动端从此独立迭代，不再与桌面端强制同步。

工程细节见 `chenmoailw/yibei-mobile`。

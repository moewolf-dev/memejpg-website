# 生产状态

> 每次发布后更新。命令与输出都来自实际执行，不是推断。
> 最后更新：2026-12-02（首次部署后）

## 当前状态：已上线并验证通过

| 项 | 结果 |
| --- | --- |
| 推送 | `20d9fa8..b098d96` → `origin/main` |
| Cloudflare 构建 | 约 1 分钟完成（轮询第 4 次观测到新产物） |
| 工具页 | `https://memejpg.com/tools/batch-image-collage` → 200 |
| 标题 | `Batch Image Collage Maker | MemeJPG` |
| canonical | `https://memejpg.com/tools/batch-image-collage` |
| 结构化数据 | `SoftwareApplication` |
| sitemap | 含 `/tools/batch-image-collage` |
| `/sw.js` | `application/javascript`，`cache-control: no-cache, no-store, must-revalidate` |
| SPA 回退 | 未知路径仍返回应用外壳 |

复现：

```bash
npm run check:live -- https://memejpg.com --require-tool --rendered
# → check-live: OK against https://memejpg.com
```

## 线上真实生成（Chromium，非本地）

| 检查 | 结果 |
| --- | --- |
| 上传 3 张 → 生成 | 完成，预览 1080×1080 |
| 下载入口 | 出现 |
| 控制台错误 / 未捕获异常 | 0 |

## 线上离线能力

| 检查 | 结果 |
| --- | --- |
| Service Worker 接管（第二次访问） | 是 |
| 缓存名 / 条目数 | `memejpg-collage-v4` / 40 |
| 断网后刷新 + 生成 | 成功，输出 1080，阶段 `Done` |

这验证了 G-06/G-07 的承诺在真实生产上成立，而不只是在本地 preview 上成立。

## A-18a：博客 canonical（已关闭，D-32）

曾记录：`blog.memejpg.com` 的 canonical 指向 `https://memejpg.pages.dev/`，与 `memejpg.com/blog` 构成同内容双地址。

**按用户决定关闭：博客保持原样，本项目不改动它。** 相关工作不再列为待办。

### 为什么它一度出现在本项目待办里

它来自原始计划文档的一行（A-18a「顺带记录并择机修复既有 SEO 债」）。我把它当成可执行待办去取证并给出修复方案，这属于**范围外扩张**：本工具的交付边界是 `sub/batch-image-collage/`，博客是另一个 Pages 项目（由另一仓库构建）。

规避措施（已写入计划的范围规则）：本项目**不修改**博客仓库、博客配置与博客部署；遇到跨仓库问题时只做记录，不制定方案、不排期。

## 历史快照（首次部署前，2026-12-02 上午）

保留用于对比，说明当时"看起来坏"与"尚未部署"的区别：

| 观测 | 当时含义 |
| --- | --- |
| `/tools/batch-image-collage` 返回 SPA 外壳 | 构建早于本功能，路由由 `/* /index.html 200` 兜底 |
| `/sw.js` 返回 `text/html` | 同上，文件不存在 |
| sitemap 无工具条目 | 同上 |

# 生产现状（快照）

> 用途：记录**部署前**生产环境的真实状态，作为首次上线后的对比基线。
> 命令：`npm run check:live -- https://memejpg.com --blog https://blog.memejpg.com`
> 采集时间：2026-12-02（本地时间）

## 结论

**工具尚未部署到 `memejpg.com`**：该 origin 上的构建不包含 `/tools/batch-image-collage`，
也不包含 `sw.js`。这与"从未推送"一致，不是缺陷。

## 观测到的现象与解释

| 观测 | 含义 |
| --- | --- |
| `/tools/batch-image-collage` 返回 SPA 外壳（不含工具文案） | 构建产物早于本功能，路由由 `/* /index.html 200` 兜底 |
| `/sw.js` 返回 `text/html` + `cache-control: public, max-age=14400` | 同上，文件不存在，回退到 `index.html` |
| `sitemap.xml` 无 `/tools/batch-image-collage` 条目 | 同上 |
| 博客 canonical → `https://memejpg.pages.dev/` | A-18a 的既有 SEO 债，与本工具无关，见下节 |

## A-18a：博客域名重复内容（已取证）

2026-12-02 用同一个探测脚本对比三个 origin：

| URL | 返回内容 | canonical | 判定 |
| --- | --- | --- | --- |
| `https://blog.memejpg.com` | 博客站（31,251 字节） | `https://memejpg.pages.dev/` | **指向第三个 origin** |
| `https://memejpg.com/blog` | 同一份博客（31,510 字节） | `https://memejpg.com/blog/` | 正确 |
| `https://memejpg.pages.dev` | 官网首页（3,083 字节） | 无 | 另一个站 |

结论：

1. **同一份博客内容有两个公开地址**（子域名 + 主站子路径），本身已是重复内容；
2. 子域名那份的 canonical 又指向 `memejpg.pages.dev`——那是**官网首页**，不是博客，等于把博客的权重指向了另一个页面；
3. 本仓库 `blog/_config.yml` 的 `url` 是 `https://memejpg.com/blog`（正确），因此 `blog.memejpg.com` 那个项目**不是**由这份配置构建的（很可能是独立仓库 `yyh0808/memejpg` 或未更新的旧构建）。

修复建议（需要决定 + 可能跨仓库操作）：

- **方案 A（推荐）**：`blog.memejpg.com` 做 301 到 `https://memejpg.com/blog/`，只保留一个公开地址；
- **方案 B**：把该项目的 `url` 改成 `https://blog.memejpg.com`，并让 `memejpg.com/blog` 301 过去；
- 两种方案都要在改完后重跑：
  `npm run check:live -- https://memejpg.com --blog <最终博客地址>`，两条 A-18a 提示应消失。

## 首次部署后应当变成

以下几条是 `check-live` 在部署后会自动验证的（`--require-tool` 模式会失败而不是提示）：

1. `/tools/batch-image-collage` 返回工具页，`canonical` = `https://memejpg.com/tools/batch-image-collage`；
2. 页面含 `SoftwareApplication` 结构化数据；
3. `/sw.js` 返回 JavaScript，`cache-control` 含 `no-store`；
4. `sitemap.xml` 含工具条目；
5. 未知路径仍回退到应用外壳（SPA 回退未被破坏）。

## 这与 O 阶段的关系

- **O-10（预览部署验证）**：把预览域名传给同一个脚本即可：
  `npm run check:live -- https://<preview>.pages.dev --require-tool`
- **O-09（回滚演练）**：回滚后重跑同一条命令，上述 1–5 应仍然成立；若 `sw.js` 又变回 `text/html`，说明回滚到了该功能之前的版本（预期行为，需记录）。
- **O-03/O-04/O-05/O-06/O-07**：仍需控制台，脚本无法覆盖。

## 复现

```bash
npm run check:live -- https://memejpg.com --blog https://blog.memejpg.com
```

`--require-tool` 时退出码 1 表示该 origin 还没有这个工具；不带参数时退出码 0，只输出提示——这样脚本在部署前也能安全地跑。

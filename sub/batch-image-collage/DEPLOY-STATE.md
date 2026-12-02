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
| 博客 canonical → `https://memejpg.pages.dev/` | A-18a 的既有 SEO 债，与本工具无关，已确认并记录 |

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

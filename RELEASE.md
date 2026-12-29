# 发布与回滚手册

> 本仓库由 **Cloudflare Pages Git 集成** 自动构建发布。**没有 GitHub Actions 部署流水线**，历史上的 `cloudflare/pages-action@v1` 工作流已于 `f8e80ba` 删除，不要恢复——那会造成双流水线互相覆盖。

## 发布开关（B-16）

工具路由由构建期变量控制，默认开启：

| 变量 | 值 | 效果 |
| --- | --- | --- |
| `VITE_COLLAGE_ENABLED` | 未设置 / `true` / `1` / `on` | 注册 `/tools/batch-image-collage` |
| `VITE_COLLAGE_ENABLED` | `false` / `0` / `off` | 不注册该路由，访问落到 404 |
| `VITE_IMAGE_TOOLKIT_ENABLED` | `false` / `0` / `off` | 不注册 B1 三个站内工具路由：`/tools/exif-cleaner`、`/tools/trim-image-borders`、`/tools/image-diff` |
| `VITE_IMAGE_TOOLKIT_B2_ENABLED` | `false` / `0` / `off` | 不注册 B2 三个站内工具路由：`/tools/image-size-report`、`/tools/nine-grid-slice`、`/tools/colorblind-sim` |
| `VITE_IMAGE_TOOLKIT_B3_ENABLED` | `false` / `0` / `off` | 不注册 B3 三个站内工具路由：`/tools/region-mosaic`、`/tools/palette-css`、`/tools/blurhash` |
| `VITE_IMAGE_TOOLKIT_B4_ENABLED` | `false` / `0` / `off` | 不注册 B4 三个站内工具路由：`/tools/icc-viewer`、`/tools/color-replace`、`/tools/animation-frames` |
| `VITE_IMAGE_TOOLKIT_B5_ENABLED` | `false` / `0` / `off` | 不注册 B5 三个站内工具路由：`/tools/extract-thumbnail`、`/tools/histogram-view`、`/tools/watermark` |
| `VITE_IMAGE_TOOLKIT_B6_ENABLED` | `false` / `0` / `off` | 不注册 B6 三个站内工具路由：`/tools/metadata-compare`、`/tools/unsharp-mask`、`/tools/chroma-key` |
| `VITE_IMAGE_TOOLKIT_B7_ENABLED` | `false` / `0` / `off` | 不注册 B7 三个站内工具路由：`/tools/exif-rename`、`/tools/long-image-slice`、`/tools/rgb-split` |
| `VITE_IMAGE_TOOLKIT_B8_ENABLED` | `false` / `0` / `off` | 不注册 B8 三个站内工具路由：`/tools/magic-format-detect`、`/tools/flatten-background`、`/tools/pixel-nearest` |
| `VITE_IMAGE_TOOLKIT_B9_ENABLED` | `false` / `0` / `off` | 不注册 B9 三个站内工具路由：`/tools/circle-crop`、`/tools/threshold`、`/tools/color-picker-contrast` |
| `VITE_IMAGE_TOOLKIT_B10_ENABLED` | `false` / `0` / `off` | 不注册 B10 三个站内工具路由：`/tools/exif-copyright`、`/tools/batch-flip`、`/tools/normal-map` |
| `VITE_IMAGE_TOOLKIT_B11_ENABLED` | `false` / `0` / `off` | 不注册 B11 三个站内工具路由：`/tools/add-border`、`/tools/duotone`、`/tools/alpha-extract` |
| `VITE_IMAGE_TOOLKIT_B12_ENABLED` | `false` / `0` / `off` | 不注册 B12 三个站内工具路由：`/tools/color-correct`、`/tools/pwa-icons`、`/tools/blank-detect` |
| `VITE_IMAGE_TOOLKIT_B13_ENABLED` | `false` / `0` / `off` | 不注册 B13 三个站内工具路由：`/tools/blend-modes`、`/tools/sprite-split`、`/tools/blur-detect` |
| `VITE_IMAGE_TOOLKIT_B14_ENABLED` | `false` / `0` / `off` | 不注册 B14 三个站内工具路由：`/tools/sprite-pack`、`/tools/exposure-detect`、`/tools/scale-measure` |
| `VITE_IMAGE_TOOLKIT_B15_ENABLED` | `false` / `0` / `off` | 不注册 B15 两个站内工具路由：`/tools/percent-crop`、`/tools/channel-merge` |
| `VITE_IMAGE_TOOLKIT_B16_ENABLED` | `false` / `0` / `off` | 不注册 B16 站内工具路由：`/tools/rotate-expand` |
| `VITE_IMAGE_TOOLKIT_B17_ENABLED` | `false` / `0` / `off` | 不注册 B17 站内工具路由：`/tools/mask-coverage` |
| `VITE_IMAGE_TOOLKIT_B18_ENABLED` | `false` / `0` / `off` | 不注册 B18 站内工具路由：`/tools/median-denoise` |
| `VITE_IMAGE_TOOLKIT_B19_ENABLED` | `false` / `0` / `off` | 不注册 B19 站内工具路由：`/tools/alpha-mask` |
| `VITE_IMAGE_TOOLKIT_B20_ENABLED` | `false` / `0` / `off` | 不注册 B20 站内工具路由：`/tools/histogram-equalize` |
| `VITE_IMAGE_TOOLKIT_B21_ENABLED` | `false` / `0` / `off` | 不注册 B21 站内工具路由：`/tools/emboss` |
| `VITE_IMAGE_TOOLKIT_B22_ENABLED` | `false` / `0` / `off` | 不注册 B22 站内工具路由：`/tools/connected-components` |
| `VITE_IMAGE_TOOLKIT_B23_ENABLED` | `false` / `0` / `off` | 不注册 B23 站内工具路由：`/tools/dither` |
| `VITE_IMAGE_TOOLKIT_B24_ENABLED` | `false` / `0` / `off` | 不注册 B24 站内工具路由：`/tools/clahe` |

这是**不改代码的回滚路径**：在 Cloudflare Pages 设置里改变量 → 重新部署。若发现是构建产物本身的问题，再用部署历史一键回滚。

## 1. 两个独立的 Pages 项目

| 项目 | 仓库 | 构建命令 | 输出目录 | Node |
| --- | --- | --- | --- | --- |
| 官网 `memejpg.com` | `moewolf-dev/memejpg-website` | `npm run build` | `dist` | `NODE_VERSION=24` |
| 博客 `blog.memejpg.com` | `moewolf-dev/memejpg` | `npm run build`（Hexo） | `public` | 待确认 |

**两者配置不可互换。** 把 Hexo 的 `public` 套到官网会发布一个空目录；反之亦然。

## 2. 构建会做什么

```
npm run build
  = build:blog      # Hexo（blog/ 子工程，缺依赖时会 npm install）
  → type-check      # vue-tsc --build，覆盖 src/ 与 sub/
  → build-only      # vite build → dist/
```

由此得到三条硬约束：

1. **类型错误会拦住发布**。`sub/**/*` 已在 `tsconfig.app.json` 中，任何一个类型错误都会让构建失败。
2. **每次构建装两棵依赖树**（根 + `blog/`）。构建缓存目前关闭，所以是全量安装。
3. **给浏览器的文件必须放 `public/`**。`_redirects`、`_headers`、`sw.js` 都在 `public/` 下，Vite 会把它们复制进 `dist/`；放仓库根目录不会被发布。

## 3. 环境变量清单

| 名称 | 用途 | 当前值 |
| --- | --- | --- |
| `NODE_VERSION` | 构建 Node 版本 | `24` |
| 其他变量 | 存在若干文本/密钥变量（值加密） | 名称未导出，新增前请先在控制台核对，避免重名 |

> 待补：把其余变量**名称**导出到本节（值不需要）。见计划 O-05。

## 构建监视路径（O-07）

Cloudflare Pages 当前的监视路径是 `*`：任何改动都会触发重建（包括 `docs/`、测试素材、`.md`）。

建议（需要控制台操作，本地无法验证生效）：收窄到

```text
src/*, sub/*, public/*, index.html, vite.config.ts, package.json, package-lock.json
```

注意：`blog/` 与 `functions/` 的改动仍需触发构建，所以收窄时必须把它们显式列出，否则会出现"改了代码没部署"的静默故障。

## 测试默认无网络

E2E 用例共享的 `test` 对象（`tests/e2e/helpers/test.ts`）会 **abort 掉第三方域名**（字体、GA）。

原因有两条，都是硬性的：

1. **确定性**：`load` 事件要等这些请求，受限网络下会挂到超时——曾经让三条 Firefox 用例在矩阵里失败，看起来像产品问题；
2. **承诺**：工具承诺"无第三方也一致渲染"，让无网络成为测试默认条件，正好验证这一点。

约定：

- 新增的 E2E 若需要外部资源，先问"这是产品行为还是测试便利"；测试便利的话，在 helper 里加域名，并说明原因；
- **不要**在用例里重新打开真实字体请求——所有视觉基线都是在屏蔽状态下生成的，混用会让基线漂移；
- 离线套件（`tests/e2e/offline/`）保留基础 `test` 对象：它测 Service Worker，拦截请求会改变测试对象。

## E2E 结果门禁

`npm run test:e2e` 跑完套件后会执行 `scripts/check-e2e-summary.mjs`，读取 reporter 写的 `test-results/summary.json`：

- `productRegressions > 0` → 失败，并打印按类别/阶段/布局的分布与失败清单；
- 只有 `infrastructure` 类失败（trace 管道、浏览器崩溃）→ 打印但**不**失败，因为正确响应是重跑 job 而不是改代码。

单独消费已有结果：`npm run check:e2e`。

## 视觉基线（K-39）

视觉快照按**浏览器 project** 存放，禁止跨引擎比较（D-15 L3）：

```
tests/e2e/snapshots/<project>/visual/<spec>/<name>.png
```

- 更新基线：`npm run test:visual:update -- --project=chromium`
- 只改了外观且确认无误时才更新；**不要**为了通过而调大 `maxDiffPixelRatio`
- 新增一个引擎 = 用该 project 跑一次 `--update-snapshots`，然后提交它自己的目录
- 动态区域（任务号、耗时、日期）已在用例里 mask，基线不会因为每次运行都不同

## 4. 发布检查清单

发布前（本地一条命令）：

```bash
npm ci
npm run type-check && npx eslint . --max-warnings=0 && npx vitest run
npm run build-only && npm run verify:dist
```

`verify:dist` 会断言：`dist/_headers` 含 `/sw.js` 规则、`dist/_redirects` 含 SPA 回退、`dist/sw.js` 存在、`dist/sw-manifest.json` 列了 assets、`sw.js` 没有被标成可缓存。

发布后（真浏览器抽检）：

1. `https://memejpg.com/tools/batch-image-collage` 能打开、能生成
2. `curl -I https://memejpg.com/about/` 应返回 **301**（`_redirects` 生效）
3. `curl -I https://memejpg.com/sw.js` 应含 `no-store` 或 `no-cache`
4. 控制台无未捕获错误；`window.memejpgBatchCollage.v1.capabilities()` 返回 `ok: true`，`build` 为本次构建戳

**记录 deployment id**，回滚时要用。

## 5. 回滚

1. Cloudflare 控制台 → Pages → 官网项目 → **Deployments**
2. 找到上一个已知良好部署 → **Rollback to this deployment**
3. 浏览器复检第 4 节的两条 curl 与工具页

> 回滚不是 "重新部署旧 commit"：Git 集成下重新部署会构建当前 HEAD。回滚只切流量到历史部署。

## 6. Service Worker 注意事项

- `sw.js` 必须保持 **不可缓存**（`public/_headers` 已声明），否则客户端永远跑旧 worker。
- 修改 `sw.js` 的逻辑时**同时改 `VERSION`**（`memejpg-collage-vN`），`activate` 会清理旧缓存。
- 新增构建产物目录时，确认 `sw-manifest.json` 的过滤规则仍然匹配，否则离线会缺资源。
- 离线承诺仅限「访问过一次之后」；首次访问即断网不在承诺内。

## 7. 已知坑

| 坑 | 现象 | 处理 |
| --- | --- | --- |
| 全局 gitignore 忽略 `public` | 新文件加不进仓库 | 仓库 `.gitignore` 已有 `!public/` 例外 |
| 预览服务器加 `Vary` | 离线时缓存命中失败 | SW 用 `ignoreVary: true` |
| 字体 URL 带 `?v=` | 同上 | SW 用 `ignoreSearch: true` |
| Pages 未知路径返回 200 HTML | SW 把 HTML 当 JS 缓存导致白屏 | 写缓存前校验 `content-type` |
| Vite 先绑 IPv6 回环 | Playwright `webServer.url` 用 `127.0.0.1` 会超时 | 用 `localhost` |

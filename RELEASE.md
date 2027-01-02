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
| `VITE_IMAGE_TOOLKIT_B25_ENABLED` | `false` / `0` / `off` | 不注册 B25 站内工具路由：`/tools/sha256-dedupe` |
| `VITE_IMAGE_TOOLKIT_B26_ENABLED` | `false` / `0` / `off` | 不注册 B26 站内工具路由：`/tools/warp-polar`、`/tools/cmyk-separation`、`/tools/damaged-detect` |
| `VITE_IMAGE_TOOLKIT_B27_ENABLED` | `false` / `0` / `off` | 不注册 B27 站内工具路由：`/tools/levels`、`/tools/defringe`、`/tools/template-match` |
| `VITE_IMAGE_TOOLKIT_B28_ENABLED` | `false` / `0` / `off` | 不注册 B28 站内工具路由：`/tools/edge-detect`、`/tools/alpha-shadow`、`/tools/ssim` |
| `VITE_IMAGE_TOOLKIT_B29_ENABLED` | `false` / `0` / `off` | 不注册 B29 站内工具路由：`/tools/perspective-straighten`、`/tools/mask-composite`、`/tools/phash-group` |
| `VITE_IMAGE_TOOLKIT_B30_ENABLED` | `false` / `0` / `off` | 不注册 B30 站内工具路由：`/tools/responsive-pack`、`/tools/deskew`、`/tools/posterize` |
| `VITE_IMAGE_TOOLKIT_B31_ENABLED` | `false` / `0` / `off` | 不注册 B31 站内工具路由：`/tools/multipage-tiff`、`/tools/oil-paint`、`/tools/reflection` |
| `VITE_IMAGE_TOOLKIT_B32_ENABLED` | `false` / `0` / `off` | 不注册 B32 站内工具路由：`/tools/images-to-pdf`、`/tools/alpha-feather`、`/tools/adaptive-threshold` |
| `VITE_IMAGE_TOOLKIT_B33_ENABLED` | `false` / `0` / `off` | 不注册 B33 站内工具路由：`/tools/tiff-split`、`/tools/motion-blur`、`/tools/sketch` |
| `VITE_IMAGE_TOOLKIT_B34_ENABLED` | `false` / `0` / `off` | 不注册 B34 站内工具路由：`/tools/png-palette-quantize`、`/tools/frames-to-gif`、`/tools/pixel-grid` |
| `VITE_IMAGE_TOOLKIT_B35_ENABLED` | `false` / `0` / `off` | 不注册 B35 站内工具路由：`/tools/png-lossless-optimize`、`/tools/blur-background`、`/tools/gaussian-blur` |
| `VITE_IMAGE_TOOLKIT_B36_ENABLED` | `false` / `0` / `off` | 不注册 B36 站内工具路由：`/tools/gif-edit`、`/tools/vector-trace`、`/tools/thumbhash` |
| `VITE_IMAGE_TOOLKIT_B37_ENABLED` | `false` / `0` / `off` | 不注册 B37 站内工具路由：`/tools/svg-rasterize`、`/tools/svg-optimize`、`/tools/date-stamp` |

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

`verify:dist` 会断言：`dist/_headers` 含 `/sw.js` 规则、`dist/_redirects` 含 SPA 回退、`dist/sw.js` 存在、`dist/sw-manifest.json` 是 v2 最小离线图（仅 root + collage，无其它工具/交互动态 chunk）且 `sw.js` 没有被标成可缓存。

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

## 8. JS 容量版本政策（B24/B25 起，100 款不逐批抬高）

- **旧分块预算冻结**：`main 175`、`collage 90`、`imageFitWorkbench 45`、`documentPhoto 12`、`socialAvatar 12`、`html 4`、`initial 200` KiB gzip，不得为通过 CI 调整。
- **一次性 100 款总门禁冻结**：旧 380 KiB 总上限随每工具独立异步路由改造废止；新总门禁 **950 KiB = 972,800 字节 gzip**，按 [`docs/BUNDLE-CAPACITY-100.md`](./docs/BUNDLE-CAPACITY-100.md) 的公式一次性计算。当前基线与公式（B24 `8a35c89` 实测、54 款自身/共享分布、剩余 46 款估算、拆分固定开销、10% 预备量）见该文档。**后续批次必须在既有总预算与 per-route 分档内交付，不得逐批抬高总门禁、per-route 分档或旧分块预算**；超出时先优化/拆分/共享，而不是改预算。
- **计量口径**：Node `zlib.gzipSync` 默认参数；`check-bundle` 统计 `dist/` 下全部 `.js`（含 `assets/`、`tools/color-tone/`、`sw.js`、`blog/`），禁止把工具 JS 移到 `public/` 等不计费资源。
- **per-route 固定分档**：公共视图 160、标准 toolkit 190、证件照/头像 180、拼图 205、`color-tone` 120 KiB gzip；每路由静态闭包来自 `dist/.vite/manifest.json`（含 `imports`/preload），未交互 `dynamicImports` 不计入静态档。每路由必须拥有唯一动态入口 chunk、自身真实实现（≥512 B gzip 且非 re-export 空壳），不得拉入其它工具入口；跨工具家族共享 chunk 需显式评审。
- **构建期回退 flags 仍有效**：`VITE_COLLAGE_ENABLED=false`、`VITE_DOCUMENT_PHOTO_ENABLED=false`、`VITE_SOCIAL_AVATAR_ENABLED=false`、`VITE_IMAGE_TOOLKIT_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B2_ENABLED=false` … `VITE_IMAGE_TOOLKIT_B25_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B26_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B27_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B28_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B29_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B30_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B31_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B32_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B33_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B34_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B35_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B36_ENABLED=false`、`VITE_IMAGE_TOOLKIT_B37_ENABLED=false` 会在路由注册处移除对应路由，回滚无需改代码。
- **最小离线 precache 与版本缓存**：`public/sw.js` 版本 `v6`；`sw-manifest.json` v2 由 Vite 真实构建图生成，只含 `root`（index/vendor JS+CSS + 共享 woff2，5 项）与 `collage`（拼图入口 JS/CSS + 首屏 PresetPicker/DiagnosticsPanel/ToolFaq + 按需执行器 executor 与 diagnostics + 四个语言组 `zh-ja`/`es-fr`/`de-nl`/`ko`，12 项；共 17 项 / 277,909 B ≈ 271.4 KiB gzip，其中 root 约 196.1 KiB、collage 约 75.3 KiB）。其它工具/证件照/头像/拼图交互动态 chunk（AnimationSettings/AutomationDialog/apng/gif 等）一律不预缓存，按实际请求由 fetch handler cache-first 缓存。`activate` 始终预缓存 root 组、`/` 与 `/tools/batch-image-collage` 文档壳及静态 svg/ico 壳；首次激活客户端位于拼图路由时额外预缓存 collage 组；已激活 SW 在真实进入拼图（直达或 SPA）时，页面发送固定 `collage-ensure-offline` 消息并携带当前 `ImageCollageView` 构建入口，SW 校验同源受控窗口、安全入口模式与固定清单匹配后安全补齐整个 collage 离线图（不信任任意路径，不修改清单外缓存，首页/其他工具不触发预取；旧构建入口与新清单不匹配时拒绝，避免混用版本）。离线访问过的 root/collage 资产在 140 条上限与 30 天年龄清理中受保护。`/sw.js` 仍不可缓存；修改 SW 逻辑时同步更新 `VERSION` 并通过离线/SW 策略测试。
- **SW 更新 waiting 生命周期**：`install` 仅在首次安装（无已有 `registration.active`）时 `skipWaiting()` 立即激活；已有旧活跃 worker/旧页面时不抢占、不删旧缓存，旧页面继续使用旧缓存/旧 chunk，等最后旧受控页面关闭后浏览器自然激活新版，`activate` 再清理旧缓存并只预缓存 root（保持 140/30 天/同源/内容类型/防白屏）；拼图页仅在 `controllerchange` 新 worker 真正接管后通知新活动 worker，不向等待中的 worker 发送、不提前激活。禁止通过删旧缓存掩盖旧标签回归；迁移测试与真实同源两构建回放覆盖旧标签可用、旧标签关闭后 v6 激活及新访问按需缓存。路由恢复测试使用真实同源 HTTP 版本回放（旧入口映射旧 hash 返回 HTML，恢复新文档/新入口返回新 hash 原构建 JS；另测同 hash 仍坏时八语错误/重试且不循环）。
- **chunk 404 / 路由错误恢复**：生产构建在 router/app 启动前注册 Vite `vite:preloadError` 恢复监听，只有 `sessionStorage` 标记可成功写入时才 `preventDefault()` 并**单次恢复**（不循环）；标记已存在或 storage 不可访问时不吞掉 Vite/路由错误，由路由运行时进入错误状态并显示八语可读提示与重试按钮；路由 loader rejection 也有兜底恢复，并保留请求目标 `fullPath`（含 SPA 跳转），重试采用全页导航避免浏览器缓存失败模块。
- **强制门禁**：`npm run check:bundle` 必须通过；生产预览的 `tests/e2e/performance/route-bundles.spec.ts`（禁用 SW 测页面静态闭包/分档/预加载/动态导入/主页桌面手机/chunk 恢复，不等同于含 SW 总下载量）、`tests/e2e/offline/precache-policy.spec.ts` / `chunk-recovery.spec.ts` / `precache-migration.spec.ts` / `service-worker.spec.ts`（允许 SW 的真实首访流量、最小预缓存、离线后再访问、迁移与八语错误重试）、`tests/e2e/functional/architecture-routes.spec.ts`（旧工具与 B25 导入→处理→下载）加入发布前回归；不得以删除/跳过用例或放宽阈值代替修复。

## 9. B25 正式验收记录（2026-12-30，文档回填）

- **产品提交**：`80d7198c27aea74c2b04a25c4ba265557fffba4d`（父 `8a35c89cbb58ebfda9fbb27ea56c00d8bab3755e`）；独立验收源指纹 `a6a8d67c7abb13e5c39e5c7ccda0542558137f36ec4f539f2149ed0279017afa`，最终产品提交与该快照唯一区别是 `sub/image-toolkit/browser/b14-shared.ts` 删除末尾单个 LF（无功能变化）；`git diff --check HEAD^ HEAD` 通过。
- **CI / 生产发布**：GitHub Actions check run **52723149776** success；Cloudflare Pages production deployment **848e6217-8df5-4401-a01d-4c62a99df155** success；`https://memejpg.com/tools/sha256-dedupe?lang=en` HTTP 200；生产 `sitemap.xml` 与独立产物逐字节相同。
- **生产验收证据（范围限定 B25 页面 + 独立 SW/JS 网络）**：生产 headless Chromium **8/8** — 真实导入、SHA-256 原始文件字节/分组、JSON/CSV 下载、20 文件/64 MiB 错误、API 九 hreflang/SEO/docs、八语移动 4/4。独立实际 SW/JS 网络 **4/4** — 根页面 5 资产/SW 5；`/tools` 页面 7 资产、SW 仅 5 根且无工具；B25 独立文件 `Sha256DedupeView-BuP3Q20D.js` 冷加载实际响应 gzip **174,610 B**，CLAHE 独立文件 `ClaheView-CLASD4km.js` **174,103 B**，均在 **190 KiB** 路由门禁内；工具路由仅自己+共享依赖；v6 首次 SW 仅根，再次访问仅缓存真实访问工具，未加载其它工具。**不声称所有生产路由或全量生产隐私已跑。**
- **生产 SW manifest 说明**：生产 `sw-manifest.json` v2 逻辑组相同（root 5 / collage 6），但 `index`/`DiagnosticsPanel`/`ImageCollageView` 三个 JS hash 因构建标识时间等不同，**不宣称 manifest 字节相同**；其余实际工具/共享 JS（除 index）与独立构建字节匹配。
- **本地独立验收**：unit **137 files / 1,604 tests**；三引擎定向 **144 通过 / 3 预期 skip**；Chromium preview SW/路由 **22**；Firefox/WebKit 真实 HTTP 版本切换 **6/6**；全量冷 E2E **1,077 通过 / 17 预期 skip / 0 失败**，`productRegressions=0`；旧 B24→B25 旧标签普通升级、v6 waiting 保留 v4 cache/旧 CLAHE 可用、关闭旧标签后 v6 激活清理并仅按需加载独立 `ClaheView` JS。
- **容量与计数**：所有发布 JS gzip **607,850 / 972,800 B**（950 KiB 一次性冻结总门禁），首屏 **127.1 KiB**（原 `initial 200 KiB` 门禁不变），旧分块/per-route/其它门禁不变。仅 **#96 `sha256-dedupe`** 计为 1 款新增工具 / 1 项清单功能，分包/容量架构/SW/恢复/兼容修复不计额外工具；累计真正独立新增 **54 / 100**，清单功能 **56 / 100**；`/tools` 卡片 **77** 张，站内 `/tools/*` Vue 路由 **57** 条（+ Color Tone 静态独立入口 = **58** 个入口）。
- **回滚**：`VITE_IMAGE_TOOLKIT_B25_ENABLED=false` 无代码移除 `/tools/sha256-dedupe` 注册；完整部署回滚使用 Pages 部署历史或 B24 部署 `582a5b84-6997-48ca-baff-bfc0394ad749` / 产品提交 `fc863e75518b579a12b3b0c8c57a8df8d6239221`。

## 10. B26 正式验收记录（2026-12-30，文档回填）

- **产品提交与快照**：产品提交 `796c83662d911832668fca7273dff435736405d4`（父 `d13ab582abea9ce03656ec01e650ca5947ec0396`）；独立验收快照 `cea0c8aa66d72282b3f9e60b9149679da9094551bd031f136f7066a36bb7c8b6` 与提交逐文件一致（1,479 文件，无源码差异）；`git diff --check HEAD^ HEAD` 通过。
- **CI / 生产发布**：GitHub Actions check run **52766819076** success；Cloudflare Pages production deployment **e8a704b9-3a5f-400e-bfb7-7a507a974cae** success；`https://memejpg.com/tools/warp-polar?lang=en`、`https://memejpg.com/tools/cmyk-separation?lang=en`、`https://memejpg.com/tools/damaged-detect?lang=en` 均 HTTP 200；生产 `sitemap.xml` 与独立产物逐字节相同。
- **生产验收证据（范围限定三款 B26 页面 + 独立 SW/冷 JS 网络；不声称所有生产路由或全量生产隐私已跑）**：生产 headless Chromium **9/9** — 三款工具实际导入→处理→下载精确 PNG 像素、CMYK 四通道 ZIP、JSON/CSV/原生解码分类及限制、API/SEO/docs、八语移动 4/4。生产真实 SW/冷独立 JS 网络 **5/5** — 根页面 5 资产/SW 5 根；`/tools` 页面 7 资产、SW 仅根 5 且无工具 chunk；每款路由仅加载自身 + 真实共享依赖；冷路由实际响应 gzip `WarpPolarView-DvOaItUj.js` **181,125 B**、`CmykSeparationView-BzsRAo4s.js` **180,846 B**、`DamagedDetectView-D0ll52fe.js` **184,848 B**，均低于 **190 KiB** 路由门禁；首次 SW 仅预缓存根，后续访问仅缓存实际访问工具。
- **生产 SW manifest 说明**：生产 `sw-manifest.json` v2 逻辑组相同（`root` 5 / `collage` 6），但 `index`、`DiagnosticsPanel`、`ImageCollageView` 三个 JS hash 与本地不同，**不宣称 manifest 字节相同**；其余实际工具/共享 JS（除 index）响应字节一致。
- **独立本地验收**：单测 **1,617 tests**；三引擎定向 **96/96**；Chromium preview SW/路由 **22/22**；Firefox/WebKit 真实 HTTP 恢复 **6/6**；**60** 冷路由全部通过（最大拼图 **200.9 / 205 KiB**）；全量冷 E2E **1,089 passed / 17 expected skips / 0 failed**，`productRegressions=0`；三引擎 57 工具实际处理与下载阶段网络 **0 请求 / 0 第三方 / 0 写入 / leaks=0**（本地独立验收，不等同生产全量隐私套件）；全部发布 JS gzip **624,762 / 972,800 B**（950 KiB 一次性冻结总门禁不变），首屏 **129.2 / 200 KiB**（原 `initial 200 KiB` 门禁不变）；旧 599 个八语键逐值无变化。
- **评审修正记录**：初次三引擎定向曾为 **94/96**，原因是 Firefox/WebKit 实际容忍 43 字节截断 PNG IDAT 并返回 2×2（原生 `createImageBitmap` 在空白页直接复现：Chromium 拒绝、Firefox/WebKit 成功）；仅修正测试 fixture 与两份工具 README/MCP 说明，先捕获同浏览器原生结果精确核对报告/CSV/summary，并新增三引擎均拒绝的非法 colorType 7 PNG（重算 IHDR CRC、保留 IDAT/IEND），未降低产品或门禁。另记录 CMYK 真实灰度输出为 `255 − 墨量`（墨量 0=无墨/255=满墨；PNG 0=黑/255=白；alpha=0 四通道清零），以及 damaged-detect 对未知/超限尺寸在解码前禁止；首帧可解码不证明全文件完整/无损/安全。
- **上游与边界**：三款固定上游参考为 `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（对应 OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）`cv.warpPolar` 语义；`Qix-/color-convert` **MIT** `3.1.3` / `5c106a633b5cd2de554d9c287ad31f9eeca7a271` `rgb.cmyk` 语义；`image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d` `decode` 语义；均仅语义参考，独立实现，无上游代码/WASM/CDN/运行时依赖。damaged-detect 仅对 4096 字节内边界尺寸受控且基线探针通过的 PNG/JPEG/GIF/WebP/BMP 使用安全 MIME Blob 切片实际解码（仅首帧/默认帧），TIFF/ICO/AVIF/HEIF 与未知/超限尺寸不解码并精确报告；SVG/HTML 被阻止。
- **容量与计数**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改。仅 **#31、#45、#99** 计为 B26 新增 **3 款工具 / 3 项清单功能**；分包/容量架构/SW/恢复/测试 fixture/文档回填不计额外工具。累计 **独立新增 57 / 100 工具、清单功能 59 / 100**；`/tools` 卡片 **80** 张，站内 `/tools/*` Vue 路由 **60** 条（+ Color Tone 静态独立入口 = **61** 个入口）。
- **回滚**：`VITE_IMAGE_TOOLKIT_B26_ENABLED=false` 无代码移除三条 B26 路由注册；完整部署回滚使用 Pages 部署历史或 B25 部署 `848e6217-8df5-4401-a01d-4c62a99df155` / 产品提交 `80d7198c27aea74c2b04a25c4ba265557fffba4d`。

## 11. B27 正式验收记录（2026-12-31，文档回填）

- **产品提交与快照**：产品提交 `c93f20b970e299eb792ac0c871e55dc82a4b3648`（父 `e6d44aae1601ad222c080236dd9c955de78a4279`）；独立验收快照 1,506 文件与提交逐文件一致（无源码差异）；`git diff --check` 通过。
- **CI / 生产发布**：GitHub Actions check run **52814597595** success；Cloudflare Pages production deployment **9aa3c660-1da4-4221-9e4f-edfc938d3d79** success；`https://memejpg.com/tools/levels?lang=en`、`https://memejpg.com/tools/defringe?lang=en`、`https://memejpg.com/tools/template-match?lang=en` 均 HTTP 200；生产 `sitemap.xml` 与独立构建逐字节相同。
- **生产验收证据（范围限定三款 B27 页面 + 独立 SW/冷 JS 网络；不声称所有生产路由或全量生产隐私已跑）**：生产 headless Chromium **9/9** — 三款工具真实导入→处理→下载 PNG/JSON、API/SEO/docs、八语移动等 4 项；生产真实 SW/冷 JS 隔离网络 5 项 — 根页面 5 资产/SW 5 根，`/tools` 页面 7 资产、SW 仅根 5 且不加载工具 chunk；三款路由按顺序仅加载自身 + 真实共享依赖，冷加载实际响应总 JS gzip **188,111 B**（`levels`）、**186,795 B**（`defringe`）、**187,919 B**（`template-match`），均低于 **190 KiB** 路由门禁；首次 SW 仅预缓存根，后续只缓存实际访问工具。生产验收范围有限，不声称线上全量回归。
- **独立本地验收**：快照 1,506 文件与产品提交一致；单测 **1,636 tests**；三引擎定向 **108/108**；Chromium preview SW/路由 **22/22**；Firefox/WebKit 真实 HTTP 恢复 **6/6**；全量冷 E2E **1,101 passed / 17 expected skips / 0 failed**，`productRegressions=0`；三引擎 60 工具实际处理与下载阶段网络 **0 请求 / 0 第三方 / 0 写入 / leaks=0**（本地独立验收，不等同生产全量隐私套件）；全部发布 JS gzip **641,138 / 972,800 B**（950 KiB 一次性冻结总门禁不变），首屏 **131.1 / 200 KiB**（原 `initial 200 KiB` 门禁不变）；63 独立工具路由，`toolkitRoute` 最高 **189.3 / 190 KiB**。
- **取消修复记录**：独立实测 `templateMatchPixels` 在 `1096×1000` 源图 + `1000×1000` 同高非恒定全不透明模板（预算内 97 个窗口）中，模板预处理最后一次让出后设 5ms 取消定时器，主循环没有再让出，462ms 完成、466ms 才触发取消。修复为模板预处理每 **65,536** 个尝试像素、NCC 内循环每 **1,000,000** 次尝试配对（透明跳过也计数）分块让出事件循环，每次让出前后检查取消；覆盖透明跳过、单大窗口、同高宽图和退化窗口，中途取消抛 `MATCH-9001` 且不产生结果，精确匹配语义与性能保留；新增确定性回归覆盖上述场景与 97 窗口精确结果。
- **评审修正记录**：首次三引擎定向 **105/108**：Firefox `levels` 半透明 gamma 输出差 2、`defringe` 像素差 2；WebKit `defringe` 像素差 1。原生 Canvas 复现确认是输入解码/导出编码的预乘 Alpha 量化差异（核心纯像素算法与下载 PNG 读回均精确），未改产品算法；仅将 E2E 半透明夹具替换为可精确预乘往返的非平凡 Alpha/RGB（`levels` alpha 85/170，`defringe` alpha 85/204/153/102，含独立均值与 gamma 数学期望），恢复精确 PNG 断言并加强直方图 bin 断言；原复杂值保留在核心纯像素单测中。未放大容差、未做浏览器特判、未删覆盖、未改门禁或按实测硬抄期望；保留透明清零、无邻居、不同 Alpha、直方图、剪裁、真实下载测试。
- **上游与边界**：三款固定上游参考为 `image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d`（`image-js@1.7.1`）`level()` 公式语义；`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，对应 OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）的 `dilate/erode + GaussianBlur` 与 `matchTemplate(..., TM_CCOEFF_NORMED) + minMaxLoc` 语义；均仅语义参考，独立实现，无上游代码/WASM/CDN/运行时依赖。`levels` 使用显式手动 0–255 端点，不自动取图像极值/不均衡；`defringe` 仅用 alpha=255 可信邻居均值，无可信邻居不臆造；`template-match` 仅报告同尺度 NCC 最佳窗口，不声称 AI 识别/目标检测/尺度或旋转不变。
- **容量与计数**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改。仅 **#46、#64、#91** 计为 B27 新增 **3 款工具 / 3 项清单功能**；分包/容量架构/SW/恢复/取消修复/夹具修正/文档回填不计额外工具。累计 **独立新增 60 / 100 工具、清单功能 62 / 100**；`/tools` 卡片 **83** 张，站内 `/tools/*` Vue 路由 **63** 条（+ Color Tone 静态独立入口 = **64** 个入口）。
- **回滚**：`VITE_IMAGE_TOOLKIT_B27_ENABLED=false` 无代码移除三条 B27 路由注册；完整部署回滚使用 Pages 部署历史或 B26 部署 `e8a704b9-3a5f-400e-bfb7-7a507a974cae` / 产品提交 `796c83662d911832668fca7273dff435736405d4`。

## 12. B28 正式验收记录（2026-12-31，文档回填）

- **首版与验收版本**：首版产品提交 `e55799d93ba3af3647fc59eed5f1922e151dac45`（父 `7fdb58d73f28cf777e7eef6fd0dcc997da7054c4`）；验收版本 `dff169b056f57a211d8b0e699bb5c24b4b5e63c5` 仅修改 `vite.config.ts`，通过 Rollup `augmentChunkHash` 固定一次性盐刷新 `window-api`、`png-output`、`EdgeDetectView` 三个已确认缓存为 HTML 的 JS 块哈希，由原生构建传播依赖哈希；未改产品语义或全局换名。`git diff --check` 通过。
- **CI / 生产发布**：首版 GitHub Actions check run **52845167526** success，Cloudflare Pages production deployment **0d4c30b2-e251-4731-8998-e3e6157d5eba** success，但生产失败（3 个 JS URL 被缓存为 HTML）；验收版本 GitHub Actions check run **52902522638** success，Cloudflare Pages production deployment **c6e05077-8c0d-44a4-bd48-ad2ce06230fe** success。生产等待同步双查 `index-nP-uoJ2Y.js` 与 `sitemap.xml` 匹配；**不宣称所有旧缓存已永久恢复**。
- **生产验收证据**：生产等待同步双查后 headless Chromium **11/11** — 三款工具真实导入→处理→下载、版本化 API/SEO/八语移动、首页和工具列表未加载工具、五页冷加载与 SW 隔离；额外线上 `levels` 功能 **1/1** 通过。三款冷加载实际响应 JS gzip 分别 **189,445 B**（`edge-detect`）、**190,251 B**（`alpha-shadow`）、**191,198 B**（`ssim`），均低于 **190 KiB** 路由门禁（注：字节数为 gzip 实际响应，对应 190 KiB = 194,560 B 上限）；回归路由 `levels` **188,710 B**、`metadata-compare` **194,431 / 194,560 B**。验收范围限定本次生产页面、网络与 SW 证据，不宣称所有生产路由或全量生产隐私已跑。
- **独立本地验收**：独立快照单测 **1,660 tests**；三引擎定向 **120** 通过；Chromium preview SW/路由 **22/22**；Firefox/WebKit 恢复 **6/6**；WebKit 中断后同快照全量冷跑 **1,113 passed / 17 expected skip / 0 failed**；三浏览器 **63 工具**隐私套件全部通过；全部发布 JS gzip **658,730 / 972,800 B**（950 KiB = 972,800 B 冻结总门禁不变），**66** 条独立工具路由。
- **上游与边界**：三款固定上游参考分别为 `image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d`（`image-js@1.7.1`）实际 Canny API `cannyEdgeDetector(image, { lowThreshold, highThreshold, gaussianBlurOptions, hysteresis })`（仅 GREY、返回 Mask；清单 `blur` 字段不准确）；`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，对应 OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）实际 `GaussianBlur(src,dst,ksize,sigmaX[,sigmaY[,borderType]])` 与 `addWeighted(...)`/逐像素合成（清单入口为伪代码）；`obartra/ssim` **MIT** `v5.0.1` / `cd8c8b5c1f6f8ea81d2d214aab217609eb62f0ba`（`ssim.js@5.0.1`）实际 `ssim(image1,image2,{ssim:"gaussian"|"weber",windowSize,map:true,downsample,rgb2grayVersion,k1,k2,bitDepth,maxSize})` 返回 `{mssim,ssim_map?,performance}`，仅 `map:true` 返回 `ssim_map`，v5.0.1 已移除旧 `fast/original/bezkrovny` 选项（清单 `ssim:"weber"|"fast"` 与 `ssimMap` 属性名不准确）。三者均仅语义参考，独立实现，无上游代码/WASM/CDN/运行时依赖。`edge-detect` 为真实 Canny 风格 8 位边缘图（灰度、二项式高斯平滑、Sobel、4 方向 NMS、双阈值 0–255、8 邻域滞后；透明按 0；输出不透明 0/255 PNG；限制 64 MiB/4096 px/4,000,000 px/128,000,000 运算），不是浮雕/锐化；`alpha-shadow` 仅从真实 Alpha 生成投影（颜色/不透明度/±1024 偏移/0–10 模糊，扩画布不裁切，Pascal/二项式模糊，source-over 合成且 alpha=0 清零隐藏 RGB），限制 64 MiB、源/输出 4096 px/4,000,000 px/200,000,000 运算；`ssim` 为等尺寸双图局部 SSIM（背景合成且 alpha=0 不读隐藏 RGB、rounded Rec.709 亮度、3–15 奇数窗口与 reflect-101 边界含小图、C1=6.5025/C2=58.5225、映射/均值/可视化 PNG 与完整浮点 JSON），限制 64 MiB/4096 px/1,000,000 px/200,000,000 运算，尺寸不符 `SSIM-1005`、数量不符 `SSIM-1006`，明确不是像素差异图或不保证视觉质量。
- **容量与计数**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改。仅 **#56、#66、#88** 计为 B28 新增 **3 款工具 / 3 项清单功能**；分包/容量架构/SW/恢复/生产缓存热修/夹具修正/文档回填不计额外工具。累计 **独立新增 63 / 100 工具、清单功能 65 / 100**；`/tools` 卡片 **86** 张，站内 `/tools/*` Vue 路由 **66** 条（+ Color Tone 静态独立入口 = **67** 个入口）。
- **回滚**：`VITE_IMAGE_TOOLKIT_B28_ENABLED=false` 无代码移除三条 B28 路由注册；完整部署回滚参考 B27 `7fdb58d73f28cf777e7eef6fd0dcc997da7054c4` / Pages 部署 `df70cc7d-491b-49d2-882a-3e5d1b60f790`。

## 13. B29 正式验收记录（2026-12-31，文档回填）

- **产品提交**：`cabadc5f1f5ad1ceaa69b790ee5abac1e3e3d9e8`（父 `c280c8c3895dbffb4c721aa58ea6f2c7c6568609`）；`git diff --check` 通过。
- **CI / 生产发布**：GitHub Actions check run **52949757194** success；Cloudflare Pages production deployment **b7e24701-b16e-4eef-9211-1297d14b8f5f** success；生产等待同步双查 `index-Bi72Xu5H.js` 与 `sitemap.xml` 匹配。
- **生产验收证据（范围限定三款 B29 页面 + 页面/网络/SW 复测；不宣称所有生产路由或全量生产隐私已跑）**：生产 headless Chromium **11/11** — 三款工具真实导入→处理→导出，版本化 API/SEO/八语移动，首页和工具列表未加载工具，五页真实 JS MIME/隔离与 SW 复测。三款冷加载实际响应 JS gzip：`perspective-straighten` **162,910 B**（日文）、`mask-composite` **157,837 B**、`phash-group` **161,256 B**；回归路由 `levels` **160,037 B**、`metadata-compare` **165,316 B**。生产验收范围有限，不声称线上全量回归。
- **独立本地验收**：独立快照单测 **1,685 tests**；三引擎定向 **132** 通过；Chromium preview SW/路由 **23/23**；Firefox/WebKit 真实 HTTP 恢复 **6/6**；诊断复制与暗色主题测试 **6/6**；全量冷跑 **1,126 passed / 17 expected skip / 0 failed**；三引擎 **66 工具**隐私处理阶段零请求/零写入；前轮导航 `page_view` 曾超对照基线，重测通过，隐私基线未放宽。全部发布 JS gzip **708,812 / 972,800 B**（950 KiB 冻结总门禁不变），**69** 条独立工具路由。
- **B29 优化与评审修正记录**：拼图文案拆为同步英文 + 按需 `zh-ja`/`es-fr`/`de-nl`/`ko` 组，执行器仅在生成时加载；已激活 SW 在直达或 SPA 进入拼图时通过固定 `collage-ensure-offline` 消息、当前 `ImageCollageView` 构建入口、同源受控窗口与固定清单校验补齐 collage 离线图（含 executor、diagnostics、四语言组；`controllerchange` 处理旧 worker 等待升级，不混用版本、不任意路径注入、首页/其他工具不预取）；诊断复制恢复静态报告生成与点击当下 `writeText`（保留 `reportText`/隐私/异常处理）；Firefox 暗色测试在首个 `goto` 后、`addInitScript` 前等待 `collage-task-panel` 可见，解决首次 `reload` 的 `NS_BINDING_ABORTED` 竞态，真实 reload 与全部样式断言保留。未改门禁、计量或跳过测试。
- **上游与边界**：三款固定上游参考分别为 `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，对应 OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）实际 `findContours(image,contours,hierarchy,mode,method)`、`approxPolyDP(curve,approxCurve,epsilon,closed)`、`getPerspectiveTransform(src,dst[,solveMethod])`、`warpPerspective(src,dst,M,dsize[,flags[,borderMode[,borderValue]]])`（清单箭头式为伪代码）；`jimp-dev/jimp` **MIT** `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`（`jimp@2.3.0`）实际 `image.mask(src)` / `image.mask({src,x,y})` 与 `image.composite(src,x,y,{mode?,opacitySource?,opacityDest?})` 默认 `SRC_OVER`（清单位置式 `mask(maskImage,0,0)` 不准确，v2 彩色蒙版用线性光 sRGB 亮度）；`LinusU/blockhash-core` **MIT** `v0.1.0` / `c8c32ee9a91c22473b4ac3dec669aa00642224b5`（`blockhash-core@0.1.0`）实际 `bmvbhash(data,bits)` / `bmvbhashEven(data,bits)`（`bits` 为网格边长 N² 位，16 返回 64 位十六进制，精确非重叠块；分组为独立扩展）。三者均仅语义参考，独立实现，无上游代码/WASM/CDN/运行时依赖。`perspective-straighten` 自动边框检测 + 四角拖动兜底、真实逆单应、双线性预乘 Alpha、拒绝退化/自交/非凸/反向四角（`STRAIGHTEN-*`，限制 64 MiB/4096 px/4,000,000 px/128,000,000 运算）；`mask-composite` 严格三张等尺寸前景/背景/灰度蒙版，显式 rounded Rec.709 与 straight-alpha source-over、保留 Alpha、`alpha=0` 不读隐藏 RGB（`MASKCOMP-*`，数量/尺寸错误 1006/1005）；`phash-group` 块均值感知哈希（bits 4/8/12/16）、Hamming 单链分组阈值及可解释 JSON（全部 pair、组边、diameter、isChain、chainExample），明确近似非字节去重/可能误判与链式/不修改删除文件（`PHASH-*`，限制 20 文件/64 MiB/300 MiB/4,000,000 px 每图/40,000,000 总像素/800,000,000 运算）。
- **容量与计数**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改；仅 **#28、#68、#89** 计为 B29 新增 **3 款工具 / 3 项清单功能**；拼图语言/执行器拆分、active SW 离线补齐、诊断复制恢复、Firefox 测试前置断言、分包/容量架构/SW/恢复/缓存热修/文档回填不计额外工具。累计 **独立新增 66 / 100 工具、清单功能 68 / 100**；`/tools` 卡片 **89** 张，站内 `/tools/*` Vue 路由 **69** 条（+ Color Tone 静态独立入口 = **70** 个入口）。
- **回滚**：`VITE_IMAGE_TOOLKIT_B29_ENABLED=false` 无代码移除三条 B29 路由注册；完整部署回滚参考 B28 台账 `c280c8c3895dbffb4c721aa58ea6f2c7c6568609` / Pages 部署 `465b4d2e-42d0-4082-8e84-5e2d58be5a60`。

## 14. B30 正式验收记录（2026-12-31，文档回填）

- **产品提交**：`f751e7ea6300702e42dc863d096b350e7b2cd905`（父 `a51051f645fa141d889ed9028bbaa3057d699ad8`）；`git diff --check` 通过。
- **CI / 生产发布**：GitHub Actions check run **52971023833** success；Cloudflare Pages production deployment **b47e813a-41b7-4b50-adf0-c05cc7d508ef** success；生产 `memejpg.com` 入口 `index-BS6b7IUM.js` 与 `sitemap.xml` 匹配。
- **生产验收证据（范围限定三款 B30 页面 + 页面/网络/SW；不宣称所有生产路由或全量生产隐私已跑）**：生产 headless Chromium **11/11** — 三款工具真实导入→处理→下载，版本化 API/SEO/移动端翻译与 SW 隔离复测。三款冷加载实际响应 JS gzip：`responsive-pack` **163,295 B**、`deskew` **163,468 B**、`posterize` **159,642 B**；回归路由 `levels` **162,242 B**、`metadata-compare` **167,525 B**。首页加载 **5** 个资源、工具列表 **7** 个、SW **5** 个且不预取工具。
- **独立本地验收**：单测 **1,696 tests**；三浏览器专项 **144** 通过；Chromium preview SW/路由 **23/23**；真实 HTTP 恢复 **6/6**；全量回归 **1,138 passed / 17 expected skip / 0 failed**（`productRegressions=0`）；三引擎 **69 工具**处理阶段零请求/零写入/零第三方；全部发布 JS gzip **729,685 / 972,800 B**（950 KiB 冻结总门禁不变），**72** 条独立工具路由。
- **上游与边界**：三款固定上游参考分别为 `nodeca/pica` **MIT** `10.0.3` / `f897666f18e9daeff540fe03d2708ba74214a046`（`pica@10.0.3`）实际 v10 API 为命名类 `new Pica({features:['ww']})` 或默认工厂 `pica()`、`.resize(from,to,{filter,unsharpAmount,unsharpRadius,unsharpThreshold,cancelToken})` 返回目标 canvas Promise、`.toBlob(canvas,mime,quality)`，清单 `new Pica` 省略命名/工厂区别；jSquash 仅为清单候选 WASM 编解码来源未使用；`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）实际 `minAreaRect(points)` 返回 RotatedRect、`getRotationMatrix2D(center,angle,scale)` 返回 Mat、`warpAffine(src,dst,M,dsize[,flags[,borderMode[,borderValue]]])`（清单简写为伪代码）；`jimp-dev/jimp` **MIT** `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`（`jimp@2.3.0`）实际 `image.posterize(n): this` 就地修改，n 可四舍五入/钳制到 2..256；本工具按清单限定 2–8、保留 Alpha 字节并清除 `alpha=0` 隐藏 RGB。三者均仅语义参考，独立实现，无上游代码/WASM/CDN/运行时依赖。`responsive-pack` 独立面积平均预乘 Alpha 重采样、1–8 宽度跳过超源宽不放大（`RESP-1005`）、PNG/JPEG/WebP 真实编码并按魔数校验 MIME、ZIP + 安全相对路径 `picture/srcset` HTML（净化 `[A-Za-z0-9_-]` 文件名与 HTML 转义），限制 64 MiB 源 / 4096 px / 4,000,000 源像素 / 8,000,000 总输出像素 / 128,000,000 运算 / 64 MiB 图片与 ZIP 输出；`deskew` 白底 Otsu 墨迹 + ≤480 px 投影轮廓 −20°..+20°（0.5° 步进 + 抛物线细化）估角，正角为文字向右下倾斜（顺时针）、纠偏反向，置信度阈值 0.15，空白/低对比/低置信/边界角明确失败 `DESKEW-1005` 并支持 `auto=false` 手动角度，扩画布仿射双线性纠偏（源/输出 4096 px / 4,000,000 像素 / 128,000,000 运算），不是任意旋转或四角透视；`posterize` 独立逐通道 2–8 级最近色阶公式、Alpha 字节保留、`alpha=0` 清零隐藏 RGB、净化 PNG，限制 64 MiB / 4096 px / 4,000,000 像素 / 128,000,000 运算，区别于双色映射、阈值与抖动。
- **容量与计数**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改；仅 **#18、#29、#51** 计为 B30 新增 **3 款工具 / 3 项清单功能**；B30 集成/测试/文档更新、分包/容量架构/SW/恢复/缓存热修/文档回填不计额外工具。累计 **独立新增 69 / 100 工具、清单功能 71 / 100**；`/tools` 卡片 **92** 张，站内 `/tools/*` Vue 路由 **72** 条（+ Color Tone 静态独立入口 = **73** 个入口）。
- **回滚**：`VITE_IMAGE_TOOLKIT_B30_ENABLED=false` 无代码移除三条 B30 路由注册；完整部署回滚参考 B29 台账 `a51051f645fa141d889ed9028bbaa3057d699ad8` / Pages 部署 `9f4e3aef-99c0-489b-8682-87f9b73f829f`。

## 15. B31 正式验收记录（2026-12-31，文档回填）

- **产品提交**：`25d54b9c4a8d98e35092a00715aae79dca436b07`（父 `d448132335930794e9837a4f610303dfe67e15da`）；`git diff --check` 通过。
- **CI / 生产发布**：GitHub Actions check run **52993281491** success；Cloudflare Pages production deployment **e3f58465-1871-4bed-9815-aff0f23ed7e2** success；生产 `memejpg.com` 入口 `index-BOnauI3W.js` 与 `sitemap.xml` 匹配。
- **生产验收证据（范围限定三款 B31 页面 + 页面/网络/SW；不宣称所有生产路由或全量生产隐私已跑）**：生产 headless Chromium **11/11** — 三款工具真实导入→处理→下载，版本化 API/SEO/移动端翻译与 SW 隔离复测。三款冷加载实际响应 JS gzip：`multipage-tiff` **162,653 B**、`oil-paint` **163,694 B**、`reflection` **163,466 B**；回归路由 `levels` **164,610 B**、`metadata-compare` **169,889 B**。首页加载 **5** 个资源、工具列表 **7** 个、SW **5** 个且不预取工具。
- **独立本地验收**：单测 **1,705 tests**；三浏览器专项 **156** 通过；Chromium preview SW/路由 **23/23**；真实 HTTP 恢复 **6/6**；全量回归 **1,150 passed / 17 expected skip / 0 failed**（`productRegressions=0`）；三引擎 **72 工具**处理阶段零请求/零写入/零第三方；全部发布 JS gzip **747,906 / 972,800 B**（950 KiB 冻结总门禁不变），**75** 条独立工具路由。
- **测试修正与独立解码验证**：仅修正测试夹具/断言实现，未降低断言或放宽门禁 — TIFF 排序 DOM 断言改为显式序号文本，Alpha 下标与倒影预乘样本按真实像素/非预乘语义校正；另用 Pillow 独立解码输出的三页 RGBA TIFF（页序、尺寸、像素与 Alpha）通过。
- **上游与边界**：三款固定上游参考分别为 `photopea/UTIF.js` **MIT** commit `27f1098a67c3cfd4348c9b8fd887fcd8cd171095`（`utif@3.1.0`）实际 `UTIF.encodeImage(rgba, w, h, metadata?)` 返回单张未压缩 TIFF `ArrayBuffer`、`UTIF.encode(ifds)` 编码 IFD 数组（项目说明主要用于 EXIF，图像用 `encodeImage`；清单 `encodeImage + encode` 混写二者）；`silvia-odwyer/photon` **Apache-2.0** commit `685f5b155b36c5611c08ca678bb78ddbab3edbac`（`@silvia-odwyer/photon@0.3.3`）实际 `oil(photonImage, radius: number, intensity: number): void` 原地修改 `PhotonImage`（对应 Rust `photon_rs::effects::oil(&mut PhotonImage, radius: i32, intensity: f64)`；清单 `new PhotonImage(...); oil(...)` 省略原地修改，且 Photon 用等权通道均值、较窄边界与不透明输出）；`jimp-dev/jimp` **MIT** `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`（`jimp@2.3.0`）实际 `image.flip({vertical:true}): this`、`image.fade(f: number): this`（移除当前不透明度 `f` 比例，等价 `opacity(1−f)`）、`image.composite(src, x?, y?, options?): this`（清单 `flip(...).fade(0.6) + composite` 为概念简写）。三者均仅语义参考，独立实现，无上游代码/WASM/CDN/运行时依赖。`multipage-tiff` 独立纯 TS 小端经典 TIFF 写入器：1–12 页按选择顺序，每页独立 IFD 以真实 `nextIFD` 偏移链接、尾页为 0；每页 `BitsPerSample=[8,8,8,8]`、`Compression=1`（无压缩）、RGB、`SamplesPerPixel=4`、`RowsPerStrip=height`、`PlanarConfiguration=1`、`ExtraSamples=2`（非预乘 Alpha），单 strip 逐字节保留 RGBA/Alpha 并可独立回读；限制 4096 px 边 / 单页 4,000,000 px / 总计 8,000,000 px / 128,000,000 运算 / 输出 40 MiB，取消 `TIFF-9001`；不是压缩/拆分/PDF/动图。`oil-paint` 独立纯 TS：`radius` 1–8（默认 2）、`intensity` 2–64（默认 20），方形邻域裁剪并排除 `alpha=0`、不读隐藏 RGB，`luma=round(Rec.709)` 分桶、最高频桶（同数取最低桶号）RGB 四舍五入均值、中心 Alpha 保留、中心 `alpha=0` 清零；复杂度 `width×height×(2r+1)² ≤128,000,000`，取消 `OIL-9001`；不是海报化或中值滤波。`reflection` 独立纯 TS：`gap` 0–1024（默认 16）、`heightPercent` 1–100（默认 50）、`opacity` 0–100（默认 50），原图行逐字节保留、间距透明、倒影高度 `max(1,round(sourceHeight×heightPercent/100))`、输出高度 `sourceHeight+gap+reflectionHeight`（≤4096 px / ≤4,000,000 px），倒影行按 `fade=(reflectionHeight−1−k)/(reflectionHeight−1)` 线性渐隐且 `alpha=round(sourceAlpha×opacity/100×fade)`，源 `alpha=0`/结果 0 不复制隐藏 RGB；运算 `(outputPixels×8+sourcePixels) ≤128,000,000`，取消 `REFLECT-9001`；不是简单翻转或投影。
- **容量与计数**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改；仅 **#15、#60、#86** 计为 B31 新增 **3 款工具 / 3 项清单功能**；B31 集成/测试/文档更新、测试夹具/断言修正（TIFF 排序 DOM、Alpha 下标、倒影预乘样本）与 Pillow 独立解码验证不计额外工具。累计 **独立新增 72 / 100 工具、清单功能 74 / 100**；`/tools` 卡片 **95** 张，站内 `/tools/*` Vue 路由 **75** 条（+ Color Tone 静态独立入口 = **76** 个入口）。
- **回滚**：`VITE_IMAGE_TOOLKIT_B31_ENABLED=false` 无代码移除三条 B31 路由注册；完整部署回滚参考 B30 台账 `d448132335930794e9837a4f610303dfe67e15da` / Pages 部署 `f5c7a4f7-f1cd-4857-b6e3-fe4fb98eb7da`。

## 16. B32 正式验收记录（2027-01-01，文档回填）

- **产品提交**：`78690ade5615c4cdfae358bd58e34cf4f4b38a08`（父 `715fb7b948bcdea09f2be22c749bb219c0e5eab6`）；`git diff --check` 通过。
- **CI / 生产发布**：GitHub Actions check run **53014200829** success；Cloudflare Pages production deployment **d05487ab-d626-4cbc-933d-62630642751e** success；生产 `memejpg.com` 入口 `index-BP0FjPum.js` 与 `sitemap.xml` 匹配。
- **生产验收证据（范围限定三款 B32 页面 + 页面/网络/SW；不宣称所有生产路由或全量生产隐私已跑）**：生产 headless Chromium **11/11** — 三款工具真实导入→处理→下载，版本化 API/SEO/移动端翻译与 SW 隔离复测。三款冷加载实际响应 JS gzip：`images-to-pdf` **168,272 B**、`alpha-feather` **166,272 B**、`adaptive-threshold` **167,117 B**；回归路由 `levels` **167,485 B**、`metadata-compare` **172,774 B**。首页加载 **5** 个资源、工具列表 **7** 个、SW **5** 个且不预取工具。
- **独立本地验收**：单测 **1,718 tests**；三浏览器专项 **168** 通过；Chromium preview SW/路由 **23/23**；真实 HTTP 恢复 **6/6**；全量回归 **1,162 passed / 17 expected skip / 0 failed**（`productRegressions=0`）；三引擎 **75 工具**处理阶段零请求/零写入/零第三方；全部发布 JS gzip **769,953 / 972,800 B**（950 KiB 冻结总门禁不变），**78** 条独立工具路由。
- **测试修正与独立渲染验证**：仅修正测试夹具/断言实现，未降低断言或放宽门禁 — 修正 PDF 页引用解析/DOM 排序、JPEG 色块与羽化预乘样本并保留精确检查；另用 CoreGraphics 独立渲染输出的双页 Letter 横版 PDF 通过。
- **上游与边界**：三款固定上游参考分别为 `Hopding/pdf-lib` **MIT** `v1.17.1` / `4beebbef7a261ed0be089bb1d63a5b6e28cc488a`（`pdf-lib@1.17.1`）实际概念 API `PDFDocument.create()`、`embedJpg`/`embedPng`、`addPage([width,height])`、`drawImage(image,{x,y,width,height})`、`save()`（清单简写省略 `drawImage` 与页面尺寸）；`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）实际 `cv.GaussianBlur(src,dst,ksize,sigmaX[,sigmaY[,borderType]])` / JS `cv.GaussianBlur(alpha,alpha,{sigmaX:radius,sigmaY:radius})` 仅单通道 Alpha 概念，OpenCV 未定义 RGB 传播/Alpha 感知边界/隐藏 RGB 规则；同版 OpenCV 实际 `cv.adaptiveThreshold(src,dst,maxValue,cv.ADAPTIVE_THRESH_GAUSSIAN_C,cv.THRESH_BINARY,blockSize,C)` 要求 `blockSize` 为 >1 奇数、`C` 为 double、默认 replicate 边界，本工具使用整数偏移校验、白底透明语义、不透明输出与复杂度上限。三者均仅语义参考，独立实现，无上游代码/WASM/CDN/运行时依赖。`images-to-pdf` 独立纯 TS 打印排版 PDF 写入器：A4（595.2756×841.8898 pt）/Letter（612×792 pt）、竖/横、`marginMm` 0–50（默认 10）、`quality` 0.5–1（默认 0.9），1–20 张按选择顺序内容框内等比居中并报告 `effectiveDpi=72/scale`；直通 RGBA 逐通道合成不透明白底后编码 JPEG 并清除 APP1–APP13/APP15/COM；经典 PDF 1.4 精确字节偏移 xref、trailer 仅 Size/Root、每页 MediaBox 与 `q…cm /Im0 Do Q`、DCTDecode DeviceRGB 8 位 XObject，固定 `images-print.pdf`，无 Info/原始文件名/元数据/脚本/外链/JavaScript/Launch/AA；限制 4096 px 边 / 单页 4,000,000 px / 总 16,000,000 px / 128,000,000 运算 / 80 MiB 输出，取消 `PDF-9001`；不是 TIFF/格式包装。`alpha-feather` 独立纯 TS：`radius` 1–16（默认 4）、核长 `2r+1`、`sigma=r/2`、可分离高斯仅平滑 Alpha、复制边界；原 `alpha>0` RGB 字节不变，新显色像素按行优先种子固定 8 邻域 Chebyshev BFS（深度 ≤r）传播最近可见源颜色；`alpha=0` 隐藏 RGB 永不读取/泄漏，无黑边，输出 `alpha=0` 清零 RGB，全透明保持透明；复杂度 `width×height×(2(2r+1)+4) ≤128,000,000`，取消 `FEATHER-9001`；不是普通 RGB 模糊。`adaptive-threshold` 独立纯 TS：`blockSize` 奇数 3–31（默认 11）、`offset` 整数 −20..20（默认 2）；直通 RGBA 逐通道合成白底（`alpha=0` 白 255 不读隐藏 RGB）、`round(Rec.709)` 灰度；`sigma=0.3×((blockSize−1)×0.5−1)+0.8` 可分离高斯局部均值、复制边界、`threshold=localMean−offset`、`gray>threshold ? 255 : 0` 严格大于、输出不透明黑白 PNG Alpha 255；报告全局 Otsu 阈值与不同像素数证明光照不均时实质不同；复杂度 `width×height×(2×blockSize+6) ≤128,000,000`，取消 `ADAPTIVE-9001`；区别于全局手动/Otsu 阈值工具。
- **容量与计数**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改；仅 **#19、#65、#90** 计为 B32 新增 **3 款工具 / 3 项清单功能**；B32 集成/测试/文档更新、测试夹具/断言修正（PDF 页引用解析/DOM 排序、JPEG 色块、羽化预乘样本）与 CoreGraphics 独立渲染验证不计额外工具。累计 **独立新增 75 / 100 工具、清单功能 77 / 100**；`/tools` 卡片 **98** 张，站内 `/tools/*` Vue 路由 **78** 条（+ Color Tone 静态独立入口 = **79** 个入口）。
- **回滚**：`VITE_IMAGE_TOOLKIT_B32_ENABLED=false` 无代码移除三条 B32 路由注册；完整部署回滚参考 B31 台账 `715fb7b948bcdea09f2be22c749bb219c0e5eab6` / Pages 部署 `49af37ac-f116-4d4d-ad2f-bad89c45954e`。

## 17. B33 正式验收记录（2027-01-01，文档回填）

- **产品提交**：`872f2e0494d7a67caac6e90c825927ba9323c1a1`（父 `2b410f8dd2ba97859de29ff7545e358734541969`）；`git diff --check` 通过。
- **CI / 生产发布**：GitHub Actions check run **53139353145** success；Cloudflare Pages production deployment **13db1092-b8df-4089-bbd3-d12046f1de8c** success；生产 `memejpg.com` 入口 `index-CYLfLCkV.js` 与 `sitemap.xml` 匹配。
- **生产验收证据（范围限定三款 B33 页面 + 页面/网络/SW；不宣称所有生产路由或全量生产隐私已跑）**：生产 headless Chromium **13/13** — 三款工具真实导入→处理→下载，八语移动端 SEO/API 与 SW 隔离复测。三款按 `tiff-split`、`motion-blur`、`sketch` 顺序冷加载实际响应 JS gzip：**171,359 B**、**168,624 B**、**168,384 B**；回归路由 Document Photo **182,337 B**、Social Avatar **180,781 B**。首页加载 **5** 个资源、`/tools` **7** 个、SW root **5** 个且不预取工具。
- **独立本地验收**：单测 **1,730 tests**；三浏览器专项 **180/180** 通过；Chromium preview SW/路由 **23/23**；真实 HTTP 恢复 **6/6**；冷全量回归 **1,177 passed / 17 historical expected skip / 0 failed**（`productRegressions=0`）；三引擎隐私审计各拆为两个 39 工具测试，每段处理阶段零请求/零写入，跨段完整泄漏扫描零泄漏；全部发布 JS gzip **791,043 / 972,800 B**（950 KiB 冻结总门禁不变），**81** 条独立工具路由。
- **隐私审计拆分与测试修正**：78 工具隐私审计拆为两个各 39 工具测试（每个 600 秒上限），保留控制页观察、所有等待窗口、逐工具处理/下载/网络/标记/泄漏断言与 39 工具覆盖数必达断言；第二段合并两段请求/帧/标记/源文件做跨段零泄漏扫描；所有提前 `return` 改为断言失败/抛错，无白名单、屏蔽或忽略；`test.use({ trace: 'retain-on-failure' })` 保证失败 trace。B33 单测补充 tiff-split 标签语义 count 限制（标量 1、BitsPerSample ≤4、条带偏移/字节数 ≤4096）及重复必需标签拒绝且不覆盖，保留逐页错误与硬性资源限制。
- **上游与边界**：三款固定上游参考分别为 `photopea/UTIF.js` **MIT** commit `27f1098a67c3cfd4348c9b8fd887fcd8cd171095`（`utif@3.1.0`）实际 `UTIF.decode(buffer)` 返回 IFD 数组、`UTIF.decodeImage(buffer, ifd)` 解码条带、`UTIF.toRGBA8(ifd)` 转 RGBA（UTIF 支持多种压缩，本工具仅实现严格经典未压缩 8 位 RGB/RGBA 子集）；`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`，OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）实际 `cv.filter2D(src, dst, -1, kernel)` 线性运动 PSF 仅概念参考；`image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d`（`image-js@1.7.1`）实际 `grey(image)` + `gaussianBlur` + `invert` + dodge 仅概念参考。三者均仅语义参考，独立实现，无上游代码/WASM/CDN/运行时依赖。`tiff-split` 独立纯 TS 严格经典 TIFF 解析：`II`/`MM` magic 42、未压缩、RGB、SamplesPerPixel 3/4、8 位 chunky、单/多条带精确长度、不重叠、偏移/覆盖校验；`ExtraSamples` 缺失/0/2 非预乘直通（`alpha=0` 清零隐藏 RGB），1 预乘反解；拒绝 BigTIFF、压缩、分离平面、CMYK/调色板/灰度、16 位；读取标签前按语义限制 count（标量 1、BitsPerSample 1–4、条带偏移/字节数 1–4096），重复标签拒绝不覆盖；IFD 边界/对齐/循环校验；限制输入 64 MiB / 16 页 / 4096 px 边 / 单页 4,000,000 px / 总 16,000,000 px / 128,000,000 运算 / ZIP 80 MiB；逐页错误进报告与 `tiff-split-errors.json`，全失败抛错、部分成功明确失败数、不假成功；输出确定性 `page-01.png` 等 ZIP；取消 `TIFFSPLIT-9001`。`motion-blur` 独立纯 TS：`angle` 0–180°（默认 0，0° 水平/90° 垂直，y 向下正角顺时针）、`length` 1–64（默认 9），等权线性 tap 沿方向从 `-(length-1)/2` 到 `+(length-1)/2`，双线性采样与 clamp/复制边界，预乘 Alpha 采样、不读 `alpha=0` 隐藏 RGB、反预乘输出并清零透明 RGB，`length=1` 保留可见 RGBA 并清隐藏 RGB；复杂度 `width×height×length×4 ≤128,000,000`，取消 `MOTION-9001`；明确不是区域模糊，不宣传安全脱敏。`sketch` 独立纯 TS：`radius` 1–16（默认 4），Rec.709 舍入灰度，`alpha=0` 按白纸 255 不读隐藏 RGB，反相后可分离高斯（核 `2r+1`、`sigma=r/2`、复制边界），颜色减淡 `min(255,round(gray×255/(255−blurredInverted)))` 且 blend 钳制 0–254（分母 ≥1、gray=0→0），保留可见 Alpha 字节并清零透明 RGB；复杂度 `width×height×(2(2r+1)+4) ≤128,000,000`，取消 `SKETCH-9001`；是保留明暗层次的铅笔素描，不是边缘检测或二值阈值。
- **容量与计数**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改；真实拆分 Document Photo/Social Avatar 八语文案出共享 `ImageFitWorkbench`（`fitRoute` 由 B32 179.5/180 降至 **178.1/180**，未砍文案或调门禁）；仅 **#14、#53、#85** 计为 B33 新增 **3 款工具 / 3 项清单功能**；B33 集成/测试/文档更新、fit 路由文案目录拆分、隐私 2×39 拆分与标签 count 夹具修正不计额外工具。累计 **独立新增 78 / 100 工具、清单功能 80 / 100**；`/tools` 卡片 **101** 张，站内 `/tools/*` Vue 路由 **81** 条（+ Color Tone 静态独立入口 = **82** 个入口）。
- **回滚**：`VITE_IMAGE_TOOLKIT_B33_ENABLED=false` 无代码移除三条 B33 路由注册；完整部署回滚参考 B32 台账 `2b410f8dd2ba97859de29ff7545e358734541969` / Pages 部署 `99e57581-dd86-4731-801f-8c7bedad9988`。

## 18. B34 正式验收记录（2027-01-02，文档回填）

- **产品提交**：`8a0530fae58b1075d1fb171183e790805cefa60d`（父 `b3b092bdf059d0ec0556bb9c9c913e2eb7e854c6`）；`git diff --check` 通过。
- **CI / 生产发布**：GitHub Actions check run **53185269850** success；Cloudflare Pages production deployment **0c1d6633-2472-4c4c-9321-b5e05c03cdf2** success；生产 `memejpg.com` 入口 `index-CjZ6pCSq.js` 两次一致，`sitemap.xml` 逐字节一致。
- **生产验收证据（范围限定三款 B34 页面 + 页面/网络/SW；不宣称所有生产路由或全量生产隐私已跑）**：生产 headless Chromium **13/13** — 三款工具真实导入→处理→下载、八语移动端 SEO/API 与真实 SW 隔离复测；三款按 `png-palette-quantize`、`frames-to-gif`、`pixel-grid` 顺序冷加载实际响应 JS gzip：**170,842 B**、**171,276 B**、**171,937 B**。
- **独立本地验收**：单测 **1,749 tests**；三浏览器专项 **192** 通过；Chromium preview 离线路由 **23/23**；真实 HTTP 恢复 **6/6**；单 worker 禁截图/视频/trace 冷回归 **970 passed / 0 failed / 0 flaky / 236 skipped**（219 视觉安全禁用 + 17 既有；跳过不能计为通过），`productRegressions=0`；三浏览器 **81 工具**隐私审计无泄漏、处理阶段无第三方请求、无写入；三款 B34 工具处理阶段均有同源 Worker GET 请求，不能写成零请求；全部发布 JS gzip **832,311 / 972,800 B**（950 KiB 冻结总门禁不变），**84** 条独立工具路由；type-check/lint/i18n/build/verify:dist/check:bundle 通过。
- **GIF 结束码与测试环境修复**：修复 `frames-to-gif` LZW 结束码位宽边界 — 最后 prefix 后解码器新增字典项跨过当前码宽时，EOI 按增长后的码宽写出（上限 12 位）；补充两张相同 11×1 四红阶帧严格按位读取到 EOI（bit 44 处 5 位 EOI）、7–15 长度邻界及各码宽至 12 位上限的回归测试。Chromium 首次本地隐私第 79 工具加载本地 Worker 时收到两条开发插件 WS 帧（`vite-plugin-inspect:rpc moduleUpdated`、`__devtools-kit-vite-messaging-event-key__ graphModuleUpdated`），仅隔离测试开发服的 Vue 调试插件：Playwright `dev:site` webServer 传 `MEMEJPGB_DISABLE_VUE_DEVTOOLS=1`，`vite.config.ts` 仅据该变量跳过 `vueDevTools()`；正常开发/构建/HMR/产品请求保留，所有网络/WS 断言原样保留，无过滤、屏蔽或白名单。内存预检与防崩溃保护继续保留。
- **上游与边界**：三款固定上游参考分别为 `photopea/UPNG.js` **MIT** commit `5e5af183a3dda1e320b90a1830b3f64bc92010d4`（`upng-js@2.1.0`）实际 API `UPNG.encode([rgba.buffer], width, height, colors)`（RGBA buffer 数组、宽高、颜色数、可选帧延时；colors=0 不量化（仍可能无损使用调色板）、2–256 为调色板量化；上游使用 pako 和内置 UPNG.quantize，仅概念参考）；`mattdesl/gifenc` **MIT** `v1.0.3` / `15e2c3e65ed03c977b42fec48de59b05ee9b9f54`（`gifenc@1.0.3`）实际概念 API `quantize(rgba, maxColors)`、`applyPalette(rgba, palette)`、`GIFEncoder().writeFrame({palette, delay, repeat, transparent, transparentIndex, dispose})`、`finish()`；`image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d`（`image-js@1.7.1`）的 `drawLineOnImage` 逐格网格 + 最近邻放大仅概念参考。三者均仅语义参考，独立纯 TS 实现，无上游代码/WASM/CDN/运行时依赖。`png-palette-quantize`：`colors` 2–256（默认 64）、`transparency` `keep`/`binary`/`flatten`（默认 `keep`）；确定性 4-bit RGBA 直方图加权中位切分调色板（≤请求色数），最近调色板映射无误抖动；真实索引色 PNG（IHDR colorType=3、bitDepth=8、PLTE、可选 tRNS、IDAT filter 0 经既有 fflate zlib、IEND、无元数据/文本块）；`keep` 为 RGBA 调色板 + 逐项 tRNS Alpha 且 `alpha=0` 归一透明黑，`binary` 将 `alpha<128` 映射到保留透明索引 0（`tRNS[0]=0`）且 `alpha≥128` 直通 RGB 不透明，`flatten` 直通 RGBA 在白底上合成并输出不透明调色板/无 tRNS；有损预览报告色板项数、平均/最大误差、透明/不透明/半透明计数与输出字节/运算量；限制 64 MiB 文件 / 4096 px 边 / 4,000,000 px / 128,000,000 运算 / 64 MiB 输出；受限可取消 module Worker 在成功/错误/取消/超时后终止；错误 `QUANT-*`，输出 `<base>-palette.png`；不是色阶调整或调色板 CSS 提取。`frames-to-gif`：2–60 张等尺寸本地光栅按选择顺序（每张 ≤64 MiB；≤2048 px 边 / 1,000,000 px/帧 / 8,000,000 总像素 / 128,000,000 运算 / 64 MiB 输出）；`delayMs` 10–10000（默认 100，GIF 厘秒 `max(1,round(delayMs/10))` 并报告实际值）、`loop` 0–65535（默认 0，NETSCAPE2.0，0=无限）、`transparent` 布尔默认 false 与 `background` `#rrggbb` 默认 `#ffffff`；透明帧 `alpha<128` 透明、`alpha≥128` 直通 RGB 不透明，否则每帧合成到底色；全画布帧 + disposal method 2 + 逐帧本地色表（≤256 独立中位切分调色板）避免残影；独立 GIF89a/LZW 编码器含 clear/EOI、码宽增长、字典重置、子块 ≤255 及 EOI 位宽上限 12；错误 `GIFSEQ-*`（尺寸不一致 `GIFSEQ-1005`、少于 2 帧 `GIFSEQ-1006`）；输出 `<first-base>-animation.gif`；不是 GIF 拆帧/逐帧导出。`pixel-grid`：单张光栅（≤64 MiB；源 ≤4096 px 边 / ≤4,000,000 px）；`scale` 4–64 px/格（默认 16）、`labelEvery` 1–16（默认 1）；输出 `(28+sourceWidth×scale) × (28+sourceHeight×scale)` 含 28 px 上/左标尺，源像素对齐于 `(28+x×scale, 28+y×scale)`，透明/半透明像素合成到确定浅色棋盘格（`alpha=0` 隐藏 RGB 忽略）；每格边界线与每 `labelEvery` 主网格线、5×7 位图数字坐标标签；不透明 RGBA PNG（colorType 6、bitDepth 8）无元数据；限制输出边 ≤4096 px / 输出像素 ≤4,000,000 / 128,000,000 运算 / 64 MiB 输出；交互预览报告原始源坐标 `x,y` 与 `RGBA`；渲染/PNG 编码在受限可取消 module Worker 中执行并在成功/错误/取消/超时后终止；错误 `PGRID-*`，输出 `<base>-pixel-grid.png`；不是简单最近邻放大或九宫格切片。三款 Worker 资产仅由各自视图引用，共享 `worker-client` 在成功/错误/取消/超时后终止 Worker。
- **容量与计数**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改；真实将非 `/tools` 公共视图从 `site-public` manual chunk 拆出，`/tools` closure 保持 **151.2/160 kB**（fitRoute 179.9/180、toolkitRoute 173.1/190），未砍文案或调门禁；仅 **#22、#73、#82** 计为 B34 新增 **3 款工具 / 3 项清单目录项**；B34 集成/测试/文档更新、测试开发服 Vue devtools 隔离、内存预检/捕获安全测试加固、非 `/tools` 公共视图拆分、GIF LZW 结束码修复及回归不计额外工具。累计 **独立新增 81 / 100 工具、清单目录项 83 / 100**；`/tools` 卡片 **104** 张，站内 `/tools/*` Vue 路由 **84** 条（+ Color Tone 静态独立入口 = **85** 个入口）。
- **回滚**：`VITE_IMAGE_TOOLKIT_B34_ENABLED=false` 无代码移除三条 B34 路由注册；完整部署回滚参考 B33 台账 `b9e157604376f0e4483e2078154961ba47cc5373` / Pages 部署 `9e115836-ff21-463e-baec-c94671c32ff5`。

## 19. B35 正式验收记录（2027-01-02，文档回填）

- **产品提交**：`2ceb2ceb64e93734f4f88a6c0f15c3d30125a96a`（父 `73dec64d8770249ff4fb45c803779c7df00faee7`）；`git diff --check` 通过。
- **CI / 生产发布**：GitHub Actions check run **53220704945** success；Cloudflare Pages production deployment **ea44f9ea-d980-4252-a69c-d327cfd3ff81** success；生产 `memejpg.com` 入口 `index-DDgkCzn2.js` 两轮一致，`sitemap.xml` 完全匹配。
- **生产验收证据（范围限定三款 B35 页面 + 页面/网络/SW；不宣称所有生产路由或全量生产隐私已跑）**：生产 headless Chromium **13/13** — 三款工具真实导入→处理→下载、API/SEO/移动端翻译与真实 SW 及按需加载复测通过；三款按 `png-lossless-optimize`、`blur-background`、`gaussian-blur` 顺序冷加载实际响应 JS gzip：**170,846 B**、**170,076 B**、**170,136 B**；回归路由 `levels` **171,259 B**、`metadata-compare` **176,536 B**；首页加载 **5** 个资源、`/tools` **7** 个、SW **5** 个且不预取工具。
- **独立本地验收**：单测 **1,763 tests**；三引擎专项 **204/204** 通过；Chromium preview 离线/路由 **23/23**；真实 HTTP 恢复 **6/6**；单 worker 禁截图/视频/trace 冷回归 **982 passed / 0 failed / 0 flaky / 236 skipped**（219 视觉保护 + 17 既有；跳过不能计为通过），`productRegressions=0`；三引擎 **84 工具**隐私审计无泄漏、处理阶段无第三方请求、无写入；6 款工具（B35 三款 + B34 三款）处理阶段均有同源 Worker GET 读取，不能写成零请求；全部发布 JS gzip **871,813 / 972,800 B**（950 KiB 冻结总门禁不变），**87** 条独立工具路由，`fitRoute` **179.1 / 180 kB**；type-check/lint/i18n/build/verify:dist/check:bundle 通过。
- **首次失败诊断与隐私复测**：首次 WebKit `frames-to-gif` 出现 GA 请求失败；补充诊断并保留既有断言后完整冷复测，三引擎各 84 款工具处理阶段零写入、无第三方请求，6 款同源 Worker 读取，跨段泄漏扫描 0；未屏蔽、白名单或忽略请求/WS，不宣称修复 GA 根因。
- **容量与文案**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改；旧八语内容全部按语言 ID 与键逐字保留（2928 项既有值与 73dec64 完全一致，新增 6 键×8 语言=48 项）；真实结构优化为 `VSelect` 仅由拼图路由使用，随 `collage` 懒加载并从初始 `vendor` 移出，未缩写/删改旧文案、功能或测试；仅 **#21、#35、#52** 计为 B35 新增 **3 款工具 / 3 项清单目录项**；B35 集成/测试/文档更新、旧八语恢复、VSelect 懒加载拆分与 GA 诊断复测不计额外工具。累计 **独立新增 84 / 100 工具、清单目录项 86 / 100**；`/tools` 卡片 **107** 张，站内 `/tools/*` Vue 路由 **87** 条（+ Color Tone 静态独立入口 = **88** 个入口）。
- **上游与边界**：三款固定上游参考分别为 `jamsinclair/jSquash` **Apache-2.0** `@jsquash/oxipng@2.3.0` / commit `68a7201e5b4d9703bf65670fb0284d16536dd145` 实际封装 API `optimise(pngBuffer, { level, optimiseAlpha, interlace })`（WASM oxipng 优化器，支持更广 PNG 输入，仅概念参考）；`jimp-dev/jimp` **MIT** `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`（`jimp@2.3.0`）实际概念 API `image.blur(radius: number): this`、`image.contain({ w, h, align?, background? }): this`、`image.composite(src, x?, y?, options?): this`（清单 `image.blur(radius) + image.contain({ w, h, background }) + composite 前景` 为组合简写，Jimp 本身不提供合成式模糊背景画布）；`image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d`（`image-js@1.7.1`）实际概念 `gaussianBlur(image, { sigma, size })`。三者均仅语义参考，独立纯 TS 实现，无上游代码/WASM/CDN/运行时依赖。`png-lossless-optimize`：仅静态非交错 8 位 RGB/RGBA PNG；严格校验签名、块类型/顺序/长度/边界/CRC32、IHDR 尺寸与 4096 块上限（含 IHDR/IEND），拒绝 IEND 尾随字节、重复 IHDR/PLTE、非连续 IDAT、APNG（`acTL`/`fcTL`/`fdAT`）、索引色/灰度/其他位深/交错、未知关键块与非法 tRNS；IDAT 单一 zlib 流校验头、有界解压与 Adler-32；反滤波全部五种 PNG 滤波并逐字节保留样本（含 `alpha=0` 隐藏 RGB）；自适应/固定 0–4 滤波 + 既有 `fflate` zlib level 9 重压；按原顺序逐字节保留所有非 IDAT 块（色彩、文本、EXIF、XMP、时间等）并提示隐私（不静默清元数据）；未变小时返回精确原始字节且 `optimized:false`；限制 64 MiB 输入/输出 / 20 MiB 解压扫描行 / 4096 块 / 4096 px 边 / 4,000,000 px / 128,000,000 运算，错误 `PNGOPT-*`，输出 `<base>-optimized.png`；不是 Canvas 重编码、元数据清理或调色板量化。`blur-background`：单张光栅（≤64 MiB；源 ≤4096 px 边 / ≤4,000,000 px），`width`/`height` 1–4096（默认 1080×1080，目标 ≤4,000,000 px）、`blurRadius` 0–64（默认 16）、`background` 显式 `#rrggbb`（默认 `#ffffff`）；背景层按底色 flatten（`alpha=0` 不读隐藏 RGB）、cover 居中裁切、双线性采样、可分离高斯模糊（`sigma=max(0.5,radius/2)`、复制边界）；前景层完整清晰源图 contain 等比、四舍五入尺寸、`floor` 居中、预乘 Alpha 双线性采样，永不裁切/模糊；source-over 合成到不透明模糊背景，输出不透明 RGBA PNG；运算 `targetPixels×(2×(2×radius+1)+16)+sourcePixels×2 ≤128,000,000`，错误 `BLURBG-*`，输出 `<base>-blur-background.png`；不是纯色/透明 contain 补边。`gaussian-blur`：单张光栅（≤64 MiB；源 ≤4096 px 边 / ≤4,000,000 px），`sigma` 0.1–16（默认 2）、`radius` 1–32（默认 6，核长 `2×radius+1`）、`boundary` `clamp`/`reflect`（reflect-101）/`wrap`；归一化对称核 `exp(-k²/(2σ²))` 先横后纵；预乘 RGBA 卷积（`alpha=0` 不读隐藏 RGB），反预乘并四舍五入/钳制，输出 `alpha=0` 清零 RGB；运算 `width×height×(4×radius+4) ≤128,000,000`，错误 `GAUSS-*`，输出 `<base>-gaussian-blur.png`；不是运动模糊、锐化或中值降噪。三款 Worker 资产仅由各自视图引用，共享 `worker-client` 在成功/错误/取消/超时后终止 Worker；保留 PNG 4096 块上限及边界测试与 README。
- **回滚**：`VITE_IMAGE_TOOLKIT_B35_ENABLED=false` 无代码移除三条 B35 路由注册；完整部署回滚参考 B34 台账 `73dec64d8770249ff4fb45c803779c7df00faee7` / Pages 部署 `f6d730a8-a6a3-4718-85e6-996ba5ebc190`。

## 20. B36 正式验收记录（2027-01-02，文档回填）

- **产品提交**：`390850d8d030e83ddc5fcea6a7c777923f590c57`（父 `79bf86025cf6933bfb5b5ba446e54dc9616d0763`）；`git diff --check` 通过。
- **CI / 生产发布**：GitHub Actions check run **53245998349** success；Cloudflare Pages production deployment **3d793cf4-3270-4e8e-80a2-4da352293928** success；生产 `memejpg.com` 入口 `index-CsOmU_XK.js` 两轮一致，`sitemap.xml` 完全匹配。
- **生产验收证据（范围限定三款 B36 页面 + 页面/网络/SW；不宣称所有生产路由或全量生产隐私已跑）**：生产 headless Chromium **13/13** — 三款工具真实导入→处理→下载、API/SEO/移动端翻译与真实 SW 及按需加载复测通过；三款按 `gif-edit`、`vector-trace`、`thumbhash` 顺序冷加载实际响应 JS gzip：**171,857 B**、**172,871 B**、**170,985 B**；回归路由 `levels` **172,018 B**、`metadata-compare` **177,289 B**、`document-photo-resizer` **184,139 B**、`social-avatar-maker` **182,585 B**；首页加载 **5** 个资源、`/tools` **7** 个、SW **5** 个且不预取工具。
- **独立本地验收**：单测 **1,780 tests**；三引擎专项 **216/216** 通过；Chromium preview 离线/路由 **23/23**；真实 HTTP 恢复 **6/6**；单 worker 禁截图/视频/trace 冷回归 **994 passed / 0 failed / 0 flaky / 236 skipped**（219 视觉保护 + 17 既有；跳过不能计为通过），`productRegressions=0`；三引擎 **87 工具**隐私审计无泄漏、处理阶段无第三方请求、无写入；9 款工具（B36 三款 + B35 三款 + B34 三款）处理阶段均有同源 Worker GET 读取，不能写成零请求；全部发布 JS gzip **911,011 / 972,800 B**（950 KiB 冻结总门禁不变），**90** 条独立工具路由，`fitRoute` **179.8 / 180 kB**；type-check/lint/i18n/build/verify:dist/check:bundle 通过。
- **测试标识修复**：修复 `test.describe` 与三款工具状态/详情重复标识，将详情测试标识改为 `-details`（`gifedit-details`、`vtrace-details`、`thumbhash-details`），保留全部既有断言；三引擎各 87 款工具处理阶段零写入、无第三方请求，9 款同源 Worker 读取，跨段泄漏扫描 0；未屏蔽、白名单或忽略请求/WS。
- **容量与文案**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改；旧八语内容全部按语言 ID 与键逐字保留（**2976** 项既有条目与 B35 台账 `79bf860` 完全一致，新增 6 键×8 语言=48 项，共 378 键 / 3024 值）；真实结构优化：`VForm`/`VSwitch` 移出初始 `vendor`，`virtual-scroll`/`selection-control-group` shim 随非 fit 路由懒加载，新增最小 Vuetify date 启动 shim 替代未使用日期本地化表，并保留 B35 `VSelect` 拆分；未缩写/删改旧文案、功能或测试，仅 B36 新增站点文案保持简洁；仅 **#74、#79、#81** 计为 B36 新增 **3 款工具 / 3 项清单目录项**；B36 集成/测试/文档更新、保留 2976 旧八语条目、`test.describe` 与 `-details` 标识修复、上述 vendor 容量拆分不计额外工具。累计 **独立新增 87 / 100 工具、清单目录项 89 / 100**；`/tools` 卡片 **110** 张，站内 `/tools/*` Vue 路由 **90** 条（+ Color Tone 静态独立入口 = **91** 个入口）。
- **上游与边界**：三款固定上游参考分别为 `matt-way/gifuct-js` **MIT** `gifuct-js@2.1.2` / commit `c497192922d79acc537ec9f4796dfa2d89aaa13a` 实际 API `parseGIF + decompressFrames`（返回帧补丁与 disposal/透明元数据，不做时间线编辑或重编码）与 `mattdesl/gifenc` **MIT** `v1.0.3` / `15e2c3e65ed03c977b42fec48de59b05ee9b9f54`（`gifenc@1.0.3`）实际概念 API `GIFEncoder({ auto: true }) + writeFrame({ delay, repeat }) + finish()`；`jankovicsandras/imagetracerjs` **Unlicense** `1.2.6` / `f66099fe02592378013d434922bf9b162ed0eb75`（`imagetracerjs@1.2.6`）实际概念 API `imagedataToSVG(imageData, options) / imagedataToTracedata + svgstring`；`evanw/thumbhash` **MIT** commit `d2e50a74ac26d1e2539c8b6160ea8828b5307de3`（`thumbhash@0.1.1`）实际概念 API `rgbaToThumbHash(w, h, rgba) + thumbHashToDataURL(hash)`。三者均仅语义参考，独立纯 TS 实现，无上游代码/WASM/CDN/运行时依赖。`gif-edit`：真实 GIF87a/GIF89a 2–100 帧（≤32 MiB 输入、≤2048 px 边、单帧 ≤1,000,000 px、总帧 ≤8,000,000 px、≤128,000,000 运算、≤64 MiB 输出），完整合成局部/全局调色板、局部帧矩形、透明、交错与 disposal 0–3；配置 `startFrame` 1–100（默认 1）、`endFrame` 0–100（0=末帧，默认 0）、`reverse` 布尔（默认 false）、`speed` 0.25–4（默认 1）、`frameStep` 1–10（默认 1）、`loop` 0–65535（默认 0）；顺序为截取闭区间 → 可选倒放 → 每 `frameStep` 保留一帧，至少保留 2 帧；延迟 `delayCs=clamp(round(原ms/speed/10),1,65535)`，NETSCAPE2.0 写入循环；输出全画布局部调色板 GIF89a（disposal 2，存在 alpha<128 时保留透明索引 0，独立中位切分 ≤256 色，纯 TS LZW），错误 `GIFEDIT-*`，输出 `<base>-edited.gif`；不是拆帧或静图序列合成。`vector-trace`：单张光栅（≤64 MiB、≤2048 px 边、≤1,000,000 px），`colors` 2–32（默认 8，透明不计入且 alpha<128 不读隐藏 RGB）、`simplify` 0–8 px（默认 0.5）、`minArea` 0–1024 px²（默认 1）；确定性中位切分颜色层，整数格线 4 连通边界追踪（对角鞍点右转消歧）生成含孔洞闭合环，共线去除 + 闭合环垂直距离简化（最少 3 点），按 `minArea` 丢弃过小环；每色合并为 `evenodd` 路径，坐标全为自生成整数白名单，无脚本/外链/嵌图/逐像素矩形/边缘图/元数据；限制 4096 环 / 500,000 边 / 200,000 节点 / 64,000,000 运算 / 4 MiB SVG，错误 `TRACE-*`，输出 `<base>-vector.svg`。`thumbhash`：官方 0.1.1 兼容独立纯 TS 编解码，直通 Alpha RGBA 按 Alpha 加权面积平均缩样至长边 ≤100 px（不放大；官方编码器拒绝 >100×100），平均 Alpha<1 启用 Alpha 标记与 5×5 Alpha 系数，5/6 字节头 + 4 位打包 AC（5–35 字节）；解码 32 px 长边预览 RGBA，严格 Base64 与期望字节长度校验；预览 PNG（核心 PNG 编码器）/Base64 TXT/JSON 下载；独立单测覆盖官方字节/Base64/平均色/预览像素（含 Alpha）；限制输入 64 MiB / 4096 px 边 / 4,000,000 px / 128,000,000 运算，错误 `THASH-*`，输出 `<base>-thumbhash.png`、`.txt`、`.json`；不是 BlurHash 换名。三款 Worker 资产仅由各自视图引用，共享 `worker-client` 在成功/错误/取消/超时后终止 Worker。
- **回滚**：`VITE_IMAGE_TOOLKIT_B36_ENABLED=false` 无代码移除三条 B36 路由注册；完整部署回滚参考 B35 台账 `79bf86025cf6933bfb5b5ba446e54dc9616d0763` / Pages 部署 `ff930e1a-e660-497a-8134-afb6082de22f`。


## 21. B37 正式验收记录（2027-01-02，文档回填）

- **产品提交**：`f450794b7cc34444c5335d8ce8eb62a879c2c45e`（父 `3e9f9d6ace403b0156429c2cd87d11d335c24152`）；`git diff --check` 通过。
- **CI / 生产发布**：GitHub Actions check run **53279286206** success；Cloudflare Pages production deployment **53ffb27f-6891-4fa4-9427-1a3f8c3d1e4d** success；生产 `memejpg.com` 入口 `index-QZM0LULf.js` 两轮一致。
- **生产验收证据（范围限定三款 B37 页面 + 页面/网络/SW；不宣称所有生产路由或全量生产隐私已跑）**：生产 headless Chromium **13/13** — 三款工具真实导入→处理→下载与 SW 隔离复测通过；三款按 `svg-rasterize`、`svg-optimize`、`date-stamp` 顺序冷加载实际响应 JS gzip：**171,552 B**、**172,890 B**、**181,148 B**；全部发布 JS gzip **960,050 / 972,800 B**（950 KiB 冻结总门禁不变），**93** 条独立工具路由。
- **独立本地验收**：单测 **1,804 tests**；三引擎专项 **228/228** 通过；Chromium preview 离线/路由 **23/23**；真实 HTTP 恢复 **6/6**；修复分组数后全量回归 **1,004 通过 / 236 跳过（219 截图保护 + 17 既有）/ 2 失败**，失败的 WebKit 两组以同快照原断言重测 **2/2 通过**（不得写成一次全绿）；type-check/lint/i18n/build/verify:dist/check:bundle 通过；本地构建 `fitRoute` **179.2 / 180 kB**。
- **隐私复核与异常记录**：三引擎隐私审计保留复核过程：首轮 WebKit `frames-to-gif` 出现两次 GA POST 请求但未命中标记；后续锐化（`unsharp-mask`）导航出现 `www.google.com` 偏离对照；均按原断言复核/重测，根因未定（不宣称修复根因）。最终三引擎各 **90** 款工具处理阶段无第三方请求、零写入，跨组泄漏扫描 **0**；未屏蔽、白名单或忽略请求/WS，未放宽门禁。
- **容量与文案**：950 KiB 总预算与既有 per-route/旧分块门禁冻结不变，100 款容量基线估算规则未改；旧八语内容全部按语言 ID 与键逐字保留（**3024** 项既有条目与 B36 台账 `3e9f9d6ace403b0156429c2cd87d11d335c24152` 完全一致，新增 6 键×8 语言=48 项，共 384 键 / 3072 值）；`src/shims/vuetify-{color-utils,divider,progress-circular,table}.ts` 与 HEAD 逐字一致（保留 APCA 前景色选择、主题类、命名尺寸、线宽与进度状态）；真实结构优化仅延迟加载非 fit 专用依赖：`vuetify-progress-circular` 拆为 `lazy-progress` chunk（仅懒加载 history/client-auth 使用），image-fit `AutomationDialog` 及其 SFC 子模块移出强制 `ImageFitWorkbench` manual chunk 保持按需 chunk；相应修正 route-bundles 测试辅助以跟踪嵌套动态导入（断言与字节门禁未放宽）；未缩写/删改旧文案、功能或测试；仅 **#16、#17、#71** 计为 B37 新增 **3 款工具 / 3 项清单目录项**；B37 集成/测试/文档更新、旧八语保留、shim 恢复、延迟加载拆分及测试辅助修正不计额外工具。累计 **独立新增 90 / 100 工具、清单目录项 92 / 100**；`/tools` 卡片 **113** 张，站内 `/tools/*` Vue 路由 **93** 条（+ Color Tone 静态独立入口 = **94** 个入口）。
- **上游与边界**：三款固定上游参考分别为 `yisibl/resvg-js` **MPL-2.0** `@resvg/resvg-wasm@2.6.2` / tag `v2.6.2` / commit `9ca058462ac529120c8cc84ddcd6fef644cc5406`（附带 `linebender/resvg` **Apache-2.0** `v0.51.0` / commit `b923c756ac3fbbbac9d456a1485bdd8158438b7f`），实际概念入口 `await initWasm(wasmUrl); new Resvg(svgText, { fitTo: { mode: "width", value: width }, background }).render().asPng()`；`svg/svgo` **MIT** `svgo@4.1.0` / tag `v4.1.0` / commit `5765cbe4e0a930dca648c6b81d335b1522cd7375`，实际概念入口 `svgo/browser optimize(svg, { multipass: true, plugins: [...] })`；`MikeKovarik/exifr` **MIT** `exifr@7.1.3` / tag `v7.1.3` / commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c` 实际概念 `exifr.parse(file, ["DateTimeOriginal", "CreateDate"])`（本工具仅读取 `DateTimeOriginal`，不回退 `CreateDate`/`DateTime`/文件 mtime/当前日期），与 `TechStark/opencv-js` **Apache-2.0** `@techstark/opencv-js@5.0.0-release.1` / tag `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（OpenCV `5.1.0` / commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`）实际概念 `cv.putText + cv.addWeighted`（本工具使用独立 3×5 位图字体与像素合成）。三者均仅语义参考，独立纯 TS 实现，无上游代码/WASM/CDN/运行时依赖。`svg-rasterize`：仅接受 `svg/g/path/rect/circle/ellipse/line/polyline/polygon`（忽略/丢弃 title/desc/metadata/注释），拒绝脚本/事件/外链/href/use/image/foreignObject/CSS/style/class/渐变/滤镜/裁剪/蒙版/动画/SMIL/文本/DTD/实体/CDATA/未知命名空间/transform/不支持颜色；保持 viewBox 比例，`width` 1–4096（默认 512）、`scale` 0.1–8（默认 1，输出宽度 `round(width×scale)`）、`background` 透明或 `#rgb/#rrggbb`；支持 nonzero/evenodd 孔洞、描边（距离场，显著角点 miter/bevel 连接多边形近似）、填充/描边/组透明度与 `M/L/H/V/C/S/Q/T/A/Z` 路径规范化；4×4 超采样 straight-alpha source-over，输出无元数据 RGBA PNG；限制 2 MiB 输入 / 深度 16 / 5000 节点 / 32 属性/节点 / 100,000 路径指令 / 500,000 坐标 / 100,000 多边形点 / 200,000,000 采样运算 / 4096 px 边 / 8,000,000 像素 / 20 MiB 输出，错误 `SVGRASTER-*`，输出 `<base>-raster.png`；不是完整 SVG 渲染器。`svg-optimize`：仅接受同款静态子集并移除 title/desc/metadata/注释，拒绝脚本/事件/外链/href/CSS/嵌图/动画/DTD/实体/未知命名空间/transform/不支持元素与属性（`SVGOPT-1003`）；去默认绘制属性（黑填充、nonzero、透明度 1、无描边、线宽 1、butt/miter）、空组与无效图形，展开不透明度 1 组并保留不透明度 <1 组，路径绝对化 `M/L/C/Q/A/Z`，`precision` 0–4（默认 3），紧凑 ASCII 白名单 XML；校验字节级幂等与共享光栅器渲染等价，失败闭锁 `SVGOPT-1002`；限制 2 MiB 输入 / 4 MiB 输出 / 深度 16 / 5000 节点 / 32 属性/节点 / 100,000 路径指令 / 500,000 坐标，错误 `SVGOPT-*`，输出 `<base>-optimized.svg`；不是完整 SVGO 插件移植（低精度可能因渲染差异被拒绝）。`date-stamp`：1–20 张 JPEG（每张 ≤64 MiB；≤4096 px 边 / ≤4,000,000 px；非 JPEG `DATESTAMP-1003`）；严格校验真实 EXIF `DateTimeOriginal` 的 `YYYY:MM:DD HH:MM:SS` 格式与日历/闰年，无 `CreateDate`/`DateTime`/mtime/当前日期回退与时区换算；缺失或无效日期抛 `DATESTAMP-1008`，除非有效 `manualDate`（`YYYY-MM-DD`，兼容 `YYYY:MM:DD` 规范化）+ 显式 `confirmManualDate=true`，报告 `dateSource` 为 `exif`/`manual-confirmed`；应用 EXIF Orientation 1–8（5–8 含浏览器自动旋转检测）；内置仅数字/连字符 3×5 位图字体 `YYYY-MM-DD` + 黑描边 + 配置填充色真实像素合成；配置 `position` 四角（默认 bottom-right）、`fontSize` 8–128（默认 24，自动缩小）、`color` `#rgb/#rrggbb`（默认 `#ffffff`）、`opacity` 10–100（默认 85）、`quality` 50–100（默认 92）；Canvas 重编码 JPEG 后 `stripJpegMetadata` 去除全部 EXIF/XMP/IPTC/ICC/注释；同名防冲突（`-datestamp.jpg`、`-datestamp (1).jpg`…）、逐图下载与 store-only ZIP；过小无法容纳 1× 字形 `DATESTAMP-1004`；受限可取消 module Worker 执行盖戳并在成功/错误/取消/超时后终止；错误 `DATESTAMP-*`；区别于通用文字水印与 `exif-rename`。三款 Worker 资产仅由各自视图引用，共享 `worker-client` 在成功/错误/取消/超时后终止 Worker。
- **回滚**：`VITE_IMAGE_TOOLKIT_B37_ENABLED=false` 无代码移除三条 B37 路由注册；完整部署回滚参考 B36 台账 `3e9f9d6ace403b0156429c2cd87d11d335c24152` / Pages 部署 `c398e8a2-8a25-4ce1-a64d-daed80319403`。

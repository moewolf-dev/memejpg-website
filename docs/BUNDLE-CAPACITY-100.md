# 100 款工具 JS 容量架构与一次性总门禁（B25 起）

生成日期：2026-12-30
基线：B24 `8a35c89`（旧 `389,120` 字节总门禁 / 380 KiB，浏览器首屏/分块预算不变）
当前候选：B25 完全相同图片去重（SHA-256） + 每工具独立异步路由容量改造

本文是 100 款站内图片工具 JS 容量的冻结基线。**未来的新批次不得逐批抬高总门禁或 per-route 分档**；新工具必须装进本文的一次性总预算与固定路由分档，超出时应拆分/共享真实依赖/去重，而不是调高数字。计量统一使用 Node `zlib.gzipSync` 默认参数；`kB` 指 KiB（1024 字节）。

## 1. 决策与边界

- 保留 B24 旧分块预算：`main 175`、`collage 90`、`imageFitWorkbench 45`、`documentPhoto 12`、`socialAvatar 12`、`html 4`、`initial 200` KiB。
- 不再把旧 `380 KiB` 当作固定总上限（已按批准拆除 `toolkit-views` 超级 bundle）；改为下面公式算出的**一次性 100 款总门禁 950 KiB = 972,800 字节**。
- 不放宽 gzip 算法、构建目标、旧文案或旧公共 API；不把 JS 挪到不计费的 `public/` 资源：总门禁统计 `dist/` 下**所有** `.js`（`assets/`、`tools/color-tone/`、`sw.js`、`blog/`）。
- 每个工具路由必须有自己的动态入口 chunk、真实实现（≥512 字节 gzip 且不是 re-export 空壳）；静态闭包不得包含其它工具入口；只有 Vite manifest 中同路由的 `dynamicImports` 可在交互时加载；跨工具家族的共享 chunk 默认禁止（目前 0 个）。
- 允许共享真实 workbench、通用算法和 locale 数据（当前 54 个工具共享的 `window-api` 33,203 B 含全部 8 语共享文案/API，`useBatchWorkbench` 2,116 B，共享算法组 18,724 B），不把每个工具算法塞进共享 barrel。
- 回退 flags `VITE_COLLAGE_ENABLED`、`VITE_IMAGE_TOOLKIT_ENABLED`、`VITE_IMAGE_TOOLKIT_B2..B25_ENABLED` 保持构建期路由开关语义；版本缓存 `public/sw.js` 升至 `v6`，`sw-manifest.json` 仅含根/拼图最小离线图（v2，当前 11 个资产）；`vite:preloadError` 仅在 `sessionStorage` 标记可成功写入时 `preventDefault()` 并单次刷新（防循环），标记已存在/storage 不可访问时不吞失败，由路由错误界面显示八语可读提示与重试；应对部署瞬间旧 HTML→新 chunk 404/Pages HTML fallback。

## 2. B24 `8a35c89` 基线实测（独立 worktree）

命令：在临时 worktree 检出 `8a35c89`，`npx vite build --manifest` 后用 Node `zlib.gzipSync` 计量。

- `dist/assets/*.js`：**8 chunks / 389,088 B**（379.97 KiB），与旧台账 389,091 B ± BUILD_ID 时间戳一致；旧门禁 380 KiB = 389,120 B。
- 初始主页闭包：`index 14,475 + vendor 124,696 = 139,171 B`（135.9 KiB）。
- 任一 toolkit 路由（54 个）：`index + vendor + toolkit-views`（131,720 B）= **270,891 B**（264.5 KiB）；单页把全部 54 个工具实现/页面一起下载。
- 证件照 / 社交头像：`index + vendor + ImageFitWorkbench`（37,582 B）= **176,865 B**；两路由自身 chunk 均为 **112 B re-export 空壳**。
- 拼图路由：`index + vendor + ImageCollageView`（64,284 B）= **203,455 B**。

## 3. 当前候选实测（拆分后）

当前构建：`dist/assets` **88 个 JS chunks / 480,956 B**；所有发布 JS 合计 **607,851 B**（`assets 480,956 + color-tone 109,994 + sw 4,154 + blog 12,747`）。旧分块仍全部通过：main 16.5/175、collage 67.0/90、image-fit workbench 37.8/45、document 0.9/12、social 0.7/12、html 1.5/4、initial 127.1/200 KiB。

| 指标 | B24 基线 | 当前候选 | 变化 |
| --- | ---: | ---: | ---: |
| 主页 initial（index+vendor） | 139,171 B | 130,192 B（index 16,933 + vendor 113,259） | −8,979 B |
| 典型 toolkit 首访 JS | 270,891 B | 约 152–177.1 KiB（页面闭包，含 initial；最大 `metadata-compare`） | 约 −90 KiB |
| 证件照首访 JS | 176,865 B | 165.8 KiB（页面闭包） | 约 −8 KiB |
| 社交头像首访 JS | 176,865 B | 约 165.2 KiB（页面闭包） | 约 −8 KiB |
| 拼图路由首访 JS（含首屏立即渲染的 preset/diagnostics/faq 异步组件） | 203,455 B | 静态闭包 194.1 KiB（冷缓存实际含首屏异步组件约 198.9 KiB） | 约 −5 KiB |
| `/tools` 公共页 JS | 155,278 B（同页） | 142.9 KiB（页面闭包） | 约 −9.1 KiB |
| `dist/assets` 总 JS | 389,088 B | 480,956 B | **+91,868 B（拆分固定开销）** |
| 所有发布 JS 合计（assets + color-tone + sw + blog） | 515,077 B | **607,851 B** | +92,774 B（含 SW 最小预缓存/等待生命周期、恢复与预览修复） |

拆分固定开销 +91,868 B 的构成（同 54 个工具，不含新增 B25 算法增量）：
- toolkit 家族：`131,720 B`（一个超级 chunk）→ `159,591 B`（54 个独立入口）+ `56,984 B`（20 个共享 toolkit chunk）= `216,575 B`，**+84,855 B**。
- 拼图家族：`64,284 B` → `68,583 B` 路由 + `9,227 B` 独立异步 components/encoders ≈ `77,810 B`，**+13,526 B**（部分从旧 vendor 移出）。
- 证件照/头像家族：`37,582 + 112 + 112 = 37,806 B` → `38,670 + 931 + 675 = 40,276 B`，**+2,470 B**。
- 初始 index+vendor：**−8,979 B**；site-public：**−3 B**。合计 **+91,868 B**（另 SW v6 增量 +906 B；全发布 JS 总差 +92,774 B）。

### 54 款工具增量/共享分布

- 54 个 toolkit 路由自身 chunk：**159,591 B**，均值约 **2,955.4 B**，中位数约 **2,863 B**，p90 **4,337 B**，最小约 1,228 B（`alpha-extract`），最大约 6,983 B（`animation-frames`）。
- 按目录复杂度：低（32 款）合计 87,869 B / 均值 **2,745.9 B**；中（22 款）合计 71,722 B / 均值 **3,260.1 B**；高（当前 0 款已交付）。
- 共享 toolkit chunk：**20 个 / 56,984 B**。
  - 公共底座（≥20 路由共用）：约 38,229 B：`window-api` 33,203（含全部 8 语 toolkit 共享 locale/API/错误码）、`useBatchWorkbench` 2,116、picker/status/preview/B14 shell 等。
  - 共享算法尾部（2–19 路由）：约 18,724 B：`exif` 6,755（5 路由）、`icc` 2,179（2）、`size-report` 1,386（2）、`magic-detect` 1,091（2）、`trim` 1,016（3）、`threshold` 902（2）、`color-correct` 744（2）、`replace` 711（2）、`inflate` 422（3）等。
- 54 款 toolkit 边际总量（自身 + 共享，不含 initial）：**216,575 B ≈ 4,010.6 B/款**。
- 独立家族：拼图 chunk 68,579 B + 异步面板 9,227 B；证件照/头像共享 `ImageFitWorkbench` 38,670 B + 各自真实入口 931 B / 675 B；`color-tone` 独立静态预构建 109,994 B（含自身 sw）。

## 4. 剩余 46 款估算与一次性总门禁

目录剩余 44 个清单功能：低 9、中 28、高 7。历史 54 个工具覆盖 56 个功能（有的工具合并 2 项），为达到 100 个新增工具的估算口径，按 46 个工具槽计，额外 2 个槽保守计入高复杂度拆分（例如多格式转换/OCR 分拆）：**低 9 / 中 28 / 高 9**。

单工具增量估算参数（全部为 gzip 字节）：
- 自身实现：低 = 已测均值 **2,746**；中 = **3,260**；高 = **12,000**（约 3.7× 中，保守覆盖未来 PDF/HEIC/OCR/矢量/编码实验等高复杂度引擎；已交付最大中复杂度为 6,966）。
- 共享增量：`56,984 / 54 ≈ 1,055 B/款`（API/locale chunks 增长 + 少量共享算法，按当前拆分实测均值）。

计算式（`kB=1024`）：

```text
F_other        = 所有非 toolkit-54 的固定发布 JS
               = initial 130,192 + site-public 16,104 + collage 77,809
                 + image-fit 40,276 + color-tone/sw/blog 126,895
               = 391,276 B
T_toolkit54    = 159,591 + 56,984 = 216,575 B
R_46           = 9 × (2,746 + 1,055)
               + 28 × (3,260 + 1,055)
               + 9 × (12,000 + 1,055)
               = 34,209 + 120,820 + 117,495 = 272,524 B
Subtotal_100   = 391,276 + 216,575 + 272,524 = 880,375 B
Reserve_10pct  = 88,038 B
Plan_100       = 968,413 B
Frozen gate    = 972,800 B = 950 KiB gzip（向上取整到 50 KiB 档，余量 4,387 B）
```

当前候选 **607,851 B = 593.6 KiB**，占新门禁 **62.5%**，余量 364,949 B。高复杂度若实际均值上下波动 4,000 B/款，对总估算影响 ±36,000 B，仍被 10% 预备量与最终取整覆盖。

## 5. 冻结的 per-route 分档（`scripts/check-bundle.mjs`）

页面实际 JS = `index.html` 静态闭包 + 路由 manifest 静态依赖闭包（含当页 preload；不含未交互的 `dynamicImports`）：

| 分档 | 上限（KiB gzip） | 当前最大 |
| --- | ---: | --- |
| 营销/公共视图（主页 `/`、`/tools`、docs 等） | 160 | `/tools` 142.9（主页 127.1） |
| 标准 toolkit 工具（54 条） | 190 | `metadata-compare` 177.1 |
| 证件照 / 社交头像 | 180 | `document-photo-resizer` 165.8 |
| 拼图 | 205 | 冷缓存静态闭包 194.1，含首屏异步组件约 198.9 |
| `color-tone` 静态预构建 JS | 120 | 107.4 |

固定规则：
- 路由入口 chunk 必须 `isDynamicEntry`、唯一、gzip ≥ 512 B、去除 import/re-export 后仍有真实代码（拒绝 112 B 空壳）。
- `index.html.dynamicImports` 必须列出全部工具入口；路由静态闭包不能含其它路由入口；index/site-public 闭包不能含任何工具入口。
- 共享 chunk 不能是路由入口；跨工具家族的共享 chunk 默认报错，必须显式评审（当前 0 个）。
- 旧分块上限（main/collage/imageFit/document/social/html/initial）保持原值，不随架构改造抬高。
- 字体单文件 ≤32 KiB；总门禁覆盖 `dist/**/*.js` 全部文件。

## 6. 自动化验证

- `npm run check:bundle`：上述 manifest 依赖闭包、per-route 分档、总门禁与旧分块预算。
- `tests/e2e/performance/route-bundles.spec.ts`（生产 preview / `chromium-preview`、Firefox、WebKit 等构建预览项目）：
  - 逐路由冷缓存（新 context、禁 service worker）实测请求：静态 manifest 闭包全部被请求、无越界 JS、实际 gzip 字节在分档内、`<link rel="modulepreload">` 存在且都在闭包内；
  - 拼图 AutomationDialog 动态 chunk 仅点击后加载；证件照/头像点击 API 弹窗不加载其它工具；
  - 主页与 `/tools` 在桌面 1280×800 / 手机 390×844 下无工具 chunk、无横向溢出、header 固定；
  - 路由 chunk 恢复使用真实原生 HTTP 同源受控版本回放（临时本地端口 0 server，测试结束关闭）：旧入口/旧 hash 真实返回 200 HTML、恢复后的新入口/新 hash 返回原构建 200 JS，断言首文档失败、恰一次恢复、真实 API/无白屏/无循环/marker；直接进入与 SPA 跳转均保留目标 `fullPath`。另测同 hash 仍坏时第二文档不循环并显示八语本地化错误/重试。恢复监听提前至 router/app 启动前，router loader rejection 也有兜底。
- `tests/e2e/functional/architecture-routes.spec.ts`（三引擎默认套件）：旧视图 `image-diff`、通用 B14 `add-border`、共享 image-fit `document-photo-resizer`、独立拼图路由、B25 `sha256-dedupe` 的真实导入→处理→下载。
- 原有 B1–B25 功能/隐私/离线/视觉/恢复测试与 `verify:dist` 继续作为回归门禁；`sw.js` v6 与最小 `sw-manifest.json`（v2：root 5 + collage 6 = 11 项）由 `verify-dist` 校验；SW 更新遵循浏览器 waiting 生命周期（首次安装立即激活；已有活跃 worker/页面时等待旧客户端退出后自然激活再清旧缓存），旧标签继续使用旧缓存/旧 chunk，避免部署交替时 stuck/白屏。
- 新增真实 SW `serviceWorkers: 'allow'` 离线套件（`tests/e2e/offline/precache-policy.spec.ts`、`chunk-recovery.spec.ts`、`precache-migration.spec.ts` 与更新后的 `service-worker.spec.ts`）：分别统计页面首访与 SW 后台流量、等待 `activate` 预缓存完成、验证 `/` 与 `/tools` 首访 SW 后台只取 root 资产、单工具首访只取自身+公共+root 且其它工具按实际请求 cache-first、旧 v4→v6 迁移清理旧缓存、SW 允许下 chunk 返回 HTML 的首访单次恢复/第二次失败八语可读重试/重试恢复，以及容器不可访问不吞错。
- **最小离线 precache 策略**：构建插件从真实 `.vite/manifest.json` 计算 `sw-manifest.json` v2：`root` 5 项（index/vendor 的 JS+CSS 与共享 woff2），`collage` 6 项（拼图入口 JS/CSS + 首屏 PresetPicker/DiagnosticsPanel/ToolFaq JS/CSS）。`AnimationSettings`、`AutomationDialog`、`apng`、`gif` 等交互才用动态 chunk 均不预缓存（仅按实际请求 cache-first）；所有其它 toolkit/fit 工具入口与共享算法（含 `window-api`、`ImageFitWorkbench`、`site-public`）均不在 manifest，也不在首次激活预下载。
- **SW 更新 waiting 生命周期**：`install` 仅在首次安装（无 `registration.active`）调用 `skipWaiting()`；更新已有活跃 worker 时不抢占、不删旧缓存，旧页面（含 B24 v4 旧标签）可继续用旧缓存/旧 chunks，等待最后旧受控页面关闭后浏览器自然激活 v6，`activate` 再清理 v4 缓存并只预缓存 root（保留 140/30 天/同源/内容类型/防白屏）。新增 v4 active + v6 waiting 回归与同源两构建回放：旧标签等待期间点 CLAHE 仍可打开（0 失败 JS），旧标签关闭后 v6 激活，新访问 CLAHE 仅按需请求新 `ClaheView-*.js`，不重复加载全部工具。
- **按访问拼图再预缓存（已采用并保留离线合同）**：SW `activate` 始终预缓存 `root` 组、两份文档壳（`/` 与 `/tools/batch-image-collage`）及静态 svg/ico 壳；仅当激活时窗口客户端 URL 是 `/tools/batch-image-collage` 才额外预缓存 `collage` 组。若用户先访问首页/其它页再进入拼图，已激活的 SW 通过 fetch handler 仅缓存实际请求的拼图路由、首屏异步组件与 CSS，离线重载与静态生成仍可用（已由 `service-worker.spec.ts` 的 root-first→collage 离线测试验证）。因此首页、`/tools` 与单工具首访的 SW 后台流量只含 root 资产（187.1 KiB gzip，5 项），拼图额外 6 项（72.9 KiB gzip）只在直接访问拼图激活时预取；若不延迟则在每次首访额外下载这 72.9 KiB，未采用。
- 本地环境说明：本机普通 Chromium 启动受 macOS MachPort 限制，只能用临时 single-process 配置自测；该配置关闭 trace 且偶发 `Target page closed`（基础设施限制，非产品断言失败）。CI/独立验收应使用仓库默认 Playwright 配置的三引擎 production preview 运行完整套件。

## 7. 变更摘要（架构）

- `vite.config.ts`：开启 `manifest: true`，删除 `toolkit-views` 超级 chunk 及强制把 collage async/automation schema 拉入 `vendor` 的分组；保留 `vendor` 公共依赖、ImageFitWorkbench 家族分组与 `site-public` 分组。
- B14 工具：共享 `ToolkitB14Workbench` 泛型 shell + 每工具独立 descriptor/process/schema；`scale-measure`、`blur-detect` 为独立完整视图；色通用函数从 `core/diff.ts` 抽到 `core/color.ts`，避免非 diff 路由拉入 diff 算法。
- toolkit schema：`schema-core.ts` + `automation/schemas/<54 tools>.ts`；`schema.ts` 仅保留兼容聚合；`window-api` 通过每工具 `configureSchema` 提供 schema；`useBatchWorkbench` 接收 host/window API。
- 证件照/社交头像：保留共享真实 `ImageFitWorkbench` 与 8 语/预设数据，但输出控件和提示已抽到各自真实入口 chunk（931 B / 675 B），不再有 112 B re-export 空壳。
- 结构门禁：`check-bundle.mjs` 重写为 manifest 架构感知；新增冷缓存、动态导入、主页/移动端、chunk 恢复与跨路由导入下载 E2E。
- `src/main.ts` 仅在 `sessionStorage` 标记可成功写入时对 `vite:preloadError` 调用 `preventDefault()` 并单次刷新；标记已存在或不可访问时不吞失败，交由路由错误界面显示八语可读提示与重试（`retryRouteLoad` 全页重试防模块失败缓存循环）。`public/sw.js` 缓存版本 `v4 → v6`，最小预缓存图 + 受保护离线资产 + 140 上限/年龄/内容类型/同源规则保持。

## 8. 当前候选验收记录（2026-12-30，工作树未提交）

- `npm run check:bundle`：通过；`main 16.6/175`、`collage 67.0/90`、`image-fit workbench 37.8/45`、`document 0.9/12`、`avatar 0.7/12`、`initial 127.0/200`、`html 1.5/4`、`/tools 142.7/160`、`toolkit max 176.9/190`、`fit max 165.6/180`、`collage max 193.9/205`（静态闭包）、总发布 JS **607,479 B / 972,800 B**；57 条工具路由独立入口、own chunk 中位 2,844 B、无 re-export 空壳、跨家族共享 0。
- 本地 Chromium 生产预览逐路由冷缓存静态闭包审计（临时单进程配置；每路由独立 context、禁用 service worker、阻断第三方）：**57/57 通过**；最大实际请求为拼图约 **198.7 KiB**（含首屏立即渲染的 `PresetPicker`/`DiagnosticsPanel`/`ToolFaq`），低于 205 KiB 分档。`architecture-routes.spec.ts` 5 项（旧 `image-diff`、B14 `add-border`、共享 image-fit `document-photo-resizer`、拼图、B25 `sha256-dedupe`）在本地单进程 Chromium 逐项通过；`route-bundles.spec.ts` 的拼图动态导入、证件照动态弹窗、主页/工具页桌面与手机、chunk 返回 HTML 单次刷新恢复逐项通过。
- 本地真实 SW `serviceWorkers: 'allow'` 验证（单进程 Chromium 逐项通过）：`sw-manifest.json` v2 仅 11 项（root 187.2 KiB + collage 72.9 KiB）；根首访页面 5 文件/187.2 KiB + SW 后台 5 文件/187.2 KiB（仅 root）、缓存 11 条；`/tools` 首访页面 7 文件/203.2 KiB + SW 后台 5 文件/187.2 KiB（无 site-public/toolkit/fit/collage）；单工具首访仅自身闭包 + root 预取（后续受控 reload/第二工具按实际请求只缓存访问过的依赖，缓存 25 条 ≤140）；拼图直接首访预缓存 root+collage，root-first→collage 经 fetch handler 缓存后离线重载生成通过；v4 active→v6 waiting 迁移保持旧缓存/旧标签可用，旧客户端关闭后 v6 激活删除旧缓存、仅预缓存 root 并通过离线重载；SW 允许下 stale chunk 确定性单次恢复、第二次错误八语本地化+重试、sessionStorage 不可访问不吞错与 SPA 目标 fullPath 恢复均通过。
- Palette/Histogram 源预览生命周期修复：共享 picker 新增 `onAccept` 回调，恢复有效选入创建 ObjectURL、替换/清空/拒绝/卸载 revoke 与原拒绝语义；新增 `useBatchWorkbench` 单测及 B3/B5 生命周期 E2E（替换/拒绝/清空/卸载 URL audit）。
- `type-check`、`eslint --max-warnings=0`、`i18n:check`（toolkit 8×287 / site 8×312）、`locales:check`（89 components）、`icons:check`（92 glyphs）、`check:hygiene`（65 spec files）、`test:unit`（**137 files / 1,603 tests**）、`build-only`、`verify:dist`（335 files、12 headers、10 redirects）全部通过。
- 回退开关验证：`VITE_IMAGE_TOOLKIT_B25_ENABLED=false` 构建中该环境值被注入为 `"false"`，router 条件仍可在无代码变更时移除 `/tools/sha256-dedupe` 注册（chunk 仍在构建产物中，和旧 flags 行为一致；`tests/unit/features.spec.ts` 覆盖 flags 解析）。
- 环境限制与风险：本机 Firefox/WebKit 无法启动，Chromium 仅能使用 `--single-process` 且连续多用例偶发 `Target page closed`（基础设施故障，不是产品断言失败）；因此三引擎完整套件与默认 Playwright 配置的 `chromium-preview` 全量冷缓存/SW 运行需在有标准浏览器的 CI/独立验收环境补跑（本地上述新 SW 测试通过临时单进程配置逐项/重试通过）。当前测试逻辑与静态门禁已按三引擎/预览默认套件设计，未放宽任何断言。

# 阶段 A 证据清单

> 这张表的作用：把"我们已经验证过"和"只是设计上应该成立"分开。
> 每条都指向可执行的证据（测试/脚本/文档），而不是一句声明。

## A-03 平台尺寸唯一数据源 ✅

- 唯一来源：`data/platform-presets.ts`（39 条记录，P0 提供其中 20 条）。
- 每条记录强制带 `sourceUrl`（`https://`）、`verifiedAt`（`YYYY-MM-DD`）、`specification`（official / recommended / compatibility）。
- 守卫：`data/platform-presets.spec.ts` 断言"每条都要有可追溯元数据""固定尺寸必须在产品上限内"。
- 维护流程：新增/修改预设必须同步 `verifiedAt`，UI 会把它显示在预设下方（E-10）。核验人默认是当前维护者；PR 里必须写清依据链接。

## A-04 浏览器能力探测 ⚠️ 部分完成

已探测并封装（`browser/capabilities.ts` + 单元测试）：

| 能力 | 降级行为 |
| --- | --- |
| `createImageBitmap` 不可用 | 回退 `<img>` + canvas |
| `OffscreenCanvas` 不可用 | 主线程渲染 + 分片让出（F-15） |
| `canvas.convertToBlob` 不可用 | 回退 `toBlob` |
| WebP 编码不可用 | 只提供 PNG/JPEG |
| Web Share 不可用 | 不显示分享入口（G-15） |
| `showDirectoryPicker` 不可用 | 回退下载 / ZIP |
| SVG path 采样 | 纯数学实现（`core/layouts/path-sampler.ts`），无浏览器依赖 |

**三端实测（2026-12-01）**：Chromium 1255 / Firefox（Playwright 内置）/ WebKit 2388 全部通过核心 E2E：批量生成与 ZIP、格式矩阵、分享链接、配置恢复、隐私红线、SEO、恢复入口、无障碍、性能。

| 引擎 | 结果 | 发现的差异 |
| --- | --- | --- |
| Chromium | 全绿 | — |
| Firefox | 全绿（需关闭内容沙箱） | 本机 `newPage` 在沙箱开启时崩溃；Playwright 不支持 `clipboard-read` 权限 |
| WebKit | 全绿 | 请求日志里会出现 `data:`/`blob:` URL（hostname 为空） |

能力降级路径（`browser/capabilities.ts`）已在三端跑通：`createImageBitmap`、`convertToBlob`、WebP 编码、Web Share、目录选择在缺失时都有回退。

**仍未完成**：非 headless 的真机验证（iOS Safari 的目录写入、下载行为）。

## A-05 格式支持 PoC ✅

- 支持：PNG、JPEG、WebP、GIF、APNG、SVG、AVIF、BMP（导入）；PNG、JPEG、WebP（导出）。
- 证据：`tests/e2e/functional/formats.spec.ts` —— JPEG/WebP 由浏览器画布编码后回传真实字节，GIF/SVG 用静态样本，损坏 PNG 与 HEIC 各有断言。
- 不支持但给出替代路径：HEIC/HEIF、TIFF、PSD、RAW（C-18，8 语言提示"请先导出 JPG/PNG"）。
- 依赖：ZIP 用 `fflate`（无 WASM）；SVG 净化是自研白名单（`core/svg-sanitize.ts`），无第三方解析库。

## A-06 性能基线 ⚠️ 部分完成

实测（Chromium headless，3 张 64px 输入，含编码与写盘）：

| 输出 | 端到端耗时 |
| --- | --- |
| 1080² | 72 ms |
| 2048² | 139 ms |
| 4096² | 464 ms |

- 证据：`tests/e2e/functional/perf.spec.ts`（断言任务真的 `succeeded`，避免"失败得很快"被当成性能好）。
- 内存：`core/memory.ts` 三级采样，诊断面板可见。
- 三端实测（同一用例、含编码与写盘）：

| 输出 | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| 1080² | 72 ms | 67 ms | 71 ms |
| 2048² | 139 ms | 92 ms | 130 ms |
| 4096² | 464 ms | 265 ms | 435 ms |

100 张输入长跑（Chromium，1080² 输出，允许重复使用同图）：

| 指标 | 数值 |
| --- | --- |
| 上传 100 个文件 | 173 ms |
| 端到端（上传→生成完成） | 565 ms |
| 生成后 JS 堆 | 42.6 MB |

- 证据：`tests/e2e/functional/stress.spec.ts`（断言总耗时 < 150s、堆 < 2GB 的宽松上界，输出实测值用于记录）。
- 说明：大量输入时规划器会把槽位数限制在布局 `maxCount`，所以 100 张不会全部解码；这正是内存没有随文件数线性增长的原因。
- **仍未完成**：峰值内存曲线（仅有一个采样点）与 Firefox/WebKit 的长跑。

## A-07 Playwright / MCP 调用 PoC ✅

- 自动化接口：`window.memejpgBatchCollage.v1`（configure / generate / getJob / cancel / getLastError / schema）。
- 真实调用证据：`tests/e2e/functional/perf.spec.ts` 用该接口配置尺寸、触发生成、轮询 `getJob` 直到终态。
- 调用文档：`MCP.md`（能力发现、权限边界、方法表、错误码、Playwright 示例）。

## A-08 隐私 / 自动化授权 / SVG 风险 / 动图限制 ✅

- 隐私：`tests/e2e/functional/privacy.spec.ts` 拦截全部请求，断言不含文件名、PNG 签名或 `data:image`；写请求只能同源或分析白名单。
- 已知第三方：Google Analytics（页面级 PV）与 Google Fonts（站点壳层 `modern.css`）。字体自托管列为后续项。
- 自动化授权：接口只在页面内可用，不改系统剪贴板之外的状态，且永不绕过文件选择器（`MCP.md` 写明）。
- SVG 风险：`core/svg-sanitize.ts` 白名单，拒绝脚本、外链与事件属性；有单测。
- 动图：只用首帧，页面 FAQ 明确写出（A-17）。

## A-09 测试素材来源与许可 ✅

- 所有 fixtures 由仓库内脚本生成（`scripts/make-test-images.mjs`，zlib + 手写 CRC32），不引入第三方图像素材，无许可风险。
- 格式矩阵里额外的 GIF/SVG 也是内联生成的极简样本。
- 体积与数量：`tests/fixtures/images/standard/` 下 6 个文件，总计 < 10 KB。

## A-13 真实浏览器上限 ⚠️ 部分完成

- 上限表：`core/canvas-limits.ts` —— Chromium / Firefox / WebKit 的单边与面积上限及来源。
- 证明：`canvas-limits.spec.ts` 断言 4096² 在三端都通过，且像素余量 ≥ 2 倍。
- 实测：4096² 生成在 Chromium / Firefox / WebKit 三端全部成功（perf 用例，265–464 ms）。
- 说明：表里的上限来自公开资料，没有做二分逼近；产品上限 4096² 在三端留有余量即可满足要求。

## A-14 托管层约束 ✅

来源：[Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)（查阅于 2026-12-02）。

| 限制 | Free 计划 | 当前产物 | 余量 |
| --- | --- | --- | --- |
| 站点文件数 | 20,000（付费 100,000） | 179 | ~110× |
| 单文件大小 | 25 MiB | 1.28 MB（最大文件） | ~20× |
| `_headers` 规则数 | 100 | 9 | ~11× |
| `_headers` 单行长度 | 2,000 字符 | 远低于 | — |
| `_redirects` 规则数 | 2,100 | 10 | ~210× |
| `_redirects` 单行长度 | 1,000 字符 | 远低于 | — |
| 构建超时 | 20 分钟 | 本地约 2 秒 | — |

- `_redirects` / `_headers` 必须放在 `public/`（Pages 只读输出目录）；`scripts/verify-dist.mjs` 检查它们进了 `dist/`。
- `/* /index.html 200` 是 SPA 回退；`/sw.js` 配 `no-store`；`/assets/*` 为 immutable。
- **现在有门禁**：`verify-dist` 逐项对照上表，任一超限即失败，并打印实际用量与上限（`npm run verify:dist` 会输出 `deploy size: 179 files … largest 1277 kB`）。

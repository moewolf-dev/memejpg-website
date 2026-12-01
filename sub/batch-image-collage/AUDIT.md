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

**未完成**：Safari 与 Firefox 的真机验证。本地只安装了 Chromium，`playwright test --project=firefox` 会直接报 "Executable doesn't exist"。剩余工作：安装三端浏览器后跑一遍能力矩阵并记录差异。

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
- **未完成**：100 张输入的长跑与峰值内存曲线；Firefox/WebKit 计时。产品上限 4096² 已被覆盖。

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
- 实测：4096² 生成在 Chromium 成功（perf 用例）。
- **未完成**：表里的 Firefox/WebKit 数字来自公开限制而非本机实测；需要在真机/CI 上各跑一次 4096² 生成。

## A-14 托管层约束 ⚠️ 部分完成

- `_redirects` / `_headers` 必须放在 `public/`（Pages 只读输出目录）；`scripts/verify-dist.mjs` 会检查它们进了 `dist/`。
- `/* /index.html 200` 是 SPA 回退；`/sw.js` 配 `no-store`；`/assets/*` 为 immutable。
- **未完成**：Pages 单文件体积/文件数上限的实际探测（当前产物远低于任何阈值，但没记录具体数值与来源）。

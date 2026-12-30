# MCP / 浏览器自动化接口：批量图片可解码性检测

> 接口版本：`1.0`　命名空间：`window.memejpgDamagedDetect.v1`
> 页面：https://memejpg.com/tools/damaged-detect
> API `tool`：`damaged-detect`　错误前缀：`DAMAGE`

不提供独立 MCP 服务器；浏览器 MCP 客户端或 Playwright 可直接调用当前标签页 API，与 UI 共享状态和真实处理管线。

## 权限与安全边界

- 仅处理页面选择器（`[data-testid="damage-file-input"]`）授权的 1–20 个本地文件；API 不暴露路径，不上传、不写源文件。
- **硬读取边界：每个文件只读取前 4096 字节**识别签名和受限尺寸。SVG/HTML/script 标记直接阻止，绝不交给解码器、渲染器或执行器，不加载远程资源。
- **安全解码门**：仅对 PNG/JPEG/GIF/WebP/BMP 且已在 4096 字节内解析出有限正尺寸并确认 ≤8192 px / ≤16,777,216 像素、且运行时基线探针通过的文件调用 `createImageBitmap`。向解码器传入按签名生成安全栅格 MIME 的 `Blob.slice`（`image/png`、`image/jpeg`、`image/gif`、`image/webp`、`image/bmp`），不使用用户 MIME，不向解码器传 SVG/HTML。解码位图逐文件立即 `close()`。
- **不解码的情况**：TIFF/ICO/AVIF/HEIF（无受限尺寸头解析）→ `unsupported` / `unsupported-header-dimensions`；已知可解码格式但 4096 字节内尺寸无法解析（如 JPEG SOF 超出读取边界、截断头）→ `uncertain` / `dimensions-unavailable`；头尺寸超限 → `limited` / `pixel-limit`；探针失败 → `unsupported` / `format-probe-unsupported`；探针缺失/未验证 → `uncertain` / `format-support-unknown`；解码 API 不可用 → `unsupported` / `decoder-api-unavailable`。以上都不会触发 decode，也不会把未知尺寸叫作损坏。
- **解码范围**：`createImageBitmap` 仅解码首帧/默认帧；浏览器对截断或损坏数据的容忍度不同，有的引擎会把截断 PNG 流解成可读首帧，有的直接拒绝。因此解码成功仅表示当前浏览器拿到了首帧/默认帧，不代表输入完整、无损或安全；文件尾、追加数据、元数据、全文件完整性与完整动画均未验证。

## 配置与限制

配置为空对象 `{}`。限制：20 个文件、单文件 64 MiB、总计 300 MiB（以上超限使任务失败 `DAMAGE-1004`）；单文件超 64 MiB、单边 >8192 px 或 >16,777,216 像素记录为 `limited`；已验证的头尺寸超限在解码前即跳过。

## 状态与输出

- `ok`（`decoded`）：受限尺寸有效、探针通过、实际浏览器解码成功。
- `unsupported`：SVG/HTML 主动标记被阻止、解码 API 不可用、格式基线探针失败，或格式无受限尺寸头解析（TIFF/ICO/AVIF/HEIF）。
- `unrecognized`（`unknown-signature`）：文件头签名不认得。
- `failed`（`decoder-rejected`）：受限尺寸有效且探针通过，但实际解码器拒绝（例如截断 PNG IDAT）。
- `uncertain`：`dimensions-unavailable`、`format-support-unknown`、`decode-invalid-dimensions` 或 `read-error`。
- `limited`：`file-size-limit` 或 `pixel-limit`。

每个文件返回 `id`、`index`、`name`、`bytes`、`status`、`reason`、`format`、`width`、`height`、`error`。报告还包含 `probeSupport`（PNG/JPEG/GIF/WebP/BMP 小样本实际解码结果）与范围声明。JSON `memejpg-damaged-detect.json` 与 CSV `memejpg-damaged-detect.csv`（CSV 防公式注入，JSON 保留原文件名）。

## 方法与稳定选择器

方法：`capabilities`、`getConfig`、`configure`、`listFiles`、`process`、`getJob`、`cancel`、`getLastError`、`schema`。

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="damage-file-input"]` |
| 开始 / 取消 | `damage-process` / `damage-cancel` |
| 结果 / 摘要 / 文件列表 | `damage-result` / `damage-summary` / `damage-files` |
| 下载 JSON / CSV | `damage-download-json` / `damage-download-csv` |
| 错误 / 自动接口面板 | `damage-error` / `damage-automation-open` |

## 错误码

`DAMAGE-1001` 入参非法、`DAMAGE-1004` 文件数/总字节限制、`DAMAGE-1006` 未选文件、`DAMAGE-429` 忙碌、`DAMAGE-9001` 取消或未分类错误。单文件解码/格式问题写入报告，不中断整批。

## 上游参考

`image-js/image-js` MIT `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d` 的 `decode` 异常语义仅作参考；无上游代码或运行时依赖。

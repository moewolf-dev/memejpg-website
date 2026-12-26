# MCP / 浏览器自动化接口：文件签名格式识别

> 接口版本：`1.0`　命名空间：`window.memejpgMagicFormatDetect.v1`
> 页面：https://memejpg.com/tools/magic-format-detect

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；只读取已选文件前 4096 字节，不执行、不预览、不修改文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="magic-file-input"]', ['./mystery.bin'])` 注入（单次 1 个任意文件）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置对象

无配置字段（`{}`）；`configure(partial)` 仅接受对象（非对象返回 `MAGIC-1001`），数组/字符串等返回 `warnings`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入上限（1 文件、64 MB、仅读 4096 字节头）、输出 JSON、`readOnly: true`、`headerOnly: true`、`executesFiles: false`、`previewsFiles: false` 与已选文件 |
| `getConfig()` | 当前配置副本（空对象） |
| `configure(partial)` | 仅接受对象；非法入参返回 `MAGIC-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 读取短头部并生成签名报告；未选文件返回 `MAGIC-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`detected`、`declaredExtension`、`declaredMime`、`extensionMatches`、`mimeMatches`、`warnings`、`headerBytesRead`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 报告语义

- `detected`：`{ format, label, mime, extensions }` 或 `null`（保守未识别）。
- `matches.extension` / `matches.mime`：`true` / `false` / `null`（未识别或未声明时为 `null`）。
- `warnings`：`unknown-signature`、`header-too-short`、`extension-mismatch`、`mime-mismatch`。
- 报告固定包含 `headerOnly: true`、`executed: false`、`previewed: false`、`integrityGuaranteed: false`、`securityGuaranteed: false` 与免责声明：文件头不能证明完整、有效或安全。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="magic-file-input"]', ['./mystery.bin'])
const started = await page.evaluate(() => window.memejpgMagicFormatDetect.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgMagicFormatDetect.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="magic-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="magic-file-input"]` |
| 开始处理 / 取消 | `magic-process` / `magic-cancel` |
| 结果摘要 / 检测结果 / 声明信息 | `magic-result` / `magic-detected` / `magic-declared` |
| 不一致提示 / 警告 / 读取字节数 | `magic-mismatch` / `magic-warnings` / `magic-header` |
| 下载 JSON | `[data-testid="magic-download"]` |
| 错误 / 失败列表 | `[data-testid="magic-error"]` / `[data-testid="magic-failures"]` |
| 自动接口面板 | `[data-testid="magic-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `MAGIC-1001` | 入参非法 / 未知 jobId |
| `MAGIC-1004` | 文件超过 64 MB |
| `MAGIC-1006` | 未选择文件 |
| `MAGIC-429` | 已有任务在运行 |
| `MAGIC-9001` | 未分类异常 |

## 已知限制

- 仅短字节头签名匹配；不证明文件完整、有效或安全，不执行/预览/解码文件。
- 未识别结果保守报告为 `null`，不猜测格式；SVG/文本格式不在识别范围。

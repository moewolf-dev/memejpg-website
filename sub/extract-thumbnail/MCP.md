# MCP / 浏览器自动化接口：提取 EXIF 内嵌缩略图

> 接口版本：`1.0`　命名空间：`window.memejpgExtractThumbnail.v1`
> 页面：https://memejpg.com/tools/extract-thumbnail

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；只读输入 JPEG，不修改原文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="thumb-file-input"]', ['./photo.jpg'])` 注入（单次 1 个 JPEG）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置对象

无配置字段（`{}`）；`capabilities().value.readOnly === true`。`configure(partial)` 仅接受对象；非对象返回 `THUMB-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 当前工具、输入输出格式、上限（文件 32 MB / 缩略图 1 MiB）、只读标记与已选文件 |
| `getConfig()` | 当前配置副本（空对象） |
| `configure(partial)` | 仅接受对象；非法入参返回 `THUMB-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 提取原始 EXIF 缩略图，或生成显式空结果报告 |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`found`、`reason`、`width`、`height`、`declaredLength`、`availableLength`、`offset`、`warnings`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

### 结果语义

- `found: true`：输出 `*-thumbnail.jpg`，字节与原始 IFD1 缩略图完全一致（不重编码）。
- `found: false`：输出 `*-thumbnail-report.json`，`reason` 为 `no-exif`、`invalid-exif`、`no-thumbnail`、`truncated-thumbnail`、`invalid-thumbnail` 之一，**不会生成替代图片**。
- 非 JPEG 容器或损坏 JPEG 进入失败列表：`THUMB-1003`；缩略图超过 1 MiB 或文件超过 32 MB：`THUMB-1004`。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="thumb-file-input"]', ['./photo.jpg'])
const started = await page.evaluate(() => window.memejpgExtractThumbnail.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgExtractThumbnail.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0]) // { name: 'photo-thumbnail.jpg', found: true, width, height, ... }
await page.click('[data-testid="thumb-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="thumb-file-input"]` |
| 开始处理 / 取消 | `thumb-process` / `thumb-cancel` |
| 缩略图预览 | `[data-testid="thumb-preview"]` |
| 结果摘要 / 空结果 / 原因 / 警告 | `thumb-result` / `thumb-empty` / `thumb-reason` / `thumb-warnings` |
| 下载结果 | `[data-testid="thumb-download"]` |
| 错误 / 失败列表 | `[data-testid="thumb-error"]` / `[data-testid="thumb-failures"]` |
| 自动接口面板 | `[data-testid="thumb-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `THUMB-1001` | 入参非法 / 未知 jobId |
| `THUMB-1003` | 不是 JPEG 或 JPEG 容器/段结构损坏 |
| `THUMB-1004` | 文件超过 32 MB 或内嵌缩略图超过 1 MiB |
| `THUMB-1006` | 未选择文件 |
| `THUMB-429` | 已有任务在运行 |
| `THUMB-9001` | 未分类异常 |

## 已知限制

- 仅 JPEG 输入；不从整张图片生成或缩放替代缩略图。
- 只解析 EXIF IFD1 的 0x0201/0x0202 原始 JPEG 缩略图；不处理 EXIF 压缩条带格式或 XMP 缩略图。
- 截断/损坏的缩略图返回显式空报告或失败码，不静默伪造。

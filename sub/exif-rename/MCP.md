# MCP / 浏览器自动化接口：按 EXIF 拍摄时间批量重命名

> 接口版本：`1.0`　命名空间：`window.memejpgExifRename.v1`
> 页面：https://memejpg.com/tools/exif-rename

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件，只在本地 ZIP 内重命名副本。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="rename-file-input"]', ['./a.jpg', './b.jpg'])` 注入（最多 50 张 JPEG）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  prefix: '',              // 0..32 字符；非法文件名字符替换为 '_'
  includeOriginalName: true, // true 时新文件名包含原文件名
}
```

- 越界前缀会被截断/清理并返回 `warnings`；非布尔值被忽略；非对象返回 `RENAME-1001`。

### 时间来源与命名规则

- 优先级：`DateTimeOriginal`（+`OffsetTimeOriginal`）→ `DateTimeDigitized`（+`OffsetTimeDigitized`）→ `DateTime`（+`OffsetTime`）→ 文件修改时间。
- 带偏移：`YYYYMMDD-HHMMSS+0800-<name>.<ext>`；无偏移：`YYYYMMDD-HHMMSS-local-<name>.<ext>`（明确不声称绝对拍摄时间）；回退文件时间：`mtime-YYYYMMDD-HHMMSS-<name>.<ext>`。
- 数字化/修改来源在文件名时间后加 `-digitized` / `-modified`；冲突追加 `-2`、`-3`；排序按解析时间、来源优先级、原名与输入顺序确定。
- 界面映射表显示原文件名 → 新副本名与文件时间回退计数；来源与无时区细节同时体现在文件名和 API 结果元数据中。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（50 张、每张 32 MB、总计 200 MB）、输出 ZIP、`originalFilesUnchanged: true` 与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 修改配置并返回 `{ config, warnings }`；非法入参返回 `RENAME-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 生成重命名 ZIP；未选文件返回 `RENAME-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`fileCount`、`fallbackCount`、`noTimeZoneCount`、`totalInputBytes`、`entries`: `[{ originalName, targetName, source, timeZone, timeZoneKnown }]`） |
| `cancel({ jobId })` | 请求取消；在文件读取/打包边界检查 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="rename-file-input"]', ['./a.jpg', './b.jpg'])
await page.evaluate(() =>
  window.memejpgExifRename.v1.configure({ prefix: 'trip', includeOriginalName: true }),
)
const started = await page.evaluate(() => window.memejpgExifRename.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgExifRename.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0].entries)
await page.click('[data-testid="rename-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="rename-file-input"]` |
| 前缀输入 / 保留原名 | `rename-prefix` / `rename-keep-name` |
| 开始处理 / 取消 | `rename-process` / `rename-cancel` |
| 结果摘要 / 汇总 | `rename-result` / `rename-summary` |
| 映射表 | `[data-testid="rename-table"]` |
| 下载 ZIP | `[data-testid="rename-download"]` |
| 错误 / 失败列表 | `[data-testid="rename-error"]` / `[data-testid="rename-failures"]` |
| 自动接口面板 | `[data-testid="rename-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `RENAME-1001` | 入参非法 / 未知 jobId |
| `RENAME-1003` | 输入不是有效 JPEG |
| `RENAME-1004` | 超过 50 张、单张超过 32 MB、总计超过 200 MB 或 ZIP 超过 300 MB |
| `RENAME-1006` | 未选择文件 |
| `RENAME-429` | 已有任务在运行 |
| `RENAME-9001` | 未分类异常 |

## 已知限制

- 仅 JPEG；EXIF 只读取前 1 MB 预览，位于更后的 EXIF 会回退到文件修改时间并明确标记。
- 不修改原始文件；ZIP 内副本保留原始字节。
- 无时区 EXIF 不会被伪称为绝对拍摄时刻；缺少 EXIF/日期非法时回退 `mtime-`。

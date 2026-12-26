# MCP / 浏览器自动化接口：EXIF 隐私清理工具

> 接口版本：`1.0`　命名空间：`window.memejpgExifCleaner.v1`
> 页面：https://memejpg.com/tools/exif-cleaner

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="exif-file-input"]', [...])` 注入。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 当前工具、输入输出格式、上限、模式与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 修改配置；非法值会被忽略并返回 `warnings` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `inspect()` | 返回已选文件的解析元数据（标签、GPS、方向、标志位） |
| `process({ config? })` | 用当前配置或配置补丁开始批量处理 |
| `getJob({ jobId })` | 状态、进度、失败数和输出元数据 |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

### 配置字段

```js
{
  mode: 'all',              // 'all' | 'gps'
  fixOrientation: true,     // 仅 all 模式且方向值不为 1 时触发重编码
  keepColorProfile: true,   // 仅 all 模式；true 时保留 ICC
}
```

- `gps` 模式：重写 EXIF TIFF，移除 GPS IFD 与缩略图，同时移除 XMP、IPTC、注释；保留相机 EXIF 与方向标签。
- `all` 模式：无损失移除元数据；若 `fixOrientation` 且方向值 > 1，则用 Canvas 旋转重编码，随后再次剥离 Canvas 附带的 ICC/APP 段以遵守 `keepColorProfile`。
- 本批仅支持 JPEG；PNG/WebP/HEIC 不支持（`EXIF-1003`）。

## Playwright 示例

```js
const page = await browser.newPage({ acceptDownloads: true })
await page.goto('https://memejpg.com/tools/exif-cleaner?lang=zh')

await page.setInputFiles('[data-testid="exif-file-input"]', ['./photo.jpg'])
const inspected = await page.evaluate(() => window.memejpgExifCleaner.v1.inspect())
console.log(inspected.value[0].metadata.gps)

await page.evaluate(() =>
  window.memejpgExifCleaner.v1.configure({ mode: 'gps', fixOrientation: true }),
)
const started = await page.evaluate(() => window.memejpgExifCleaner.v1.process())
let job
do {
  await page.waitForTimeout(200)
  job = await page.evaluate(({ jobId }) => window.memejpgExifCleaner.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')

console.log(job.value.results)
await page.click('[data-testid="exif-download-zip"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="exif-file-input"]` |
| 选择文件按钮 | `[data-testid="exif-choose-files"]` |
| 模式 全部 / GPS | `exif-mode-all` / `exif-mode-gps` |
| 方向开关 | `[data-testid="exif-fix-orientation"]` |
| ICC 开关 | `[data-testid="exif-keep-color"]` |
| 开始处理 / 取消 | `exif-process` / `exif-cancel` |
| 下载元数据 JSON | `[data-testid="exif-export-json"]` |
| 下载单张 / ZIP | `[data-testid="exif-download-0"]` / `[data-testid="exif-download-zip"]` |
| 结果列表 / 失败列表 | `exif-status` / `exif-failures` |
| 自动接口面板 | `[data-testid="exif-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `EXIF-1001` | 入参非法 / 未知 jobId |
| `EXIF-1002` | JPEG 解码或段结构解析失败 |
| `EXIF-1003` | 非 JPEG 或格式不支持 |
| `EXIF-1004` | 文件/画布超过 64 MB、8192 px 或 16,777,216 像素上限，或输出段过大 |
| `EXIF-1006` | 未选择文件 |
| `EXIF-429` | 已有任务在运行 |
| `EXIF-9001` | 未分类异常 |

## 已知限制

- 仅 JPEG。
- `inspect()` 的预览解析读取前 1 MB；处理阶段读取完整文件。
- 单文件处理完成后才会响应取消（文件内为同步解析/重写）。
- 方向重编码为有损 JPEG（质量 0.92）；不需要重编码时仅做段级无损失清理。

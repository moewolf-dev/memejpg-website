# MCP / 浏览器自动化接口：写入作者与版权 EXIF

> 接口版本：`1.0`　命名空间：`window.memejpgExifCopyright.v1`
> 页面：https://memejpg.com/tools/exif-copyright

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="copyright-file-input"]', ['./photo.jpg'])` 注入（单次 1 个 JPEG）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  artist: 'Jane Doe',       // 非空才写入 Artist (0x013B)
  copyright: '© 2026 Jane', // 非空才写入 Copyright (0x8298)
}
```

- 字段非字符串被忽略并返回 `warnings`；超过 256 字符截断并警告；两者都为空时 `process` 返回 `COPYRIGHT-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入 JPEG/64 MB、输出 JPEG、标签白名单、`preservesOtherMetadata: true`、`preservesGps: true`、`reencodes: false`、`verification: 'byte-readback'` 与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `COPYRIGHT-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 写入并回读验证，输出 JPEG 副本；未选文件返回 `COPYRIGHT-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`artist`、`copyright`、`gpsPreserved`、`bytesOutsideExifUnchanged`、`verified`、`reencoded: false`、`width`、`height`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 写入语义

- 只更新 IFD0 的 Artist/Copyright；通过追加新 IFD0 并更新 TIFF 头指针保留原 TIFF 全部字节/偏移（GPS、EXIF 子 IFD、IFD1 缩略图等）。
- 无 EXIF 的 JPEG 会插入新的 APP1 Exif；其他 JPEG 段与扫描数据逐字节不变，不重编码。
- 输出后回读验证 Artist/Copyright、GPS、其他标签、XMP/ICC/注释/缩略图标志与非 EXIF 字节；失败则拒绝输出。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="copyright-file-input"]', ['./photo.jpg'])
await page.evaluate(() => window.memejpgExifCopyright.v1.configure({ artist: 'Jane Doe', copyright: '© 2026 Jane Doe' }))
const started = await page.evaluate(() => window.memejpgExifCopyright.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgExifCopyright.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="copyright-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="copyright-file-input"]` |
| Artist / Copyright 输入 | `copyright-artist` / `copyright-copyright` |
| 开始处理 / 取消 | `copyright-process` / `copyright-cancel` |
| 预览 / 结果 / 摘要 | `copyright-preview` / `copyright-result` / `copyright-summary` |
| 下载 JPEG | `[data-testid="copyright-download"]` |
| 错误 / 失败列表 | `[data-testid="copyright-error"]` / `[data-testid="copyright-failures"]` |
| 自动接口面板 | `[data-testid="copyright-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `COPYRIGHT-1001` | 入参非法 / 未填写 Artist 或 Copyright / 未知 jobId |
| `COPYRIGHT-1002` | JPEG/EXIF 损坏或元数据保留验证失败 |
| `COPYRIGHT-1003` | 非 JPEG 格式（无法不重编码安全写入） |
| `COPYRIGHT-1004` | 文件超过 64 MB 或 EXIF APP1 超过 JPEG 段上限 |
| `COPYRIGHT-1006` | 未选择文件 |
| `COPYRIGHT-429` | 已有任务在运行 |
| `COPYRIGHT-9001` | 未分类异常 |

## 已知限制

- 仅 JPEG；不写 PNG/WebP 等容器。
- 只写 Artist/Copyright；不删除或修改其他标签；不重编码像素。

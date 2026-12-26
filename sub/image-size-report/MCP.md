# MCP / 浏览器自动化接口：图片尺寸清单

> 接口版本：`1.0`　命名空间：`window.memejpgImageSizeReport.v1`
> 页面：https://memejpg.com/tools/image-size-report

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 文件必须由用户选择或通过 `page.setInputFiles('[data-testid="size-file-input"]', [...])` 注入。
- 下载仍由浏览器下载事件或点击导出按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 支持格式、上限、已选文件与输出格式 |
| `getConfig()` | 当前配置副本（本工具暂无配置字段） |
| `configure(partial)` | 校验配置对象；非法入参返回 `warnings` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 开始读取头部尺寸与字节数 |
| `getJob({ jobId })` | 状态、进度、失败数及每个成功文件的宽高/格式/字节数 |
| `cancel({ jobId })` | 请求在当前文件后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="size-file-input"]', ['./photo.png', './scan.jpg'])
const started = await page.evaluate(() => window.memejpgImageSizeReport.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgImageSizeReport.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results) // [{ name, width, height, format, bytes }]
await page.click('[data-testid="size-export-json"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="size-file-input"]` |
| 清空文件 | `[data-testid="size-clear-files"]` |
| 开始处理 / 取消 | `size-process` / `size-cancel` |
| 导出 CSV / JSON | `size-export-csv` / `size-export-json` |
| 清单表格 | `[data-testid="size-report-table"]` |
| 错误提示 | `[data-testid="size-error"]` |
| 自动接口面板 | `[data-testid="size-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `SIZE-1001` | 入参非法 / 未知 jobId |
| `SIZE-1003` | 不支持的图片格式或损坏的头部 |
| `SIZE-1004` | 文件超过 64 MB |
| `SIZE-1006` | 未选择文件 |
| `SIZE-429` | 已有任务在运行 |
| `SIZE-9001` | 未分类异常 |

## 已知限制

- 只解析文件前 1 MB 头部；不支持的格式与损坏文件作为失败项写入清单。
- 只读取头部宽高，不应用 EXIF 方向旋转。
- CSV 列固定为 `file,format,width,height,bytes,status,error`。

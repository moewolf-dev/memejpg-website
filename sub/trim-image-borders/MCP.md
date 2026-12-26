# MCP / 浏览器自动化接口：自动裁边工具

> 接口版本：`1.0`　命名空间：`window.memejpgBorderTrimmer.v1`
> 页面：https://memejpg.com/tools/trim-image-borders

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 文件必须通过 `page.setInputFiles('[data-testid="trim-file-input"]', [...])` 注入或由用户在页面选择。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入输出格式、模式、上限与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 修改配置；数值会收敛到 0–255 并返回 `warnings` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 开始批量处理 |
| `getJob({ jobId })` | 状态、进度、失败数、结果尺寸与移除边距 |
| `cancel({ jobId })` | 在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

### 配置字段

```js
{
  mode: 'transparent',  // 'transparent' | 'color'
  tolerance: 16,        // 0..255
  format: 'auto',       // 'auto' | 'png' | 'jpeg'
}
```

透明模式：alpha > tolerance 视为内容。纯色模式：取左上角像素为边框色，任一通道差值 > tolerance 视为内容。

## Playwright 示例

```js
const page = await browser.newPage({ acceptDownloads: true })
await page.goto('https://memejpg.com/tools/trim-image-borders?lang=zh')

await page.setInputFiles('[data-testid="trim-file-input"]', ['./sticker.png'])
await page.evaluate(() =>
  window.memejpgBorderTrimmer.v1.configure({ mode: 'transparent', tolerance: 16, format: 'png' }),
)
const started = await page.evaluate(() => window.memejpgBorderTrimmer.v1.process())
let job
do {
  await page.waitForTimeout(200)
  job = await page.evaluate(({ jobId }) => window.memejpgBorderTrimmer.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')

console.log(job.value.results[0]) // { name, width, height, removed: { left, top, right, bottom } }
await page.click('[data-testid="trim-download-zip"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 / 选择 | `trim-file-input` / 文本按钮“选择文件” |
| 清空文件 | `[data-testid="trim-clear-files"]` |
| 模式 透明 / 纯色 | `trim-mode-transparent` / `trim-mode-color` |
| 容差滑块 | `[data-testid="trim-tolerance"]` |
| 格式 自动 / PNG / JPEG | `trim-format-auto` / `trim-format-png` / `trim-format-jpeg` |
| 开始处理 / 取消 | `trim-process` / `trim-cancel` |
| 下载单张 / ZIP | `trim-download-0` / `trim-download-zip` |
| 预览 / 结果详情 | `trim-preview` / `trim-result-detail` |
| 失败 / 错误 | `trim-failures` / `trim-error` |
| 自动接口面板 | `[data-testid="trim-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `TRIM-1001` | 入参非法 / 未知 jobId |
| `TRIM-1002` | 解码失败、无内容可裁或没有找到边框 |
| `TRIM-1003` | 不支持的文件类型 |
| `TRIM-1004` | 文件/画布超过 64 MB、8192 px 或 16,777,216 像素上限，或 ZIP > 300 MB |
| `TRIM-1006` | 未选择文件 |
| `TRIM-429` | 已有任务在运行 |
| `TRIM-9001` | 未分类异常 |

## 已知限制

- 纯色边框只采样左上角像素，不适用于渐变/复杂背景。
- 输出 JPEG 时透明区域铺白。
- 取消在文件边界生效。

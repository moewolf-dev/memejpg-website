# MCP / 浏览器自动化接口：直方图与曝光检查

> 接口版本：`1.0`　命名空间：`window.memejpgHistogramView.v1`
> 页面：https://memejpg.com/tools/histogram-view

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；只读分析输入图片。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="hist-file-input"]', ['./photo.png'])` 注入（单次 1 张栅格图片）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置对象

无配置字段（`{}`）；`configure(partial)` 仅接受对象（非对象返回 `HIST-1001`），数组/字符串等会返回 `warnings`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 支持格式、上限（文件 64 MB）、通道列表、采样上限 1,000,000、裁切阈值 `{ high: 250, low: 5 }`、输出格式与已选文件 |
| `getConfig()` | 当前配置副本（空对象） |
| `configure(partial)` | 仅接受对象；非法入参返回 `HIST-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 解码图片并计算直方图与曝光统计 |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`width`、`height`、`totalPixels`、`includedPixels`、`sampled`、`meanLuma`、`clippedHighlights`、`clippedShadows`、`histograms`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

### 统计口径

- 四条直方图均为 256 档：`red`、`green`、`blue` 按通道原值计数，`luminance` 按 `round(0.2126R + 0.7152G + 0.0722B)` 计数。
- 完全透明像素（alpha = 0）跳过，`includedPixels` 记录实际参与统计的像素数。
- `clippedHighlights`：`max(R,G,B) >= 250` 的像素数；`clippedShadows`：`max(R,G,B) <= 5` 的像素数。
- 超过 1,000,000 像素时使用固定步长 `ceil(totalPixels / 1_000_000)` 采样，`sampled` 为 `true`。
- 导出的 `*-histogram.json` 包含相同统计与四条完整 256 档数组。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="hist-file-input"]', ['./photo.png'])
const started = await page.evaluate(() => window.memejpgHistogramView.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgHistogramView.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0]) // { name: 'photo-histogram.json', width, height, meanLuma, clippedHighlights, clippedShadows, ... }
await page.click('[data-testid="hist-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="hist-file-input"]` |
| 原图预览 | `[data-testid="hist-source"]` |
| 开始处理 / 取消 | `hist-process` / `hist-cancel` |
| 结果摘要 / 统计 | `hist-result` / `hist-stats` |
| 过曝 / 欠曝提示 | `hist-overexposed` / `hist-underexposed` |
| 直方图 | `hist-chart-red` / `hist-chart-green` / `hist-chart-blue` / `hist-chart-luminance` |
| 下载 JSON | `[data-testid="hist-download"]` |
| 错误 / 失败列表 | `[data-testid="hist-error"]` / `[data-testid="hist-failures"]` |
| 自动接口面板 | `[data-testid="hist-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `HIST-1001` | 入参非法 / 未知 jobId |
| `HIST-1002` | 浏览器无法解码图片、画布不可用或编码报告失败 |
| `HIST-1003` | 不支持的输入格式 |
| `HIST-1004` | 文件超过 64 MB、单边超过 8192 px 或总像素超过 16,777,216 |
| `HIST-1006` | 未选择文件 |
| `HIST-429` | 已有任务在运行 |
| `HIST-9001` | 未分类异常 |

## 已知限制

- 只读分析，不导出修改后的图片。
- 直方图统计基于 8-bit RGBA 解码结果，不应用 ICC 色彩管理或 EXIF 方向以外的额外调整。
- 大于 1,000,000 像素的图片为确定性采样统计，而非逐像素全量统计。

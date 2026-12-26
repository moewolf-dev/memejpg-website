# MCP / 浏览器自动化接口：黑白阈值化

> 接口版本：`1.0`　命名空间：`window.memejpgThreshold.v1`
> 页面：https://memejpg.com/tools/threshold

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="threshold-file-input"]', ['./photo.png'])` 注入（单次 1 张栅格图）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  mode: 'manual', // 'manual' | 'otsu'
  threshold: 128, // 0..255（manual 使用；otsu 忽略并计算实际阈值）
}
```

- 越界/非数值被取整并钳制，返回 `warnings`；非对象返回 `THRESH-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB / 8192 px / 16,777,216 px）、输出 PNG、模式、阈值范围、`binary: true`、`alphaPreserved: true` 与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `THRESH-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 二值化并导出 PNG；未选文件返回 `THRESH-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`mode`、`threshold`、`blackPixels`、`whitePixels`、`transparentPixels`、`partialPixels`、`totalPixels`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 二值化语义

- 亮度使用 Rec.709 luma：`round(0.2126 R + 0.7152 G + 0.0722 B)`。
- `manual` 使用配置阈值；`otsu` 在非全透明像素的 256 桶亮度直方图上选择最大化类间方差的阈值（全透明回退 128）。
- 亮度 `<= 阈值` 输出黑 `(0,0,0)`，否则白 `(255,255,255)`；保留源 alpha；alpha=0 保持透明。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="threshold-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgThreshold.v1.configure({ mode: 'otsu', threshold: 128 }))
const started = await page.evaluate(() => window.memejpgThreshold.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgThreshold.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="threshold-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="threshold-file-input"]` |
| 手动 / Otsu | `threshold-mode-manual` / `threshold-mode-otsu` |
| 阈值滑杆 | `threshold-value` |
| 开始处理 / 取消 | `threshold-process` / `threshold-cancel` |
| 预览 / 结果 / 摘要 | `threshold-preview` / `threshold-result` / `threshold-summary` |
| 下载 PNG | `[data-testid="threshold-download"]` |
| 错误 / 失败列表 | `[data-testid="threshold-error"]` / `[data-testid="threshold-failures"]` |
| 自动接口面板 | `[data-testid="threshold-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `THRESH-1001` | 入参非法 / 未知 jobId |
| `THRESH-1002` | 浏览器无法解码图片或画布不可用 |
| `THRESH-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `THRESH-1006` | 未选择文件 |
| `THRESH-429` | 已有任务在运行 |
| `THRESH-9001` | 未分类异常 |

## 已知限制

- 仅输出二值黑白 PNG；不提供灰度、抖动或局部自适应阈值。
- Otsu 为全局阈值；全透明图片回退 128。

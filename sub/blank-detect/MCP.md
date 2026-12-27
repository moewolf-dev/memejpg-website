# MCP / 浏览器自动化接口：纯色/空白图片检测

> 接口版本：`1.0`　命名空间：`window.memejpgBlankDetect.v1`
> 页面：https://memejpg.com/tools/blank-detect

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改或删除源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="blank-file-input"]', ['./a.png', './b.png'])` 注入（单次最多 20 张栅格图）。
- 报告下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  tolerance: 8, // 整数 0..64
}
```

- 越界/非数值被取整并钳制，返回 `warnings`；非对象返回 `BLANK-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（20 文件 / 64 MB / 8192 px / 16,777,216 px）、输出 `application/json`、`toleranceRange: [0, 64]`、alpha 语义、判定定义、`deletesSources: false`、`exportsReport: 'blank-report.json'` 与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `BLANK-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 逐文件检测；未选文件返回 `BLANK-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及每文件结果元数据（`width`、`height`、`blank`、`kind`、`tolerance`、`dominantColor`、`meanRgb`、`maxDeviation`、`transparentPixels`、`partialPixels`、`opaquePixels`、`visiblePixels`、`totalPixels`、`transparentRatio`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 检测语义

- `alpha = 0` 完全透明：忽略其 RGB，不计入可见颜色统计；`alpha > 0` 可见（含半透明）。
- 无可见像素：`blank: true`、`kind: "transparent"`。
- 否则 `meanRgb = round(sum(visible RGB) / visiblePixels)`，`maxDeviation = max over visible pixels and channels |channel - meanRgb|`；`blank = maxDeviation <= tolerance`；`kind` 为 `uniform` 或 `content`。
- `blank-report.json` 由页面导出，包含汇总、逐文件结果和失败列表；不包含时间戳，便于复现。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="blank-file-input"]', ['./solid.png', './photo.png'])
await page.evaluate(() => window.memejpgBlankDetect.v1.configure({ tolerance: 8 }))
const started = await page.evaluate(() => window.memejpgBlankDetect.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgBlankDetect.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results.map((r) => [r.name, r.blank, r.kind]))
await page.click('[data-testid="blank-download-report"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="blank-file-input"]` |
| 容差输入 | `blank-tolerance` |
| 开始处理 / 取消 | `blank-process` / `blank-cancel` |
| 汇总 / 结果行 | `blank-summary` / `blank-row-0` … |
| 下载 JSON 报告 | `[data-testid="blank-download-report"]` |
| 错误 / 失败列表 | `[data-testid="blank-error"]` / `[data-testid="blank-failures"]` |
| 自动接口面板 | `[data-testid="blank-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `BLANK-1001` | 入参非法 / 未知 jobId |
| `BLANK-1002` | 浏览器无法解码图片或画布不可用 |
| `BLANK-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `BLANK-1006` | 未选择文件 |
| `BLANK-429` | 已有任务在运行 |
| `BLANK-9001` | 未分类异常 |

## 已知限制

- 阈值基于全局 RGB 均值偏差，不做感知哈希、模糊度/曝光检测或局部区域空白判断。
- 仅导出报告，不修改源文件。

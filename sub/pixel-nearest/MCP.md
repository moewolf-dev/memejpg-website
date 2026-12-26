# MCP / 浏览器自动化接口：像素画最近邻放大

> 接口版本：`1.0`　命名空间：`window.memejpgPixelNearest.v1`
> 页面：https://memejpg.com/tools/pixel-nearest

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="pixel-file-input"]', ['./sprite.png'])` 注入（单次 1 张栅格图）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  factor: 4, // 2..16 的整数放大倍数
}
```

- 越界/非整数倍数会被取整并钳制到 2–16，返回 `warnings`；非对象返回 `PIXEL-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB / 8192 px / 16,777,216 px）、输出 PNG、`minFactor: 2`、`maxFactor: 16`、`maxOutputEdge: 8192`、`maxOutputPixels: 16777216`、`integerFactor: true` 与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `PIXEL-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 最近邻放大并导出 PNG；未选文件返回 `PIXEL-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`factor`、`width`、`height`、`outputWidth`、`outputHeight`、`totalPixels`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 放大语义

- 每个源像素 `(x, y)` 精确复制到输出块 `[x×factor, (x+1)×factor) × [y×factor, (y+1)×factor)`，RGBA 四通道原样复制（含 alpha）。
- 无插值、无平滑、无抗锯齿；输出固定为净化 PNG。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="pixel-file-input"]', ['./sprite.png'])
await page.evaluate(() => window.memejpgPixelNearest.v1.configure({ factor: 4 }))
const started = await page.evaluate(() => window.memejpgPixelNearest.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgPixelNearest.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="pixel-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="pixel-file-input"]` |
| 整数倍数滑杆 | `pixel-factor` |
| 开始处理 / 取消 | `pixel-process` / `pixel-cancel` |
| 预览 | `[data-testid="pixel-preview"]` |
| 结果摘要 / 尺寸摘要 | `pixel-result` / `pixel-summary` |
| 下载 PNG | `[data-testid="pixel-download"]` |
| 错误 / 失败列表 | `[data-testid="pixel-error"]` / `[data-testid="pixel-failures"]` |
| 自动接口面板 | `[data-testid="pixel-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `PIXEL-1001` | 入参非法 / 未知 jobId |
| `PIXEL-1002` | 浏览器无法解码图片或画布不可用 |
| `PIXEL-1004` | 文件超过 64 MB、输入超过 8192 px / 16,777,216 px，或输出超过 8192 px / 16,777,216 px |
| `PIXEL-1006` | 未选择文件 |
| `PIXEL-429` | 已有任务在运行 |
| `PIXEL-9001` | 未分类异常 |

## 已知限制

- 仅整数倍最近邻放大（2–16），不提供缩小、非整数倍或平滑重采样。
- 输出固定为净化 PNG；不导出 JPEG/WebP。

# MCP / 浏览器自动化接口：USM 锐化

> 接口版本：`1.0`　命名空间：`window.memejpgUnsharpMask.v1`
> 页面：https://memejpg.com/tools/unsharp-mask

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="usm-file-input"]', ['./photo.png'])` 注入（单次 1 张栅格图片）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  radius: 2,      // 1..12 px，高斯 σ（核宽 ±3σ）
  amount: 100,    // 0..300 %
  threshold: 0,   // 0..255（最大通道差值绝对值 >= 阈值才锐化）
}
```

- 越界数值会被钳制并返回 `warnings`；非数字被忽略；非对象配置返回 `USM-1001`。
- 公式：`out = clamp(round(src + (amount/100) × (src − blurred)))`；高斯模糊为 alpha 加权归一化卷积；alpha 通道保持不变；`alpha=0` 像素跳过。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式、上限（32 MB / 4096 px / 2,000,000 px / 80,000,000 操作）、输出格式与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `USM-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 开始处理；未选文件返回 `USM-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`radius`、`amount`、`threshold`、`modifiedPixels`、`totalPixels`、`operations`、`width`、`height`） |
| `cancel({ jobId })` | 请求取消；处理在行批次边界停止，取消状态不记录失败 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="usm-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgUnsharpMask.v1.configure({ radius: 2, amount: 120, threshold: 4 }))
const started = await page.evaluate(() => window.memejpgUnsharpMask.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgUnsharpMask.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0]) // { name: 'photo-sharpened.png', modifiedPixels, totalPixels, ... }
await page.click('[data-testid="usm-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="usm-file-input"]` |
| 开始处理 / 取消 | `usm-process` / `usm-cancel` |
| 半径 / 强度 / 阈值滑杆 | `usm-radius` / `usm-amount` / `usm-threshold` |
| 预览 | `[data-testid="usm-preview"]` |
| 结果摘要 / 修改像素摘要 | `usm-result` / `usm-summary` |
| 下载 PNG | `[data-testid="usm-download"]` |
| 错误 / 失败列表 | `[data-testid="usm-error"]` / `[data-testid="usm-failures"]` |
| 自动接口面板 | `[data-testid="usm-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `USM-1001` | 入参非法 / 未知 jobId |
| `USM-1002` | 浏览器无法解码图片或画布不可用 |
| `USM-1004` | 文件超过 32 MB、单边超过 4096 px、超过 2,000,000 像素或估算计算量超过 80,000,000 |
| `USM-1006` | 未选择文件 |
| `USM-429` | 已有任务在运行 |
| `USM-9001` | 未分类异常 |

## 已知限制

- 仅 USM 锐化，输出固定为 PNG；不做降噪、去卷积反模糊或超分辨率。
- 半径较大且像素较多时计算量会被预算拒绝（返回 `USM-1004`），需降低半径或尺寸。
- 取消在当前行批次边界生效；已完成的结果仍保留在状态中。

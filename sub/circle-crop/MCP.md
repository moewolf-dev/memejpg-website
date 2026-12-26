# MCP / 浏览器自动化接口：圆形/圆角裁切

> 接口版本：`1.0`　命名空间：`window.memejpgCircleCrop.v1`
> 页面：https://memejpg.com/tools/circle-crop

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="crop-file-input"]', ['./photo.png'])` 注入（单次 1 张栅格图）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  shape: 'circle', // 'circle' | 'rounded'
  radius: 50,      // 0..50（百分比；circle 固定按 50 处理）
  offsetX: 0,      // 0..100（可用平移范围的百分比）
  offsetY: 0,      // 0..100
}
```

- 越界/非数值被取整并钳制，返回 `warnings`；非对象返回 `CROP-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB / 8192 px / 16,777,216 px）、输出 PNG、形状与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `CROP-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 裁切并导出透明 PNG；未选文件返回 `CROP-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`shape`、`radius`、`offsetX`、`offsetY`、`side`、`transparentPixels`、`partialPixels`、`totalPixels`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 裁切语义

- 输出边长 `side = min(输入宽, 输入高)`；`offsetX/offsetY` 为可用平移范围（`宽-side` / `高-side`）的百分比，结果元数据报告实际像素偏移。
- `circle` 固定半径 50%；`rounded` 使用 `radius`（0–50%）。形状外 alpha=0，形状内保留源 alpha；输出为净化 PNG。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="crop-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgCircleCrop.v1.configure({ shape: 'rounded', radius: 20, offsetX: 0, offsetY: 0 }))
const started = await page.evaluate(() => window.memejpgCircleCrop.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgCircleCrop.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="crop-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="crop-file-input"]` |
| 形状圆形 / 圆角 | `crop-shape-circle` / `crop-shape-rounded` |
| 半径 / X / Y | `crop-radius` / `crop-x` / `crop-y` |
| 开始处理 / 取消 | `crop-process` / `crop-cancel` |
| 预览 / 结果 / 摘要 | `crop-preview` / `crop-result` / `crop-summary` |
| 下载 PNG | `[data-testid="crop-download"]` |
| 错误 / 失败列表 | `[data-testid="crop-error"]` / `[data-testid="crop-failures"]` |
| 自动接口面板 | `[data-testid="crop-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `CROP-1001` | 入参非法 / 未知 jobId |
| `CROP-1002` | 浏览器无法解码图片或画布不可用 |
| `CROP-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `CROP-1006` | 未选择文件 |
| `CROP-429` | 已有任务在运行 |
| `CROP-9001` | 未分类异常 |

## 已知限制

- 仅输出正方形透明 PNG；遮罩为二值透明，不做抗锯齿/羽化或背景填充。
- 不生成头像预设，也不替代头像/证件照模板。

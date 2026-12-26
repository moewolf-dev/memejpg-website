# MCP / 浏览器自动化接口：批量翻转/镜像

> 接口版本：`1.0`　命名空间：`window.memejpgBatchFlip.v1`
> 页面：https://memejpg.com/tools/batch-flip

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="flip-file-input"]', ['./a.png', './b.png'])` 注入（最多 20 张栅格图）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  horizontal: true,  // 水平镜像
  vertical: false,   // 垂直镜像
}
```

- 非布尔值被忽略并返回 `warnings`；两者都为 false 时 `process` 返回 `FLIP-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（20 文件 / 64 MB / 8192 px / 16,777,216 px）、输出 PNG/ZIP、方向与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `FLIP-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 批量镜像并导出 PNG；未选文件返回 `FLIP-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及每张结果元数据（`horizontal`、`vertical`、`width`、`height`、`totalPixels`、`alphaPreserved`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 镜像语义

- 水平：`dx = width - 1 - x`；垂直：`dy = height - 1 - y`；两者同时应用。
- RGBA 四通道原样复制（alpha 保留）；输出为净化 PNG。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="flip-file-input"]', ['./a.png', './b.png'])
await page.evaluate(() => window.memejpgBatchFlip.v1.configure({ horizontal: true, vertical: false }))
const started = await page.evaluate(() => window.memejpgBatchFlip.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgBatchFlip.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results)
await page.click('[data-testid="flip-download-zip"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="flip-file-input"]` |
| 水平 / 垂直 | `flip-horizontal` / `flip-vertical` |
| 开始处理 / 取消 | `flip-process` / `flip-cancel` |
| 预览 / 结果 / 摘要 | `flip-preview` / `flip-result` / `flip-summary` |
| 结果行 / 单张下载 | `flip-row-{index}` / `flip-download-{index}` |
| 下载 ZIP | `[data-testid="flip-download-zip"]` |
| 错误 / 失败列表 | `[data-testid="flip-error"]` / `[data-testid="flip-failures"]` |
| 自动接口面板 | `[data-testid="flip-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `FLIP-1001` | 入参非法 / 未选择方向 / 未知 jobId |
| `FLIP-1002` | 浏览器无法解码图片或画布不可用 |
| `FLIP-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `FLIP-1006` | 未选择文件 |
| `FLIP-429` | 已有任务在运行 |
| `FLIP-9001` | 未分类异常 |

## 已知限制

- 仅水平/垂直/双向镜像；不提供任意角度旋转、裁剪或缩放。
- 输出固定为 PNG；不导出 JPEG/WebP。

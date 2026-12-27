# MCP / 浏览器自动化接口：提取 Alpha 蒙版

> 接口版本：`1.0`　命名空间：`window.memejpgAlphaExtract.v1`
> 页面：https://memejpg.com/tools/alpha-extract

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="alpha-file-input"]', ['./transparent.png'])` 注入（单次 1 张栅格图）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

无配置字段（`{}`）；`configure(partial)` 仅接受对象（非对象返回 `ALPHA-1001`），数组/字符串等返回 `warnings`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB / 8192 px / 16,777,216 px）、输出 PNG、`grayscale: true`、`outputAlpha: 'opaque'`、`sourceWithoutAlpha: 'white'` 与已选文件 |
| `getConfig()` | 当前配置副本（空对象） |
| `configure(partial)` | 仅接受对象；非法入参返回 `ALPHA-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 生成不透明灰度蒙版 PNG；未选文件返回 `ALPHA-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`width`、`height`、`transparentPixels`、`partialPixels`、`opaquePixels`、`totalPixels`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 蒙版语义

- 输出每像素 `R=G=B=源 alpha`、`A=255`（始终不透明）；`alpha=0` → 黑，1–254 → 灰，255 或无 alpha → 白。
- 输出 PNG 经过元数据剥离（仅保留像素必需块）。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="alpha-file-input"]', ['./transparent.png'])
const started = await page.evaluate(() => window.memejpgAlphaExtract.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgAlphaExtract.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="alpha-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="alpha-file-input"]` |
| 开始处理 / 取消 | `alpha-process` / `alpha-cancel` |
| 预览 / 结果 / 摘要 | `alpha-preview` / `alpha-result` / `alpha-summary` |
| 下载 PNG | `[data-testid="alpha-download"]` |
| 错误 / 失败列表 | `[data-testid="alpha-error"]` / `[data-testid="alpha-failures"]` |
| 自动接口面板 | `[data-testid="alpha-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `ALPHA-1001` | 入参非法 / 未知 jobId |
| `ALPHA-1002` | 浏览器无法解码图片或画布不可用 |
| `ALPHA-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `ALPHA-1006` | 未选择文件 |
| `ALPHA-429` | 已有任务在运行 |
| `ALPHA-9001` | 未分类异常 |

## 已知限制

- 仅提取 alpha；不分离 RGB，不做色键去背景，不生成预乘或反转蒙版。
- 输出固定为不透明灰度净化 PNG。

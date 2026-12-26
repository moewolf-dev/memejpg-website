# MCP / 浏览器自动化接口：RGB 通道拆分

> 接口版本：`1.0`　命名空间：`window.memejpgRgbSplit.v1`
> 页面：https://memejpg.com/tools/rgb-split

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="split-file-input"]', ['./photo.png'])` 注入（单次 1 张栅格图）。
- 下载仍由浏览器下载事件或点击单张/ZIP 下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置对象

无配置字段（`{}`）；`configure(partial)` 仅接受对象（非对象返回 `RGB-1001`），数组/字符串等返回 `warnings`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB / 8192 px / 16,777,216 px）、输出格式、`channels: ['red','green','blue']`、`alphaPreserved: true` 与已选文件 |
| `getConfig()` | 当前配置副本（空对象） |
| `configure(partial)` | 仅接受对象；非法入参返回 `RGB-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 拆分为三张灰度 PNG 并生成 ZIP |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`width`、`height`、`transparentPixels`、`partialAlphaPixels`、`totalPixels`、`channels`: `[{ key, name, width, height, bytes }]`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## alpha 与通道语义

- 红/绿/蓝通道各自为 `R=G=B=对应源通道` 的灰度 RGBA PNG。
- 每张通道的 alpha 逐像素复制源 alpha：`alpha=0` 保持透明，`0<alpha<255` 保持原值；alpha 不被通道值替换。
- 输出 PNG 经过元数据剥离（仅保留 IHDR/PLTE/tRNS/IDAT/IEND 等像素必需块）。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="split-file-input"]', ['./photo.png'])
const started = await page.evaluate(() => window.memejpgRgbSplit.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgRgbSplit.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0].channels) // [{ key: 'red', name: 'photo-red.png', ... }, ...]
await page.click('[data-testid="split-download-zip"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="split-file-input"]` |
| 开始处理 / 取消 | `split-process` / `split-cancel` |
| 结果摘要 / 汇总 / 通道列表 | `split-result` / `split-summary` / `split-channels` |
| 预览（红通道） | `[data-testid="split-preview"]` |
| 单通道下载 / ZIP | `split-download-0`（红）/ `split-download-1`（绿）/ `split-download-2`（蓝）/ `split-download-zip` |
| 错误 / 失败列表 | `[data-testid="split-error"]` / `[data-testid="split-failures"]` |
| 自动接口面板 | `[data-testid="split-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `RGB-1001` | 入参非法 / 未知 jobId |
| `RGB-1002` | 浏览器无法解码图片或画布不可用 |
| `RGB-1004` | 文件超过 64 MB、单边超过 8192 px、超过 16,777,216 像素或 ZIP 超过 300 MB |
| `RGB-1006` | 未选择文件 |
| `RGB-429` | 已有任务在运行 |
| `RGB-9001` | 未分类异常 |

## 已知限制

- 输出固定为三张灰度 PNG（+ 可选 ZIP 下载）；不做色彩调整、ICC 处理或直方图统计。
- 不改变透明语义；全透明像素保持 alpha 0。

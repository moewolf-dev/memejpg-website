# MCP / 浏览器自动化接口：长图等宽分片

> 接口版本：`1.0`　命名空间：`window.memejpgLongImageSlice.v1`
> 页面：https://memejpg.com/tools/long-image-slice

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；全程本地处理。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="longslice-file-input"]', ['./long.png'])` 注入（单次 1 张栅格图）。
- 下载仍由浏览器下载事件或每次点击单张/ZIP 下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  height: 1024,    // 64..4096 px 目标分片高度
  format: 'png',   // 'png' | 'jpeg'
}
```

- 越界高度被钳制并返回 `warnings`；非法格式被忽略；非对象返回 `LONGSLICE-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB）、输出格式、分片限制（`maxSlices: 50`、`minSliceHeight: 64`、`maxSliceHeight: 4096`、`maxInputEdge: 16384`、`maxInputPixels: 24000000`、`maxOutputEdge: 8192`、`maxOutputPixels: 16777216`）与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `LONGSLICE-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 按配置切分；未选文件返回 `LONGSLICE-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`width`、`height`、`format`、`sliceHeight`、`sliceCount`、`tailHeight`、`tiles`: `[{ index, y, name, width, height, bytes }]`） |
| `cancel({ jobId })` | 请求取消；在每片处理边界生效，不记录失败 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="longslice-file-input"]', ['./long.png'])
await page.evaluate(() => window.memejpgLongImageSlice.v1.configure({ height: 1000, format: 'png' }))
const started = await page.evaluate(() => window.memejpgLongImageSlice.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgLongImageSlice.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0]) // { name: 'long-slices.zip', sliceCount, tailHeight, tiles, ... }
await page.click('[data-testid="longslice-download-zip"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="longslice-file-input"]` |
| 分片高度 / 格式 | `longslice-height` / `longslice-format-png` / `longslice-format-jpeg` |
| 开始处理 / 取消 | `longslice-process` / `longslice-cancel` |
| 结果摘要 / 列表 | `longslice-result` / `longslice-tiles` |
| 预览（第一片） | `[data-testid="longslice-preview"]` |
| 单张下载 / ZIP | `longslice-download-{index}` / `longslice-download-zip` |
| 错误 / 失败列表 | `[data-testid="longslice-error"]` / `[data-testid="longslice-failures"]` |
| 自动接口面板 | `[data-testid="longslice-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `LONGSLICE-1001` | 入参非法 / 未知 jobId |
| `LONGSLICE-1002` | 无法解码图片、空图或画布不可用 |
| `LONGSLICE-1004` | 超过文件 64 MB、输入单边 16384 px / 24 MP、分片数 > 50 或单片超出 8192 px / 16,777,216 像素 |
| `LONGSLICE-1006` | 未选择文件 |
| `LONGSLICE-429` | 已有任务在运行 |
| `LONGSLICE-9001` | 未分类异常 |

## 已知限制

- 仅按固定高度做全宽连续分片，不做缩放、不居中裁方，也不是九宫格切片的参数变体。
- 输出片命名 `base-slice-01.png`…（≤ 50 片固定两位序号）；尾片保留剩余行。
- 取消仅在分片之间生效；已完成的分片仍保留在任务结果中。

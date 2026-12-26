# MCP / 浏览器自动化接口：批量加水印

> 接口版本：`1.0`　命名空间：`window.memejpgWatermark.v1`
> 页面：https://memejpg.com/tools/watermark

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 图片必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="watermark-file-input"]', [...])` 注入（最多 20 张栅格图）；图片水印通过 `[data-testid="watermark-logo-input"]` 选择（≤ 16 MB）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  type: 'text',              // 'text' | 'image'
  text: 'MemeJPG',           // 文字水印，首尾空白裁剪，最长 200 字符
  fontSize: 32,              // 8..200 px
  color: '#ffffff',          // 6 位十六进制颜色
  opacity: 50,               // 0..100
  rotation: 0,               // -180..180 度
  position: 'bottom-right',  // 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center'
  tile: false,               // true 时居中平铺整张图
  scale: 25,                 // 图片水印宽度占原图宽度的百分比 5..200
}
```

- 越界数值会被钳制（字号 8–200、不透明度 0–100、旋转 -180–180、缩放 5–200、文字截断到 200 字符）；非法类型/位置/颜色会被忽略；`configure()` 返回 `warnings` 说明每个字段。
- 图片水印需要先通过页面 UI 选择 logo（`capabilities().value.watermarkFile` 可查询当前已选 logo）；未选择时处理失败并返回 `WATERMARK-1008`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（20 张、64 MB）、输出格式（PNG/ZIP）、位置列表、文字与 logo 上限、已选文件与当前 logo |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置；非法值被忽略/钳制并返回 `warnings`；非对象返回 `WATERMARK-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 用当前配置或配置补丁开始批量处理 |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`type`、`opacity`、`rotation`、`position`、`tile`、`scale`、`fontSize`、`color`、`textLength`、`width`、`height`、`placements`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="watermark-file-input"]', ['./one.png', './two.png'])
await page.evaluate(() =>
  window.memejpgWatermark.v1.configure({
    type: 'text',
    text: '© MemeJPG',
    fontSize: 28,
    opacity: 60,
    rotation: -30,
    position: 'center',
    tile: true,
  }),
)
const started = await page.evaluate(() => window.memejpgWatermark.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgWatermark.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results) // [{ name: 'one-watermarked.png', placements: 6, ... }, ...]
await page.click('[data-testid="watermark-download-zip"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 / 水印图片输入 | `[data-testid="watermark-file-input"]` / `[data-testid="watermark-logo-input"]` |
| 类型 文字 / 图片 | `watermark-type-text` / `watermark-type-image` |
| 文字 / 字号 / 颜色 | `watermark-text` / `watermark-font-size` / `watermark-color` |
| 图片缩放 / logo 名称 | `watermark-scale` / `watermark-logo-name` |
| 不透明度 / 旋转 | `watermark-opacity` / `watermark-rotation` |
| 位置 / 平铺 | `watermark-position` / `watermark-tile` |
| 开始处理 / 取消 | `watermark-process` / `watermark-cancel` |
| 结果行 / 单张下载 / ZIP | `watermark-result-{index}` / `watermark-download-{index}` / `watermark-download-zip` |
| 预览 | `[data-testid="watermark-preview"]` |
| 错误 / 失败列表 | `[data-testid="watermark-error"]` / `[data-testid="watermark-failures"]` |
| 自动接口面板 | `[data-testid="watermark-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `WATERMARK-1001` | 入参非法 / 未知 jobId |
| `WATERMARK-1002` | 画布不可用或 PNG 编码失败 |
| `WATERMARK-1004` | 输入文件超过 64 MB / 8192 px / 16,777,216 像素、水印图片超过 16 MB 或 ZIP 超过 300 MB |
| `WATERMARK-1006` | 未选择文件 |
| `WATERMARK-1008` | 文字水印为空或图片水印未选择 logo |
| `WATERMARK-429` | 已有任务在运行 |
| `WATERMARK-9001` | 未分类异常 |

## 已知限制

- 输出固定为扁平 PNG（保留源 alpha，可含源透明通道），不导出 JPEG/WebP；不做水印移除。
- 文字由浏览器 Canvas 与系统字体渲染，不同引擎/系统的字形度量可能略有差异。
- 旋转后的水印画布按外接矩形放置；靠近边角的极端旋转可能被原图边界裁切。
- 处理按图片顺序进行，取消请求在当前图片完成后生效。

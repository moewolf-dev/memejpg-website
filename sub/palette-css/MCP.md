# MCP / 浏览器自动化接口：主色提取与 CSS 调色板

> 接口版本：`1.0`　命名空间：`window.memejpgPaletteCss.v1`
> 页面：https://memejpg.com/tools/palette-css

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 文件必须由用户选择或通过 `page.setInputFiles('[data-testid="palette-file-input"]', ['./photo.png'])` 注入，单次 1 张。
- 下载仍由浏览器下载事件或点击导出按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置对象

```json
{ "count": 5 }
```

- `count`：2–10 的整数（越界自动 clamp 并返回 `warnings`），默认 `5`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 支持格式、上限、已选文件与输出格式 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 校验并合并配置对象；非法入参返回 warnings 或 `PALETTE-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 开始提取主色并生成 CSS |
| `getJob({ jobId })` | 状态、进度、失败数及结果（`count`、`colors[{ hex, oklch, population }]`） |
| `cancel({ jobId })` | 请求在当前文件后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="palette-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgPaletteCss.v1.configure({ count: 5 }))
const started = await page.evaluate(() => window.memejpgPaletteCss.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgPaletteCss.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results) // [{ name: 'photo-palette.css', mime: 'text/css', count, colors }]
await page.click('[data-testid="palette-download-css"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="palette-file-input"]` |
| 清空文件 | `[data-testid="palette-clear-files"]` |
| 主色数量滑块 | `[data-testid="palette-count"]` |
| 开始处理 / 取消 | `palette-process` / `palette-cancel` |
| 色块列表 | `[data-testid="palette-swatches"]`（单项 `palette-swatch-0`…） |
| CSS 文本 | `[data-testid="palette-css"]` |
| 下载 CSS | `[data-testid="palette-download-css"]` |
| 错误提示 | `[data-testid="palette-error"]` |
| 自动接口面板 | `[data-testid="palette-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `PALETTE-1001` | 入参非法 / 未知 jobId |
| `PALETTE-1002` | 没有可用像素（例如全透明）或解码/编码失败 |
| `PALETTE-1004` | 文件超过 64 MB 或图像超过尺寸/像素上限 |
| `PALETTE-1006` | 未选择文件 |
| `PALETTE-429` | 已有任务在运行 |
| `PALETTE-9001` | 未分类异常 |

## 已知限制

- 提取结果按色簇像素数量排序，受采样与聚类影响，不保证与其它库逐字节一致。
- 跳过近白与透明像素；纯白图片会回退并返回白色。
- 下载按钮点击一次只导出当前 `.css` 文件；不自动生成 ZIP。

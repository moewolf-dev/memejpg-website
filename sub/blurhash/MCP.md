# MCP / 浏览器自动化接口：BlurHash 占位符

> 接口版本：`1.0`　命名空间：`window.memejpgBlurhash.v1`
> 页面：https://memejpg.com/tools/blurhash

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 文件必须由用户选择或通过 `page.setInputFiles('[data-testid="blurhash-file-input"]', ['./photo.png'])` 注入，单次 1 张。
- 下载仍由浏览器下载事件或点击导出按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置对象

```json
{ "componentX": 4, "componentY": 3 }
```

- `componentX` / `componentY`：1–9 的整数（自动 clamp 并返回 `warnings`），默认 `4×3`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 支持格式、上限、分量范围、已选文件与输出格式 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 校验并合并配置对象；非法入参返回 warnings 或 `BLUR-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 开始编码 BlurHash、生成解码预览并准备 `.txt` 下载 |
| `getJob({ jobId })` | 状态、进度、失败数及结果（`blurhash`、`componentX`、`componentY`、`previewWidth`、`previewHeight`） |
| `cancel({ jobId })` | 请求在当前文件后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="blurhash-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgBlurhash.v1.configure({ componentX: 4, componentY: 3 }))
const started = await page.evaluate(() => window.memejpgBlurhash.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgBlurhash.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results) // [{ name: 'photo-blurhash.txt', blurhash: 'L...', componentX: 4, componentY: 3, previewWidth, previewHeight }]
await page.click('[data-testid="blurhash-download-txt"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="blurhash-file-input"]` |
| 清空文件 | `[data-testid="blurhash-clear-files"]` |
| 分量 X / Y | `blurhash-x` / `blurhash-y` |
| 开始处理 / 取消 | `blurhash-process` / `blurhash-cancel` |
| BlurHash 文本 | `[data-testid="blurhash-value"]` |
| 解码预览 | `[data-testid="blurhash-preview"]` |
| 下载 `.txt` | `[data-testid="blurhash-download-txt"]` |
| 错误提示 | `[data-testid="blurhash-error"]` |
| 自动接口面板 | `[data-testid="blurhash-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `BLUR-1001` | 入参/分量非法、BlurHash 字符或长度非法、未知 jobId |
| `BLUR-1002` | 解码/编码失败或画布不可用 |
| `BLUR-1004` | 文件超过 64 MB 或图像超过尺寸/像素上限 |
| `BLUR-1006` | 未选择文件 |
| `BLUR-429` | 已有任务在运行 |
| `BLUR-9001` | 未分类异常 |

## 已知限制

- 编码前大图会等比缩采样到最长边 ≤ 64 px；解码预览最长边 32 px。
- 下载按钮只导出 UTF-8 纯文本 BlurHash 字符串；预览 PNG 不单独作为文件下载（页面内可见）。

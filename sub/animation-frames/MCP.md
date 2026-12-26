# MCP / 浏览器自动化接口：动图逐帧导出

> 接口版本：`1.0`　命名空间：`window.memejpgAnimationFrames.v1`
> 页面：https://memejpg.com/tools/animation-frames

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 文件必须由用户选择或通过 `page.setInputFiles('[data-testid="frames-file-input"]', ['./anim.gif'])` 注入，单次 1 个动画 GIF/APNG。
- 下载仍由浏览器下载事件或点击导出按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置对象

无配置字段（`{}`）。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 支持输入格式 `['GIF','APNG']`、文件上限、帧数/像素上限、输出格式（PNG/ZIP）与缩略图边长 |
| `getConfig()` | 当前配置副本（空对象） |
| `configure(partial)` | 仅接受对象；非法入参返回 `FRAMES-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 解码并合成所有帧、生成缩略图与 ZIP |
| `getJob({ jobId })` | 状态、进度、失败数及结果（`format`、`frameCount`、`width`、`height`、`totalDurationMs`、`playCount`、`thumbnailName/Width/Height`、`frames[{ index, name, delayMs, disposal, blend, transparent, width, height, bytes }]`） |
| `cancel({ jobId })` | 请求在当前文件后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="frames-file-input"]', ['./anim.gif'])
const started = await page.evaluate(() => window.memejpgAnimationFrames.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgAnimationFrames.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results) // [{ name: 'anim-frames.zip', format: 'gif', frameCount: 3, totalDurationMs: 250, frames: [...] }]
await page.click('[data-testid="frames-download-zip"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="frames-file-input"]` |
| 清空文件 | `frames-clear-files` |
| 开始处理 / 取消 | `frames-process` / `frames-cancel` |
| 首帧预览 | `frames-preview` |
| 结果摘要 / 帧列表 | `frames-result` / `frames-list`（行 `frames-row-0`…） |
| 下载 ZIP / 单帧 / 缩略图 | `frames-download-zip` / `frames-download-0`… / `frames-download-thumbnail` |
| 缩略图行 | `frames-thumbnail` |
| 错误提示 | `[data-testid="frames-error"]` |
| 自动接口面板 | `[data-testid="frames-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `FRAMES-1001` | 入参非法 / 未知 jobId |
| `FRAMES-1003` | 非动画 GIF/APNG、静态 PNG、损坏/截断流、不支持的 PNG 变体或解压失败 |
| `FRAMES-1004` | 文件超过 32 MB、超过 100 帧、单帧超过 4,000,000 像素/8192 边长或总帧像素超过 32,000,000 |
| `FRAMES-1006` | 未选择文件 |
| `FRAMES-429` | 已有任务在运行 |
| `FRAMES-9001` | 未分类异常 |

## 已知限制

- 仅支持动画 GIF 与 APNG（8 位、非隔行、色彩类型 0/2/3/4/6）；其他格式明确拒绝。
- 输出 ZIP 包含 `frame-001.png`… 与 `thumbnail.png`（首帧缩略图，最长边 ≤ 160 px）。
- 所有输出 PNG 重新编码并剥离附加元数据块。

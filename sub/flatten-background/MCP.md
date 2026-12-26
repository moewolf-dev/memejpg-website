# MCP / 浏览器自动化接口：透明图合成纯色背景

> 接口版本：`1.0`　命名空间：`window.memejpgFlattenBackground.v1`
> 页面：https://memejpg.com/tools/flatten-background

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="flatten-file-input"]', ['./transparent.png'])` 注入（单次 1 张栅格图）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  background: '#ffffff', // 6 位十六进制纯色背景
  format: 'png',         // 'png' | 'jpeg'
}
```

- 非法颜色/格式被忽略并返回 `warnings`；非对象返回 `FLATTEN-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB / 8192 px / 16,777,216 px）、输出格式、可选格式与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `FLATTEN-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 合成并导出不透明 PNG/JPEG；未选文件返回 `FLATTEN-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`background`、`format`、`width`、`height`、`blendedPixels`、`transparentPixels`、`opaquePixels`、`totalPixels`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 合成语义

- 逐像素 source-over：`out = round((src × alpha + bg × (255 − alpha)) / 255)`；alpha=0 得背景色，alpha=255 得原色，部分透明按比例混合。
- 输出所有像素 alpha 恒为 255（真正不透明）；PNG 输出剥离元数据，JPEG 质量 0.92。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="flatten-file-input"]', ['./transparent.png'])
await page.evaluate(() => window.memejpgFlattenBackground.v1.configure({ background: '#ffffff', format: 'png' }))
const started = await page.evaluate(() => window.memejpgFlattenBackground.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgFlattenBackground.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="flatten-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="flatten-file-input"]` |
| 背景颜色 / 十六进制显示 | `flatten-color` / `flatten-color-value` |
| 输出格式 PNG / JPEG | `flatten-format-png` / `flatten-format-jpeg` |
| 开始处理 / 取消 | `flatten-process` / `flatten-cancel` |
| 预览 | `[data-testid="flatten-preview"]` |
| 结果摘要 / 合成统计 | `flatten-result` / `flatten-summary` |
| 下载结果 | `[data-testid="flatten-download"]` |
| 错误 / 失败列表 | `[data-testid="flatten-error"]` / `[data-testid="flatten-failures"]` |
| 自动接口面板 | `[data-testid="flatten-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `FLATTEN-1001` | 入参非法 / 未知 jobId |
| `FLATTEN-1002` | 浏览器无法解码图片或画布不可用 |
| `FLATTEN-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `FLATTEN-1006` | 未选择文件 |
| `FLATTEN-429` | 已有任务在运行 |
| `FLATTEN-9001` | 未分类异常 |

## 已知限制

- 仅把已有 alpha 合成到纯色背景；不抠图、不生成透明、不做色键移除。
- JPEG 输出有损且不保留透明；PNG 输出 alpha 恒为 255。

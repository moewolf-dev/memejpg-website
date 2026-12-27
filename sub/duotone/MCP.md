# MCP / 浏览器自动化接口：双色调渐变映射

> 接口版本：`1.0`　命名空间：`window.memejpgDuotone.v1`
> 页面：https://memejpg.com/tools/duotone

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="duotone-file-input"]', ['./photo.png'])` 注入（单次 1 张栅格图）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  shadow: '#1b1b3a',    // HEX 阴影色
  highlight: '#ffd166', // HEX 高光色
}
```

- 非法颜色被忽略并返回 `warnings`；非对象返回 `DUOTONE-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB / 8192 px / 16,777,216 px）、输出 PNG、`luminance: 'rec709'`、`interpolation: 'oklab'`、`alphaPreserved: true` 与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `DUOTONE-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 生成双色调 PNG；未选文件返回 `DUOTONE-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`shadow`、`highlight`、`width`、`height`、`alphaPreserved`、`totalPixels`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 映射语义

- 亮度 `luma = round(0.2126 R + 0.7152 G + 0.0722 B)`（0–255）。
- 阴影/高光 sRGB 转线性后进入 Oklab，在 Oklab 空间按 `luma/255` 线性插值，再转回 sRGB 编码像素；梯度 0 → 精确阴影色，255 → 精确高光色，中间为连续过渡色。
- 源 alpha 原样复制；输出 PNG 经过元数据剥离（仅保留像素必需块）。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="duotone-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgDuotone.v1.configure({ shadow: '#1b1b3a', highlight: '#ffd166' }))
const started = await page.evaluate(() => window.memejpgDuotone.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgDuotone.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="duotone-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="duotone-file-input"]` |
| 阴影色 / 高光色 | `duotone-shadow` / `duotone-highlight` |
| 开始处理 / 取消 | `duotone-process` / `duotone-cancel` |
| 预览 / 结果 / 摘要 | `duotone-preview` / `duotone-result` / `duotone-summary` |
| 下载 PNG | `[data-testid="duotone-download"]` |
| 错误 / 失败列表 | `[data-testid="duotone-error"]` / `[data-testid="duotone-failures"]` |
| 自动接口面板 | `[data-testid="duotone-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `DUOTONE-1001` | 入参非法 / 未知 jobId |
| `DUOTONE-1002` | 浏览器无法解码图片或画布不可用 |
| `DUOTONE-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `DUOTONE-1006` | 未选择文件 |
| `DUOTONE-429` | 已有任务在运行 |
| `DUOTONE-9001` | 未分类异常 |

## 已知限制

- 仅单一路径的双色渐变映射，不支持多停靠点渐变或分离阴影/高光曲线。
- 输出固定为保留 alpha 的净化 PNG。

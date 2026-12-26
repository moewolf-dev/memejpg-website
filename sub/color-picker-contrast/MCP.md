# MCP / 浏览器自动化接口：取色器与无障碍对比度

> 接口版本：`1.0`　命名空间：`window.memejpgColorPickerContrast.v1`
> 页面：https://memejpg.com/tools/color-picker-contrast

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实取样/计算管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="contrast-file-input"]', ['./photo.png'])` 注入（单次 1 张栅格图）。
- 取样通过页面点击完成；`configure` 也可直接设置 HEX 颜色与底色。复制由页面按钮或浏览器剪贴板完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  backdrop: '#ffffff', // 透明取样合成底色
  text: '#000000',     // 文字色（HEX）
  background: '#ffffff', // 背景色（HEX）
  active: 'text',      // 'text' | 'background'（下一次点击取样的目标）
}
```

- 非法 HEX/目标被忽略并返回 `warnings`；非对象返回 `CONTRAST-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB / 8192 px / 16,777,216 px）、`sampling: 'click'`、WCAG 阈值与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `CONTRAST-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `inspect()` | 当前对比度报告：`backdrop`、`text`/`background`（`hex`、`alpha`、`raw`）、`ratio`、`thresholds`（`normalAA`、`normalAAA`、`largeAA`、`largeAAA`） |
| `process({ config? })` | 生成一个包含当前对比度报告的已完成任务快照；未选文件返回 `CONTRAST-1006` |
| `getJob({ jobId })` | 读取任务快照（`results[0]` 为对比度报告） |
| `cancel({ jobId })` | 无长任务，返回 `{ cancelled: false }` |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 对比度语义

- sRGB 线性化：`c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4`；相对亮度 `0.2126 R + 0.7152 G + 0.0722 B`。
- 对比度 `(Lmax+0.05)/(Lmin+0.05)`；普通文字 AA 4.5、AAA 7；大字 AA 3、AAA 4.5。
- 透明取样先按 source-over 合成到 `backdrop` 再计算；`alpha` 保留在报告中。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="contrast-file-input"]', ['./photo.png'])
await page.click('[data-testid="contrast-image"]')
await page.click('[data-testid="contrast-target-background"]')
await page.click('[data-testid="contrast-image"]')
const report = await page.evaluate(() => window.memejpgColorPickerContrast.v1.inspect())
console.log(report.value.ratio, report.value.thresholds)
await page.click('[data-testid="contrast-copy-ratio"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="contrast-file-input"]` |
| 图片取样区 | `[data-testid="contrast-image"]` |
| 底色输入 / 显示 | `contrast-backdrop` / `contrast-backdrop-value` |
| 文字色 / 背景色目标 | `contrast-target-text` / `contrast-target-background` |
| 文字色 / 背景色 HEX | `contrast-text-hex` / `contrast-background-hex` |
| 透明度提示 | `contrast-text-alpha` / `contrast-background-alpha` |
| 复制文字 / 背景 / 比值 | `contrast-copy-text` / `contrast-copy-background` / `contrast-copy-ratio` |
| 对比度 / 阈值结果 | `contrast-ratio` / `contrast-normal-aa` / `contrast-normal-aaa` / `contrast-large-aa` / `contrast-large-aaa` |
| 错误 | `[data-testid="contrast-error"]` |
| 自动接口面板 | `[data-testid="contrast-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `CONTRAST-1001` | 入参非法 / 未知 jobId |
| `CONTRAST-1002` | 浏览器无法解码图片或画布不可用 |
| `CONTRAST-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `CONTRAST-1006` | 未选择文件 |
| `CONTRAST-9001` | 未分类异常 |

## 已知限制

- 只计算 WCAG 2.x sRGB 对比度；不计算 APCA，也不检查非文字 UI 组件。
- 不输出图片文件；只提供取样、对比度结果与复制。

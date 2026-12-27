# MCP / 浏览器自动化接口：参考色校正

> 接口版本：`1.0`　命名空间：`window.memejpgColorCorrect.v1`
> 页面：https://memejpg.com/tools/color-correct

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="correct-file-input"]', ['./photo.png'])` 注入（单次 1 张栅格图）。
- 参考色可按 HEX 配置，或由用户在源图预览 `correct-source` 点击采样；下载由浏览器下载事件或下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  reference: '#808080', // 中性参考色 HEX
}
```

- 非法颜色被忽略并返回 `warnings`；非对象返回 `CORRECT-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限、输出 PNG、`correction: 'reference-offset-rec709-luma'`、`sampling: 'click-preview-or-hex'`、`autoWhiteBalance: false`、`alphaPreserved: true` 与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `CORRECT-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 生成校正 PNG；未选文件返回 `CORRECT-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`reference`、`target`、`offsets`、`width`、`height`、`alphaPreserved`、`totalPixels`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 校正语义

- `target = round(0.2126R + 0.7152G + 0.0722B)`；`offsets = [target-R, target-G, target-B]`。
- 每像素 `RGB' = clamp(RGB + offsets)`；源 alpha 原样复制。中性参考（R=G=B）偏移为 0，输出像素与输入相同；已知偏色参考被精确映射为 `#TTTTTT`（target 灰）。结果摘要显示 `reference→#target · W×H`。
- 输出 PNG 经过元数据剥离（仅保留像素必需块）。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="correct-file-input"]', ['./cast.png'])
await page.evaluate(() => window.memejpgColorCorrect.v1.configure({ reference: '#c89664' }))
const started = await page.evaluate(() => window.memejpgColorCorrect.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgColorCorrect.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="correct-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="correct-file-input"]` |
| 中性参考色 / HEX 值 | `correct-reference` / `correct-reference-value` |
| 源图预览（点击采样） | `correct-source` |
| 开始处理 / 取消 | `correct-process` / `correct-cancel` |
| 结果预览 / 结果 / 摘要 | `correct-preview` / `correct-result` / `correct-summary` |
| 下载 PNG | `[data-testid="correct-download"]` |
| 错误 / 失败列表 | `[data-testid="correct-error"]` / `[data-testid="correct-failures"]` |
| 自动接口面板 | `[data-testid="correct-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `CORRECT-1001` | 入参非法 / 未知 jobId |
| `CORRECT-1002` | 浏览器无法解码图片或画布不可用 |
| `CORRECT-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `CORRECT-1006` | 未选择文件 |
| `CORRECT-429` | 已有任务在运行 |
| `CORRECT-9001` | 未分类异常 |

## 已知限制

- 仅根据单个用户中性参考做全图加性 RGB 偏移，不做局部校正、自动 AI 白平衡或色卡多色矩阵。
- 极端偏色通道截断到 0/255。

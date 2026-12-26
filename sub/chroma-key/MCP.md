# MCP / 浏览器自动化接口：手动色键透明化

> 接口版本：`1.0`　命名空间：`window.memejpgChromaKey.v1`
> 页面：https://memejpg.com/tools/chroma-key

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="chroma-file-input"]', ['./green-screen.png'])` 注入（单次 1 张栅格图片）。
- 页面上点击源图预览取色属于本地 UI 操作，不会产生网络请求。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  keyColor: '#00ff00', // 6 位十六进制键色
  tolerance: 15,       // 0..100%（sRGB 欧氏距离阈值，最大 √3×255）
  edgeMode: 'hard',    // 'hard' | 'soft' | 'despill'
  softness: 20,        // 0..100%，soft/despill 的渐变为 tolerance 到 tolerance + softness 的距离区间
}
```

- `hard`：距离 ≤ 容差 → alpha 0 且 RGB 清零；其余像素保持原 RGB/alpha 不变。
- `soft`：距离 ≤ 容差 → 透明；容差到外边界按 `factor = (d − inner) / (outer − inner)` 线性缩放 alpha（`round(sourceAlpha × factor)`，结果 0 视为透明）；外边界之外保持原样。
- `despill`：与 soft 相同 alpha 渐变，并在半透明像素上按 `1 − factor` 比例减去沿键色单位向量的投影。
- 越界数值会被钳制并返回 `warnings`；非法颜色/边缘模式被忽略；非对象返回 `CHROMA-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式、上限（64 MB / 8192 px / 16,777,216 px）、输出格式、容差范围、边缘模式与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `CHROMA-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 输出真正保留 alpha 的净化 PNG；未选文件返回 `CHROMA-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`keyColor`、`tolerance`、`edgeMode`、`softness`、`keyedPixels`、`softPixels`、`totalPixels`、`width`、`height`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="chroma-file-input"]', ['./green-screen.png'])
await page.evaluate(() =>
  window.memejpgChromaKey.v1.configure({ keyColor: '#00ff00', tolerance: 20, edgeMode: 'soft', softness: 25 }),
)
const started = await page.evaluate(() => window.memejpgChromaKey.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgChromaKey.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0]) // { name: 'green-screen-transparent.png', keyedPixels, softPixels, ... }
await page.click('[data-testid="chroma-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="chroma-file-input"]` |
| 源图取色画布 | `[data-testid="chroma-source"]` |
| 颜色选择器 / 十六进制显示 | `chroma-color` / `chroma-color-value` |
| 容差滑杆 | `chroma-tolerance` |
| 边缘模式 硬/柔/去色溢 | `chroma-edge-hard` / `chroma-edge-soft` / `chroma-edge-despill` |
| 边缘柔化滑杆 | `chroma-softness` |
| 开始处理 / 取消 | `chroma-process` / `chroma-cancel` |
| 结果摘要 / 透明像素摘要 | `chroma-result` / `chroma-summary` |
| 预览 / 下载 PNG | `[data-testid="chroma-preview"]` / `[data-testid="chroma-download"]` |
| 错误 / 失败列表 | `[data-testid="chroma-error"]` / `[data-testid="chroma-failures"]` |
| 自动接口面板 | `[data-testid="chroma-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `CHROMA-1001` | 入参非法 / 未知 jobId |
| `CHROMA-1002` | 浏览器无法解码图片或画布不可用 |
| `CHROMA-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `CHROMA-1006` | 未选择文件 |
| `CHROMA-429` | 已有任务在运行 |
| `CHROMA-9001` | 未分类异常 |

## 已知限制

- 手动色键改变 alpha；不做 AI 自动抠图、主体识别或 RGB 换色。
- 软边/去色溢依赖 sRGB 距离与键色方向，不建立 HSL/HSV 阈值区间；复杂光照或溢色需要自行调参。
- 输出固定为净化扁平 PNG；不导出 JPEG/WebP。

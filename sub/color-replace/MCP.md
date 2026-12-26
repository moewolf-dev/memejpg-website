# MCP / 浏览器自动化接口：指定颜色替换

> 接口版本：`1.0`　命名空间：`window.memejpgColorReplace.v1`
> 页面：https://memejpg.com/tools/color-replace

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 文件必须由用户选择或通过 `page.setInputFiles('[data-testid="replace-file-input"]', ['./photo.png'])` 注入，单次 1 张。
- 下载仍由浏览器下载事件或点击导出按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置对象

```json
{ "target": "#ff0000", "replacement": "#00ff00", "tolerance": 10 }
```

- `target` / `replacement`：`#rrggbb` HEX 颜色；非法值产生 warning 并保留当前值。
- `tolerance`：0–100 整数（越界自动裁剪并产生 warning），默认 10。判定为 sRGB 欧氏距离 ≤ `tolerance / 100 × √3 × 255`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 支持格式、上限、输出格式、度量（`euclidean-srgb`）与容差范围 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 校验并合并配置对象；非法入参返回 `REPLACE-1001` 或 warnings |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 替换颜色并生成扁平 PNG |
| `getJob({ jobId })` | 状态、进度、失败数及结果（`target`、`replacement`、`tolerance`、`replacedPixels`、`totalPixels`、`width`、`height`） |
| `cancel({ jobId })` | 请求在当前文件后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="replace-file-input"]', ['./swatch.png'])
await page.evaluate(() =>
  window.memejpgColorReplace.v1.configure({ target: '#ff0000', replacement: '#00ff00', tolerance: 10 }),
)
const started = await page.evaluate(() => window.memejpgColorReplace.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgColorReplace.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results) // [{ name: 'swatch-replaced.png', replacedPixels, totalPixels, ... }]
await page.click('[data-testid="replace-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="replace-file-input"]` |
| 清空文件 | `replace-clear-files` |
| 目标色 / 替换色 / 容差 | `replace-target` / `replace-replacement` / `replace-tolerance` |
| 开始处理 / 取消 | `replace-process` / `replace-cancel` |
| 预览 / 结果 / 摘要 | `replace-preview` / `replace-result` / `replace-summary` |
| 下载 PNG | `replace-download` |
| 错误提示 | `[data-testid="replace-error"]` |
| 自动接口面板 | `[data-testid="replace-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `REPLACE-1001` | 入参非法 / 未知 jobId |
| `REPLACE-1002` | 解码/编码失败或画布不可用 |
| `REPLACE-1004` | 文件超过 64 MB 或图像超过尺寸/像素上限 |
| `REPLACE-1006` | 未选择文件 |
| `REPLACE-429` | 已有任务在运行 |
| `REPLACE-9001` | 未分类异常 |

## 已知限制

- 完全透明像素（alpha = 0）不参与替换；半透明像素保留原 alpha。
- 输出始终为重新编码的 PNG（剥离附加元数据块），不保留原图 EXIF/XMP/图层。
- 下载按钮点击一次只导出当前 PNG；不自动生成 ZIP。

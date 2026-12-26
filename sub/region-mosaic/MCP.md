# MCP / 浏览器自动化接口：图片选区遮挡

> 接口版本：`1.0`　命名空间：`window.memejpgRegionMosaic.v1`
> 页面：https://memejpg.com/tools/region-mosaic

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 文件必须由用户选择或通过 `page.setInputFiles('[data-testid="mosaic-file-input"]', ['./photo.png'])` 注入，单次 1 张。
- 下载仍由浏览器下载事件或点击导出按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置对象

```json
{
  "mode": "solid",
  "color": "#000000",
  "strength": 12,
  "regions": [{ "x": 10, "y": 10, "width": 60, "height": 40 }]
}
```

- `mode`：`solid`（默认，可靠不透明遮挡）、`pixelate`、`blur`。后两者**不是安全脱敏**。
- `color`：`#rrggbb`，默认 `#000000`，用于 `solid` 模式。
- `strength`：2–64 的整数，默认 `12`，用于 `pixelate` 块大小 / `blur` 半径。
- `regions`：最多 20 个矩形，像素坐标，自动裁剪到图像边界；`x`/`y` ≥ 0，`width`/`height` ≥ 1。
- 至少需要 1 个有效选区，否则处理返回 `MOSAIC-1007`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 支持格式、上限、模式、已选文件与输出格式 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 校验并合并配置对象；非法/越界字段返回 `warnings`（`mode`、`color`、`strength`、`regions`） |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 开始遮挡并导出扁平 PNG（`*-redacted.png`） |
| `getJob({ jobId })` | 状态、进度、失败数及成功结果的模式、颜色、强度、区域与宽高 |
| `cancel({ jobId })` | 请求在当前文件后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="mosaic-file-input"]', ['./photo.png'])
await page.evaluate(() =>
  window.memejpgRegionMosaic.v1.configure({
    mode: 'solid',
    color: '#000000',
    regions: [{ x: 10, y: 10, width: 60, height: 40 }],
  }),
)
const started = await page.evaluate(() => window.memejpgRegionMosaic.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgRegionMosaic.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results) // [{ name: 'photo-redacted.png', width, height, mode, color, strength, regionCount, regions }]
await page.click('[data-testid="mosaic-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="mosaic-file-input"]` |
| 清空文件 / 选区 | `mosaic-clear-files` / `mosaic-clear-regions` |
| 选区画布 | `[data-testid="mosaic-stage"]` |
| 遮挡模式 | `mosaic-mode-solid` / `mosaic-mode-pixelate` / `mosaic-mode-blur` |
| 颜色 / 强度 | `mosaic-color` / `mosaic-strength` |
| 开始处理 / 取消 | `mosaic-process` / `mosaic-cancel` |
| 预览 / 结果 / 下载 | `mosaic-preview` / `mosaic-result` / `mosaic-download` |
| 错误提示 | `[data-testid="mosaic-error"]` |
| 自动接口面板 | `[data-testid="mosaic-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `MOSAIC-1001` | 入参非法 / 未知 jobId |
| `MOSAIC-1002` | 解码/编码失败或画布不可用 |
| `MOSAIC-1004` | 文件超过 64 MB 或图像超过尺寸/像素上限 |
| `MOSAIC-1006` | 未选择文件 |
| `MOSAIC-1007` | 未选择有效选区 |
| `MOSAIC-429` | 已有任务在运行 |
| `MOSAIC-9001` | 未分类异常 |

## 已知限制

- 输出固定为扁平 PNG，会重新编码整个图像，因此选区外也可能发生无损像素保持；仅保留 IHDR/PLTE/tRNS/IDAT/IEND 像素块并显式剥离 EXIF/eXIf、文本、时间、色彩/物理元数据块，元数据/图层/缩略图不会带入输出。
- 马赛克与模糊**不等于安全脱敏**，可能被还原；安全脱敏请使用 `solid`。
- 下载按钮点击一次只导出当前结果；不自动生成 ZIP。

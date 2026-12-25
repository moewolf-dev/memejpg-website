# MCP / 浏览器自动化接口：证件照尺寸处理工具

> 接口版本：`1.0`　命名空间：`window.memejpgDocumentPhoto.v1`
> 页面：https://memejpg.com/tools/document-photo-resizer

本项目不提供独立 MCP 服务器。任何能连接当前标签页的浏览器 MCP 客户端或
Playwright 脚本都可以调用下面的页面 API。它操作的就是页面里同一份状态。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 文件必须由用户在页面中选择，或由自动化工具通过
  `page.setInputFiles('[data-testid="imagefit-file-input"]', [...])` 注入。
- 导出由浏览器下载事件或用户点击下载按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，
  不抛异常。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 当前工具、尺寸预设、输入格式、输出格式、上限与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 修改配置；非法值会被收敛并返回 `warnings` |
| `listFiles()` | 已由用户授权的文件元数据（不含路径） |
| `process({ config? })` | 用当前配置或配置补丁开始批量处理 |
| `getJob({ jobId })` | 状态、进度、失败数和输出元数据 |
| `cancel({ jobId })` | 请求在当前照片完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单 |

### 配置字段

```js
{
  presetId: 'cn-1-inch',   // 见 capabilities().presets
  width: 295,              // 选择预设时自动派生；自定义时可传
  height: 413,
  dpi: 300,                // 72..1200；选择预设时会采用其默认 DPI，改 DPI 会重算尺寸
  format: 'image/png',     // image/png | image/jpeg
  quality: 0.92,           // 0.5..1，仅 JPEG 使用
  fit: 'cover',            // cover | contain
  background: '#ffffff',
  transparent: false,      // 仅 PNG
}
```

`presetId: 'custom'` 时请同时传 `width` / `height`。自定义毫米数可在 UI 中输入；
API 直接使用最终像素尺寸。同一补丁中显式传入的 `width` / `height` 优先于预设派生值，
所以改 DPI 时不要同时传旧像素值。

选择证件预设（如 `cn-id-card`）且未显式传 `dpi` 时，会采用该预设的默认 DPI（350），
与 `capabilities().presets` 中的像素尺寸一致；显式 `dpi` 优先。

## Playwright 示例

```js
const page = await browser.newPage({ acceptDownloads: true })
await page.goto('https://memejpg.com/tools/document-photo-resizer?lang=zh')

const caps = await page.evaluate(() =>
  window.memejpgDocumentPhoto.v1.capabilities(),
)
console.log(caps.value.presets.map((preset) => preset.id))

// 文件必须由浏览器授权：Playwright 注入文件，而不是传本地路径给页面。
await page.setInputFiles('[data-testid="imagefit-file-input"]', [
  './photo-1.jpg',
  './photo-2.jpg',
])

await page.evaluate(() =>
  window.memejpgDocumentPhoto.v1.configure({
    presetId: 'cn-1-inch',
    dpi: 300,
    format: 'image/jpeg',
    quality: 0.92,
  }),
)

const started = await page.evaluate(() =>
  window.memejpgDocumentPhoto.v1.process(),
)
let job
do {
  await page.waitForTimeout(250)
  job = await page.evaluate(
    ({ jobId }) => window.memejpgDocumentPhoto.v1.getJob({ jobId }),
    { jobId: started.value.jobId },
  )
} while (job.value.status === 'running')

console.log(job.value.results)
await page.click('[data-testid="imagefit-download-zip"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件选择 | `[data-testid="imagefit-file-input"]` |
| 文件夹选择 | `[data-testid="imagefit-folder-input"]` |
| 尺寸卡片 | `[data-testid="imagefit-preset-cn-1-inch"]` |
| 自定义尺寸 | `[data-testid="imagefit-preset-custom"]` |
| 格式 PNG/JPEG | `[data-testid="imagefit-format-png"]` / `imagefit-format-jpeg` |
| DPI | `[data-testid="imagefit-dpi"]` |
| 开始处理 | `[data-testid="imagefit-process"]` |
| 取消 | `[data-testid="imagefit-cancel"]` |
| 下载 ZIP | `[data-testid="imagefit-download-zip"]` |
| 预览图 | `[data-testid="imagefit-preview"]` |
| API 面板 | `[data-testid="imagefit-automation-open"]` |

## 错误码

| 码 | 含义 | 建议 |
| --- | --- | --- |
| `FIT-1001` | 入参非法 / 未知 jobId | 修正参数 |
| `FIT-1002` | 解码失败 | 文件可能损坏或编码不受支持 |
| `FIT-1003` | 非图片或不支持的格式 | 换成 PNG/JPEG/WebP/GIF/AVIF/BMP/SVG |
| `FIT-1004` | 输出或 ZIP 超出上限 | 降低宽高/DPI |
| `FIT-1005` | 浏览器编码失败 | 换 PNG 或浏览器 |
| `FIT-1006` | 没有照片 | 先由用户选择文件 |
| `FIT-429` | 已有任务在运行 | 等 `getJob` 结束 |
| `FIT-9001` | 未分类错误 | 重试或换照片 |

## 浏览器 MCP 流程

1. 打开页面，调用 `capabilities()` 发现预设与能力。
2. 注入照片（`setInputFiles`）或让用户从页面选择。
3. `configure()` 设置预设、DPI、格式、裁剪方式。
4. `process()` 开始，轮询 `getJob({ jobId })`。
5. 点击下载按钮，或使用 `download` 事件拿到导出文件。

如果客户端只支持 DOM 操作，使用上表的 `data-testid` 选择器即可完成同一流程。
API 的实时数据与 UI 一致，不会读取任意本地文件，也不会绕过浏览器授权。

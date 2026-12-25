# MCP / 浏览器自动化接口：社交平台头像尺寸处理工具

> 接口版本：`1.0`　命名空间：`window.memejpgSocialAvatar.v1`
> 页面：https://memejpg.com/tools/social-avatar-maker

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可以直接调用
当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 文件必须由页面选择器选择，或由自动化工具通过
  `page.setInputFiles('[data-testid="imagefit-file-input"]', [...])` 注入。
- API 不会绕过浏览器的文件授权；下载仍由浏览器下载事件完成。
- 所有返回值均为 `{ ok: true, value }` 或
  `{ ok: false, error: { code, category, message } }`，不抛异常。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 当前工具、头像预设、输入输出格式、上限与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 修改配置；非法值会被收敛并返回 `warnings` |
| `listFiles()` | 已授权文件元数据（不含路径） |
| `process({ config? })` | 开始批量处理；可先合并一个配置补丁 |
| `getJob({ jobId })` | 状态、进度、失败数和输出元数据 |
| `cancel({ jobId })` | 请求在当前照片完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单 |

### 配置字段

```js
{
  presetId: 'instagram',   // 见 capabilities().presets
  width: 320,              // 头像永远为正方形，传一边即可
  height: 320,
  format: 'image/png',     // image/png | image/jpeg
  quality: 0.92,           // 0.5..1，仅 JPEG 使用
  fit: 'cover',            // cover | contain
  background: '#ffffff',
  transparent: false,      // 仅 PNG；contain 时透明区域会保留
}
```

## Playwright 示例

```js
const page = await browser.newPage({ acceptDownloads: true })
await page.goto('https://memejpg.com/tools/social-avatar-maker?lang=zh')

await page.setInputFiles('[data-testid="imagefit-file-input"]', [
  './portrait.jpg',
  './logo.png',
])
await page.evaluate(() =>
  window.memejpgSocialAvatar.v1.configure({
    presetId: 'instagram',
    format: 'image/jpeg',
    fit: 'cover',
    quality: 0.9,
  }),
)

const started = await page.evaluate(() =>
  window.memejpgSocialAvatar.v1.process(),
)
let job
do {
  await page.waitForTimeout(250)
  job = await page.evaluate(
    ({ jobId }) => window.memejpgSocialAvatar.v1.getJob({ jobId }),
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
| 平台预设 | `[data-testid="imagefit-preset-instagram"]` |
| 自定义尺寸 | `[data-testid="imagefit-preset-custom"]` |
| 自定义边长 | `[data-testid="imagefit-custom-square"]` |
| 格式 PNG/JPEG | `[data-testid="imagefit-format-png"]` / `imagefit-format-jpeg` |
| 裁剪/补边 | `[data-testid="imagefit-fit-cover"]` / `imagefit-fit-contain` |
| 透明背景 | `[data-testid="imagefit-transparent"]` |
| 开始处理 | `[data-testid="imagefit-process"]` |
| 取消 | `[data-testid="imagefit-cancel"]` |
| 下载 ZIP | `[data-testid="imagefit-download-zip"]` |
| 预览图 | `[data-testid="imagefit-preview"]` |
| API 面板 | `[data-testid="imagefit-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `FIT-1001` | 入参非法 / 未知 jobId |
| `FIT-1002` | 解码失败 |
| `FIT-1003` | 非图片或不支持的格式 |
| `FIT-1004` | 输出或 ZIP 超出上限 |
| `FIT-1005` | 浏览器编码失败 |
| `FIT-1006` | 没有照片 |
| `FIT-429` | 已有任务在运行 |
| `FIT-9001` | 未分类错误 |

## 浏览器 MCP 流程

1. `capabilities()` 获取平台预设和能力。
2. 使用 `setInputFiles` 或页面选择器授权图片。
3. `configure()` 选择平台、格式、适配方式。
4. `process()` → 轮询 `getJob({ jobId })`。
5. 点击下载，或监听 Playwright 的 `download` 事件。

所有 `data-testid` 稳定标识均在 UI 测试中使用；`schema()` 是方法契约的唯一来源。

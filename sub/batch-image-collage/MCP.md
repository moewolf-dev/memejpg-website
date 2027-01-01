# 网页调用说明（Playwright / 浏览器 MCP）

> 接口版本：`v1`　命名空间：`window.memejpgBatchCollage.v1`
> 适用范围：https://memejpg.com/tools/batch-image-collage

任何能驱动浏览器的工具（例如浏览器 MCP 客户端）都可以直接调用当前标签页。本项目**不提供**自己的 MCP server，也不需要常驻进程。

## 1. 权限边界（先读）

- 网页**不能**读取任意本地路径、其他标签页或未授权目录。
- 图片必须由**用户通过浏览器文件选择器**选中，或由自动化工具调用 `setInputFiles` 注入。二者都是浏览器授权的文件句柄。
- 导出目录（File System Access）同样要求用户手势选择；接口不会替你选目录。
- 接口不执行任意字符串，不接受 `eval`，不做跨域请求。

## 2. 发现能力

```js
const caps = window.memejpgBatchCollage.v1.capabilities()
// { ok: true, value: { apiVersion, tool, input, output, layouts, presets, browser, can } }
```

`value.layouts` 是当前实现的全部布局（P0 为 15 个），`value.presets` 是首发 20 个平台尺寸。**以接口返回为准**，不要硬编码列表。

## 3. 方法

| 方法 | 副作用 | 可重试 | 说明 |
| --- | --- | --- | --- |
| `capabilities()` | 无 | 是 | 能力清单 |
| `getConfig()` | 读当前配置 | 否 | 只读副本，含 `seed`、布局参数与样式，可用于断言当前状态 |
| `configure(config)` | 改配置 | 是 | 部分配置即可，非法值被收敛并返回 `warnings` |
| `generate({ mime?, quality? })` | **开始生成** | 否 | 需要已选图片；运行中重复调用返回 `COL-7002` |
| `getJob({ jobId })` | 无 | 是 | 状态、阶段、百分比、产物清单 |
| `cancel({ jobId })` | 取消 | 是 | 在下一个原子步骤停止 |
| `getLastError()` | 无 | 是 | 最近一次错误（稳定错误码） |

所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，**不抛异常**。

### 配置字段

```js
{
  layoutId: 'nine-grid',            // 见 capabilities().layouts
  output: { width: 1440, height: 2560, presetId: 'ig-story' },
  style: { gap: 8, padding: 24, radius: 12, borderWidth: 0, borderColor: '#000000', shadow: false },
  background: { kind: 'solid', color: '#ffffff' },   // solid | linear-gradient | radial-gradient | transparent | blur-sample
  fit: 'cover',                     // cover | contain
  seed: 0xa3f9c21b,                 // uint32；同 seed 同结果（L1 语义级）
  count: 1,                         // 1..30
  allowDuplicate: false
}
```

## 4. Playwright 示例

> **macOS 捕获安全提示**：以下示例固定 headless 并在启动前设置
> `PLAYWRIGHT_LEGACY_SCREENSHOT=1`，关闭 Chromium 的 `CDPScreenshotNewSurface`
> 路径。不要在自动化脚本中开启 `trace`（尤其带截图）、视频录制或高频截图，
> 否则可能在 WindowServer 累积大量 IOSurface 并触发图形会话崩溃。详见
> `playwright.config.ts` 与 `tests/e2e/helpers/capture-safety.ts`。

```js
import { chromium } from 'playwright'

process.env.PLAYWRIGHT_LEGACY_SCREENSHOT = '1'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
await page.goto('https://memejpg.com/tools/batch-image-collage')

const caps = await page.evaluate(() => window.memejpgBatchCollage.v1.capabilities())
console.log(caps.value.layouts.map((l) => l.id))

await page.evaluate(() =>
  window.memejpgBatchCollage.v1.configure({
    layoutId: 'nine-grid',
    output: { width: 1440, height: 2560 },
  }),
)

// 文件必须由浏览器授权：自动化只能"注入"，不能"读路径"
await page.setInputFiles('[data-testid="collage-file-input"]', ['./a.png', './b.png', './c.png'])

const started = await page.evaluate(() => window.memejpgBatchCollage.v1.generate())
const jobId = started.value.jobId

let job
do {
  await page.waitForTimeout(500)
  job = await page.evaluate((id) => window.memejpgBatchCollage.v1.getJob({ jobId: id }), jobId)
} while (job.value.status === 'running')

console.log(job.value.status, job.value.files)
```

下载：点击 `[data-testid="collage-download"]`，或监听 `page.waitForEvent('download')`。

## 5. 浏览器 MCP

浏览器 MCP 连接到当前标签页后，等价于在页面里执行 `window.memejpgBatchCollage.v1.*`，或者只通过无障碍树操作：

1. `[data-testid="collage-file-input"]` / `[data-testid="collage-folder-input"]` 选择图片
2. `[data-testid="collage-layout-select"]`、`[data-testid="collage-preset-select"]` 选布局与尺寸
3. `[data-testid="collage-generate"]` 开始，`[data-testid="collage-cancel"]` 取消
4. `[data-testid="collage-preview"]` 预览，`[data-testid="collage-download"]` 下载
5. `[data-testid="collage-automation-open"]` 打开接口面板，`[data-testid="collage-api-capabilities"]` 里是当前能力 JSON

## 6. 错误码

| 码 | 含义 | 可做什么 |
| --- | --- | --- |
| `COL-7001` | 入参不合法 / 没有图片 / 未知 jobId | 修正参数，或先让用户选图 |
| `COL-7002` | 已有任务在跑（限流） | 等 `getJob` 结束再调用 |
| `COL-7003` | 文件未获用户授权 | 请求用户通过文件选择器授权 |
| `COL-4003` | 该浏览器无法编码目标格式 | 换 PNG，或换浏览器 |
| `COL-5004` | 唯一图片数不足且不允许重复 | 增加图片或开启 `allowDuplicate` |
| `COL-2002` | 尺寸超过 4096 / 16.78M 像素 | 降低尺寸 |
| `COL-9001` | 未分类异常 | 导出诊断（页面任务面板） |

## 7. 故障排查

- **`generate` 返回 `COL-7001` "no images selected"**：先用 `setInputFiles` 注入，或让用户选择。
- **`getJob` 返回 `COL-7001` "unknown job"**：页面刷新后旧 jobId 失效；重新 `generate`。
- **生成成功但下载被拦截**：自动化环境需要显式配置下载目录（Playwright 的 `acceptDownloads`）。
- **权限类错误**：目录写入只在 Chromium 且用户手势后可用；其他环境使用下载或 ZIP 回退。

## PlaywrightAdapter（J-10）

`automation/playwright-adapter.ts` 把页面 API 包成动作型方法，供 AI 工具直接调用，
不依赖 `@playwright/test`（只用结构化类型，可以在单测里用假页面验证）：

```ts
import { chromium } from '@playwright/test'
import { PlaywrightAdapter } from './sub/batch-image-collage/automation/playwright-adapter'

// 保持 headless 与 legacy screenshot 路径，禁止 trace/视频/截图（见上方 macOS 捕获安全提示）。
process.env.PLAYWRIGHT_LEGACY_SCREENSHOT = '1'
const browser = await chromium.launch({ headless: true })
// 下载必须显式交给 Playwright：适配器不会自己创建下载目录（J-13）
const context = await browser.newContext({ acceptDownloads: true })
const page = await context.newPage()
await page.goto('https://memejpg.com/tools/batch-image-collage')

const adapter = await PlaywrightAdapter.attach(page)   // 等页面 API 挂载
await adapter.listCapabilities()
await adapter.configure({ layoutId: 'wave-curve', output: { width: 1080, height: 1080 } })
await adapter.setImages(['/tmp/a.jpg', '/tmp/b.jpg'])
const started = await adapter.generate()                // { ok, value: { jobId } }
const job = await adapter.waitForJob(started.value?.jobId)
const file = await adapter.download()                   // { filename, path }
```

方法：`listCapabilities` / `getSchema` / `getConfig` / `configure` / `setImages` /
`generate` / `getJob` / `waitForJob` / `cancel` / `download`。

所有方法返回 `{ ok, value }` 或 `{ ok: false, error }`，**不抛异常**；
只有 `waitForJob` 与 `attach` 会在超时时抛错，因为它们是等待而不是调用。

## 每个动作的 Schema（J-12）

`schema()` 返回全部方法的机器可读描述：`name`、`summary`、`kind`（read/write）、
`retryable`、`input`/`output` JSON Schema。页面上的"AI 自动化"对话框展示同一份数据
（`automation/schema.ts` 是唯一来源，面板、文档、测试都对它断言，无法漂移）。

## 浏览器 MCP（J-11）

浏览器 MCP 工具只需要：连接当前页面、读取 `window.memejpgBatchCollage.v1`、调用方法、
监听下载。**不需要**本项目提供扩展、localhost HTTP 服务或常驻进程——页面 API 就是全部接口。

## 下载与目录（J-13）

- 下载由 Playwright 的 `acceptDownloads` 接管，适配器只负责点击按钮并等待事件；
- 目录写入走 `showDirectoryPicker`，只在真实用户手势下可用，Playwright 无法代替；
  自动化场景请使用下载或 ZIP；
- 适配器不会读取任意本地路径：`setImages` 用的是 Playwright 的文件注入，不是页面能力。

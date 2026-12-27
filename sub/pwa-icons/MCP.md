# MCP / 浏览器自动化接口：PWA 图标包与 manifest

> 接口版本：`1.0`　命名空间：`window.memejpgPwaIcons.v1`
> 页面：https://memejpg.com/tools/pwa-icons

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="pwa-file-input"]', ['./logo.png'])` 注入（单次 1 张栅格图）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  maskable: true,       // 是否额外输出 maskable 图标
  background: '#ffffff', // maskable 背景色 HEX
}
```

- 非法布尔/颜色被忽略并返回 `warnings`；非对象返回 `PWA-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB / 8192 px / 16,777,216 px）、输出 ZIP/PNG/JSON、`sizes: [72,96,128,144,152,192,384,512]`、`maskable: true`、`safeZonePercent: 10`、`manifest: 'manifest.json'`、路径模板、alpha 语义、`notIco: true` 与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `PWA-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 生成 ZIP（16 或 8 张 PNG + `manifest.json`）；未选文件返回 `PWA-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`maskable`、`background`、`iconCount`、`icons`、`manifest`、`notIco`、`width`、`height`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 图标与 manifest 语义

- `any`：居中裁方后缩放到 72/96/128/144/152/192/384/512，路径 `icons/icon-{size}x{size}.png`，保留源 alpha。
- `maskable`：同尺寸额外输出 `icons/icon-maskable-{size}x{size}.png`，背景不透明填充 `background`，源图缩入中央 80% 安全区（四边内缩 `round(size×10%)`），输出 alpha 恒为 255。
- `manifest.json` 位于 ZIP 根目录，图标路径与 `sizes`/`purpose` 一一对应；ZIP 不含 `.ico`。
- 输出 PNG 经过元数据剥离（仅保留像素必需块）。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="pwa-file-input"]', ['./logo.png'])
await page.evaluate(() => window.memejpgPwaIcons.v1.configure({ maskable: true, background: '#ffffff' }))
const started = await page.evaluate(() => window.memejpgPwaIcons.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgPwaIcons.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0].iconCount)
await page.click('[data-testid="pwa-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="pwa-file-input"]` |
| 可遮罩复选框 / 背景色 | `pwa-maskable` / `pwa-background` |
| 开始处理 / 取消 | `pwa-process` / `pwa-cancel` |
| 结果 / 摘要 | `pwa-result` / `pwa-summary` |
| 下载 ZIP | `[data-testid="pwa-download"]` |
| 错误 / 失败列表 | `[data-testid="pwa-error"]` / `[data-testid="pwa-failures"]` |
| 自动接口面板 | `[data-testid="pwa-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `PWA-1001` | 入参非法 / 未知 jobId |
| `PWA-1002` | 浏览器无法解码图片或画布不可用 |
| `PWA-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `PWA-1006` | 未选择文件 |
| `PWA-429` | 已有任务在运行 |
| `PWA-9001` | 未分类异常 |

## 已知限制

- 仅生成标准 8 尺寸 PNG 与 manifest，不含 ICO、Apple touch icon 命名、splash screen 或截图。
- maskable 安全区为中央 80% 方形区域（10% 内缩）；不自动裁切用户源图。

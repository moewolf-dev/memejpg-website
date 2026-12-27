# MCP / 浏览器自动化接口：添加边框/留白

> 接口版本：`1.0`　命名空间：`window.memejpgAddBorder.v1`
> 页面：https://memejpg.com/tools/add-border

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="border-file-input"]', ['./photo.png'])` 注入（单次 1 张栅格图）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  top: 16, right: 16, bottom: 16, left: 16, // 整数 0..4096，至少一边 > 0
  color: '#ffffff',                        // HEX 颜色
  transparent: false,                      // true 时边框 alpha=0
}
```

- 越界/非数值被取整并钳制，返回 `warnings`；非对象或非法颜色/布尔返回 `BORDER-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB / 8192 px / 16,777,216 px）、输出 PNG、四边范围 0–4096、颜色类型、`preservesSourcePixels: true` 与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `BORDER-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 生成带留白 PNG；全 0 边返回 `BORDER-1001`，未选文件返回 `BORDER-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`width`、`height`、`inputWidth`、`inputHeight`、`top`、`right`、`bottom`、`left`、`color`、`transparent`、`borderPixels`、`totalPixels`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 边框语义

- 输出 `width = 原宽 + left + right`，`height = 原高 + top + bottom`；原图像素 RGBA 原样复制，不缩放。
- 不透明边框填充所选颜色且 alpha=255；透明边框填充 `(0,0,0,0)`。
- 输出 PNG 经过元数据剥离（仅保留像素必需块）。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="border-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgAddBorder.v1.configure({ top: 8, right: 12, bottom: 8, left: 12, color: '#102030' }))
const started = await page.evaluate(() => window.memejpgAddBorder.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgAddBorder.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="border-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="border-file-input"]` |
| 上/右/下/左宽度 | `border-top` / `border-right` / `border-bottom` / `border-left` |
| 边框颜色 / 透明 | `border-color` / `border-transparent` |
| 开始处理 / 取消 | `border-process` / `border-cancel` |
| 预览 / 结果 / 摘要 | `border-preview` / `border-result` / `border-summary` |
| 下载 PNG | `[data-testid="border-download"]` |
| 错误 / 失败列表 | `[data-testid="border-error"]` / `[data-testid="border-failures"]` |
| 自动接口面板 | `[data-testid="border-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `BORDER-1001` | 入参非法 / 四边全为 0 / 未知 jobId |
| `BORDER-1002` | 浏览器无法解码图片或画布不可用 |
| `BORDER-1004` | 文件超过 64 MB、输出单边超过 8192 px 或超过 16,777,216 像素 |
| `BORDER-1006` | 未选择文件 |
| `BORDER-429` | 已有任务在运行 |
| `BORDER-9001` | 未分类异常 |

## 已知限制

- 仅四边留白，不支持圆角、阴影、边框样式或缩放。
- 输出固定为净化 PNG。

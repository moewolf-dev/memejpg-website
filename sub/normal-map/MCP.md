# MCP / 浏览器自动化接口：法线贴图生成

> 接口版本：`1.0`　命名空间：`window.memejpgNormalMap.v1`
> 页面：https://memejpg.com/tools/normal-map

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；不修改源文件。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="normal-file-input"]', ['./height.png'])` 注入（单次 1 张栅格图）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  strength: 5,          // 1..20
  boundary: 'clamp',    // 'clamp' | 'wrap'
  green: 'opengl',      // 'opengl' | 'directx'
}
```

- 越界/非数值被取整并钳制，返回 `warnings`；非对象返回 `NORMAL-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入格式/上限（64 MB / 8192 px / 16,777,216 px）、输出 PNG、强度范围、边界、绿通道、`heightSource: 'rec709-luma'`、`alphaIgnored: true` 与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 归一化配置并返回 `warnings`；非法入参返回 `NORMAL-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 生成法线 PNG；未选文件返回 `NORMAL-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`strength`、`boundary`、`green`、`width`、`height`、`totalPixels`） |
| `cancel({ jobId })` | 请求在当前文件完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## 法线语义

- 高度 `h = Rec.709 luma / 255`（alpha 忽略）；`dx=(hR-hL)*strength`、`dy=(hD-hU)*strength`。
- OpenGL：`n=normalize(-dx, dy, 1)`（绿向上）；DirectX：`n=normalize(-dx, -dy, 1)`（绿向下）。
- 输出 `R=nx*0.5+0.5`、`G=ny*0.5+0.5`、`B=nz*0.5+0.5`、`A=255`；平坦高度为 `(128,128,255)`。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="normal-file-input"]', ['./height.png'])
await page.evaluate(() => window.memejpgNormalMap.v1.configure({ strength: 5, boundary: 'clamp', green: 'opengl' }))
const started = await page.evaluate(() => window.memejpgNormalMap.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgNormalMap.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="normal-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="normal-file-input"]` |
| 强度滑杆 | `normal-strength` |
| 边界 Clamp / Wrap | `normal-boundary-clamp` / `normal-boundary-wrap` |
| 绿通道 OpenGL / DirectX | `normal-green-opengl` / `normal-green-directx` |
| 开始处理 / 取消 | `normal-process` / `normal-cancel` |
| 预览 / 结果 / 摘要 | `normal-preview` / `normal-result` / `normal-summary` |
| 下载 PNG | `[data-testid="normal-download"]` |
| 错误 / 失败列表 | `[data-testid="normal-error"]` / `[data-testid="normal-failures"]` |
| 自动接口面板 | `[data-testid="normal-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `NORMAL-1001` | 入参非法 / 未知 jobId |
| `NORMAL-1002` | 浏览器无法解码图片或画布不可用 |
| `NORMAL-1004` | 文件超过 64 MB、单边超过 8192 px 或超过 16,777,216 像素 |
| `NORMAL-1006` | 未选择文件 |
| `NORMAL-429` | 已有任务在运行 |
| `NORMAL-9001` | 未分类异常 |

## 已知限制

- 高度仅来自 Rec.709 亮度；alpha 忽略；输出 alpha 恒为 255。
- 仅中心差分切线空间法线；不提供 Sobel/预乘/法线强度曲线等高级选项。

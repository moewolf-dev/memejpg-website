# MCP / 浏览器自动化接口：色觉模拟器

> 接口版本：`1.0`　命名空间：`window.memejpgColorblindSim.v1`
> 页面：https://memejpg.com/tools/colorblind-sim

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 文件必须由用户选择或通过 `page.setInputFiles('[data-testid="color-file-input"]', [...])` 注入。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入输出格式、模拟类型、上限与已选文件 |
| `getConfig()` | 当前配置副本（`type`、`anomalize`） |
| `configure(partial)` | 修改配置；非法值忽略并返回 `warnings` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 按当前配置批量模拟并输出 PNG |
| `getJob({ jobId })` | 状态、进度、失败数及每个结果的文件名/尺寸/类型 |
| `cancel({ jobId })` | 请求在当前文件后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

### 配置字段

```js
{
  type: 'deuteranopia',  // 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia'
  anomalize: false,      // true 为轻度/异常三色视觉混合
}
```

## Playwright 示例

```js
await page.setInputFiles('[data-testid="color-file-input"]', ['./swatch.png'])
await page.evaluate(() =>
  window.memejpgColorblindSim.v1.configure({ type: 'protanopia', anomalize: true }),
)
const started = await page.evaluate(() => window.memejpgColorblindSim.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgColorblindSim.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0]) // { name, width, height, type, anomalize }
await page.click('[data-testid="color-download-0"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="color-file-input"]` |
| 清空文件 | `[data-testid="color-clear-files"]` |
| 模拟类型下拉 | `[data-testid="color-type"]` |
| 轻度开关 | `[data-testid="color-anomalize"] input` |
| 开始处理 / 取消 | `color-process` / `color-cancel` |
| 下载单张 / ZIP | `color-download-0` / `color-download-zip` |
| 预览 / 错误 / 失败列表 | `color-preview` / `color-error` / `color-failures` |
| 自动接口面板 | `[data-testid="color-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `COLOR-1001` | 入参非法 / 未知 jobId |
| `COLOR-1002` | 图片解码失败 |
| `COLOR-1003` | 不支持的文件类型 |
| `COLOR-1004` | 超过 64 MB、8192 px 或 16,777,216 像素上限 |
| `COLOR-1006` | 未选择文件 |
| `COLOR-429` | 已有任务在运行 |
| `COLOR-9001` | 未分类异常 |

## 已知限制

- 仅用于无障碍预览，不构成医疗诊断；结果以输出 PNG 像素为准。
- 逐像素同步计算，单文件处理期间取消会在文件边界生效。
- 输出格式固定为 PNG；JPEG 编码会引入二次失真，未提供。

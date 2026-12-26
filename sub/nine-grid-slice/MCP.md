# MCP / 浏览器自动化接口：九宫格切图

> 接口版本：`1.0`　命名空间：`window.memejpgNineGridSlicer.v1`
> 页面：https://memejpg.com/tools/nine-grid-slice

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 必须由用户选择或通过 `page.setInputFiles('[data-testid="slice-file-input"]', ['./square.png'])` 注入一张图片。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入输出格式、适配方式、上限与已选文件 |
| `getConfig()` | 当前配置副本（`fit`、`format`） |
| `configure(partial)` | 修改配置；非法值忽略并返回 `warnings` |
| `listFiles()` | 已授权文件摘要（不含路径，最多一项） |
| `process({ config? })` | 生成 9 张切片与 ZIP |
| `getJob({ jobId })` | 状态、失败信息、ZIP 名称/字节数、方形边长与 9 个切片元数据 |
| `cancel({ jobId })` | 请求取消（文件内像素操作为原子边界） |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

### 配置字段

```js
{
  fit: 'cover',     // 'cover' | 'contain'
  format: 'png',    // 'png' | 'jpeg'
}
```

## Playwright 示例

```js
await page.setInputFiles('[data-testid="slice-file-input"]', ['./square.png'])
await page.evaluate(() => window.memejpgNineGridSlicer.v1.configure({ fit: 'cover', format: 'png' }))
const started = await page.evaluate(() => window.memejpgNineGridSlicer.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgNineGridSlicer.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0].tiles) // [{ name, width, height, bytes }, ...9]
await page.click('[data-testid="slice-download-zip"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="slice-file-input"]` |
| 清空文件 | `[data-testid="slice-clear-files"]` |
| 适配 居中裁方 / 补白边 | `slice-fit-cover` / `slice-fit-contain` |
| 格式 PNG / JPEG | `slice-format-png` / `slice-format-jpeg` |
| 开始处理 / 取消 | `slice-process` / `slice-cancel` |
| 下载 ZIP / 单张切片 | `slice-download-zip` / `slice-download-0` … `slice-download-8` |
| 预览 / 摘要 / 错误 / 失败列表 | `slice-preview` / `slice-result` / `slice-error` / `slice-failures` |
| 自动接口面板 | `[data-testid="slice-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `SLICE-1001` | 入参非法 / 未知 jobId |
| `SLICE-1002` | 解码失败、画布不可用或图片太小无法切 3×3 |
| `SLICE-1003` | 不支持的文件类型 |
| `SLICE-1004` | 超过 64 MB、8192 px、16,777,216 像素或 ZIP 300 MB 上限 |
| `SLICE-1006` | 未选择文件 |
| `SLICE-429` | 已有任务在运行 |
| `SLICE-9001` | 未分类异常 |

## 已知限制

- 每次只处理一张图片；UI 重新选择会替换当前图片。
- 不放大原图；`contain` 的留白为白色。
- 单边不能整除 3 时各瓦片尺寸最多相差 1 px，但像素总和与边界完整覆盖。

# MCP / 浏览器自动化接口：ICC 色彩配置查看

> 接口版本：`1.0`　命名空间：`window.memejpgIccViewer.v1`
> 页面：https://memejpg.com/tools/icc-viewer

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；全程只读，不修改输入文件。
- 文件必须由用户选择或通过 `page.setInputFiles('[data-testid="icc-file-input"]', ['./photo.jpg'])` 注入，单次 1 个 JPEG/PNG/WebP。
- 下载由浏览器下载事件或点击导出按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置对象

无配置字段（`{}`）；`capabilities().value.readOnly === true`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 支持格式、上限（文件 32 MB / 配置 1 MiB）、只读标记、已选文件与输出格式 |
| `getConfig()` | 当前配置副本（空对象） |
| `configure(partial)` | 仅接受对象；非法入参返回 `ICC-1001` |
| `listFiles()` | 已授权文件摘要（不含路径） |
| `process({ config? })` | 读取嵌入 ICC 并生成 JSON 报告 |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`inputFormat`、`hasProfile`、`description`、`version`、`deviceClass`、`colorSpace`、`pcs`、`declaredBytes`、`actualBytes`、`truncated`、`warnings`） |
| `cancel({ jobId })` | 请求在当前文件后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

## Playwright 示例

```js
await page.setInputFiles('[data-testid="icc-file-input"]', ['./display.jpg'])
const started = await page.evaluate(() => window.memejpgIccViewer.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgIccViewer.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results) // [{ name: 'display-icc.json', inputFormat: 'jpeg', hasProfile: true, description, truncated, ... }]
await page.click('[data-testid="icc-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="icc-file-input"]` |
| 清空文件 | `icc-clear-files` |
| 开始处理 / 取消 | `icc-process` / `icc-cancel` |
| 结果摘要 / 配置表 | `icc-result` / `icc-profile-table` |
| 无配置提示 / 警告 | `icc-no-profile` / `icc-warnings` |
| 下载 JSON | `icc-download` |
| 错误提示 | `[data-testid="icc-error"]` |
| 自动接口面板 | `[data-testid="icc-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `ICC-1001` | 入参非法 / 未知 jobId |
| `ICC-1003` | 非 JPEG/PNG/WebP 容器、缺失/非法 ICC 数据或 PNG iCCP 解压失败 |
| `ICC-1004` | 文件超过 32 MB 或 ICC 配置超过 1 MiB |
| `ICC-1006` | 未选择文件 |
| `ICC-429` | 已有任务在运行 |
| `ICC-9001` | 未分类异常 |

## 已知限制

- 只读；不进行色彩空间转换，也不提供色域覆盖/颜色准确性保证。
- PNG `iCCP` 使用浏览器 `DecompressionStream('deflate')`；不支持 PNG 以外的压缩 ICC 变体。
- 截断配置会返回 `truncated: true` 与 `truncated-profile`、`missing-icc-chunks`、`tag-table-truncated` 等警告；缺失字段为 `null`，不伪造。

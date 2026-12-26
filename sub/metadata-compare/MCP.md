# MCP / 浏览器自动化接口：元数据对比

> 接口版本：`1.0`　命名空间：`window.memejpgMetadataCompare.v1`
> 页面：https://memejpg.com/tools/metadata-compare

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API，它与 UI 共享状态并调用同一条真实处理管线。

## 权限边界

- API 不能读取本地路径、远程 URL、其他标签页或未授权文件；只读本地已选文件，不修改图片。
- 文件必须由页面选择器选择，或由自动化工具通过 `page.setInputFiles('[data-testid="meta-file-a"]', [...])` 与 `[data-testid="meta-file-b"]` 注入（每侧 1 张 JPEG/PNG/WebP，共 2 张）。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有返回值均为 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 配置字段

```js
{
  revealSensitive: false, // 默认 false：GPS 与序列号字段值显示/导出为 "[hidden]"；仅显式设为 true 才显示
}
```

- `revealSensitive` 仅接受布尔值；非布尔值被忽略并返回 `warnings`；非对象配置返回 `META-1001`。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 当前工具、输入输出格式、上限（2 张、每张 32 MB）、只读标记与当前两侧文件摘要 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 修改配置并返回 `{ config, warnings }`；非法入参返回 `META-1001` |
| `listFiles()` | 已选两侧文件摘要（`slot: 'a' | 'b'`，不含路径） |
| `process({ config? })` | 生成对比 JSON；未选齐两张返回 `META-1006` |
| `getJob({ jobId })` | 状态、进度、失败数及结果元数据（`summary`、`sensitiveHidden`、`formatA`、`formatB`） |
| `cancel({ jobId })` | 请求在当前任务完成后停止 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

### 对比字段语义

- 每个字段输出 `{ key, sensitive, a, b, status }`，`status` 为 `same`、`different`、`only-a`、`only-b` 或 `hidden`。
- 当 `revealSensitive` 为 `false` 时，任何 GPS（`exif.GPS.*`、`gps.latitude`、`gps.longitude`）或序列号（`BodySerialNumber`、`LensSerialNumber`、`CameraOwnerName`、`ImageUniqueID`）字段都标记为 `status: 'hidden'`，出现的一侧值为 `"[hidden]"`，真实值不会出现在 JSON 或 UI 中。
- 导出的 JSON 包含 `files.a/b`、`summary`（total/same/different/onlyA/onlyB/hidden）、`fields` 与两侧 `warnings`。

## Playwright 示例

```js
await page.setInputFiles('[data-testid="meta-file-a"]', ['./before.jpg'])
await page.setInputFiles('[data-testid="meta-file-b"]', ['./after.jpg'])
// 默认隐藏敏感字段；需要显示时：
await page.evaluate(() => window.memejpgMetadataCompare.v1.configure({ revealSensitive: true }))
const started = await page.evaluate(() => window.memejpgMetadataCompare.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgMetadataCompare.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0])
await page.click('[data-testid="meta-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 图片 A / B 输入 | `meta-file-a` / `meta-file-b` |
| 选择按钮 A / B | `meta-choose-a` / `meta-choose-b` |
| 文件名显示 A / B | `meta-file-info-a` / `meta-file-info-b` |
| 清空 | `meta-clear` |
| 显示敏感字段开关 | `[data-testid="meta-reveal-sensitive"]` |
| 开始处理 / 取消 | `meta-process` / `meta-cancel` |
| 结果摘要 / 汇总 / 差异表 / 无差异 | `meta-result` / `meta-summary` / `meta-diff-table` / `meta-identical` |
| 下载 JSON | `[data-testid="meta-download"]` |
| 错误 / 失败列表 | `[data-testid="meta-error"]` / `[data-testid="meta-failures"]` |
| 自动接口面板 | `[data-testid="meta-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `META-1001` | 入参非法 / 未知 jobId |
| `META-1003` | 非 JPEG/PNG/WebP 或无法读取图片头/尺寸 |
| `META-1004` | 单文件超过 32 MB 或嵌入 ICC 配置超过 1 MiB |
| `META-1006` | 未选齐两张图片 |
| `META-429` | 已有任务在运行 |
| `META-9001` | 未分类异常 |

## 已知限制

- EXIF/GPS/序列号仅解析 JPEG；PNG/WebP 仅比较容器字段与 ICC 头部。
- 对比不解码像素、不修改文件，也不会自动移除敏感元数据。
- 默认隐藏是 UI/导出层行为；原始文件仍保留用户所选文件的全部元数据。

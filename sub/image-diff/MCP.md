# MCP / 浏览器自动化接口：两图差异热图

> 接口版本：`1.0`　命名空间：`window.memejpgImageDiff.v1`
> 页面：https://memejpg.com/tools/image-diff

本项目不提供独立 MCP 服务器。浏览器 MCP 客户端或 Playwright 可直接调用当前标签页上的页面 API。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件。
- 必须由用户选择或通过 `page.setInputFiles` 分别注入两张图片：
  `[data-testid="diff-file-a"]` 与 `[data-testid="diff-file-b"]`。
- 下载仍由浏览器下载事件或点击下载按钮完成。
- 所有方法返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, category, message } }`，不抛异常。

## 方法

| 方法 | 说明 |
| --- | --- |
| `capabilities()` | 输入输出格式、上限、配置与已选文件 |
| `getConfig()` | 当前配置副本 |
| `configure(partial)` | 修改配置；阈值收敛到 0–1，非法颜色/模式忽略并返回 `warnings` |
| `listFiles()` | 已选文件摘要（最多两项：A 与 B） |
| `process({ config? })` | 比较两张图片；少于两张返回 `DIFF-1006` |
| `getJob({ jobId })` | 状态、差异像素数、总数、百分比、是否相同/补边及输出元数据 |
| `cancel({ jobId })` | 取消：解码阶段可中止；像素循环为同步执行时结束后丢弃结果 |
| `getLastError()` | 最近一次错误码和消息（或 `null`） |
| `schema()` | 机器可读方法清单与入参 schema |

### 配置字段

```js
{
  threshold: 0.1,        // 0..1；任一通道差值 > round(threshold*255) 视为不同
  diffColor: '#ff0000',  // #rrggbb
  mismatch: 'reject',    // 'reject' | 'pad'
}
```

## Playwright 示例

```js
const page = await browser.newPage({ acceptDownloads: true })
await page.goto('https://memejpg.com/tools/image-diff?lang=zh')

await page.setInputFiles('[data-testid="diff-file-a"]', ['./before.png'])
await page.setInputFiles('[data-testid="diff-file-b"]', ['./after.png'])
await page.evaluate(() =>
  window.memejpgImageDiff.v1.configure({ threshold: 0.1, diffColor: '#00ff00', mismatch: 'pad' }),
)
const started = await page.evaluate(() => window.memejpgImageDiff.v1.process())
let job
do {
  await page.waitForTimeout(200)
  job = await page.evaluate(({ jobId }) => window.memejpgImageDiff.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')

console.log(job.value.results[0]) // diffPixels, totalPixels, percent, identical, padded
await page.click('[data-testid="diff-download"]')
```

## 稳定选择器

| 元素 | 选择器 |
| --- | --- |
| 图片 A / 图片 B 输入 | `diff-file-a` / `diff-file-b` |
| 选择 A / B 按钮 | `diff-choose-a` / `diff-choose-b` |
| 清空两张 | `[data-testid="diff-clear"]` |
| 阈值滑块 | `[data-testid="diff-threshold"]` |
| 差异颜色 | `[data-testid="diff-color"]` |
| 尺寸不一致 拒绝 / 补边 | `diff-mismatch-reject` / `diff-mismatch-pad` |
| 开始处理 / 取消 | `diff-process` / `diff-cancel` |
| 下载差异 PNG | `[data-testid="diff-download"]` |
| 预览 / 摘要 / 错误 | `diff-preview` / `diff-summary` / `diff-error` |
| 自动接口面板 | `[data-testid="diff-automation-open"]` |

## 错误码

| 码 | 含义 |
| --- | --- |
| `DIFF-1001` | 入参非法 / 未知 jobId |
| `DIFF-1002` | 图片解码失败 |
| `DIFF-1003` | 不支持的文件类型 |
| `DIFF-1004` | 文件/画布超过 64 MB、8192 px 或 16,777,216 像素上限 |
| `DIFF-1005` | 两张图片尺寸不一致且 `mismatch: 'reject'` |
| `DIFF-1006` | 需要两张图片（当前不足两张） |
| `DIFF-429` | 已有任务在运行 |
| `DIFF-9001` | 未分类异常 |

## 已知限制

- 本批差异算法为通道差值阈值判定，不做抗锯齿排除、透明蒙版或局部 SSIM。
- 单对比较为主；并发调用会返回 `DIFF-429`。

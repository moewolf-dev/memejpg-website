# MCP / 浏览器自动化接口：色阶直方图与截断

> 接口版本：`1.0`　命名空间：`window.memejpgLevels.v1`
> 页面：https://memejpg.com/tools/levels
> API `tool`：`levels`　错误前缀：`LEVELS`

不提供独立 MCP 服务器；浏览器 MCP 客户端或 Playwright 可直接调用当前标签页 API，与 UI 共享状态和真实处理管线。

## 权限与限制

- 只处理页面选择器授权的 1 个本地文件；不读取路径、不上传、不修改源文件。
- 输入栅格：JPEG/PNG/GIF/WebP/AVIF/BMP，≤64 MiB、单边 ≤4096 px、≤4,000,000 像素、≤16,000,000 通道操作。超限返回 `LEVELS-1004`。
- 全透明像素 `alpha=0` 输出 `(0,0,0,0)` 并清除隐藏 RGB；`alpha>0` 字节保持不变。

## 配置

`configure(partial)` / `process({ config })` 接受部分对象：

| 字段 | 范围 | 默认 | 说明 |
| --- | --- | --- | --- |
| `inputMin` | 整数 0–255 | 0 | 输入黑点；必须 `inputMin < inputMax` |
| `inputMax` | 整数 0–255 | 255 | 输入白点 |
| `gamma` | 有限数 0.1–10 | 1 | 曲线指数，`ratio ** (1 / gamma)` |
| `outputMin` | 整数 0–255 | 0 | 输出黑点；必须 `outputMin ≤ outputMax` |
| `outputMax` | 整数 0–255 | 255 | 输出白点；可等于 `outputMin`（全部压成常量） |

API `configure` 对非法字段/区间保留原配置并在 `warnings` 返回原因；处理阶段收到非法区间或极值抛 `LEVELS-1001`。

## 映射语义

- 每通道 8 位：`clamped=clamp(v,inputMin,inputMax)`，`ratio=(clamped−inputMin)/(inputMax−inputMin)`，`normalized=ratio^(1/gamma)`，`out=clamp(round(outputMin+normalized×(outputMax−outputMin)),0,255)`。
- 小于等于输入黑点映射到 `outputMin`，大于等于输入白点映射到 `outputMax`。
- 同一 256 项 LUT 独立作用于 R/G/B；Alpha 原样保留。
- 直方图为真实输入全量统计（不采样）：非透明像素的 R/G/B 与 `round(Rec.709)` 亮度 256 桶；仅展示，不自动均衡或自动裁切。
- 导出净化 PNG `<base>-levels.png`；`getJob` 结果元数据包含 `levelsReport`（配置、修改像素数、透明像素、隐藏 RGB 清除数、操作数、语义字符串）。

## 方法与稳定选择器

方法：`capabilities`、`getConfig`、`configure`、`listFiles`、`process`、`getJob`、`cancel`、`getLastError`、`schema`。

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="levels-file-input"]` |
| 输入黑/白点、gamma、输出黑/白点 | `levels-input-min` / `levels-input-max` / `levels-gamma` / `levels-output-min` / `levels-output-max` |
| 真实输入直方图 | `levels-histogram`（及 `levels-histogram-r` / `-g` / `-b` / `-luma`；空态 `levels-histogram-empty`） |
| 开始 / 取消 | `levels-process` / `levels-cancel` |
| 结果 / 摘要 / 下载 / 预览 | `levels-result` / `levels-summary` / `levels-download` / `levels-preview` |
| 错误 / 自动接口面板 | `levels-error` / `levels-automation-open` |

## 错误码

`LEVELS-1001` 入参/区间/极值/像素非法、`LEVELS-1002` 解码或 PNG 失败、`LEVELS-1004` 限制、`LEVELS-1006` 未选文件、`LEVELS-429` 忙碌、`LEVELS-9001` 取消或未分类错误。

## 上游参考

`image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d` 的 `level()` 仅作公式语义参考；独立实现，无运行时依赖，不自动取图像极值，明确使用 `Math.round`。

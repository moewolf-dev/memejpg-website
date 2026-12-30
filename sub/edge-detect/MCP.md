# MCP / 浏览器自动化接口：Canny 边缘检测

> 接口版本：`1.0`　命名空间：`window.memejpgEdgeDetect.v1`
> 页面：https://memejpg.com/tools/edge-detect
> API `tool`：`edge-detect`　错误前缀：`EDGE`

不提供独立 MCP 服务器；浏览器 MCP 客户端或 Playwright 可直接调用当前标签页 API，与 UI 共享状态和真实处理管线。

## 权限与限制

- 只处理页面选择器授权的 1 个本地文件；不读取路径、不上传、不修改源文件。
- 输入栅格：JPEG/PNG/GIF/WebP/AVIF/BMP，≤64 MiB、单边 ≤4096 px、≤4,000,000 像素、≤128,000,000 运算量（`pixels × 32`）。超限返回 `EDGE-1004`。
- 透明像素（`alpha=0`）按灰度 0 处理，不读取隐藏 RGB；输出不透明 0/255 PNG。

## 配置

`configure(partial)` / `process({ config })` 接受部分对象：

| 字段 | 范围 | 默认 | 说明 |
| --- | --- | --- | --- |
| `lowThreshold` | 整数 0–255 | 30 | 弱边缘阈值，必须 `≤ highThreshold` |
| `highThreshold` | 整数 0–255 | 90 | 强边缘阈值 |

API `configure` 对非法阈值保留原值并返回 `warnings`；处理阶段非法值或 `lowThreshold > highThreshold` 抛 `EDGE-1001`。

## 算法语义

- 灰度：`alpha=0 → 0`；否则 `round(0.2126R + 0.7152G + 0.0722B)`。
- 平滑：可分离二项式核 `[1,6,15,20,15,6,1]/64`（半径 3），水平后垂直，边缘钳制。
- 梯度：仅内部 3×3 Sobel，幅度 `sqrt(gx²+gy²)/(4×64×64)`（8 位梯度单位）；最外 1 像素边界恒为 0。
- 非极大值抑制：4 方向量化；仅当 `mag > 0` 且 `≥` 两个邻点保留，平局保留。
- 双阈值与滞后：`mag ≥ high` 为强，`mag ≥ low` 为弱；8 邻域从强点出发连接弱像素；仅保留强点及连通弱像素。
- 宽或高 `< 3` 的图片输出全黑不透明图。
- 输出净化 PNG `<base>-edges.png`（边缘 255、非边缘 0、alpha 255）；`getJob` 结果元数据包含 `edge` 报告对象（配置、边缘像素数、总像素、运算数、语义字符串）。
- 分块让出事件循环并在让出前后检查取消（`EDGE-9001`）。

## 方法与稳定选择器

方法：`capabilities`、`getConfig`、`configure`、`listFiles`、`process`、`getJob`、`cancel`、`getLastError`、`schema`。

| 元素 | 选择器 |
| --- | --- |
| 单文件输入 | `[data-testid="edge-file-input"]` |
| 低阈值 / 高阈值 | `edge-low-threshold` / `edge-high-threshold` |
| 开始 / 取消 | `edge-process` / `edge-cancel` |
| 结果 / 摘要 / 预览 / 下载 | `edge-result` / `edge-summary` / `edge-preview` / `edge-download` |
| 错误 / 自动接口面板 | `edge-error` / `edge-automation-open` |

## 错误码

`EDGE-1001` 入参/尺寸/像素非法、`EDGE-1002` 解码或 PNG 失败、`EDGE-1004` 限制、`EDGE-1006` 未选文件、`EDGE-429` 忙碌、`EDGE-9001` 取消或未分类错误。

## 上游参考

`image-js/image-js` **MIT** `v1.7.1` / `21d5baabc4f967f947948329a00983f16cf8a05d` 的实际 Canny API 为 `cannyEdgeDetector(image, { lowThreshold = 0.04, highThreshold = 0.1, gaussianBlurOptions = { sigma: 1 }, hysteresis = true })`（仅 GREY，返回 Mask）；清单条目的 `blur` 字段不准确，实际为 `gaussianBlurOptions`/`hysteresis`。本实现独立，无 image-js 运行时依赖。

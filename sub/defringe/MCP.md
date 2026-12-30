# MCP / 浏览器自动化接口：透明边缘去色溢

> 接口版本：`1.0`　命名空间：`window.memejpgDefringe.v1`
> 页面：https://memejpg.com/tools/defringe
> API `tool`：`defringe`　错误前缀：`DEFRINGE`

不提供独立 MCP 服务器；浏览器 MCP 客户端或 Playwright 可直接调用当前标签页 API，与 UI 共享状态和真实处理管线。

## 权限与限制

- 只处理页面选择器授权的 1 个本地文件；不读取路径、不上传、不修改源文件。
- 输入栅格：JPEG/PNG/GIF/WebP/AVIF/BMP，≤64 MiB、单边 ≤4096 px、≤4,000,000 像素；半径 1–8 px 时窗口邻居操作总数 ≤64,000,000，超限返回 `DEFRINGE-1004`。
- 输出几何与 Alpha 通道字节不变；`alpha=0` 像素输出 `(0,0,0,0)` 清除隐藏 RGB。

## 配置

| 字段 | 范围 | 默认 | 说明 |
| --- | --- | --- | --- |
| `radius` | 整数 1–8 | 1 | 方形切比雪夫（Chebyshev）邻域半径（窗口 `2r+1`，越界裁剪，不循环） |

`configure(partial)` 对非法半径保留原值并返回 `warnings`；处理阶段非法半径抛 `DEFRINGE-1001`。

## 处理语义

- **可信邻居**仅指 `alpha = 255` 的像素；半透明与全透明像素不提供颜色。
- 对每个半透明像素（`0 < alpha < 255`），在裁剪后的方形窗口内统计 `alpha = 255` 邻居；中心不可能是不透明，故不计入。
- 有至少一个可信邻居：`outR=round(meanR)`、`outG=round(meanG)`、`outB=round(meanB)`，Alpha 原样保留；未预乘 RGB 平均。
- 无可信邻居：**不臆造颜色**，保留原 RGB 与 Alpha，计入 `unresolvedPixels`。
- `alpha = 255` 不透明像素逐字节复制；`alpha = 0` 输出 `(0,0,0,0)` 并清除隐藏 RGB。
- 页面提供原图与结果并排前后对比（窄屏上下排列）；导出净化 PNG `<base>-defringed.png`；`getJob` 结果元数据含 `defringe`（透明/不透明/半透明、resolved/unresolved/modified、operations、语义）。

## 方法与稳定选择器

方法：`capabilities`、`getConfig`、`configure`、`listFiles`、`process`、`getJob`、`cancel`、`getLastError`、`schema`。

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="defringe-file-input"]` |
| 半径输入 | `defringe-radius` |
| 开始 / 取消 | `defringe-process` / `defringe-cancel` |
| 原图 / 结果对比 | `defringe-source-preview` / `defringe-preview`（卡片 `defringe-source-card` / `defringe-result-card`） |
| 结果 / 摘要 / 下载 | `defringe-result` / `defringe-summary` / `defringe-download` |
| 错误 / 自动接口面板 | `defringe-error` / `defringe-automation-open` |

## 错误码

`DEFRINGE-1001` 入参/尺寸/像素非法、`DEFRINGE-1002` 解码或 PNG 失败、`DEFRINGE-1004` 限制、`DEFRINGE-1006` 未选文件、`DEFRINGE-429` 忙碌、`DEFRINGE-9001` 取消或未分类错误。

## 上游参考

`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`）的 `dilate/erode/GaussianBlur` 仅作边界去色溢的高层思路参考；本实现独立、无 OpenCV/WASM/运行时依赖，采用可信不透明邻居均值，无可信邻居不编造颜色。

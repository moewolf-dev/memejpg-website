# MCP / 浏览器自动化接口：结构相似度 SSIM

> 接口版本：`1.0`　命名空间：`window.memejpgSsim.v1`
> 页面：https://memejpg.com/tools/ssim
> API `tool`：`ssim`　错误前缀：`SSIM`

不提供独立 MCP 服务器；浏览器 MCP 客户端或 Playwright 可直接调用当前标签页 API，与 UI 共享状态和真实处理管线。

## 权限与限制

- 只处理页面选择器授权的 **2 个**本地文件，顺序必须为 **图像 A → 图像 B**；不读取路径、不上传、不修改源文件。
- 输入栅格：JPEG/PNG/GIF/WebP/AVIF/BMP，单文件 ≤64 MiB；必须等尺寸；单边 ≤4096 px、≤1,000,000 像素、≤200,000,000 运算量（`pixels × (windowSize×12 + 8)`）。
- 尺寸不符抛 `SSIM-1005`；文件数不是恰好 2 个抛 `SSIM-1006`；超限抛 `SSIM-1004`。
- `alpha=0` 不读取隐藏 RGB，使用不透明背景色。

## 配置

| 字段 | 范围 | 默认 | 说明 |
| --- | --- | --- | --- |
| `windowSize` | 奇数整数 3–15 | 7 | 均匀方形窗口边长 |
| `background` | `#rrggbb` | `#ffffff` | 透明通道合成背景 |

API `configure` 对非法字段保留原值并返回 `warnings`；处理阶段非法值抛 `SSIM-1001`。

## SSIM 语义

- 透明合成：`comp=round((C×alpha+bg×(255−alpha))/255)`；`alpha=0` 直接取背景，`alpha=255` 取原色。
- 亮度：`round(0.2126R + 0.7152G + 0.0722B)`。
- 窗口：`windowSize×windowSize` 均匀窗口覆盖每个像素；边界为 reflect-101 镜像（含小于窗口的小图，长度 1 的轴恒取自身）；输出图与输入同尺寸。
- 局部 SSIM：`N=w²` 上计算均值 `ux,uy`、方差 `varX,varY`（浮点误差下限 0）、协方差 `cov`；`C1=6.5025`、`C2=58.5225`（`L=255, K1=0.01, K2=0.03`），`ssim = clamp(((2uxuy+C1)(2cov+C2))/((ux²+uy²+C1)(varX+varY+C2)), −1, 1)`。
- `mssim` 为全图 SSIM 映射的算术平均；`min`/`max` 为映射极值。
- 可视化 PNG：`gray=clamp(round((ssim+1)×127.5),0,255)`，不透明 alpha 255，文件名 `<baseA>-ssim.png`。
- 验证 JSON：`tool`、`version`、`imageA`/`imageB`、`config`、`luma`、`alphaRule`、`boundary`、`window`、`constants`、`mapGray`、`mssim`、`min`、`max`、`ssimMap {width,height,data}`（行优先完整浮点映射）、`notice`。
- SSIM 是指定设置下的局部结构统计量，不是像素差异图，也不保证视觉质量。
- 分块让出事件循环并在让出前后检查取消（`SSIM-9001`）。

## 方法与稳定选择器

方法：`capabilities`、`getConfig`、`configure`、`listFiles`、`process`、`getJob`、`cancel`、`getLastError`、`schema`。

| 元素 | 选择器 |
| --- | --- |
| 双文件输入（A→B） | `[data-testid="ssim-file-input"]` |
| 窗口大小 / 合成背景 | `ssim-window-size` / `ssim-background` |
| 开始 / 取消 | `ssim-process` / `ssim-cancel` |
| 结果 / 摘要 / 预览 | `ssim-result` / `ssim-summary` / `ssim-preview` |
| 下载可视化 PNG / 验证 JSON | `ssim-download` / `ssim-download-json` |
| 错误 / 自动接口面板 | `ssim-error` / `ssim-automation-open` |

## 错误码

`SSIM-1001` 入参/尺寸/像素非法、`SSIM-1002` 解码或 PNG 失败、`SSIM-1004` 限制/运算量超限、`SSIM-1005` 两张图尺寸不一致、`SSIM-1006` 未选满 2 个文件、`SSIM-429` 忙碌、`SSIM-9001` 取消或未分类错误。

## 上游参考

`obartra/ssim` **MIT** `v5.0.1` / `cd8c8b5c1f6f8ea81d2d214aab217609eb62f0ba`（`ssim.js@5.0.1`）。实际 v5 API：`ssim(image1, image2, { ssim: 'gaussian' | 'weber', windowSize, map: true, downsample: false | 'wang' | 'original' | 'fast', rgb2grayVersion: 'original' | 'integer' | 'matlab', k1, k2, bitDepth, maxSize })` 返回 `{ mssim, ssim_map?: { width, height, data }, performance }`，仅 `map: true` 返回 `ssim_map`；v5.0.1 已移除旧 `fast`/`original`/`bezkrovny` 算法选项，清单中的 `"ssim: 'weber' | 'fast'"` 与 `ssimMap` 属性名不准确。本实现独立，无 ssim.js/WASM/运行时依赖。

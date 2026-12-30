# MCP / 浏览器自动化接口：透明图投影

> 接口版本：`1.0`　命名空间：`window.memejpgAlphaShadow.v1`
> 页面：https://memejpg.com/tools/alpha-shadow
> API `tool`：`alpha-shadow`　错误前缀：`SHADOW`

不提供独立 MCP 服务器；浏览器 MCP 客户端或 Playwright 可直接调用当前标签页 API，与 UI 共享状态和真实处理管线。

## 权限与限制

- 只处理页面选择器授权的 1 个本地文件；不读取路径、不上传、不修改源文件。
- 输入栅格：JPEG/PNG/GIF/WebP/AVIF/BMP，≤64 MiB；源图单边 ≤4096 px、≤4,000,000 像素。
- 输出画布单边 ≤4096 px、≤4,000,000 像素，运算量 `sourcePixels + canvasPixels×(4×(2r+1)+8) ≤ 200,000,000`；超限返回 `SHADOW-1004`。
- 完全透明像素不读取隐藏 RGB，输出 `alpha=0` 像素清零为 `(0,0,0,0)`。

## 配置

| 字段 | 范围 | 默认 | 说明 |
| --- | --- | --- | --- |
| `color` | `#rrggbb` | `#000000` | 阴影颜色 |
| `opacity` | 有限数 0–100 | 40 | 阴影不透明度百分比 |
| `offsetX` | 整数 −1024..1024 | 8 | 水平偏移（px，正向右） |
| `offsetY` | 整数 −1024..1024 | 8 | 垂直偏移（px，正向下） |
| `blurRadius` | 整数 0–10 | 4 | 模糊半径（px） |

API `configure` 对非法字段保留原值并返回 `warnings`；处理阶段非法值抛 `SHADOW-1001`。

## 合成语义

- 仅从真实 alpha 生成投影；`alpha=0` 跳过且不读取隐藏 RGB；原始 alpha 未预乘。
- 画布按半径 `r` 与正负偏移扩展：`left=min(0,offsetX−r)`、`top=min(0,offsetY−r)`、`right=max(w−1,w−1+offsetX+r)`、`bottom=max(h−1,h−1+offsetY+r)`，保证模糊与负偏移不被裁切。
- 模糊：可分离 Pascal/二项式核 `C(2r,k)`（长度 `2r+1`，分母 `2^(2r)`），画布外为 0；`r=0` 为硬边偏移。
- `shadowAlpha=round(blurred×opacity/100)` 钳制 0..255，阴影 RGB 为配置颜色。
- 原图在上 source-over：`den=sa×255+ba×(255−sa)`，`outA=round(den/255)`，`outC=round((Cs×sa×255+Cb×ba×(255−sa))/den)`；`den=0` 输出 `(0,0,0,0)`。
- 输出净化 PNG `<base>-shadow.png`；`getJob` 结果元数据包含 `shadowReport` 报告对象（输出/源尺寸、padding、配置、核半径/长度、源可见像素数、阴影像素数、运算数、语义字符串）。
- 逐行/分块让出事件循环并在让出前后检查取消（`SHADOW-9001`）。

## 方法与稳定选择器

方法：`capabilities`、`getConfig`、`configure`、`listFiles`、`process`、`getJob`、`cancel`、`getLastError`、`schema`。

| 元素 | 选择器 |
| --- | --- |
| 单文件输入 | `[data-testid="shadow-file-input"]` |
| 颜色 / 不透明度 / 模糊半径 | `shadow-color` / `shadow-opacity` / `shadow-blur` |
| X / Y 偏移 | `shadow-offset-x` / `shadow-offset-y` |
| 开始 / 取消 | `shadow-process` / `shadow-cancel` |
| 结果 / 摘要 / 预览 / 下载 | `shadow-result` / `shadow-summary` / `shadow-preview` / `shadow-download` |
| 错误 / 自动接口面板 | `shadow-error` / `shadow-automation-open` |

## 错误码

`SHADOW-1001` 入参/尺寸/像素非法、`SHADOW-1002` 解码或 PNG 失败、`SHADOW-1004` 文件/源/输出/运算量限制、`SHADOW-1006` 未选文件、`SHADOW-429` 忙碌、`SHADOW-9001` 取消或未分类错误。

## 上游参考

`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`）。实际 OpenCV API 为 `GaussianBlur(src,dst,ksize,sigmaX[,sigmaY[,borderType]])` 与 `addWeighted(src1,alpha,src2,beta,gamma,dst)`/逐像素合成；清单中的 `cv.GaussianBlur(alpha,shadow,offset)` 是伪代码。本实现独立，无 OpenCV/WASM/运行时依赖。

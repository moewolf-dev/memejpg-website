# MCP / 浏览器自动化接口：图片极坐标变换

> 接口版本：`1.0`　命名空间：`window.memejpgWarpPolar.v1`
> 页面：https://memejpg.com/tools/warp-polar
> API `tool`：`warp-polar`　错误前缀：`POLAR`

不提供独立 MCP 服务器；浏览器 MCP 客户端或 Playwright 可直接调用当前标签页 API，与 UI 共享状态和真实处理管线。

## 权限边界

- API 不能读取本地路径、其他标签页或未授权文件；只处理页面选择器选择的 1 个文件。
- 文件通过 `page.setInputFiles('[data-testid="polar-file-input"]', [...])` 注入。
- 下载由浏览器下载事件或点击下载按钮完成；不修改原文件、不上传、不执行脚本。

## 配置

`configure(partial)` / `process({ config })` 接受部分对象：

| 字段 | 范围 | 默认 | 说明 |
| --- | --- | --- | --- |
| `centerX` | 有限数 0–100 | 50 | 中心 X 百分比（映射到 `(width−1)×p/100`） |
| `centerY` | 有限数 0–100 | 50 | 中心 Y 百分比（映射到 `(height−1)×p/100`） |
| `outWidth` | 整数 1–2048 | 256 | 输出宽度（半径轴，左→右） |
| `outHeight` | 整数 1–2048 | 128 | 输出高度（角度轴，上→下） |

非法字段保留原值并返回 `warnings`；输出总像素/操作数不得超过 `1,000,000`（超出时处理返回 `POLAR-1004`）。

## 映射语义

- 源像素中心为整数 `(x,y)`；中心 `cx=centerX/100×(W−1)`, `cy=centerY/100×(H−1)`。
- `maxRadius=(min(W,H)−1)/2` 源像素。
- 输出 `(x,y)` 对应 `r=x/(outWidth−1)×maxRadius`、`θ=y/outHeight×2π`，采样 `(cx+r cosθ, cy+r sinθ)`（最近邻）。
- `θ=0` 在 **+X（右）**，向 **+Y（屏幕下）顺时针**增长（y 变为 0 右、1/4 下、1/2 左、3/4 上）。
- 越界和采样到 `alpha=0` 时输出透明 `(0,0,0,0)` 并清除隐藏 RGB；可见 RGB/Alpha 原样保留。

## 方法与稳定选择器

方法：`capabilities`、`getConfig`、`configure`、`listFiles`、`process`、`getJob`、`cancel`、`getLastError`、`schema`。

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="polar-file-input"]` |
| 中心 X/Y / 输出宽高 | `polar-center-x` / `polar-center-y` / `polar-width` / `polar-height` |
| 开始 / 取消 | `polar-process` / `polar-cancel` |
| 结果 / 摘要 / 下载 / 预览 | `polar-result` / `polar-summary` / `polar-download` / `polar-preview` |
| 错误 / 自动接口面板 | `polar-error` / `polar-automation-open` |

## 错误码

`POLAR-1001` 入参非法、`POLAR-1002` 解码/PNG 编码失败、`POLAR-1004` 输入/输出限制、`POLAR-1006` 未选文件、`POLAR-429` 忙碌、`POLAR-9001` 取消或未分类错误。

## 上游参考

`TechStark/opencv-js` Apache-2.0 `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`）的 `cv.warpPolar` 仅作算法语义参考；本实现独立、无 OpenCV/WASM/运行时依赖。

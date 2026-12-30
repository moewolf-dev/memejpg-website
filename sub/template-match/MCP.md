# MCP / 浏览器自动化接口：图片模板匹配

> 接口版本：`1.0`　命名空间：`window.memejpgTemplateMatch.v1`
> 页面：https://memejpg.com/tools/template-match
> API `tool`：`template-match`　错误前缀：`MATCH`

不提供独立 MCP 服务器；浏览器 MCP 客户端或 Playwright 可直接调用当前标签页 API，与 UI 共享状态和真实处理管线。

## 权限与限制

- 只处理页面选择器授权的 **2 个**本地文件，顺序必须为：**搜索大图（image）→ 模板小图（template）**；不读取路径、不上传、不修改源文件。
- 单文件 ≤64 MiB；大图单边 ≤4096 px、≤4,000,000 像素；模板单边 ≤4096 px、≤1,000,000 像素；模板宽高必须不超过大图（否则 `MATCH-1009`）。
- 总计算量在扫描前检查：`windowsTotal = (W−w+1)×(H−h+1) ≤ 1,000,000`，且 `W×H + w×h + windowsTotal×w×h ≤ 100,000,000`，超限提前返回 `MATCH-1004`。
- 按实际迭代量分块让出事件循环：模板预处理每 65,536 个尝试像素、NCC 扫描每 1,000,000 次尝试配对（透明跳过也计数）让出一次；单大窗口、同高宽图与退化窗口仍会让出，且每次让出前后检查取消（`MATCH-9001`）；不阻塞页面。

## 配置

| 字段 | 范围 | 默认 | 说明 |
| --- | --- | --- | --- |
| `threshold` | 有限数 0–1 | 0.8 | 命中阈值；`best.score ≥ threshold` 才绘制标记框并令 `matched=true` |

API `configure` 非法阈值保留原值并返回 `warnings`；处理阶段非法阈值抛 `MATCH-1001`。

## 匹配语义

- 同尺度灰度归一化互相关（NCC）：`luma=round(0.2126R+0.7152G+0.0722B)`；不缩放、不旋转、不处理透视。
- 透明规则：模板 `alpha=0` 像素不参与；窗口中大图 `alpha=0` 的像素也不参与有效配对；其余配对等权（未预乘 RGB），不按 alpha 数值加权。输出 `alpha=0` 像素隐藏 RGB 清零。
- 窗口左上角 `(x,y)` 为整数坐标（原点左上，x 向右，y 向下）；`box={x,y,width:模板宽,height:模板高}`。
- 有效配对 `n<2`、模板或图像有效亮度方差为 0 的窗口为退化窗口，不参与排名；模板有效像素 <2 → `empty-template`；模板有效亮度全相等 → `constant-template`；全部窗口退化 → `no-valid-window`，`best=null`、`box=null`。
- 扫描顺序从上到下、从左到右；仅严格更高分替换最佳，完全同分保留最先出现窗口。
- `best` 始终返回最高有效窗口（即使低于阈值）；`matched` 仅在最高分 ≥ `threshold` 时为真，此时 `box` 非空并在标记 PNG 的框内绘制 2px 不透明红色 `#ff0000` 边框（框内部像素不变）；低于阈值 `box=null` 且 PNG 不画框。
- 输出：标记 PNG `<imageBase>-template-match.png` 与稳定 JSON `<imageBase>-template-match.json`；`getJob` 结果元数据含 `match` 报告对象。

## JSON 字段

`tool`、`version`、`method`、`image {name,width,height}`、`template {name,width,height}`、`config {threshold}`、`luma`、`alphaRule`、`zeroVarianceRule`、`tieBreakRule`、`limits`、`windowsTotal`、`evaluatedWindows`、`validWindows`、`degenerateWindows`、`matched`、`reason`、`best`、`box`、`marker`、`notice`。

## 方法与稳定选择器

方法：`capabilities`、`getConfig`、`configure`、`listFiles`、`process`、`getJob`、`cancel`、`getLastError`、`schema`。

| 元素 | 选择器 |
| --- | --- |
| 双文件输入（大图→模板） | `[data-testid="match-file-input"]` |
| 阈值输入 | `match-threshold` |
| 开始 / 取消 | `match-process` / `match-cancel` |
| 结果 / 摘要 / 预览 | `match-result` / `match-summary` / `match-preview` |
| 下载标记 PNG / JSON | `match-download` / `match-download-json` |
| 错误 / 自动接口面板 | `match-error` / `match-automation-open` |

## 错误码

`MATCH-1001` 入参/尺寸/像素非法、`MATCH-1002` 解码或 PNG 失败、`MATCH-1004` 限制/计算量超限、`MATCH-1006` 未选满 2 个文件、`MATCH-1009` 模板超出大图范围、`MATCH-429` 忙碌、`MATCH-9001` 取消或未分类错误。

## 上游参考

`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab`（`@techstark/opencv-js@5.0.0-release.1`）的 `matchTemplate(..., TM_CCOEFF_NORMED) + minMaxLoc` 仅作算法语义参考；本实现独立，无 OpenCV/WASM/运行时依赖，并明确透明、阈值、零方差、同分与计算量边界，不声称 AI 识别或目标检测。

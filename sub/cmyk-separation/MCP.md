# MCP / 浏览器自动化接口：CMYK 分色预览

> 接口版本：`1.0`　命名空间：`window.memejpgCmykSeparation.v1`
> 页面：https://memejpg.com/tools/cmyk-separation
> API `tool`：`cmyk-separation`　错误前缀：`CMYK`

不提供独立 MCP 服务器；浏览器 MCP 客户端或 Playwright 可直接调用当前标签页 API，与 UI 共享状态和真实处理管线。

## 配置与限制

配置为空对象 `{}`；`configure(partial)` 仅接受对象（非对象返回 `CMYK-1001`，数组/字符串返回 warnings）。输入 1 个栅格文件：JPEG/PNG/GIF/WebP/AVIF/BMP，≤64 MiB、单边 ≤4096 px、≤4,000,000 像素、≤16,000,000 像素通道操作。

## 转换语义

- `r,g,b` 归一化 0–1；`k=min(1−r,1−g,1−b)`。
- `k=1`（纯黑）时 `c=m=y=0`，无除零；否则 `c=(1−r−k)/(1−k)`，`m`、`y` 同理。
- **数学墨量 = round(比例×255)**：`0`=无墨，`255`=满墨；该墨量值与 PNG 像素值明确分开。
- **PNG 显示灰度 = 255 − 数学墨量**：`0`=黑/满墨，`255`=白/无墨；四张输出均为真实灰度 RGBA PNG（R=G=B=255−墨量），不是 RGB 分通道。白图四张全白；黑图 K 黑、C/M/Y 白；纯红 C 白、M/Y 黑、K 白。
- 透明 `alpha=0` 为明确例外：四通道输出全部清零为 `(0,0,0,0)` 并清除隐藏 RGB；半透明保留原 alpha，墨量由未预乘 RGB 计算。
- 简单 sRGB 数学预览，不包含 ICC/GCR/黑版生成/总墨量限制，不声称精确印刷分色。
- API `getJob` 的结果元数据 `cmyk` 含 `inkScale`（数学墨量 0–255）与 `pngScale`（PNG 灰度 = 255 − 墨量，alpha=0 清零）字段，明确区分两者。

## 方法与稳定选择器

方法：`capabilities`、`getConfig`、`configure`、`listFiles`、`process`、`getJob`、`cancel`、`getLastError`、`schema`。

| 元素 | 选择器 |
| --- | --- |
| 文件输入 | `[data-testid="cmyk-file-input"]` |
| 开始 / 取消 | `cmyk-process` / `cmyk-cancel` |
| 结果 / 摘要 / 通道列表 | `cmyk-result` / `cmyk-summary` / `cmyk-channels` |
| 单独下载 C/M/Y/K | `cmyk-download-c` / `-m` / `-y` / `-k` |
| 下载 ZIP | `cmyk-download-zip` |
| 预览 / 错误 / 自动接口面板 | `cmyk-preview` / `cmyk-error` / `cmyk-automation-open` |

## 错误码

`CMYK-1001` 入参非法、`CMYK-1002` 解码/PNG/ZIP 失败、`CMYK-1004` 限制、`CMYK-1006` 未选文件、`CMYK-429` 忙碌、`CMYK-9001` 取消或未分类错误。

## 上游参考

`Qix-/color-convert` MIT `3.1.3` / `5c106a633b5cd2de554d9c287ad31f9eeca7a271` 的 `rgb.cmyk` 仅作语义参考；独立实现，无运行时依赖。

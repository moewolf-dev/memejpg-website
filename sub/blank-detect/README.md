# 批量纯色/空白图片检测（`/tools/blank-detect`）

在本地批量检测纯色、近纯色或全透明空白图片，导出 JSON 检测报告，不修改或删除源文件。

## 用户能做什么

- 添加最多 20 张栅格图（JPEG / PNG / WebP / GIF / AVIF / BMP；每张 ≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 设置容差 0–64（默认 8，整数，可重现）
- 透明语义：`alpha = 0` 像素完全透明，不参与颜色均匀性统计但仍计入 `transparentPixels`；`alpha > 0` 像素为可见像素（含半透明），参与 RGB 统计
- 判定规则：若没有可见像素，则 `blank: true`、`kind: "transparent"`、`dominantColor: "#000000"`、`maxDeviation: 0`；否则计算可见像素的 RGB 均值（四舍五入为 `meanRgb`/`dominantColor`），取每个可见像素相对均值的最大通道绝对偏差 `maxDeviation`；`maxDeviation <= tolerance` 为空白（`kind: "uniform"`），否则有内容（`kind: "content"`）
- 输出 `blank-report.json`：包含 `tolerance`、`alphaSemantics`、`summary`、每文件 `blank/kind/dominantColor/meanRgb/maxDeviation/透明与可见像素统计` 及失败文件列表；不修改源文件
- 全部 8 种界面语言、版本化页面 API / MCP

## 重要限制

- 仅导出报告，不生成、不删除、不重命名任何源图片。
- 不是裁边（trim）或尺寸报告（image-size-report）：不裁剪、不输出宽高清单 CSV；判断依据是可见像素颜色偏差。
- 限额：最多 20 文件；每文件 ≤ 64 MB / 8192 px / 16,777,216 像素；超出返回 `BLANK-1004`。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 上游参考

清单固定版本：`image-js/image-js` `image-js@1.7.1`（MIT；npm `gitHead` `21d5baabc4f967f947948329a00983f16cf8a05d`；GitHub tag `v1.7.1` 为 lightweight tag，直接指向 commit `21d5baabc4f967f947948329a00983f16cf8a05d`，2026-12-27 按固定 catalog 复核；`LICENSE` 为 MIT，无 `NOTICE`）。本工具未复制上游代码、未引入运行时依赖；`core/blank-detect.ts` 为独立均值/偏差统计实现。

## 自动化

页面 API 命名空间：`window.memejpgBlankDetect.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/blank-detect
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b12.spec.ts --project=chromium
```

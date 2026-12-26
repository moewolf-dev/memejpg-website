# 直方图与曝光检查（`/tools/histogram-view`）

在本地查看图片的 RGB 与亮度直方图并检查高光/暗部裁切；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；单张 ≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 显示原图预览，处理后在页面内绘制 4 条 SVG 直方图：红、绿、蓝与 Rec.709 亮度（256 个档位）
- 精确统计：平均亮度（两位小数）、高光裁切比例（任一通道最大值 ≥ 250）、暗部裁切比例（任一通道最大值 ≤ 5）；超过 5% 时给出过曝/欠曝提示
- 完全透明像素（alpha = 0）被跳过；超过 1,000,000 像素时按固定步长采样并标记 `sampled: true`
- 下载完整统计与四条 256 档直方图的 JSON 报告 `*-histogram.json`；全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **只读分析**：不修改图片、不导出调整后的图片，也不做自动曝光校正。
- 亮度采用 Rec.709 加权（0.2126 R + 0.7152 G + 0.0722 B，四舍五入到整数档位）。
- 裁切阈值固定为高光 ≥ 250、暗部 ≤ 5（以最大通道判断）；统计基于解码后的 8-bit RGBA 像素，不读取 EXIF/ICC。
- 透明像素不参与统计；全透明图片的 `includedPixels` 为 0、平均亮度为 0。
- 大图采样上限 1,000,000 像素；采样步长 = ceil(总像素 / 1,000,000)。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片，确认预览。
2. 点击“开始处理”，查看四条直方图、平均亮度与高光/暗部裁切比例。
3. 点击“下载”导出 `*-histogram.json`。

## 上游参考

清单固定版本：`image-js/image-js` `image-js@1.7.1`（MIT；npm `gitHead` `21d5baabc4f967f947948329a00983f16cf8a05d`；`git ls-remote` 的 `refs/tags/v1.7.1` 指向同一 commit `21d5baabc4f967f947948329a00983f16cf8a05d`，2026-12-26 复核）。本工具未复制上游代码、未引入运行时依赖；`computeHistogram()` 为独立纯函数实现（Rec.709 亮度、裁切统计与确定性采样见 `core/histogram.spec.ts`）。

## 自动化

页面 API 命名空间：`window.memejpgHistogramView.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/histogram-view
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b5.spec.ts --project=chromium
```

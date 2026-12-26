# 黑白阈值化（`/tools/threshold`）

在本地把图片转换为真正的二值黑白像素（RGB 仅 0 或 255），支持手动阈值与可解释的 Otsu 阈值；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 选择 `Manual`（阈值 0–255）或 `Otsu`（按 Rec.709 亮度直方图最大化类间方差自动求阈值）
- 输出真实二值像素：亮度 `<= 阈值` 为黑 `(0,0,0)`，否则为白 `(255,255,255)`；不是灰度滤镜
- 明确透明处理：保留源 alpha；完全透明像素（alpha=0）保持透明且不参与 Otsu 统计；半透明像素保留 alpha
- 页面显示实际使用的阈值（Otsu 模式显示计算出的阈值）；下载净化 PNG `*-threshold.png`（剥离 EXIF/ICC/文本元数据）
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 独立于 Color Tone 预设与直方图查看：不提供灰度/色调滤镜，也不只统计直方图；输出是二值黑白 PNG。
- Otsu 仅基于非全透明像素的 Rec.709 亮度直方图；全透明图片回退阈值 128。
- 限额：文件 ≤ 64 MB；单边 ≤ 8192 px；总像素 ≤ 16,777,216；超出返回 `THRESH-1004`。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 选择手动阈值或 Otsu，必要时调整阈值。
3. 点击“开始处理”，预览并下载二值 PNG。

## 上游参考

清单固定版本：`image-js/image-js` `image-js@1.7.1`（MIT；npm `gitHead` `21d5baabc4f967f947948329a00983f16cf8a05d`；GitHub tag `v1.7.1` 为 lightweight tag，直接指向 commit `21d5baabc4f967f947948329a00983f16cf8a05d`，2026-12-26 复核；固定 revision `LICENSE` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/threshold.ts` 为独立 Otsu/二值化实现。

## 自动化

页面 API 命名空间：`window.memejpgThreshold.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/threshold
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b9.spec.ts --project=chromium
```

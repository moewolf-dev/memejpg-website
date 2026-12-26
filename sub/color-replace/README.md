# 指定颜色替换（`/tools/color-replace`）

按可调 sRGB 距离阈值替换图片中的指定颜色并保留透明度；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG、PNG、WebP、GIF、AVIF、BMP；拒绝 SVG）；单张 ≤ 64 MB
- 选择目标颜色、替换颜色（HEX，默认 `#ff0000` → `#00ff00`）与容差 0–100（默认 10）
- 逐像素按 **sRGB 欧氏距离** 判断：阈值 = 容差/100 × √3 × 255（最大约 441.67）
- 预览并下载重新编码的 `*-replaced.png`（仅保留像素块，剥离 EXIF/eXIf/文本/时间/色彩/物理附加块）
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **透明度语义**：保留每个像素原有的 alpha；匹配的半透明像素只替换 RGB 并保留 alpha；**alpha 为 0 的完全透明像素会被跳过**。
- 容差 0 仅替换精确匹配；容差 100 替换所有非完全透明像素（距离阈值覆盖 RGB 立方体对角线）。容差越界自动裁剪并返回 warnings。
- 输出固定为 PNG；单张输入 ≤ 64 MB、单边 ≤ 8192 px、总像素 ≤ 16,777,216。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 选择目标颜色、替换颜色与容差。
3. 点击“开始处理”，检查预览与替换像素计数，下载 PNG。

## 上游参考

清单固定版本：`TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1`（npm `gitHead` `d6c1aa6ee58eba06a43514abe440aa3e736434ab`，GitHub tag `v5.0.0-release.1` commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab` 与清单一致），Apache-2.0；其上游 `opencv/opencv` tag `5.1.0`（annotated tag 对象 `dd8d9c3833e6fbda076660cfbf2ae45611723481`，peeled commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`），Apache-2.0。本工具参考 `inRange`/按掩码复制思路但未复制上游代码、未引入 OpenCV.js/WASM 运行时依赖；替换逻辑为本地独立 TypeScript 实现。

## 自动化

页面 API 命名空间：`window.memejpgColorReplace.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享队列、i18n 与下载工具位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/color-replace
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b4.spec.ts --project=chromium
```

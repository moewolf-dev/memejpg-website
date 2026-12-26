# 手动色键透明化（`/tools/chroma-key`）

在本地按取样颜色、容差与边缘处理把手动选定的颜色变为透明，导出真正保留 alpha 的 PNG；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；单张 ≤ 64 MB）
- 在源图预览上**点击取色**，或使用颜色选择器/十六进制值设置键色
- 调整容差 0–100%（sRGB 欧氏距离阈值，最大距离 √3×255）
- 三种边缘处理：
  - **硬边 `hard`**：距离 ≤ 容差的像素 alpha 设为 0（RGB 同时清零），其余像素保持原样
  - **柔边 `soft`**：在容差内透明，容差到 `容差 + 边缘柔化` 之间按距离线性渐变 alpha（保留源 alpha 乘法），外侧保持原样
  - **去色溢 `despill`**：与柔边相同的 alpha 渐变，并去除半透明边缘像素中沿键色方向投影的色溢（黑/白键色按向量归一化处理）
- 输出真正 RGBA 透明 PNG `*-transparent.png`（扁平、剥离 EXIF/ICC/文本等元数据），预览区使用棋盘格显示透明效果
- 摘要显示抠除像素数与柔边像素数；全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **手动色键**，不做 AI 自动抠图、不识别主体；也不是 RGB 换色工具（`/tools/color-replace` 保持 alpha 只换颜色，本工具改变 alpha）。
- 对复杂背景/发丝/阴影效果有限；复杂场景需要手动调整容差与边缘参数或改用其他方式。
- 容差 100% 会把所有非透明像素都视为键色而完全透明；`despill` 对纯黑键色（向量长度为 0）跳过去色溢。
- 限额：文件 ≤ 64 MB；单边 ≤ 8192 px；总像素 ≤ 16,777,216；超出返回 `CHROMA-1004`。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 点击预览图取色，或手动调整键色、容差、边缘模式与柔化程度。
3. 点击“开始处理”，预览透明结果并下载 `*-transparent.png`。

## 上游参考

清单固定版本：`TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1`（Apache-2.0；commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；npm `gitHead` 与 GitHub tag `v5.0.0-release.1` 一致）；其声明上游 `opencv/opencv` `5.1.0` 为 annotated tag `dd8d9c3833e6fbda076660cfbf2ae45611723481`，peeled commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`（2026-12-26 复核；两个固定 revision 仓库根目录均有 Apache-2.0 `LICENSE`，无 `NOTICE` 文件）。清单上游入口使用 HSV `inRange`；本工具未复制上游代码、未引入 OpenCV.js/WASM，采用独立的 sRGB 欧氏距离与柔边/去色溢实现（复用 `core/replace.ts` 的容差与距离函数）。

## 自动化

页面 API 命名空间：`window.memejpgChromaKey.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/chroma-key
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b6.spec.ts --project=chromium
```

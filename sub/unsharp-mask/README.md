# USM 锐化（`/tools/unsharp-mask`）

在本地按可调高斯半径、强度与阈值执行独立可解释的锐化遮罩（Unsharp Mask），并导出净化 PNG；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；单张 ≤ 32 MB）
- 调整三个参数：
  - **半径** `radius`：1–12 px，表示高斯模糊 σ（核宽 ±3σ，边界按最近像素延伸）
  - **强度** `amount`：0–300%，公式 `RGB += amount × (原图 − 高斯模糊)`
  - **阈值** `threshold`：0–255，仅当像素三通道最大差值的绝对值 ≥ 阈值时应用锐化，否则保持原样
- 透明感知：高斯模糊使用 alpha 加权归一化卷积，避免透明邻居颜色渗入；完全透明像素跳过；输出保留原 alpha
- 结果摘要显示实际改变的像素数，可预览并下载净化 PNG `*-sharpened.png`（剥离 EXIF/ICC/文本等元数据）
- 处理过程中可取消（在行批次边界检查，取消后不记录失败）；全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 输出固定为 PNG，不做降噪、去模糊反卷积或 AI 超分；只做 USM 锐化。
- 限额：文件 ≤ 32 MB；单边 ≤ 4096 px；像素 ≤ 2,000,000；计算量估算 `宽 × 高 × (2×⌈3×半径⌉+1) × 2` 必须 ≤ 80,000,000，否则返回 `USM-1004`。
- 锐化可能使高对比边缘出现光晕；请自行控制强度与半径，默认值较保守。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 调整半径、强度与阈值。
3. 点击“开始处理”，预览并下载 `*-sharpened.png`。

## 上游参考

清单固定版本：`TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1`（Apache-2.0；commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；npm `gitHead` 与 GitHub tag `v5.0.0-release.1` 一致）；其声明上游 `opencv/opencv` `5.1.0` 为 annotated tag `dd8d9c3833e6fbda076660cfbf2ae45611723481`，peeled commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`（2026-12-26 复核；两个固定 revision 仓库根目录均有 Apache-2.0 `LICENSE`，无 `NOTICE` 文件）。本工具未复制上游代码、未引入 OpenCV.js/WASM 运行时依赖；`core/unsharp.ts` 为独立纯函数实现（可单测、无 DOM 依赖）。

## 自动化

页面 API 命名空间：`window.memejpgUnsharpMask.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/unsharp-mask
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b6.spec.ts --project=chromium
```

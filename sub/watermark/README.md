# 批量加水印（`/tools/watermark`）

在本地为一批照片添加文字或自备图片水印，可调不透明度、旋转、位置、大小与平铺；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 一次添加最多 20 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；单张 ≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216），支持去重与逐张移除
- **文字水印**：自定义文字（≤ 200 字符，首尾空白裁剪）、字号 8–200 px、文字颜色、不透明度 0–100%、旋转 -180°–180°
- **图片水印**：上传自备透明 PNG/JPEG/WebP 等栅格图（≤ 16 MB），按原图宽度的 5%–200% 等比缩放，同样支持不透明度、旋转、位置与平铺
- 位置：左上 / 右上 / 左下 / 右下 / 居中（4% 最小 8 px 边距）；开启“平铺”后按居中网格重复覆盖整张图片
- 预览与下载单张扁平 PNG（`*-watermarked.png`）或整批 ZIP（`memejpg-watermark-YYYYMMDD.zip`）；输出为不透明/保留原透明度的扁平 PNG，剥离源元数据、动画帧与额外图层
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **输出固定为 PNG**；不导出 JPEG/WebP，也不做水印移除或加密。
- 文字通过浏览器 Canvas 与系统字体渲染，不同操作系统/浏览器的字体度量可能产生像素级差异；不打包自定义字体。
- 限额：单张输入 ≤ 64 MB / 单边 8192 px / 16,777,216 像素；批量 ≤ 20 张；水印文字 ≤ 200 字符；水印图片 ≤ 16 MB；ZIP ≤ 300 MB。
- 缺少水印文字（裁剪后为空）或图片水印未选择 logo 时返回 `WATERMARK-1008`。
- 空白文字/非对象配置会被归一化并返回 `warnings`；数值越界会被钳制而非静默接受。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张或多张图片，选择文字或图片水印。
2. 输入水印文字（或上传自己的水印图片），调整字号/缩放、颜色、不透明度、旋转、位置与平铺。
3. 点击“开始处理”，预览并下载单张水印 PNG 或整批 ZIP。

## 上游参考

清单固定版本：`TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1`（Apache-2.0；commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`）；其声明的上游 `opencv/opencv` `5.1.0` 为 annotated tag `dd8d9c3833e6fbda076660cfbf2ae45611723481`，peeled commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`（与 B4 清单记录一致）。本工具未复制上游代码、未引入 OpenCV.js/WASM 运行时依赖；旋转/缩放/合成/平铺为独立 Canvas 2D 轻量实现（`core/watermark.ts` 纯逻辑 + `browser/watermark-process.ts` 渲染）。

## 自动化

页面 API 命名空间：`window.memejpgWatermark.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享队列、PNG 元数据剥离与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/watermark
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b5.spec.ts --project=chromium
```

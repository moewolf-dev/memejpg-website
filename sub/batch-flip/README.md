# 批量翻转/镜像（`/tools/batch-flip`）

在本地批量把图片水平翻转、垂直翻转或双向翻转，逐像素复制 RGBA 并保留 alpha；支持逐图 PNG 与 ZIP；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加最多 20 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；每张 ≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 选择 Horizontal、Vertical 或两者同时（双向 = 180° 旋转）；至少选择一个方向
- 逐像素镜像：`dx = horizontal ? width-1-x : x`，`dy = vertical ? height-1-y : y`；RGBA 四通道（含 alpha）原样复制
- 输出净化 PNG `*-flip.png`（剥离 EXIF/ICC/文本元数据）；逐图下载与 ZIP `memejpg-batch-flip-YYYYMMDD.zip`
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 水平/垂直方向是同一工具的两个选项，不分别计为多个工具；不提供旋转任意角度、裁剪或缩放。
- 输出固定为 PNG（保留 alpha）；不导出 JPEG/WebP。
- 限额：最多 20 文件；每文件 ≤ 64 MB；单边 ≤ 8192 px；总像素 ≤ 16,777,216；超出返回 `FLIP-1004`。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张或多张图片。
2. 选择水平/垂直方向。
3. 点击“开始处理”，逐图下载或下载 ZIP。

## 上游参考

清单固定版本：`image-js/image-js` `image-js@1.7.1`（MIT；npm `gitHead` `21d5baabc4f967f947948329a00983f16cf8a05d`；GitHub tag `v1.7.1` 为 lightweight tag，直接指向 commit `21d5baabc4f967f947948329a00983f16cf8a05d`，2026-12-26 复核；固定 revision `LICENSE` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/flip.ts` 为独立像素镜像实现。

## 自动化

页面 API 命名空间：`window.memejpgBatchFlip.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、ZIP、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/batch-flip
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b10.spec.ts --project=chromium
```

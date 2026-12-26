# 长图等宽分片（`/tools/long-image-slice`）

按目标高度把长截图连续切成保宽的 PNG/JPEG 分片，支持逐片下载或 ZIP；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；文件 ≤ 64 MB）
- 设置分片高度 64–4096 px（默认 1024）与输出格式 PNG / JPEG
- 输出保宽连续分片：第 i 片覆盖行 `[i×H, min((i+1)×H, 总高))`，不丢行、不重行；尾片高度为剩余行数（整除时尾片高度等于 H）
- 页面显示分片数、原宽高与尾片高度；可下载第一片预览、逐片下载或 ZIP `*-slices.zip`；PNG 输出剥离 EXIF/ICC/文本元数据
- 处理过程中在每片边界检查取消并让出事件循环；全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 只做按高度连续分片，**不是九宫格参数变体**：不做居中方形裁切或 3×3 切分（九宫格仍为 `/tools/nine-grid-slice`）。
- 限额：文件 ≤ 64 MB；输入单边 ≤ 16384 px、总像素 ≤ 24,000,000；分片数 ≤ 50；每片单边 ≤ 8192 px 且 `宽 × 最大分片高度 ≤ 16,777,216`；超出返回 `LONGSLICE-1004`。
- 输出固定原始宽度，不缩放；JPEG 输出不保留透明度（Canvas 自动白底）。
- ZIP 沿用共享 store-only ZIP 写入器（≤ 300 MB）。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张长图。
2. 设置目标分片高度与输出格式。
3. 点击“开始处理”，逐片下载或点击“下载 ZIP”。

## 上游参考

清单固定版本：`image-js/image-js` `image-js@1.7.1`（MIT；npm `gitHead` `21d5baabc4f967f947948329a00983f16cf8a05d`；`git ls-remote` 的 `refs/tags/v1.7.1` 指向同一 commit，2026-12-26 复核；固定 revision `LICENSE` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；复用本地 `cropRgba`、Canvas 编码与 `zip-store` 独立实现。

## 自动化

页面 API 命名空间：`window.memejpgLongImageSlice.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、ZIP 与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/long-image-slice
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b7.spec.ts --project=chromium
```

# 像素画最近邻放大（`/tools/pixel-nearest`）

按明确整数倍对像素画执行最近邻放大，每个源像素原样复制为整数倍像素块并保留 alpha；导出净化 PNG。直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；≤ 64 MB）
- 选择整数放大倍数 2–16（默认 4）；每个源像素复制为 `factor × factor` 的精确块，不做插值/平滑重采样
- 逐像素保留 alpha（透明仍透明、半透明不变）；输出净化 PNG `*-x{factor}.png`（剥离 EXIF/ICC/文本元数据）
- 页面显示原尺寸 → 输出尺寸与倍数；预览并下载；全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **仅整数倍最近邻放大**，不是通用尺寸工具的参数变体（Resize 子域使用平滑缩放）；不提供非整数倍/缩小/平滑重采样。
- 输出固定为 PNG；不导出 JPEG/WebP。
- 限额：文件 ≤ 64 MB；输入单边 ≤ 8192 px、总像素 ≤ 16,777,216；输出单边 ≤ 8192 px 且总像素 ≤ 16,777,216；超出返回 `PIXEL-1004`。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张像素画图片。
2. 选择整数放大倍数。
3. 点击“开始处理”，预览并下载 `*-x{factor}.png`。

## 上游参考

清单固定版本：`jimp-dev/jimp` `jimp@2.3.0`（MIT；npm `gitHead` `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；GitHub tag `v2.3.0` annotated tag 对象 `968e08c79e50b9dfa7c023954ae95321d44a5c43`，peeled commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`，2026-12-26 复核；固定 revision `LICENSE` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/pixel-nearest.ts` 为独立整数块复制实现。

## 自动化

页面 API 命名空间：`window.memejpgPixelNearest.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/pixel-nearest
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b8.spec.ts --project=chromium
```

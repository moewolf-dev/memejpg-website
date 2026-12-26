# 透明图合成纯色背景（`/tools/flatten-background`）

在本地把透明 PNG/WebP 等栅格图合成到用户选择的纯色背景，导出真正不透明的 PNG 或 JPEG；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 选择纯色背景（默认 `#ffffff`）与输出格式 PNG / JPEG
- 逐像素 source-over 合成：`out = round((src × alpha + bg × (255 − alpha)) / 255)`，输出 alpha 恒为 255（真正不透明）
- 页面显示合成像素数、全透明像素数与结果尺寸；预览并下载 `*-flattened.png` / `*-flattened.jpg`；PNG 输出剥离 EXIF/ICC/文本元数据
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 独立于头像/证件照固定模板，也独立于色键透明化（`/tools/chroma-key` 是反向移除背景色为 alpha）；本工具只把已有 alpha 合成到纯色。
- 输出 PNG 的 alpha 全为 255；JPEG 为有损编码（质量 0.92），不保留透明。
- 限额：文件 ≤ 64 MB；单边 ≤ 8192 px；总像素 ≤ 16,777,216；超出返回 `FLATTEN-1004`。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张透明图片。
2. 选择背景颜色与 PNG/JPEG 输出格式。
3. 点击“开始处理”，预览并下载不透明结果。

## 上游参考

清单固定版本：`jimp-dev/jimp` `jimp@2.3.0`（MIT；npm `gitHead` `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；GitHub tag `v2.3.0` annotated tag 对象 `968e08c79e50b9dfa7c023954ae95321d44a5c43`，peeled commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`，2026-12-26 复核；固定 revision `LICENSE` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/flatten.ts` 为独立像素合成实现。

## 自动化

页面 API 命名空间：`window.memejpgFlattenBackground.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/flatten-background
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b8.spec.ts --project=chromium
```

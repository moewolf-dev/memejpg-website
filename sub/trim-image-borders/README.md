# 自动裁边工具（`/tools/trim-image-borders`）

批量裁切透明边或纯色边框，本地导出 PNG 或 JPEG。直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 批量添加最多 20 张浏览器可解码的栅格图片（JPEG、PNG、WebP、GIF、AVIF、BMP；拒绝 SVG）；单张 ≤ 64 MB
- 「透明边」：以 alpha 阈值（容差 0–255）找到像素包围盒
- 「纯色边框」：取左上角像素为边框色，按每通道容差找到内容包围盒
- 输出 PNG（保留透明）或 JPEG（透明区域铺白、质量 0.92），或自动保持原格式（JPEG→JPEG，其余→PNG）
- 预览、查看裁切后尺寸、下载单张或 ZIP
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 容差是 0–255 的整数；透明模式下阈值越高，越淡的 alpha 会被忽略。
- 全透明或纯色图片会报告 `TRIM-1002`，不输出空文件；没有可裁边框同样报错。
- 单边 > 8192 px 或总像素 > 16,777,216 的源图报 `TRIM-1004`。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加图片，选择“透明边”或“纯色边框”。
2. 调整容差与输出格式，点击“开始处理”。
3. 预览并查看裁切后的尺寸，下载单张或 ZIP。

## 自动化

页面 API 命名空间：`window.memejpgBorderTrimmer.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享裁切逻辑、浏览器管线、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/trim-image-borders
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit.spec.ts --project=chromium
```

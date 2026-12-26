# 两图差异热图（`/tools/image-diff`）

逐像素比较两张图片，并下载彩色差异 PNG。直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 选择图片 A（修改前）与图片 B（修改后）；支持 JPEG、PNG、WebP、GIF、AVIF、BMP（拒绝 SVG）
- 可调像素阈值、差异高亮颜色，以及尺寸不一致时“报错停止”或“补到较大画布”
- 显示不同像素数、总像素数与占比；相同图片显示无差异
- 预览并下载差异 PNG（变化像素用高亮色，未变化像素为图片 A 的淡化版本）
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 每张源图 ≤ 64 MB、单边 ≤ 8192 px、总像素 ≤ 16,777,216。
- 差异判定：任一 RGBA 通道差值超过 `round(threshold × 255)` 即视为不同。
- 本批实现是紧凑的顺序 RGBA 对比，不包含抗锯齿判定或忽略蒙版选项；差异结果以设备屏幕像素为准，不替代感知质量评估。
- 补边模式下缺失区域按透明像素处理。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 选择图片 A 和图片 B（尺寸不同时按需开启补边）。
2. 调整阈值与差异颜色，点击“开始处理”。
3. 查看差异统计与预览，下载差异 PNG。

## 自动化

页面 API 命名空间：`window.memejpgImageDiff.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享差异逻辑、浏览器管线与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/image-diff
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit.spec.ts --project=chromium
```

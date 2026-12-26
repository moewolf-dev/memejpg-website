# 图片选区遮挡（`/tools/region-mosaic`）

在浏览器本地对图片的指定选区做不透明遮挡并重新导出 PNG；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG、PNG、WebP、GIF、AVIF、BMP；拒绝 SVG）；单张 ≤ 64 MB
- 在预览图上拖动添加最多 20 个矩形选区，可清空重选
- 遮挡模式：
  - **实色遮挡（默认，`solid`）**：用不透明纯色（默认 `#000000`，可选颜色）覆盖选区，可靠脱敏
  - **马赛克（`pixelate`）** 与 **模糊（`blur`）**：适用于装饰或降清晰度，**不等于安全脱敏**
- 导出为重新编码的扁平 PNG：只保留 IHDR/PLTE/tRNS/IDAT/IEND 像素块，显式剥离 EXIF（含 WebKit 自动附加的 eXIf）、XMP/tEXt/iTXt/zTXt、tIME、iCCP 等附加块，不携带原图文件、可恢复图层、缩略图、GPS/注释等元数据
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **只有不透明实色遮挡才可靠。** 页面会明确提示：马赛克/模糊可能被还原或推断，不能用于隐藏敏感信息；需要安全脱敏时请使用实色遮挡。
- 输出只修改选区像素；选区外像素保持原样。选区会被严格裁剪到图像边界内。
- 单张输入 ≤ 64 MB、单边 ≤ 8192 px、总像素 ≤ 16,777,216；输出固定为 PNG。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 在图片上拖动框选要遮挡的区域（可多次框选）。
3. 保持默认“实色遮挡”或选择颜色；仅在明确了解风险时使用马赛克/模糊。
4. 点击“开始处理”，下载 `*-redacted.png`。

## 上游参考

清单固定版本：`jimp-dev/jimp` `jimp@2.3.0`（npm 包版本 `2.3.0`，npm `gitHead` `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；GitHub tag `v2.3.0` 为 annotated tag，tag 对象 `968e08c79e50b9dfa7c023954ae95321d44a5c43`，peeled commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc` 与清单/npm 一致），MIT。本工具未复制上游代码，也未引入运行时依赖；遮挡、马赛克与选区裁剪均为本地独立实现。

## 自动化

页面 API 命名空间：`window.memejpgRegionMosaic.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享队列、i18n 与下载工具位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/region-mosaic
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b3.spec.ts --project=chromium
```

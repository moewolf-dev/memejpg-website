# 添加边框/留白（`/tools/add-border`）

在本地为一张栅格图片的四边添加自定义宽度与颜色的留白，支持不透明纯色或透明留白；原图像素与尺寸关系保持不变（不缩放），直接挂在官网内。

## 用户能做什么

- 添加 1 张栅格图（JPEG / PNG / WebP / GIF / AVIF / BMP；≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 自定义上/右/下/左宽度（整数 0–4096，至少一边 > 0）
- 选择不透明边框颜色（HEX，默认 `#ffffff`）或透明边框（输出 alpha=0）
- 输出尺寸 = `原宽 + left + right` × `原高 + top + bottom`；原图像素 RGBA 按行原样复制，不缩放、不重采样
- 下载净化 PNG `*-border.png`（剥离 EXIF/ICC/文本元数据）
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 不是头像/证件照模板，也不是给透明图铺底（透明图合成请用 flatten-background）；本工具只在四周加留白。
- 输出须满足单边 ≤ 8192 px 且总像素 ≤ 16,777,216；超出返回 `BORDER-1004`。
- 至少一边宽度必须 > 0，否则返回 `BORDER-1001`。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 输入上/右/下/左宽度，选择边框颜色或勾选透明。
3. 点击“开始处理”，预览并下载 PNG。

## 上游参考

清单固定版本：`jimp-dev/jimp` `jimp@2.3.0`（MIT；GitHub tag `v2.3.0` 为 annotated tag，对象 `968e08c79e50b9dfa7c023954ae95321d44a5c43`，peeled commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`，2026-12-27 复核；固定 revision `LICENSE` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/border.ts` 为独立留白实现。

## 自动化

页面 API 命名空间：`window.memejpgAddBorder.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/add-border
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b11.spec.ts --project=chromium
```

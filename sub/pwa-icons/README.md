# PWA 多尺寸图标包与 manifest（`/tools/pwa-icons`）

在本地把一张图标源图导出为 8 种标准 PNG 尺寸（72/96/128/144/152/192/384/512）和 `manifest.json`，可选生成 maskable 安全区版本，打包为 ZIP；不是 ICO 转换器。

## 用户能做什么

- 添加 1 张栅格图（JPEG / PNG / WebP / GIF / AVIF / BMP；≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 居中裁为正方形并高质量缩放到 8 种尺寸，输出 `icons/icon-{size}x{size}.png`（purpose `any`）
- 可勾选 maskable：额外输出 `icons/icon-maskable-{size}x{size}.png`（purpose `maskable`），使用不透明背景色 `background`（默认 `#ffffff`），源图内容缩入中央 80% 安全区（四边各内缩 10%，`inset = round(size×10%)`）
- 透明语义：`any` 图标保留源 alpha；`maskable` 图标全部像素不透明，透明区域合成到所选背景色
- `manifest.json` 含 `name`/`short_name`（取源文件名）、`start_url: "/"`、`display: "standalone"`、`background_color`/`theme_color`、8 或 16 条 `icons`（路径、`sizes`、`type: "image/png"`、`purpose`）；ZIP 根目录含 `manifest.json` 与 `icons/`，无 `.ico`
- 全部 8 种界面语言、版本化页面 API / MCP

## 重要限制

- 不是 ICO 生成器，不输出 `.ico`，不生成 Apple touch icon 的专用命名或启动图。
- 安全区域仅通过 10% 内缩实现，不自动裁切源图；非正方形源图居中裁切。
- 限额：文件 ≤ 64 MB；单边 ≤ 8192 px；总像素 ≤ 16,777,216；超出返回 `PWA-1004`。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 上游参考

清单固定版本：`jimp-dev/jimp` `jimp@2.3.0`（MIT；GitHub tag `v2.3.0` 为 annotated tag，对象 `968e08c79e50b9dfa7c023954ae95321d44a5c43`，peeled commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`，2026-12-27 复核；`LICENSE` 为 MIT，无 `NOTICE`）。本工具未复制上游代码、未引入运行时依赖；`core/pwa-icons.ts` 为独立尺寸/清单规划实现。

## 自动化

页面 API 命名空间：`window.memejpgPwaIcons.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、ZIP、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/pwa-icons
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b12.spec.ts --project=chromium
```

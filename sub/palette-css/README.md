# 主色提取与 CSS 调色板（`/tools/palette-css`）

从图片中提取主色并生成可直接粘贴的 CSS 调色板变量；全程在浏览器本地完成，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG、PNG、WebP、GIF、AVIF、BMP；拒绝 SVG）；单张 ≤ 64 MB
- 选择提取 2–10 种主色（默认 5 种）
- 实时预览每个主色的色块、HEX 值与 `oklch(...)` 值
- 查看并下载标准 CSS 自定义属性文件：`--color-1: #rrggbb;` 与 `--color-1-oklch: oklch(...);`
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 主色提取使用 5-bit RGB 直方图 + 加权 median cut；跳过透明像素（alpha < 125）与近白像素（R/G/B > 250）；若整图只有透明或近白则回退到不跳过白色的统计。结果按色簇像素数排序。
- OKLCH 使用标准 sRGB → 线性 RGB → Oklab → OKLCH 转换公式，输出仅作 CSS 色彩参考。
- 单张输入 ≤ 64 MB、单边 ≤ 8192 px、总像素 ≤ 16,777,216；无 alpha 像素时返回 `PALETTE-1002`。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 调整主色数量（2–10）。
3. 点击“开始处理”，查看色块与 CSS 变量。
4. 点击“下载 CSS”，得到 `*-palette.css`。

## 上游参考

清单固定版本：`lokesh/color-thief` `colorthief@3.5.0`（npm `gitHead` `ff26aa9651280612ca21f495a4b11da597f2e7d6`；GitHub tag `v3.5.0` 为 annotated tag，tag 对象 `72709371f44ac0987b86df113f61eb423f03c5b3`，peeled commit `ff26aa9651280612ca21f495a4b11da597f2e7d6` 与清单/npm 一致），MIT；`color-js/color.js` `colorjs.io@0.7.1`（npm `gitHead` `1251997f0dda2f95c41724e4981c071f1defb180`，与 GitHub tag 一致），MIT。本工具未复制上游代码，也未引入运行时依赖；直方图/median cut 主色提取与 OKLCH 转换为独立 TypeScript 实现。

## 自动化

页面 API 命名空间：`window.memejpgPaletteCss.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享队列、i18n 与下载工具位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/palette-css
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b3.spec.ts --project=chromium
```

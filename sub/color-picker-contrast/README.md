# 取色器与无障碍对比度（`/tools/color-picker-contrast`）

在本地从图片取样两种颜色（文字色与背景色），按 WCAG 2.x sRGB 相对亮度计算对比度，并清楚标明普通文字/大字适用阈值；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 点击图片取样：先选 `Text colour` 或 `Background`，再点击图片像素；取样结果实时更新
- 透明处理明确：取样像素 alpha < 255 时，先合成到用户选择的 `Backdrop` 底色（默认 `#ffffff`）再显示 HEX 与计算对比度；界面显示 `a=alpha` 提示
- 按正确 sRGB 相对亮度计算对比度：`L = 0.2126 R + 0.7152 G + 0.0722 B`（sRGB 线性化），`(Lmax+0.05)/(Lmin+0.05)`
- 清楚标明阈值：普通文字 AA ≥ 4.5:1、AAA ≥ 7:1；大字 AA ≥ 3:1、AAA ≥ 4.5:1（大字 = 18pt 常规或 14pt 粗体）
- 允许复制文字色 HEX、背景色 HEX 与对比度比值；全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 独立于调色板提取（`/tools/palette-css`）：不提取主色/生成 CSS 调色板，只对用户点击的两个像素做对比度检查。
- 对比度按 WCAG 2.x sRGB 公式计算；不计算 APCA，也不检查非文字 UI 组件对比度。
- 透明像素必须先合成到明确底色；底色改变会重新合成并更新结果。
- 限额：文件 ≤ 64 MB；单边 ≤ 8192 px；总像素 ≤ 16,777,216；超出返回 `CONTRAST-1004`。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 选择文字色/背景色，点击图片取样；需要时设置透明合成底色。
3. 查看对比度与普通/大字阈值结果，复制 HEX 或比值。

## 上游参考

清单固定版本：`color-js/color.js` `colorjs.io@0.7.1`（MIT；npm `gitHead` `1251997f0dda2f95c41724e4981c071f1defb180`；GitHub tag `v0.7.1` 为 lightweight tag，直接指向 commit `1251997f0dda2f95c41724e4981c071f1defb180`，2026-12-26 复核；固定 revision `LICENSE` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/contrast.ts` 为独立 sRGB 相对亮度与 WCAG 对比度实现。

## 自动化

页面 API 命名空间：`window.memejpgColorPickerContrast.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/color-picker-contrast
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b9.spec.ts --project=chromium
```

# 双色调渐变映射（`/tools/duotone`）

在本地按像素亮度把图片映射到自选阴影色与高光色之间的连续渐变，输出真实像素并保留源 alpha；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图（JPEG / PNG / WebP / GIF / AVIF / BMP；≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 自选阴影色（默认 `#1b1b3a`）与高光色（默认 `#ffd166`，HEX）
- 亮度 = Rec.709 `round(0.2126 R + 0.7152 G + 0.0722 B)`；按 256 项 LUT 在 sRGB→Oklab 空间对两端颜色线性插值，再转回 sRGB；0 与 255 端点精确等于所选色
- 源 alpha 逐像素原样复制（0/半透明/255 均保留）
- 下载净化 PNG `*-duotone.png`（剥离 EXIF/ICC/文本元数据）
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 不是预设色调滤镜，也不是二值化阈值；输出为连续双色渐变映射后的真实 RGBA 像素。
- 仅使用 Rec.709 亮度映射到单一二维渐变；不提供分离色调曲线或多色渐变。
- 限额：文件 ≤ 64 MB；单边 ≤ 8192 px；总像素 ≤ 16,777,216；超出返回 `DUOTONE-1004`。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 选择阴影色与高光色。
3. 点击“开始处理”，预览并下载双色调 PNG。

## 上游参考

清单固定版本：`color-js/color.js` `colorjs.io@0.7.1`（MIT；GitHub tag `v0.7.1` 为 lightweight tag，直接指向 commit `1251997f0dda2f95c41724e4981c071f1defb180`，2026-12-27 复核；固定 revision `LICENSE` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/duotone.ts` 为独立 Oklab 插值实现。

## 自动化

页面 API 命名空间：`window.memejpgDuotone.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/duotone
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b11.spec.ts --project=chromium
```

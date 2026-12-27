# 参考色卡白平衡/色彩校正（`/tools/color-correct`）

在本地用用户采样的中性参考色校正图片偏色：参考色按其 Rec.709 亮度映射为中性灰，逐通道整数偏移应用到全图，源 alpha 原样保留。

## 用户能做什么

- 添加 1 张栅格图（JPEG / PNG / WebP / GIF / AVIF / BMP；≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 点击原图预览采样参考色，或直接输入 HEX 中性参考色（默认 `#808080`）
- 校正算法：`target = round(0.2126R + 0.7152G + 0.0722B)`，`offset = target - referenceChannel`，输出 `clamp(channel + offset)`；参考色中性（R=G=B）时恒等不变；纯黑/纯白/纯红等极端参考色无需除法且不会崩溃
- 源 alpha 逐像素原样保留；输出净化 PNG `*-corrected.png`
- 全部 8 种界面语言、版本化页面 API / MCP

## 重要限制

- 不是 Color Tone 的色温/色调滑杆，也不是自动 AI 白平衡；必须由用户提供中性参考色（点击或 HEX）。
- 校正为加性偏移，极端偏色可能导致通道截断到 0/255。
- 限额：文件 ≤ 64 MB；单边 ≤ 8192 px；总像素 ≤ 16,777,216；超出返回 `CORRECT-1004`。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 上游参考

清单固定版本：`image-js/image-js` `image-js@1.7.1`（MIT；npm `gitHead` `21d5baabc4f967f947948329a00983f16cf8a05d`；GitHub tag `v1.7.1` 为 lightweight tag，直接指向 commit `21d5baabc4f967f947948329a00983f16cf8a05d`，2026-12-27 按固定 catalog 复核；`LICENSE` 为 MIT，无 `NOTICE`）。本工具未复制上游代码、未引入运行时依赖；`core/color-correct.ts` 为独立参考色偏移实现。

## 自动化

页面 API 命名空间：`window.memejpgColorCorrect.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/color-correct
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b12.spec.ts --project=chromium
```

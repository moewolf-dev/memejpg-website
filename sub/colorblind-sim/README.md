# 色觉模拟器（`/tools/colorblind-sim`）

在浏览器本地模拟色觉差异，导出 PNG 预览；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 批量添加最多 20 张栅格图片（JPEG、PNG、WebP、GIF、AVIF、BMP；拒绝 SVG）；单张 ≤ 64 MB
- 模拟类型：红色盲（Protanopia）、绿色盲（Deuteranopia）、蓝色盲（Tritanopia）、全色盲（Achromatopsia）
- 可选“轻度（异常三色视觉）”混合，得到接近异常三色视觉的预览
- 预览并下载 PNG，或批量下载 ZIP
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **仅用于无障碍设计检查，不构成医疗诊断。**
- 使用 Brettel–Viénot–Mollon 混淆线算法；逐像素处理，超大图可能耗时较长。
- 单张输入 ≤ 64 MB、单边 ≤ 8192 px、总像素 ≤ 16,777,216；输出固定为 PNG。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张或多张图片。
2. 选择模拟类型，按需勾选“轻度”。
3. 点击“开始处理”，预览并下载 PNG 或 ZIP。

## 上游参考

清单固定版本：`cantoo-scribe/color-blindness` tag `v1.0.5`，commit `986d221f0226ac8de5fb9bcdce0e9af529877188`，MIT。本工具以紧凑本地实现复现该版本算法与输出（含 v1.0.5 中 deuteranopia 走 `custom` 混淆轴的实际输出，已在单测中用同一组颜色核对），不引入运行时依赖。

## 自动化

页面 API 命名空间：`window.memejpgColorblindSim.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享队列、i18n 与下载工具位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/colorblind-sim
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b2.spec.ts --project=chromium
```

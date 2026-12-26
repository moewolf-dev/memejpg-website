# 九宫格切图（`/tools/nine-grid-slice`）

把一张图片切成 3×3 九宫格，本地打包 ZIP 下载；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 选择一张图片（JPEG、PNG、WebP、GIF、AVIF、BMP；拒绝 SVG）；单张 ≤ 64 MB
- 适配方式：`居中裁成正方形`（cover）或 `完整保留并补白边`（contain）
- 输出格式：PNG 或 JPEG（JPEG 质量 0.92）
- 生成 9 张按 `r1c1`…`r3c3` 命名的切片，下载整包 ZIP 或单独下载某一片
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 每次处理一张图片；`cover` 从中心裁出最长正方形，`contain` 以最长边为正方形边并把原图居中放在白底上，不放大原图。
- 边长不能被 3 整除时按像素边界切分，相邻瓦片可能相差 1 px；覆盖全部像素。
- 单张输入 ≤ 64 MB、单边 ≤ 8192 px、总像素 ≤ 16,777,216；ZIP 总计 ≤ 300 MB（超出返回 `SLICE-1004`）。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 选择一张图片。
2. 选择居中裁方或补白边，以及 PNG / JPEG 输出格式。
3. 点击“开始处理”，预览结果并下载 ZIP 或单张切片。

## 上游参考

清单固定版本：`image-js/image-js` tag `v1.7.1`，commit `21d5baabc4f967f947948329a00983f16cf8a05d`，MIT（`crop`）；`fflate` 为仓库已有的 ZIP 实现。本工具使用现有 Canvas/RGBA 裁切与 `fflate` 打包，不引入 image-js 运行时依赖。

## 自动化

页面 API 命名空间：`window.memejpgNineGridSlicer.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享队列、i18n 与下载工具位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/nine-grid-slice
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b2.spec.ts --project=chromium
```

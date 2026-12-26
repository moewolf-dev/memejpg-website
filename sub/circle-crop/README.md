# 圆形/圆角裁切（`/tools/circle-crop`）

在本地把图片裁成正方形并应用真正透明的圆形或圆角遮罩，导出净化 PNG；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 选择 `Circle`（固定 50% 半径）或 `Rounded`（半径 0–50%）
- 用 `X` / `Y` 位置滑杆（0–100%，表示可用平移范围的百分比）明确裁切定位；输出边长恒为 `min(宽, 高)`
- 逐像素应用透明遮罩：形状外 alpha=0，形状内保留源 alpha；输出真正透明 PNG `*-circle.png` / `*-rounded.png`
- PNG 输出剥离 EXIF/ICC/文本元数据；页面显示结果尺寸、形状、实际像素偏移与半径
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 独立于头像/证件照固定模板：不生成平台头像预设，也不把方形头像自动裁圆；只做用户指定的圆形/圆角方形裁切。
- 遮罩为二值透明（形状内保留源 alpha，形状外 alpha=0）；不提供抗锯齿/羽化、非正方形输出或背景填充。
- 限额：文件 ≤ 64 MB；输入单边 ≤ 8192 px、总像素 ≤ 16,777,216；输出边长 = min(宽, 高)；超出返回 `CROP-1004`。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 选择圆形或圆角，设置半径与 X/Y 位置。
3. 点击“开始处理”，预览并下载透明 PNG。

## 上游参考

清单固定版本：`jimp-dev/jimp` `jimp@2.3.0`（MIT；npm `gitHead` `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`；GitHub tag `v2.3.0` annotated tag 对象 `968e08c79e50b9dfa7c023954ae95321d44a5c43`，peeled commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc`，2026-12-26 复核；固定 revision `LICENSE` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/circle-crop.ts` 为独立遮罩实现。

## 自动化

页面 API 命名空间：`window.memejpgCircleCrop.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/circle-crop
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b9.spec.ts --project=chromium
```

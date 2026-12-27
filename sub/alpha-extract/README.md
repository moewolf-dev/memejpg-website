# 提取 Alpha 蒙版（`/tools/alpha-extract`）

在本地把每个像素的 alpha 值写入不透明灰度 PNG，用作蒙版；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图（JPEG / PNG / WebP / GIF / AVIF / BMP；≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 对每个像素输出 `R=G=B=源 alpha`、`A=255`；源 alpha 0 → 纯黑，128 → 中灰，255 → 纯白
- 无 alpha 或全不透明源图输出全白（全 255）不透明 PNG
- 报告透明（0）/半透明（1–254）/不透明（255）像素数与总像素
- 下载净化 PNG `*-alpha.png`（剥离 EXIF/ICC/文本元数据）
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 不是 RGB 通道分离，也不是色键去背景；只读取源 alpha 并输出灰度蒙版，不改变尺寸。
- 源无 alpha 通道时统一视为完全不透明（全白）。
- 限额：文件 ≤ 64 MB；单边 ≤ 8192 px；总像素 ≤ 16,777,216；超出返回 `ALPHA-1004`。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张透明 PNG/WebP 等栅格图。
2. 点击“开始处理”。
3. 预览灰度蒙版并下载 PNG。

## 上游参考

清单固定版本：`TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1`（Apache-2.0；npm `gitHead` `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；GitHub tag `v5.0.0-release.1` 为 lightweight tag，直接指向 commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`，2026-12-27 复核；固定 revision `LICENSE` 为 Apache-2.0，无 `NOTICE` 文件）。清单额外来源 `opencv/opencv` `5.1.0`（Apache-2.0；tag `5.1.0` annotated tag 对象 `dd8d9c3833e6fbda076660cfbf2ae45611723481`，peeled commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`，2026-12-27 复核；固定 revision `LICENSE` 为 Apache-2.0，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/alpha-extract.ts` 为独立 alpha 读取实现。

## 自动化

页面 API 命名空间：`window.memejpgAlphaExtract.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/alpha-extract
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b11.spec.ts --project=chromium
```

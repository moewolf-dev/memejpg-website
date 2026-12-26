# RGB 通道拆分（`/tools/rgb-split`）

在本地把图片拆成三张独立灰度 PNG 通道（红/绿/蓝）并保留源 alpha，可单独或打包 ZIP 下载；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG / PNG / WebP / GIF / AVIF / BMP；单张 ≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 输出三张独立灰度 PNG：
  - `<name>-red.png`：每像素 `R=G=B=源 R`
  - `<name>-green.png`：每像素 `R=G=B=源 G`
  - `<name>-blue.png`：每像素 `R=G=B=源 B`
- **alpha 语义**：三张通道都逐像素复制源 alpha——全透明像素（alpha=0）保持透明，半透明像素 alpha 原样保留（不会被预乘/去预乘改写）；全透明像素的隐藏 RGB 同样按通道值写入但保持 alpha=0
- 页面预览第一张通道（红），显示 3 通道摘要（全透明/半透明像素数）；逐张下载或下载 ZIP `<name>-rgb-channels.zip`；PNG 输出剥离 EXIF/ICC/文本元数据
- 全程本地；全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 只做通道拆分与灰度输出，不做 ICC 色彩管理/查看、不绘制直方图、不修改颜色/亮度，也不改变透明度（色键透明化请用 `/tools/chroma-key`）。
- 输出固定为 3 张 PNG；JPEG 输入的透明通道视为全不透明；每张通道输出 alpha 与源一致。
- 限额：文件 ≤ 64 MB；单边 ≤ 8192 px；总像素 ≤ 16,777,216；ZIP ≤ 300 MB；超出返回 `RGB-1004`。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 点击“开始处理”，查看三张灰度通道。
3. 单独下载红/绿/蓝通道或点击“下载 ZIP”。

## 上游参考

清单固定版本：`image-js/image-js` `image-js@1.7.1`（MIT；npm `gitHead` `21d5baabc4f967f947948329a00983f16cf8a05d`；`git ls-remote` `refs/tags/v1.7.1` 指向同一 commit，2026-12-26 复核；固定 revision `LICENSE` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`splitRgbChannels()` 为独立纯函数实现。

## 自动化

页面 API 命名空间：`window.memejpgRgbSplit.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、ZIP 与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/rgb-split
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b7.spec.ts --project=chromium
```

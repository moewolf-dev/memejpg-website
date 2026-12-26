# BlurHash 占位符（`/tools/blurhash`）

在浏览器本地为图片生成 BlurHash 占位字符串，并即时解码预览；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格图片（JPEG、PNG、WebP、GIF、AVIF、BMP；拒绝 SVG）；单张 ≤ 64 MB
- 配置横向/纵向分量数（各 1–9，默认 4×3，即标准 BlurHash 默认）
- 展示 BlurHash 文本并下载 `*-blurhash.txt`
- 使用本地解码器渲染预览 PNG（最长边 32 px），在页面内实际展示解码效果
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 编码前大图会先等比缩小到最长边 ≤ 64 px（仅在本地 Canvas 内采样），解码预览最长边 32 px。
- 分量数会裁剪到 1–9；非法入参会返回 warnings。
- 单张输入 ≤ 64 MB、单边 ≤ 8192 px、总像素 ≤ 16,777,216。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张图片。
2. 保持默认 4×3 分量或调整 X/Y（1–9）。
3. 点击“开始处理”，查看 BlurHash 文本与解码预览。
4. 点击“下载 BlurHash”，得到 `*-blurhash.txt`。

## 上游参考

清单固定版本：`woltapp/blurhash`（npm `blurhash@2.0.5`，仓库 HEAD commit `712a47f946b98c30097eb1ada086ea00b18681ec`；npm 包无 `gitHead` 字段，与清单记录一致），MIT。本工具为独立 TypeScript 实现（base83 编码、DCT 编码/解码），未复制上游代码、未引入运行时依赖；单测使用官方 `blurhash@2.0.5` 对同一组合成图生成的固定输出核对。

## 自动化

页面 API 命名空间：`window.memejpgBlurhash.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享队列、i18n 与下载工具位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/blurhash
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b3.spec.ts --project=chromium
```

# 动图逐帧导出（`/tools/animation-frames`）

本地解码动图 GIF 与 APNG、正确合成每一帧并导出 PNG 帧与首帧缩略图 ZIP；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 个动画文件：**GIF（GIF87a/89a）** 或 **APNG（8 位、非隔行 PNG，色彩类型 0/2/3/4/6）**；单文件 ≤ 32 MB
- 按帧顺序完成 LZW 解码/PNG 反滤波与合成：GIF 支持透明索引、隔行、disposal 0/1/2/3；APNG 支持帧偏移/尺寸、dispose_op 0/1/2、blend_op 0/1（source / source-over）与透明度
- 读取并报告帧时长（GIF 厘秒×10；APNG delay_num/delay_den，den=0 按 100 处理）
- 导出 `*-frames.zip`，包含 `frame-001.png`、`frame-002.png`… 与首帧缩略图 `thumbnail.png`（最长边 ≤ 160 px，不放大）
- 页面内预览首帧（实际为输出缩略图解码展示）、逐帧单独下载与 ZIP 下载
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **实际支持格式**：仅动画 GIF 与 APNG。静态 PNG、JPEG、WebP、BMP、AVIF、GIF/APNG 之外的格式，以及 16 位/隔行/非标准 PNG 变体均被明确拒绝（`FRAMES-1003`），不会静默当作单帧动画。
- 资源上限：文件 ≤ 32 MB、帧数 ≤ 100、单帧逻辑画面 ≤ 4,000,000 像素且边长 ≤ 8192、总帧像素（宽×高×帧数）≤ 32,000,000；超限返回 `FRAMES-1004`。
- 输出帧与缩略图均为重新编码并剥离附加元数据块的 PNG（只保留 IHDR/PLTE/tRNS/IDAT/IEND）。
- 合成语义：GIF disposal 2 清除到透明；APNG dispose_op 1 清除为透明、2 恢复前一帧、blend_op 1 按标准 sRGB source-over 混合。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一个动图 GIF 或 APNG。
2. 点击“开始处理”，查看帧数、总时长、各帧时长/透明度与首帧预览。
3. 下载 `*-frames.zip`（或单独下载某一帧/缩略图）。

## 上游参考

清单固定版本：
- `matt-way/gifuct-js` `gifuct-js@2.1.2`（npm `gitHead` `c497192922d79acc537ec9f4796dfa2d89aaa13a`，无匹配 tag；2026-12-26 观察仓库 HEAD `4c62a4eb4c109129018e1ff4d4260eff523053f5`），MIT。
- `davidmz/apng-js` `apng-js@1.1.5`（GitHub tag `v1.1.5` commit `84acd1e7e62c5b7cea84208779ed0f8795802bed`；npm 包无 `gitHead`），MIT。

本工具未复制上游代码、未引入运行时依赖；GIF LZW/调色板/disposal 合成、APNG 块解析/反滤波/alpha 混合与缩略图为本地独立 TypeScript 实现（APNG 解压使用浏览器内置 `DecompressionStream`）。

## 自动化

页面 API 命名空间：`window.memejpgAnimationFrames.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享队列、i18n 与 ZIP/下载工具位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/animation-frames
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b4.spec.ts --project=chromium
```

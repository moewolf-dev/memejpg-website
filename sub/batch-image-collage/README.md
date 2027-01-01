# 批量图片拼接器（`/tools/batch-image-collage`）

把多张图片按布局拼成一张适合社交平台发布的图。全部处理在浏览器本地完成，不上传任何素材。

## 用户能做什么

- 30 种布局：网格、分层、九宫格、瀑布流、中心聚焦、同心环、螺旋、随机散点、路径曲线与星/心/圆/方/三角等
- 59 个平台预设（50 个 active、9 个 review；覆盖 Instagram、YouTube、TikTok、App Store 等），可自定义尺寸，上限 4096px / 16.78 Mpx
- 间距与边距支持 px 与百分比、安全区逐边内缩、圆角/边框/阴影
- 输出 PNG / JPEG / WebP，批量生成最多 30 张，可打包 ZIP 或写入指定目录
- 分享链接（只含白名单配置）、最近配置恢复、8 种语言
- 离线可用（访问过一次并成功生成之后）

## 实现要点

| 关注点 | 做法 |
| --- | --- |
| 预览与导出一致 | 同一个 `paintCollage` + 同一个 `planInputs`，预览只是把尺寸与像素级样式按比例缩小（`core/preview.ts`） |
| 确定性 | mulberry32 + 32 位整数 seed；L1 语义跨浏览器一致，L2 同浏览器字节一致，均有测试 |
| 分层 | `core/` 纯逻辑（可在 Node 单测）→ `browser/` 平台胶水 → `composables/` 编排 → `views/` 页面 |
| 失败可解释 | 稳定错误码 `COL-xxxx`，每码带分类与恢复建议；诊断面板可复制脱敏报告 |
| 内存 | 像素预算而非文件数；逐图解码、低分辨率预览、`ImageBitmap.close()`；三次连续生成堆内存持平 |
| 冷载与离线 | 首屏只同步加载英文文案、初始面板与预设控件；其他语言按当前语言/切换按需加载（语言组进入 SW collage 预缓存）；执行器与诊断报告生成只在生成/复制时加载，生成与离线能力仍由 SW collage 图覆盖 |
| 隐私 | 零上传；第三方仅 GA 与字体；分享参数在分析脚本执行前移出地址栏 |

## 目录

```
core/         布局、渲染、校验、预览缩放、进度、恢复策略（纯函数）
browser/      解码、编码、下载、目录写入、ZIP、能力探测
tasks/        状态机、调度、执行器、诊断、消息协议
composables/  useCollageWorkbench（唯一状态编排）
components/   DiagnosticsPanel
views/        ImageCollageView
automation/   window.memejpgBatchCollage.v1
i18n/         messages.ts（完整 8 语言校验源）、keys.ts、locales/（英文同步 + 按需语言组：zh-ja/es-fr/de-nl/ko）+ runtime.ts + GLOSSARY.md
```

## 常用命令

```bash
npm run dev:site                      # 本地开发（/tools/batch-image-collage）
npx vitest run sub/batch-image-collage # 该工具的单测
npx playwright test --project=chromium # 端到端（视觉基线默认跳过，零自动截图）
npm run test:visual                    # 显式视觉基线（PLAYWRIGHT_ALLOW_SCREENSHOTS=1；谨慎短暂运行）
npm run check                          # 类型 + lint + i18n + 单测 + 体积预算
```

## 相关文档

| 文档 | 内容 |
| --- | --- |
| [MCP.md](./MCP.md) | 页面自动化接口：方法、错误码、Playwright 示例 |
| [SECURITY.md](./SECURITY.md) | 威胁模型、SVG 白名单、ZIP 路径、第三方域名 |
| [AUDIT.md](./AUDIT.md) | 阶段 A 的逐条证据（能力探测、性能、素材、托管上限） |
| [P0-STATUS.md](./P0-STATUS.md) | 交付状态：完成 / 部分 / 需人工，各自指向可执行证据 |
| [MANUAL-CHECKS.md](./MANUAL-CHECKS.md) | 需控制台或人工点击的 11 项操作步骤 |
| [GLOSSARY.md](./i18n/GLOSSARY.md) | 8 语言术语表与翻译流程 |
| [../../RELEASE.md](../../RELEASE.md) | 构建、部署、回滚、视觉基线约定 |

## 已知限制（P0）

- 不支持导出 SVG（输入 SVG 完整支持）
- 动图只用首帧，动画输出属 P1
- 目录写入依赖 `showDirectoryPicker`，不支持的浏览器回退下载/ZIP
- 大画布不分块渲染（实测 4096² 单次 464ms，见 D-31 决策）

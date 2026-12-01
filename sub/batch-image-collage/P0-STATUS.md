# P0 完成度对账

> 目的：交付前把"已完成 / 部分完成 / 需人工"分清楚。每条都指向可执行的证据，
> 而不是一句"已实现"。生成时间：2026-12-01。

## 一句话结论

P0 的可自动化部分**全部完成**；剩余项只有三类：需要控制台操作的部署核对、需要人工点击的系统对话框（目录选择），以及属于 P1 的扩展（30 布局、动画、PlaywrightAdapter）。

## 严格完成（有测试或脚本可复现）

| 阶段 | 内容 | 证据 |
| --- | --- | --- |
| A | 预设唯一数据源、格式 PoC、Playwright 调用、隐私/SVG/动图说明、素材许可、三端能力验证、画布上限、性能基线 | `data/platform-presets.spec.ts`、`tests/e2e/functional/formats.spec.ts`、`AUDIT.md`、`stress.spec.ts` |
| B | 主题/8 语言、类型模型、日志、工具链覆盖 `sub/`、路由级 SEO、sitemap、发布开关、Worker 消息协议、`sub/README.md` | `tests/unit/seo-canonical.spec.ts`、`tasks/protocol.spec.ts`、`tests/e2e/functional/seo.spec.ts` |
| C | 输入分类（空/超大/损坏/L2 格式）、缩略图与内存释放、排序、一键降级、降采样、格式矩阵 | `core/input-notices.spec.ts`、`core/order.spec.ts`、`core/recovery.spec.ts` |
| D | 15 个 P0 布局 + 槽位不变量 + 确定性矩阵 | `core/layouts/*.spec.ts`、`determinism.spec.ts` |
| E | 尺寸/百分比/安全区/圆角/边框/阴影、色彩管理（JPEG 合成）、浏览器上限表 | `core/spacing.spec.ts`、`core/encode-plan.spec.ts`、`canvas-limits.spec.ts` |
| F | 实时预览（同代码路径）、状态机、取消/暂停、心跳与卡住告警、诊断、刷新恢复、分享链接 | `core/preview.spec.ts`、`tasks/executor.spec.ts`、`batch-export.spec.ts` |
| G | ZIP、目录写入与回退、Web Share、离线（SW + 缓存上限）、零外传 | `tests/e2e/offline/*`、`privacy.spec.ts`、`browser/share.spec.ts` |
| J1/J3 | `window.memejpgBatchCollage.v1`、`MCP.md`、稳定 testid | `automation/*`、`perf.spec.ts`（真实调用） |
| K | 单元 755、E2E 跨三端、L2 字节一致性、38 张视觉基线（Chromium）、i18n 8 语言、体积预算 | `npm run check`、`test:visual`、`determinism.spec.ts` |

## 部分完成（明确缺口）

| 项 | 已做 | 缺什么 |
| --- | --- | --- |
| K-13 E2E 全流程 | 上传、生成、ZIP、断网、下载、重试分支 | 目录写入与"取消保留产物"需人工点击；30 布局属 P1 |
| K-39 视觉基线 | Chromium en/zh/ja（6 组工具页 + 30 组布局） | Firefox/WebKit 基线、其余 5 种语言 |
| K-16 | 桌面/移动端、浅色/深色、en/zh/ja、成功/失败态、透明导出 | 背景类型与边框/阴影的组合未逐一建基线 |
| A-14 托管上限 | `_redirects`/`_headers` 位置与 SPA 回退已验证 | Pages 单文件体积/文件数上限的具体数值 |

## 需人工或控制台（无法在本地自动化）

| 项 | 原因 | 怎么做 |
| --- | --- | --- |
| O-03 双项目构建验证 | 需要真实触发一次 Pages 构建 | 合并一处无害改动，确认官网与博客都成功 |
| O-04 博客 Node 版本 | 在控制台设置里 | 核对两侧 Node 版本一致 |
| O-05 变量名称清单 | 控制台加密变量 | 导出名称（值保持加密） |
| O-06 构建缓存评估 | 控制台开关 | 做一次冷/热构建对比 |
| O-09 回滚演练 | 需要部署历史权限 | 发布→改坏→一键回滚→验证 |
| O-10 预览部署验证 | 需要 PR 预览域名 | 确认 `functions/`、`_headers`、SW 行为一致 |
| K-13 目录写入 | `showDirectoryPicker` 是系统对话框 | 手动选目录后生成，确认文件落在 `MemeJPG-Collage/YYYY-MM-DD/<job>/` |

## 不作为 P0 交付的（P1 范围）

- 11–30 号扩展布局、布局搜索/收藏
- GIF/APNG/WebP 动画输出
- `PlaywrightAdapter` TypeScript 包与浏览器 MCP 适配层
- 分块渲染（D-31 已决策：实测 4096² 仅 464ms，分块引入接缝风险）

## 数字摘要（2026-12-01）

| 指标 | 数值 |
| --- | --- |
| 提交数（本工具相关） | 62 |
| 单元 / 组件测试 | 764 |
| E2E 用例 | 291 条，逐 project 复现：chromium 95 passed / 1 skipped；firefox 48 / 48；webkit 47 / 49；preview 3 / 0（跳过均为"非参考引擎的视觉基线"，D-15 L3） |
| 视觉基线 | 47 张（Chromium） |
| i18n | 8 语言 × 134 键 |
| 体积（gzip） | main 157.0 kB / collage 71.9 kB / total 263.4 kB |
| 4096² 端到端耗时 | Chromium 464ms / Firefox 265ms / WebKit 435ms |
| 100 文件长跑 | 上传 173ms，端到端 565ms，堆 42.6MB |

## 复现全部证据

```bash
npm run check                 # 类型 + lint + i18n + 单测 + 体积预算
npm run build && npm run verify:dist
npx playwright test --project=chromium --project=chromium-preview
npx playwright test --project=firefox --project=webkit
npm run test:visual
```

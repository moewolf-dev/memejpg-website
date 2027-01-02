# `sub/` 子服务规范

本目录存放**站内工具**（`/tools/<slug>`）。它与 `memejpg-sub-project` 那种"每个工具一个子域名、一个独立部署"的旧模式相反：所有子服务都住在主站工程里，共享依赖、路由、主题、语言与发布流程。

## 强制约束

| 约束 | 原因 |
| --- | --- |
| 只能有源码，不得出现 `package.json`、`vite.config.*`、`wrangler.*` | 任何独立构建都会变成第二套发布流程，与"一次构建、一次发布"冲突 |
| 路由必须是 `/tools/<slug>`，懒加载 | 营销页不应为工具包付账；URL 前缀统一，便于内链与 SEO |
| 源码目录名与 URL 无关 | `sub/batch-image-collage/` 对应 `/tools/batch-image-collage`，改名不需要改路由 |
| 文案走独立命名空间 `<slug>.*` | 主站 `src/plugins/i18n.ts` 已约 180 KB，不能无限增长 |
| 不得新增子域名或独立 Pages 项目 | 与原始需求"不再开新的 Page/Worker 项目"一致 |

## 目录结构

```text
sub/<slug>/
├── README.md          # 职责、命令、已知限制（必需）
├── MCP.md             # 暴露自动化接口时必需
├── core/              # 纯逻辑：布局、渲染、校验；不碰 DOM
├── browser/           # 平台适配：解码、编码、写入；薄胶水
├── tasks/             # 任务状态机、调度、进度、诊断
├── composables/       # Vue 状态编排
├── components/        # 局部组件
├── views/             # 路由页面
├── types/             # 类型模型
├── data/              # 唯一运行时数据源（预设、错误码）
├── automation/        # window API + schema
└── i18n/              # messages.ts（纯数据）+ 合并入口 + GLOSSARY.md
```

分层原则：**core 可在 Node 里单测；browser 只做胶水；composables 只编排**。凡是能写成纯函数的一律放进 `core/`，因为那一层能被单元测试和 Playwright 同时覆盖。

## 每新增一个子服务必须做到

1. **类型与构建覆盖**：`tsconfig.app.json` 的 `include` 已含 `sub/**/*`，`@sub/*` 别名已就绪；不要新增第二套配置。
2. **路由注册**：`src/router/index.ts` 加懒加载路由，命名与 slug 一致。
3. **工具目录**：`src/data/tools.ts` 加带 `route` 的条目，`ToolsView` 与页脚会自动用 `router-link`。
4. **SEO**：在 `useSEO` 里注册该路由的标题/描述/结构化数据；分享类参数必须从 canonical 中剔除。
5. **i18n**：`i18n/messages.ts` 覆盖全部 8 种语言，`npm run i18n:check` 必须通过。
6. **测试**：core 单测 + 至少一条真实浏览器 E2E；离线能力另测（`chromium-preview` project）。所有新 E2E 默认使用共享 fixture（`tests/e2e/helpers/test.ts`）：headless、无自动截图/trace/video、无视觉窗口；视觉基线仅允许放 `tests/e2e/visual/` 并必须带显式 opt-in gate（见下方“Playwright 捕获安全约束”）。
7. **文档**：`README.md` 写清"这个工具做什么、怎么跑、限制是什么"；暴露自动化接口时补 `MCP.md`。
8. **隐私**：默认零上传。任何网络请求都要在 `README.md` 列明；新增第三方域名必须先过隐私用例。

## 现存的子服务

| 路径 | 路由 | 说明 |
| --- | --- | --- |
| `sub/batch-image-collage/` | `/tools/batch-image-collage` | 批量图片拼接器：30 种布局、59 个平台预设（50 active）、PNG/JPEG/WebP、ZIP、离线、`window.memejpgBatchCollage.v1` |
| `sub/document-photo-resizer/` | `/tools/document-photo-resizer` | 证件照尺寸工具：1/2.5/3 寸、护照/签证/冲印预设、DPI、自定义毫米、PNG/JPEG、ZIP、`window.memejpgDocumentPhoto.v1` |
| `sub/social-avatar-maker/` | `/tools/social-avatar-maker` | 社交平台头像工具：22 个平台方形预设、自定义尺寸、PNG/JPEG、透明补边、ZIP、`window.memejpgSocialAvatar.v1` |
| `sub/exif-cleaner/` | `/tools/exif-cleaner` | EXIF 隐私清理：JPEG 元数据查看、移除 GPS/全部 EXIF/IPTC/XMP、按方向摆正、元数据 JSON、`window.memejpgExifCleaner.v1` |
| `sub/trim-image-borders/` | `/tools/trim-image-borders` | 自动裁边：透明边/纯色边框批量裁切，PNG/JPEG/ZIP，`window.memejpgBorderTrimmer.v1` |
| `sub/image-diff/` | `/tools/image-diff` | 两图差异热图：逐像素对比、阈值/高亮色/补边，`window.memejpgImageDiff.v1` |
| `sub/image-size-report/` | `/tools/image-size-report` | 图片尺寸清单：头部读取宽高/字节数、CSV/JSON 导出，`window.memejpgImageSizeReport.v1` |
| `sub/nine-grid-slice/` | `/tools/nine-grid-slice` | 九宫格切图：居中裁方/补白边、9 张 PNG/JPEG 瓦片与 ZIP，`window.memejpgNineGridSlicer.v1` |
| `sub/colorblind-sim/` | `/tools/colorblind-sim` | 色觉模拟：四种色觉类型与轻度混合，PNG/ZIP，`window.memejpgColorblindSim.v1` |
| `sub/region-mosaic/` | `/tools/region-mosaic` | 图片选区遮挡：实色不透明遮挡（可靠）、马赛克/模糊（不安全警告）、扁平 PNG，`window.memejpgRegionMosaic.v1` |
| `sub/palette-css/` | `/tools/palette-css` | 主色提取与 CSS 调色板：2–10 色、HEX/OKLCH 变量、`.css` 下载，`window.memejpgPaletteCss.v1` |
| `sub/blurhash/` | `/tools/blurhash` | BlurHash 占位符：1–9 分量编码、文本/`.txt` 下载、页面内解码预览，`window.memejpgBlurhash.v1` |
| `sub/icc-viewer/` | `/tools/icc-viewer` | ICC 色彩配置查看：JPEG/PNG/WebP 容器只读解析、限长与截断处理、JSON 报告，`window.memejpgIccViewer.v1` |
| `sub/color-replace/` | `/tools/color-replace` | 指定颜色替换：sRGB 欧氏距离容差、保留透明度、扁平 PNG，`window.memejpgColorReplace.v1` |
| `sub/animation-frames/` | `/tools/animation-frames` | 动图逐帧导出：GIF/APNG 合成、帧时长/透明度、首帧缩略图与 ZIP，`window.memejpgAnimationFrames.v1` |
| `sub/extract-thumbnail/` | `/tools/extract-thumbnail` | 提取 EXIF 内嵌缩略图：仅读取 JPEG IFD1 原始缩略图，空结果显式报告、限长与截断处理，`window.memejpgExtractThumbnail.v1` |
| `sub/histogram-view/` | `/tools/histogram-view` | 直方图与曝光检查：RGB/Rec.709 亮度直方图、裁切统计、JSON 报告，`window.memejpgHistogramView.v1` |
| `sub/watermark/` | `/tools/watermark` | 批量加水印：文字/自备图片、不透明度/旋转/位置/平铺、扁平 PNG/ZIP，`window.memejpgWatermark.v1` |
| `sub/metadata-compare/` | `/tools/metadata-compare` | 元数据对比：双图字段差异与 JSON 导出，默认隐藏 GPS/序列号，`window.memejpgMetadataCompare.v1` |
| `sub/unsharp-mask/` | `/tools/unsharp-mask` | USM 锐化：高斯半径/强度/阈值、透明度感知、净化 PNG，`window.memejpgUnsharpMask.v1` |
| `sub/chroma-key/` | `/tools/chroma-key` | 手动色键透明化：取样颜色/容差/硬边/柔边/去色溢、真正 alpha PNG，`window.memejpgChromaKey.v1` |
| `sub/exif-rename/` | `/tools/exif-rename` | 按 EXIF 拍摄时间批量重命名：仅 ZIP 内副本、碰撞确定性处理、缺失/无时区不冒充拍摄时间，`window.memejpgExifRename.v1` |
| `sub/long-image-slice/` | `/tools/long-image-slice` | 长图等宽分片：目标高度连续保宽分片与 ZIP、无丢行/重行、尾片，`window.memejpgLongImageSlice.v1` |
| `sub/rgb-split/` | `/tools/rgb-split` | RGB 通道拆分：三张独立灰度 PNG、保留源 alpha、单张/ZIP，`window.memejpgRgbSplit.v1` |
| `sub/magic-format-detect/` | `/tools/magic-format-detect` | 文件签名格式识别：仅读前 4096 字节、扩展名/MIME 不一致提示、保守未识别、不执行/预览，`window.memejpgMagicFormatDetect.v1` |
| `sub/flatten-background/` | `/tools/flatten-background` | 透明图合成纯色背景：逐像素 alpha 混合、真正不透明 PNG/JPEG，`window.memejpgFlattenBackground.v1` |
| `sub/pixel-nearest/` | `/tools/pixel-nearest` | 像素画最近邻放大：整数倍 2–16、像素块原样复制、保留 alpha、净化 PNG，`window.memejpgPixelNearest.v1` |
| `sub/circle-crop/` | `/tools/circle-crop` | 圆形/圆角裁切：真正透明 PNG、明确 X/Y 位置与半径、非头像模板，`window.memejpgCircleCrop.v1` |
| `sub/threshold/` | `/tools/threshold` | 黑白阈值化：真实二值像素、手动阈值/可解释 Otsu、透明处理明确，`window.memejpgThreshold.v1` |
| `sub/color-picker-contrast/` | `/tools/color-picker-contrast` | 取色器与无障碍对比度：本地取样两色、WCAG sRGB 相对亮度、普通/大字阈值、透明底色、可复制，`window.memejpgColorPickerContrast.v1` |
| `sub/exif-copyright/` | `/tools/exif-copyright` | 写入作者与版权 EXIF：仅改 Artist/Copyright、保留 GPS 等全部其他元数据、字节回读验证、不重编码，`window.memejpgExifCopyright.v1` |
| `sub/batch-flip/` | `/tools/batch-flip` | 批量翻转/镜像：水平/垂直/双向、逐像素 RGBA/alpha 原样复制、逐图 PNG 与 ZIP，`window.memejpgBatchFlip.v1` |
| `sub/normal-map/` | `/tools/normal-map` | 法线贴图生成：高度图→切线空间法线、强度/边界/绿通道方向明确、平坦/坡度可验证，`window.memejpgNormalMap.v1` |
| `sub/add-border/` | `/tools/add-border` | 通用添加边框/留白：四边自定义宽度、不透明/透明、不缩放原图像素、净化 PNG，`window.memejpgAddBorder.v1` |
| `sub/duotone/` | `/tools/duotone` | 双色调渐变映射：自选阴影/高光色、Rec.709 亮度、Oklab 插值、保留 alpha、净化 PNG，`window.memejpgDuotone.v1` |
| `sub/alpha-extract/` | `/tools/alpha-extract` | 提取 Alpha 蒙版：逐像素 alpha 写入不透明灰度 PNG、无 alpha 全白、统计透明/半透明/不透明，`window.memejpgAlphaExtract.v1` |
| `sub/color-correct/` | `/tools/color-correct` | 参考色校正：用户采样中性参考色、Rec.709 亮度中性目标偏移、保留 alpha、净化 PNG，`window.memejpgColorCorrect.v1` |
| `sub/pwa-icons/` | `/tools/pwa-icons` | PWA 图标包：8 种 PNG 尺寸、可遮罩 10% 安全区不透明背景、manifest.json ZIP、非 ICO，`window.memejpgPwaIcons.v1` |
| `sub/blank-detect/` | `/tools/blank-detect` | 空白/纯色检测：批量、可见像素容差可重现、忽略 alpha=0、仅导出 JSON 报告不改源文件，`window.memejpgBlankDetect.v1` |
| `sub/blend-modes/` | `/tools/blend-modes` | 两图混合模式：multiply/screen/overlay、底图坐标对齐、source-over 预乘 alpha 合成、净化 PNG，`window.memejpgBlendModes.v1` |
| `sub/sprite-split/` | `/tools/sprite-split` | 精灵表按帧表拆分：明确 JSON schema、严格名称/边界/帧数校验、非网格坐标、PNG ZIP，`window.memejpgSpriteSplit.v1` |
| `sub/blur-detect/` | `/tools/blur-detect` | 批量失焦筛选：Rec.709 亮度 256px 统一尺度、拉普拉斯方差、透明语义、排序 JSON 报告，`window.memejpgBlurDetect.v1` |
| `sub/sprite-pack/` | `/tools/sprite-pack` | 精灵表打包：1–20 输入、确定性重名处理/安全路径、PNG 图集+JSON 帧表 ZIP、可与 B13 拆分往返，`window.memejpgSpritePack.v1` |
| `sub/exposure-detect/` | `/tools/exposure-detect` | 过曝/欠曝检测：Rec.709 亮度阈值、忽略 alpha=0、红/蓝标记 PNG 与统计 JSON，`window.memejpgExposureDetect.v1` |
| `sub/scale-measure/` | `/tools/scale-measure` | 标尺校准测量：参考线+单位标定、自然像素坐标、零长度/无效标定拒绝、仅平面无透视校正，`window.memejpgScaleMeasure.v1` |
| `sub/percent-crop/` | `/tools/percent-crop` | 百分比矩形裁剪：显式取整/对齐、最小 1×1、边缘钳制、缩放无关，`window.memejpgPercentCrop.v1` |
| `sub/channel-merge/` | `/tools/channel-merge` | 通道重组：同尺寸 R/G/B 灰度源→彩色 PNG、可选 Alpha、尺寸不合拒绝，`window.memejpgChannelMerge.v1` |
| `sub/rotate-expand/` | `/tools/rotate-expand` | 任意有限角旋转扩画布：透明背景、最近邻、直角精确、超预算拒绝，`window.memejpgRotateExpand.v1` |
| `sub/mask-coverage/` | `/tools/mask-coverage` | 蒙版覆盖率统计：全透明/半透明/全不透明像素数与比例、非零 alpha 包围盒、无 alpha 全不透明，`window.memejpgMaskCoverage.v1` |
| `sub/median-denoise/` | `/tools/median-denoise` | 中值降噪：固定 3×3 邻域中和椒盐噪点、边缘复制、透明像素隐藏色不参与 RGB 中值、可取消，`window.memejpgMedianDenoise.v1` |
| `sub/alpha-mask/` | `/tools/alpha-mask` | 灰度图应用为透明蒙版：原图+等尺寸灰度蒙版→透明 PNG、Alpha 相乘不复活透明、零 Alpha 清零隐藏 RGB、尺寸不合拒绝，`window.memejpgAlphaMask.v1` |
| `sub/histogram-equalize/` | `/tools/histogram-equalize` | 全局直方图均衡：舍入 Rec.709 亮度、全透明排除、CDF LUT 最低非空亮度→0、单亮度/全透明不变、保留 Alpha、零 Alpha 清零隐藏 RGB，`window.memejpgHistogramEqualize.v1` |
| `sub/emboss/` | `/tools/emboss` | 浮雕滤镜：固定 3×3 方向灰度核、+128 中性灰、裁切钳制、边缘复制、透明邻居以中心亮度替代并忽略隐藏 RGB、保留 Alpha、零 Alpha 清零隐藏 RGB，`window.memejpgEmboss.v1` |
| `sub/connected-components/` | `/tools/connected-components` | 连通域标记与计数：舍入 Rec.709 亮度阈值、alpha=0 背景忽略隐藏 RGB、半透明全权参与、固定 4 邻接、行优先稳定 ID、透明背景伪彩标签 PNG + 完整 JSON 像素/边界框统计，`window.memejpgConnectedComponents.v1` |
| `sub/dither/` | `/tools/dither` | 图片抖动降色：Bayer 4×4 有序 / Floyd–Steinberg 7-3-5-1 误差扩散，统一 2/4/8 灰度级、两行有界误差缓冲、保留 Alpha、全透明 RGB 清零且不传播，`window.memejpgDither.v1` |
| `sub/clahe/` | `/tools/clahe` | CLAHE 局部对比度增强：方阵分块直方图裁剪与确定性超额重分配、逐块 CDF LUT、按相邻块中心双线性插值、反射填充、透明排除/Alpha 保留、真实灰阶 PNG，`window.memejpgClahe.v1` |
| `sub/sha256-dedupe/` | `/tools/sha256-dedupe` | 完全相同图片去重（SHA-256）：原始字节 NOT 解码重编码、SHA-256+大小索引后分块字节确认、保留选入顺序/同名重复记录、重复组与可解释节省空间、本地 JSON/CSV 清单，`window.memejpgSha256Dedupe.v1` |
| `sub/image-fit-tools/` | （共享模块） | 上述两个 image-fit 工具共享的几何、配置、预置、渲染、任务和 MCP 页面 API |
| `sub/levels/` | `/tools/levels` | 色阶与真实输入直方图：手动输入/输出黑白点与 gamma、保留 alpha、净化 PNG，`window.memejpgLevels.v1` |
| `sub/defringe/` | `/tools/defringe` | 透明边缘去色溢：以不透明邻居均值替换半透明 RGB、前后对比、净化 PNG，`window.memejpgDefringe.v1` |
| `sub/template-match/` | `/tools/template-match` | 同尺度灰度 NCC 模板匹配：透明与零方差规则、标记 PNG 与稳定 JSON，`window.memejpgTemplateMatch.v1` |
| `sub/edge-detect/` | `/tools/edge-detect` | Canny 边缘检测：灰度/高斯/Sobel/NMS/双阈值/滞后连接、透明按黑、0/255 不透明 PNG，`window.memejpgEdgeDetect.v1` |
| `sub/alpha-shadow/` | `/tools/alpha-shadow` | 透明图投影：真实 alpha 生成柔和阴影、颜色/不透明度/正负偏移/模糊、扩画布不裁切、source-over PNG，`window.memejpgAlphaShadow.v1` |
| `sub/ssim/` | `/tools/ssim` | 等尺寸双图局部 SSIM：背景合成与 Rec.709 亮度、奇数窗口与 reflect-101 边界、真实映射/均值、可视化 PNG 与核验 JSON，`window.memejpgSsim.v1` |
| `sub/perspective-straighten/` | `/tools/perspective-straighten` | 文档透视拉直：自动边框检测与四角拖动兜底、真实逆透视单应、拒绝退化/自交/非凸四角、双线性预乘 Alpha、净化 PNG，`window.memejpgPerspectiveStraighten.v1` |
| `sub/mask-composite/` | `/tools/mask-composite` | 等尺寸三图蒙版合成：前景、背景、灰度蒙版、straight-alpha source-over、保留真实 Alpha、区别于单图 alpha-mask，`window.memejpgMaskComposite.v1` |
| `sub/phash-group/` | `/tools/phash-group` | 块均值感知哈希近似分组：汉明距离阈值、单链连通组与链式示例、可解释 JSON 报告、误判说明、非字节去重且不删除文件，`window.memejpgPhashGroup.v1` |
| `sub/responsive-pack/` | `/tools/responsive-pack` | 响应式图片套图：单图多宽度不放大、真实编码 MIME 魔数校验、安全相对路径 picture/srcset HTML 与 ZIP，`window.memejpgResponsivePack.v1` |
| `sub/deskew/` | `/tools/deskew` | 扫描件自动纠偏：文字行投影估角/方向/置信度、扩画布仿射纠偏、低置信度手动角度回退，`window.memejpgDeskew.v1` |
| `sub/posterize/` | `/tools/posterize` | 逐通道 2–8 级海报化：保留真实 Alpha、全透明清零隐藏 RGB、净化 PNG，`window.memejpgPosterize.v1` |
| `sub/multipage-tiff/` | `/tools/multipage-tiff` | 多图有序合并多页 TIFF：未压缩经典 TIFF、真实 IFD 链、页序/尺寸/RGBA/Alpha 保留、总内存与输出上限，`window.memejpgMultipageTiff.v1` |
| `sub/oil-paint/` | `/tools/oil-paint` | 油画艺术滤镜：邻域亮度分桶主色均值、边界与透明像素排除、复杂度上限、非海报化或中值滤波，`window.memejpgOilPaint.v1` |
| `sub/reflection/` | `/tools/reflection` | 图片倒影：原图保留、下方透明间距、镜像渐隐高度与不透明度、非简单翻转或投影，`window.memejpgReflection.v1` |
| `sub/images-to-pdf/` | `/tools/images-to-pdf` | 图片打印排版 PDF：A4/Letter 横竖、边距、等比居中、有效 DPI、页序、透明合成白底、净化 JPEG、正确 xref、无元数据/脚本/外链，`window.memejpgImagesToPdf.v1` |
| `sub/alpha-feather/` | `/tools/alpha-feather` | 透明轮廓羽化：只平滑 Alpha 的可分离高斯、可见 RGB 保留、新显色最近可见色传播、无隐色泄漏/黑边、边界复制，`window.memejpgAlphaFeather.v1` |
| `sub/adaptive-threshold/` | `/tools/adaptive-threshold` | 扫描件局部自适应二值化：高斯加权局部阈值、奇数块/偏移校验、白底透明语义、不透明黑白输出、全局 Otsu 对比，`window.memejpgAdaptiveThreshold.v1` |
| `sub/tiff-split/` | `/tools/tiff-split` | 多页 TIFF 拆 PNG ZIP：支持 B31 未压缩经典 TIFF 与标准 8 位 RGB/RGBA 条带、IFD 循环/偏移/条带严格校验、逐页错误不假成功，`window.memejpgTiffSplit.v1` |
| `sub/motion-blur/` | `/tools/motion-blur` | 定向运动模糊：显式角度/长度线性核、双线性预乘 Alpha、复制边界、非区域模糊且不宣传安全脱敏，`window.memejpgMotionBlur.v1` |
| `sub/sketch/` | `/tools/sketch` | 铅笔素描：灰度反相、高斯平滑、颜色减淡合成、保留明暗层次与 Alpha、非边缘检测，`window.memejpgSketch.v1` |
| `sub/png-palette-quantize/` | `/tools/png-palette-quantize` | 真实索引色 PNG（色型 3/PLTE/tRNS）：2–256 色、保留/二值/白底策略、有损预览与受限可取消 Worker，`window.memejpgPngPaletteQuantize.v1` |
| `sub/frames-to-gif/` | `/tools/frames-to-gif` | 等尺寸序列图合成动画 GIF：顺序/帧延时/循环/透明或底色、无残影本地调色板、受限 Worker，`window.memejpgFramesToGif.v1` |
| `sub/pixel-grid/` | `/tools/pixel-grid` | 像素网格预览与标尺 PNG：原始坐标/RGBA 检查、对齐网格刻度与位图标签、棋盘格透明、非简单放大或九宫格，`window.memejpgPixelGrid.v1` |
| `sub/png-lossless-optimize/` | `/tools/png-lossless-optimize` | 真无损 PNG 优化（静态 8 位 RGB/RGBA）：严格块/CRC/zlib/Adler-32 校验、五种滤镜反滤波重选与重压缩、保留全部非 IDAT 元数据并提示隐私、未缩小时返回原件，`window.memejpgPngLosslessOptimize.v1` |
| `sub/blur-background/` | `/tools/blur-background` | 模糊背景画布：清晰完整 contain 前景 + cover 裁切可分离高斯模糊背景、显式底色与 Alpha 合成、非纯色/透明补边，`window.memejpgBlurBackground.v1` |
| `sub/gaussian-blur/` | `/tools/gaussian-blur` | 全图可分离高斯模糊：sigma/radius/clamp-reflect-wrap 边界、预乘 Alpha 防渗色、非运动模糊/锐化/中值，`window.memejpgGaussianBlur.v1` |
| `sub/gif-edit/` | `/tools/gif-edit` | 真实动画 GIF 时间线编辑：完整合成局部/全局调色板、局部帧、透明、交错与 disposal 0–3；截取/倒放/倍速/降帧/循环，GIF89a 输出与受限 Worker，`window.memejpgGifEdit.v1` |
| `sub/vector-trace/` | `/tools/vector-trace` | 位图转 SVG 矢量轮廓：不透明颜色层、4 连通整数格线外轮廓与孔洞、共线与垂直距离简化、最小面积过滤、自生成整数白名单 SVG 与复杂度上限，`window.memejpgVectorTrace.v1` |
| `sub/thumbhash/` | `/tools/thumbhash` | 官方兼容 ThumbHash 编解码（含 Alpha）：≤100 px 面积平均缩样、5/6 字节头与 4 位 AC 系数、32 px 预览 PNG、Base64/JSON/PNG 下载与独立向量验证，`window.memejpgThumbhash.v1` |
| `sub/svg-rasterize/` | `/tools/svg-rasterize` | 严格静态 SVG 子集转透明 PNG：仅白名单几何元素、拒绝脚本/外链/CSS/嵌图/动画/DTD/translate，viewBox 比例与宽×缩放、4×4 超采样、无元数据 RGBA PNG 与受限 Worker，`window.memejpgSvgRasterize.v1` |
| `sub/svg-optimize/` | `/tools/svg-optimize` | 严格静态 SVG 结构优化与安全清理：去元数据/注释/默认属性/空组、展开不透明度 1 组、绝对路径与数值精度、幂等与光栅渲染等价校验，`window.memejpgSvgOptimize.v1` |
| `sub/date-stamp/` | `/tools/date-stamp` | 照片日期戳：真实 EXIF DateTimeOriginal 严格校验、EXIF 方向、显式手动回退确认、真实像素日期与描边、去全部元数据重编码、批量同名防冲突与 ZIP，`window.memejpgDateStamp.v1` |
| `sub/image-toolkit/` | （共享模块） | B1–B37 九十个图片工具共享的纯逻辑、浏览器管线、批量队列、按工具懒加载 i18n 与 MCP 页面 API |

## 上线前检查

```bash
npm run check:memory
npm run type-check && npx eslint . --max-warnings=0
npm run i18n:check && npx vitest run
npm run build && npm run verify:dist
npx playwright test --project=chromium --project=chromium-preview
```

### Playwright 捕获安全约束（macOS WindowServer / IOSurface，必须保持）

历史上 Playwright 1.65 默认开启 Chromium `CDPScreenshotNewSurface`，叠加 `trace: 'retain-on-failure'` / 失败截图 / 长审计的自动捕获，导致 WindowServer 累积数万 IOSurface 并在 `WSIOSurfaceDebugTallyAndAbort` 崩溃、图形会话重启。现有约束同时覆盖已上线工具、离线/性能/隐私套件与后续未开发功能：

- `playwright.config.ts`：所有 project 继承 `headless: true`、`trace: 'off'`、`screenshot: 'off'`、`video: 'off'`，强制 `PLAYWRIGHT_LEGACY_SCREENSHOT=1`；加载时校验每个 project 不得覆盖捕获项。`--headed`、`--ui`、`--debug`、`PWDEBUG` 默认直接报错（仅显式 `PLAYWRIGHT_ALLOW_HEADED=1` 才允许）。
- 共享 fixture（`tests/e2e/helpers/test.ts`）自动断言上述配置；离线/隐私使用原生 `@playwright/test` 时仍由全局配置兜底。
- `npm run test:e2e` 不产生任何截图、trace 或视频；`tests/e2e/visual/` 仅由 `npm run test:visual` / `npm run test:visual:update` 显式传入 `PLAYWRIGHT_ALLOW_SCREENSHOTS=1` 才运行（仍 headless + legacy screenshot）。
- 新测试禁止在 spec 内写 `trace:`/`screenshot:`/`video:`/`recordVideo`，禁止直接 `page.screenshot()` / 在 `visual/` 外使用 `toHaveScreenshot`，禁止直接 `chromium.launch()` 或 headed 参数；`npm run check:hygiene`（与 `npm run check`）会静态拦截违规，规则没有白名单。
- 注释与单元回归：`playwright.config.ts`、`tests/e2e/helpers/capture-safety.ts`、`tests/e2e/helpers/test.ts`、`tests/e2e/helpers/base-test.ts`、`tests/e2e/visual/*.spec.ts`、`scripts/check-test-hygiene.mjs`、`scripts/check-live.mjs`、`tests/unit/capture-safety.spec.ts`。不要把视觉截图或 trace 加回默认 E2E。

### 测试前本机内存预检（避免把环境压力误判为产品回归）

`tests/e2e/helpers/system-memory.ts` 提供跨平台“可用内存”采样，并已接入所有测试入口：

- **macOS** 使用 `memory_pressure -Q` 的 free percentage（回退 `vm_stat` 的 free+inactive+speculative+purgeable），**不直接用 `os.freemem()` 作为主判断**（macOS 文件缓存会让 `os.freemem()` 仅显示几十 MB，但实际可用 70%）；**Linux** 读取 `/proc/meminfo` 的 `MemAvailable`；其他平台回退 `os.freemem()`。
- 默认最低可用内存 **1536 MiB**；可用 `TEST_MIN_AVAILABLE_MEMORY_MIB=<MiB>` 调整（`0` 仅用于显式关闭检查，不推荐）。`npm run check:memory` 可单独查看当前快照；`npm run check` 首先执行该项。
- **Playwright**：`tests/e2e/global-setup.ts` 在任何浏览器启动前检查，不足时直接以明确的 `Memory precondition failed` 环境错误退出（不启动浏览器、不产生误判失败）；`tests/e2e/performance/route-bundles.spec.ts`、`tests/e2e/performance/first-paint.spec.ts`、`queue.spec.ts`、`memory.spec.ts`、`tests/e2e/functional/stress.spec.ts` 和 90 工具隐私长测在用例开头再次检查，运行中内存下降时用 `test.skip` 带原因跳过。
- **Vitest**：`tests/helpers/vitest-memory-setup.ts` 在单测前执行同样预检。
- **共享 fixture**：所有 80 个 E2E spec 要么导入 `tests/e2e/helpers/test.ts`，要么（离线/隐私）导入 `tests/e2e/helpers/base-test.ts`；`scripts/check-test-hygiene.mjs` 禁止新 spec 直接导入 `@playwright/test`，保证未开发功能自动继承捕获安全和内存/环境约束。
- 单元回归：`tests/unit/system-memory.spec.ts` 覆盖 `memory_pressure`/`vm_stat`/`/proc/meminfo` 解析、阈值覆盖与预检失败信息。

发布与回滚流程见仓库根目录的 [RELEASE.md](../../RELEASE.md)。

/**
 * Collage tool messages, eight locales.
 *
 * Plain data with no imports so `scripts/check-i18n.mjs` can load it directly in
 * Node and the app can merge it into the shared i18n instance at import time.
 *
 * Keys live under `collage.*`; `collage.layouts.*` holds the layout names.
 * `npm run i18n:check` enforces key parity and placeholder consistency.
 *
 * Keep this file data-only (no imports, no functions).
 */

export type CollageLocale = 'en' | 'zh' | 'ja' | 'es' | 'nl' | 'ko' | 'fr' | 'de'

export const COLLAGE_LOCALES: CollageLocale[] = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']

export const collageMessages: Record<CollageLocale, Record<string, unknown>> = {
  "en": {
    "collage": {
      "title": "Batch Image Collage Maker",
      "subtitle": "Combine many pictures into one social-media-ready image, entirely in your browser.",
      "automation": {
        "open": "AI automation",
        "title": "Page API",
        "note": "Automation tools drive this page; they never bypass the file picker.",
        "capabilities": "Capabilities",
        "methods": "Methods",
        "playwright": "Playwright example",
        "copy": "Copy contract",
        "copied": "Copied"
      },
      "layouts": {
        "freeGrid": "Free grid",
        "ladder123": "1-2-3 ladder",
        "nineGrid": "Nine grid",
        "horizontalStrip": "Horizontal strip",
        "verticalStrip": "Vertical strip",
        "masonry": "Masonry",
        "centerFocus": "Center focus",
        "radialRings": "Concentric rings",
        "spiral": "Spiral",
        "randomScatter": "Random scatter",
        "shapeStar": "Star",
        "shapeHeart": "Heart",
        "shapeCircle": "Circle",
        "shapeSquare": "Square",
        "shapeTriangle": "Triangle",
        "hexHoneycomb": "Hex honeycomb",
        "zigzagPath": "Zigzag path",
        "diagonalStairs": "Diagonal stairs",
        "mirrorSymmetry": "Mirror symmetry",
        "hornCurve": "Horn curve",
        "branchingTree": "Branching tree",
        "pyramid": "Pyramid",
        "concentricRings": "Concentric rings",
        "fanBeams": "Fan beams",
        "petalRing": "Petal ring",
        "shards": "Shards",
        "waveCurve": "Wave"
      },
      "input": {
        "title": "1. Add images",
        "pickFiles": "Choose images",
        "pickFolder": "Choose a folder",
        "accepted": "{count} images ready",
        "skipped": "{count} files skipped",
        "empty": "No images yet — drag a folder or pick files above.",
        "firstFrame": "Animated files use their first frame.",
        "downgraded": "Large images are downscaled to the output size.",
        "fromLink": "Configuration loaded from a link — add images to render it.",
        "sort": "Order",
        "sortModes": {
          "manual": "As added",
          "name": "Name",
          "natural": "Natural",
          "modified": "Date modified",
          "random": "Shuffle"
        },
        "restored": "Last settings restored. Your images are not kept between visits — add them again."
      },
      "layout": {
        "title": "2. Layout",
        "count": "{count} images"
      },
      "output": {
        "title": "3. Output",
        "preset": "Platform size",
        "custom": "Custom size",
        "width": "Width",
        "height": "Height",
        "background": "Background",
        "none": "Transparent",
        "gap": "Gap",
        "padding": "Padding",
        "radius": "Corner radius",
        "allowDuplicate": "Allow the same image more than once",
        "format": "Format",
        "count": "Number of images",
        "safeArea": "Safe area",
        "spec": {
          "official": "Official spec",
          "recommended": "Official guidance",
          "compatibility": "Compatibility preset",
          "verified": "verified {date}",
          "source": "Source"
        }
      },
      "action": {
        "generate": "Generate",
        "cancel": "Cancel",
        "download": "Download",
        "downloadAll": "Download ZIP",
        "reset": "Reset",
        "share": "Copy config link",
        "shared": "Link copied",
        "shareResult": "Share",
        "sharedResult": "Shared",
        "shareFailed": "Sharing failed",
        "pause": "Pause",
        "resume": "Resume"
      },
      "status": {
        "idle": "Ready",
        "queued": "Queued",
        "validating": "Checking settings",
        "preparing": "Preparing images",
        "rendering": "Rendering",
        "encoding": "Encoding",
        "writing": "Saving",
        "succeeded": "Done",
        "failed": "Failed",
        "cancelled": "Cancelled",
        "running": "Working"
      },
      "limits": {
        "note": "Limit: up to 4096 px per side and {pixels} megapixels per image."
      },
      "error": {
        "title": "Something went wrong",
        "code": "Error code",
        "retry": "Try again"
      },
      "task": {
        "title": "Task",
        "job": "Job",
        "stage": "Stage",
        "progress": "Progress",
        "elapsed": "Elapsed",
        "eta": "ETA {eta}",
        "calculating": "calculating",
        "logs": "Logs",
        "copy": "Copy diagnostics",
        "copied": "Copied",
        "stalled": "No response from the browser for 10 seconds — the task may be stuck.",
        "downgrade": "Reduce to {edge}px",
        "retry": "Retry ({left} left)",
        "retrying": "Waiting {seconds}s before retry",
        "exhausted": "Retries used up",
        "paused": "Paused — finishing the current image"
      },
      "directory": {
        "pick": "Choose output folder",
        "clear": "Use downloads",
        "active": "Writing to {name}",
        "unsupported": "This browser cannot write folders; results download instead."
      },
      "faq": {
        "title": "Frequently asked",
        "q1": "Which formats can I use?",
        "a1": "Input: PNG, JPEG, WebP, GIF, APNG, SVG, AVIF, BMP. Output: PNG, JPEG, WebP.",
        "q2": "Why is SVG output not supported?",
        "a2": "A collage is a bitmap; vector output would only add risk. SVG as input is fully supported.",
        "q3": "What happens to animated images?",
        "a3": "Only the first frame is used. Animated output is planned for a later version.",
        "q4": "Does it work offline?",
        "a4": "Yes, after one visit with a successful generation. The very first visit needs a network.",
        "q5": "Are my images uploaded?",
        "a5": "No. Everything runs in your browser; nothing is sent to a server.",
        "q6": "Is it really free?",
        "a6": "Yes: no account, no quotas, no watermark."
      },
      "notice": {
        "title": "Skipped or adjusted",
        "noise": "System file",
        "unsupported": "Unsupported format",
        "unreadable": "Could not read",
        "empty": "Empty file",
        "overFileLimit": "Beyond the 300 file limit",
        "overByteLimit": "Beyond the 300 MB limit",
        "zeroSize": "Image has no pixels",
        "overPixels": "Larger than 4096 px / 16.8 MP — downscaled",
        "downsampled": "Downscaled to fit",
        "needExport": "{format} needs to be exported as JPG or PNG first.",
        "heic": "HEIC / HEIF (iPhone photo)"
      }
    }
  },
  "zh": {
    "collage": {
      "title": "批量图片拼接器",
      "subtitle": "把多张图片拼成一张适合社交平台发布的图，全程在浏览器本地完成。",
      "layouts": {
        "freeGrid": "自由网格",
        "ladder123": "1-2-3 分层",
        "nineGrid": "九宫格",
        "horizontalStrip": "横向长条",
        "verticalStrip": "纵向长条",
        "masonry": "瀑布流",
        "centerFocus": "中心聚焦",
        "radialRings": "同心环",
        "spiral": "螺旋",
        "randomScatter": "随机散点",
        "shapeStar": "星形",
        "shapeHeart": "心形",
        "shapeCircle": "圆形",
        "shapeSquare": "方形",
        "shapeTriangle": "三角形",
        "hexHoneycomb": "六边蜂窝",
        "zigzagPath": "之字路径",
        "diagonalStairs": "对角阶梯",
        "mirrorSymmetry": "镜像对称",
        "hornCurve": "羊角曲线",
        "branchingTree": "分叉树形",
        "pyramid": "金字塔",
        "concentricRings": "同心环",
        "fanBeams": "扇形光束",
        "petalRing": "花瓣环形",
        "shards": "拼片",
        "waveCurve": "波浪曲线"
      },
      "automation": {
        "open": "AI 自动化",
        "title": "页面接口",
        "note": "自动化工具通过本页面接口操作，不会绕过文件选择器。",
        "capabilities": "能力清单",
        "methods": "方法列表",
        "playwright": "Playwright 示例",
        "copy": "复制接口说明",
        "copied": "已复制"
      },
      "input": {
        "title": "1. 添加图片",
        "pickFiles": "选择图片",
        "pickFolder": "选择文件夹",
        "accepted": "已就绪 {count} 张",
        "skipped": "已跳过 {count} 个文件",
        "empty": "还没有图片——拖入文件夹或在上方选择文件。",
        "firstFrame": "动图将使用第一帧。",
        "downgraded": "过大的图片会按输出尺寸降采样。",
        "fromLink": "配置来自链接——导入图片即可渲染。",
        "sort": "排序",
        "sortModes": {
          "manual": "按添加顺序",
          "name": "按名称",
          "natural": "自然排序",
          "modified": "按修改时间",
          "random": "随机"
        },
        "restored": "已恢复上次的设置。图片不会跨访问保存——请重新添加。"
      },
      "layout": {
        "title": "2. 布局",
        "count": "{count} 张"
      },
      "output": {
        "title": "3. 输出",
        "preset": "平台尺寸",
        "custom": "自定义尺寸",
        "width": "宽度",
        "height": "高度",
        "background": "背景",
        "none": "透明",
        "gap": "间距",
        "padding": "边距",
        "radius": "圆角",
        "allowDuplicate": "允许同一张图片重复出现",
        "format": "格式",
        "count": "生成数量",
        "safeArea": "安全区",
        "spec": {
          "official": "官方规格",
          "recommended": "官方建议",
          "compatibility": "兼容预设",
          "verified": "核验于 {date}",
          "source": "来源"
        }
      },
      "action": {
        "generate": "开始生成",
        "cancel": "取消",
        "download": "下载",
        "downloadAll": "下载 ZIP",
        "reset": "重置",
        "share": "复制配置链接",
        "shared": "链接已复制",
        "shareResult": "分享",
        "sharedResult": "已分享",
        "shareFailed": "分享失败",
        "pause": "暂停",
        "resume": "继续"
      },
      "status": {
        "idle": "就绪",
        "queued": "排队中",
        "validating": "检查设置",
        "preparing": "准备图片",
        "rendering": "渲染中",
        "encoding": "编码中",
        "writing": "保存中",
        "succeeded": "完成",
        "failed": "失败",
        "cancelled": "已取消",
        "running": "处理中"
      },
      "limits": {
        "note": "上限：单边 4096 px，单张 {pixels} 百万像素。"
      },
      "error": {
        "title": "出错了",
        "code": "错误码",
        "retry": "重试"
      },
      "task": {
        "title": "任务",
        "job": "任务编号",
        "stage": "阶段",
        "progress": "进度",
        "elapsed": "已用时间",
        "eta": "剩余 {eta}",
        "calculating": "正在计算",
        "logs": "日志",
        "copy": "复制诊断",
        "copied": "已复制",
        "stalled": "浏览器已 10 秒没有响应，任务可能已卡住。",
        "downgrade": "降到 {edge}px",
        "retry": "重试（剩 {left} 次）",
        "retrying": "{seconds} 秒后重试",
        "exhausted": "重试次数已用完",
        "paused": "已暂停——正在收尾当前图片"
      },
      "directory": {
        "pick": "选择输出目录",
        "clear": "改用下载",
        "active": "正在写入 {name}",
        "unsupported": "当前浏览器不支持写目录，结果将改为下载。"
      },
      "faq": {
        "title": "常见问题",
        "q1": "支持哪些格式？",
        "a1": "输入：PNG、JPEG、WebP、GIF、APNG、SVG、AVIF、BMP；输出：PNG、JPEG、WebP。",
        "q2": "为什么不支持导出 SVG？",
        "a2": "拼图结果是位图，矢量输出只会增加风险。SVG 作为输入是完整支持的。",
        "q3": "动图会怎么处理？",
        "a3": "只使用第一帧；动画输出计划在后续版本提供。",
        "q4": "可以离线使用吗？",
        "a4": "可以：访问过一次并成功生成之后即可离线，首次访问需要联网。",
        "q5": "图片会被上传吗？",
        "a5": "不会。全部在浏览器本地完成，不发送到任何服务器。",
        "q6": "真的免费吗？",
        "a6": "免费：无需注册、无额度、无水印。"
      },
      "notice": {
        "title": "已跳过或已调整",
        "noise": "系统文件",
        "unsupported": "不支持的格式",
        "unreadable": "无法读取",
        "empty": "空文件",
        "overFileLimit": "超过 300 个文件上限",
        "overByteLimit": "超过 300 MB 上限",
        "zeroSize": "图片没有像素",
        "overPixels": "超过 4096 px / 16.8 MP，已降采样",
        "downsampled": "已按比例缩小",
        "needExport": "{format} 需要先导出为 JPG 或 PNG。",
        "heic": "HEIC / HEIF（iPhone 照片）"
      }
    }
  },
  "ja": {
    "collage": {
      "title": "画像一括コラージュメーカー",
      "subtitle": "複数の画像を1枚のSNS向け画像にまとめます。すべてブラウザ内で処理します。",
      "layouts": {
        "freeGrid": "自由グリッド",
        "ladder123": "1-2-3 ラダー",
        "nineGrid": "九分割グリッド",
        "horizontalStrip": "横ストリップ",
        "verticalStrip": "縦ストリップ",
        "masonry": "メイソンリー",
        "centerFocus": "中央フォーカス",
        "radialRings": "同心リング",
        "spiral": "スパイラル",
        "randomScatter": "ランダム配置",
        "shapeStar": "スター",
        "shapeHeart": "ハート",
        "shapeCircle": "サークル",
        "shapeSquare": "スクエア",
        "shapeTriangle": "トライアングル",
        "hexHoneycomb": "六角ハニカム",
        "zigzagPath": "ジグザグ経路",
        "diagonalStairs": "斜め階段",
        "mirrorSymmetry": "ミラー対称",
        "hornCurve": "ホーンカーブ",
        "branchingTree": "分岐ツリー",
        "pyramid": "ピラミッド",
        "concentricRings": "同心リング",
        "fanBeams": "扇形ビーム",
        "petalRing": "花びらリング",
        "shards": "シャード",
        "waveCurve": "ウェーブ"
      },
      "input": {
        "title": "1. 画像を追加",
        "pickFiles": "画像を選択",
        "pickFolder": "フォルダーを選択",
        "accepted": "{count} 枚の準備ができました",
        "skipped": "{count} 件をスキップしました",
        "empty": "画像がありません。フォルダーをドロップするか、上から選択してください。",
        "firstFrame": "アニメーション画像は先頭フレームを使用します。",
        "downgraded": "大きすぎる画像は出力サイズに縮小されます。",
        "fromLink": "リンクから設定を読み込みました。画像を追加してください。",
        "sort": "並び順",
        "sortModes": {
          "manual": "追加順",
          "name": "名前",
          "natural": "自然順",
          "modified": "更新日時",
          "random": "ランダム"
        },
        "restored": "前回の設定を復元しました。画像は保存されません。もう一度追加してください。"
      },
      "layout": {
        "title": "2. レイアウト",
        "count": "{count} 枚"
      },
      "output": {
        "title": "3. 出力",
        "preset": "プラットフォームサイズ",
        "custom": "カスタムサイズ",
        "width": "幅",
        "height": "高さ",
        "background": "背景",
        "none": "透明",
        "gap": "間隔",
        "padding": "余白",
        "radius": "角の丸み",
        "allowDuplicate": "同じ画像の重複を許可",
        "format": "形式",
        "count": "画像数",
        "safeArea": "セーフエリア",
        "spec": {
          "official": "公式仕様",
          "recommended": "公式推奨",
          "compatibility": "互換プリセット",
          "verified": "{date} に確認",
          "source": "出典"
        }
      },
      "action": {
        "generate": "生成",
        "cancel": "キャンセル",
        "download": "ダウンロード",
        "downloadAll": "ZIP をダウンロード",
        "reset": "リセット",
        "share": "設定リンクをコピー",
        "shared": "リンクをコピーしました",
        "shareResult": "共有",
        "sharedResult": "共有しました",
        "shareFailed": "共有できませんでした",
        "pause": "一時停止",
        "resume": "再開"
      },
      "status": {
        "idle": "準備完了",
        "queued": "待機中",
        "validating": "設定を確認中",
        "preparing": "画像を準備中",
        "rendering": "描画中",
        "encoding": "エンコード中",
        "writing": "保存中",
        "succeeded": "完了",
        "failed": "失敗",
        "cancelled": "キャンセル済み",
        "running": "処理中"
      },
      "limits": {
        "note": "上限：1辺 4096 px、1枚あたり {pixels} メガピクセル。"
      },
      "error": {
        "title": "問題が発生しました",
        "code": "エラーコード",
        "retry": "再試行"
      },
      "automation": {
        "open": "AI 自動化",
        "title": "ページ API",
        "note": "自動化ツールはこのページを操作します。ファイル選択は回避できません。",
        "capabilities": "機能一覧",
        "methods": "メソッド",
        "playwright": "Playwright の例",
        "copy": "契約をコピー",
        "copied": "コピーしました"
      },
      "task": {
        "title": "タスク",
        "job": "ジョブ",
        "stage": "フェーズ",
        "progress": "進捗",
        "elapsed": "経過",
        "eta": "残り {eta}",
        "calculating": "計算中",
        "logs": "ログ",
        "copy": "診断をコピー",
        "copied": "コピーしました",
        "stalled": "ブラウザから 10 秒応答がありません。タスクが停止している可能性があります。",
        "downgrade": "{edge}px に縮小",
        "retry": "再試行（残り {left} 回）",
        "retrying": "{seconds} 秒後に再試行",
        "exhausted": "再試行の上限に達しました",
        "paused": "一時停止中——現在の画像を完了します"
      },
      "directory": {
        "pick": "出力フォルダーを選択",
        "clear": "ダウンロードを使用",
        "active": "{name} に書き込み中",
        "unsupported": "このブラウザーはフォルダーに書き込めません。結果はダウンロードされます。"
      },
      "faq": {
        "title": "よくある質問",
        "q1": "どの形式に対応していますか？",
        "a1": "入力：PNG、JPEG、WebP、GIF、APNG、SVG、AVIF、BMP。出力：PNG、JPEG、WebP。",
        "q2": "SVG 出力に対応しないのはなぜですか？",
        "a2": "コラージュはビットマップです。ベクター出力はリスクを増やすだけです。SVG の入力は完全に対応しています。",
        "q3": "アニメーション画像はどうなりますか？",
        "a3": "先頭フレームのみを使用します。アニメーション出力は今後のバージョンで予定しています。",
        "q4": "オフラインで使えますか？",
        "a4": "一度アクセスして生成に成功した後は使えます。最初のアクセスにはネットワークが必要です。",
        "q5": "画像はアップロードされますか？",
        "a5": "いいえ。すべてブラウザ内で処理され、サーバーには送信されません。",
        "q6": "本当に無料ですか？",
        "a6": "はい。アカウント不要、回数制限なし、透かしなしです。"
      },
      "notice": {
        "title": "スキップ・調整",
        "noise": "システムファイル",
        "unsupported": "未対応の形式",
        "unreadable": "読み取れません",
        "empty": "空のファイル",
        "overFileLimit": "300 ファイルの上限を超過",
        "overByteLimit": "300 MB の上限を超過",
        "zeroSize": "ピクセルがありません",
        "overPixels": "4096 px / 16.8 MP を超えるため縮小",
        "downsampled": "縮小して収めました",
        "needExport": "{format} は先に JPG か PNG に書き出してください。",
        "heic": "HEIC / HEIF（iPhone の写真）"
      }
    }
  },
  "es": {
    "collage": {
      "title": "Creador de collages por lotes",
      "subtitle": "Combina muchas imágenes en una sola lista para redes sociales, todo en tu navegador.",
      "layouts": {
        "freeGrid": "Cuadrícula libre",
        "ladder123": "Escalera 1-2-3",
        "nineGrid": "Cuadrícula 3×3",
        "horizontalStrip": "Tira horizontal",
        "verticalStrip": "Tira vertical",
        "masonry": "Mosaico",
        "centerFocus": "Enfoque central",
        "radialRings": "Anillos concéntricos",
        "spiral": "Espiral",
        "randomScatter": "Dispersión aleatoria",
        "shapeStar": "Estrella",
        "shapeHeart": "Corazón",
        "shapeCircle": "Círculo",
        "shapeSquare": "Cuadrado",
        "shapeTriangle": "Triángulo",
        "hexHoneycomb": "Panal hexagonal",
        "zigzagPath": "Camino en zigzag",
        "diagonalStairs": "Escalera diagonal",
        "mirrorSymmetry": "Simetría espejo",
        "hornCurve": "Curva de cuerno",
        "branchingTree": "Árbol ramificado",
        "pyramid": "Pirámide",
        "concentricRings": "Anillos concéntricos",
        "fanBeams": "Haces en abanico",
        "petalRing": "Anillo de pétalos",
        "shards": "Fragmentos",
        "waveCurve": "Onda"
      },
      "input": {
        "title": "1. Añadir imágenes",
        "pickFiles": "Elegir imágenes",
        "pickFolder": "Elegir una carpeta",
        "accepted": "{count} imágenes listas",
        "skipped": "{count} archivos omitidos",
        "empty": "Aún no hay imágenes: arrastra una carpeta o elige archivos arriba.",
        "firstFrame": "Los archivos animados usan el primer fotograma.",
        "downgraded": "Las imágenes grandes se reducen al tamaño de salida.",
        "fromLink": "Configuración cargada desde un enlace: añade imágenes para generarla.",
        "sort": "Orden",
        "sortModes": {
          "manual": "Según se añadieron",
          "name": "Nombre",
          "natural": "Natural",
          "modified": "Fecha de modificación",
          "random": "Aleatorio"
        },
        "restored": "Se restauró la última configuración. Las imágenes no se conservan entre visitas: vuelve a añadirlas."
      },
      "layout": {
        "title": "2. Diseño",
        "count": "{count} imágenes"
      },
      "output": {
        "title": "3. Salida",
        "preset": "Tamaño de plataforma",
        "custom": "Tamaño personalizado",
        "width": "Ancho",
        "height": "Alto",
        "background": "Fondo",
        "none": "Transparente",
        "gap": "Separación",
        "padding": "Margen",
        "radius": "Radio de esquina",
        "allowDuplicate": "Permitir la misma imagen varias veces",
        "format": "Formato",
        "count": "Número de imágenes",
        "safeArea": "Área segura",
        "spec": {
          "official": "Especificación oficial",
          "recommended": "Recomendación oficial",
          "compatibility": "Preajuste compatible",
          "verified": "verificado {date}",
          "source": "Fuente"
        }
      },
      "action": {
        "generate": "Generar",
        "cancel": "Cancelar",
        "download": "Descargar",
        "downloadAll": "Descargar ZIP",
        "reset": "Restablecer",
        "share": "Copiar enlace de configuración",
        "shared": "Enlace copiado",
        "shareResult": "Compartir",
        "sharedResult": "Compartido",
        "shareFailed": "No se pudo compartir",
        "pause": "Pausar",
        "resume": "Reanudar"
      },
      "status": {
        "idle": "Listo",
        "queued": "En cola",
        "validating": "Comprobando ajustes",
        "preparing": "Preparando imágenes",
        "rendering": "Renderizando",
        "encoding": "Codificando",
        "writing": "Guardando",
        "succeeded": "Hecho",
        "failed": "Error",
        "cancelled": "Cancelado",
        "running": "Procesando"
      },
      "limits": {
        "note": "Límite: hasta 4096 px por lado y {pixels} megapíxeles por imagen."
      },
      "error": {
        "title": "Algo salió mal",
        "code": "Código de error",
        "retry": "Reintentar"
      },
      "automation": {
        "open": "Automatización con IA",
        "title": "API de la página",
        "note": "Las herramientas de automatización controlan esta página; nunca evitan el selector de archivos.",
        "capabilities": "Capacidades",
        "methods": "Métodos",
        "playwright": "Ejemplo de Playwright",
        "copy": "Copiar contrato",
        "copied": "Copiado"
      },
      "task": {
        "title": "Tarea",
        "job": "Trabajo",
        "stage": "Fase",
        "progress": "Progreso",
        "elapsed": "Transcurrido",
        "eta": "Restante {eta}",
        "calculating": "calculando",
        "logs": "Registro",
        "copy": "Copiar diagnóstico",
        "copied": "Copiado",
        "stalled": "El navegador no responde desde hace 10 segundos; la tarea puede estar bloqueada.",
        "downgrade": "Reducir a {edge}px",
        "retry": "Reintentar ({left} restantes)",
        "retrying": "Reintento en {seconds}s",
        "exhausted": "Sin reintentos disponibles",
        "paused": "En pausa: terminando la imagen actual"
      },
      "directory": {
        "pick": "Elegir carpeta de salida",
        "clear": "Usar descargas",
        "active": "Escribiendo en {name}",
        "unsupported": "Este navegador no puede escribir carpetas; los resultados se descargan."
      },
      "faq": {
        "title": "Preguntas frecuentes",
        "q1": "¿Qué formatos puedo usar?",
        "a1": "Entrada: PNG, JPEG, WebP, GIF, APNG, SVG, AVIF, BMP. Salida: PNG, JPEG, WebP.",
        "q2": "¿Por qué no se puede exportar SVG?",
        "a2": "Un collage es un mapa de bits; la salida vectorial solo añadiría riesgo. La entrada SVG sí está soportada.",
        "q3": "¿Qué pasa con las imágenes animadas?",
        "a3": "Solo se usa el primer fotograma. La salida animada llegará en una versión posterior.",
        "q4": "¿Funciona sin conexión?",
        "a4": "Sí, tras una visita con una generación correcta. La primera visita necesita red.",
        "q5": "¿Se suben mis imágenes?",
        "a5": "No. Todo se ejecuta en tu navegador; no se envía nada a un servidor.",
        "q6": "¿Es realmente gratis?",
        "a6": "Sí: sin cuenta, sin cuotas y sin marca de agua."
      },
      "notice": {
        "title": "Omitidos o ajustados",
        "noise": "Archivo del sistema",
        "unsupported": "Formato no compatible",
        "unreadable": "No se pudo leer",
        "empty": "Archivo vacío",
        "overFileLimit": "Supera el límite de 300 archivos",
        "overByteLimit": "Supera el límite de 300 MB",
        "zeroSize": "La imagen no tiene píxeles",
        "overPixels": "Más de 4096 px / 16,8 MP: reducida",
        "downsampled": "Reducida para encajar",
        "needExport": "{format} debe exportarse primero como JPG o PNG.",
        "heic": "HEIC / HEIF (foto de iPhone)"
      }
    }
  },
  "nl": {
    "collage": {
      "title": "Batch-collagemaker",
      "subtitle": "Combineer veel afbeeldingen tot één afbeelding voor social media, volledig in je browser.",
      "layouts": {
        "freeGrid": "Vrij raster",
        "ladder123": "1-2-3-ladder",
        "nineGrid": "Negenraster",
        "horizontalStrip": "Horizontale strook",
        "verticalStrip": "Verticale strook",
        "masonry": "Metselwerk",
        "centerFocus": "Middenfocus",
        "radialRings": "Concentrische ringen",
        "spiral": "Spiraal",
        "randomScatter": "Willekeurige spreiding",
        "shapeStar": "Ster",
        "shapeHeart": "Hart",
        "shapeCircle": "Cirkel",
        "shapeSquare": "Vierkant",
        "shapeTriangle": "Driehoek",
        "hexHoneycomb": "Hexagonale honingraat",
        "zigzagPath": "Zigzagpad",
        "diagonalStairs": "Diagonale trap",
        "mirrorSymmetry": "Spiegelsymmetrie",
        "hornCurve": "Hoorncurve",
        "branchingTree": "Vertakte boom",
        "pyramid": "Piramide",
        "concentricRings": "Concentrische ringen",
        "fanBeams": "Waaierbundels",
        "petalRing": "Bloembladring",
        "shards": "Scherven",
        "waveCurve": "Golf"
      },
      "input": {
        "title": "1. Afbeeldingen toevoegen",
        "pickFiles": "Afbeeldingen kiezen",
        "pickFolder": "Map kiezen",
        "accepted": "{count} afbeeldingen klaar",
        "skipped": "{count} bestanden overgeslagen",
        "empty": "Nog geen afbeeldingen — sleep een map of kies hierboven bestanden.",
        "firstFrame": "Geanimeerde bestanden gebruiken het eerste frame.",
        "downgraded": "Grote afbeeldingen worden verkleind naar de uitvoermaat.",
        "fromLink": "Configuratie geladen uit een link — voeg afbeeldingen toe.",
        "sort": "Volgorde",
        "sortModes": {
          "manual": "Zoals toegevoegd",
          "name": "Naam",
          "natural": "Natuurlijk",
          "modified": "Wijzigingsdatum",
          "random": "Willekeurig"
        },
        "restored": "Laatste instellingen hersteld. Afbeeldingen worden niet bewaard — voeg ze opnieuw toe."
      },
      "layout": {
        "title": "2. Indeling",
        "count": "{count} afbeeldingen"
      },
      "output": {
        "title": "3. Uitvoer",
        "preset": "Platformformaat",
        "custom": "Aangepast formaat",
        "width": "Breedte",
        "height": "Hoogte",
        "background": "Achtergrond",
        "none": "Transparant",
        "gap": "Tussenruimte",
        "padding": "Marge",
        "radius": "Hoekradius",
        "allowDuplicate": "Dezelfde afbeelding meerdere keren toestaan",
        "format": "Formaat",
        "count": "Aantal afbeeldingen",
        "safeArea": "Veilige zone",
        "spec": {
          "official": "Officiële specificatie",
          "recommended": "Officieel advies",
          "compatibility": "Compatibiliteitsvoorinstelling",
          "verified": "geverifieerd {date}",
          "source": "Bron"
        }
      },
      "action": {
        "generate": "Genereren",
        "cancel": "Annuleren",
        "download": "Downloaden",
        "downloadAll": "ZIP downloaden",
        "reset": "Herstellen",
        "share": "Configuratielink kopiëren",
        "shared": "Link gekopieerd",
        "shareResult": "Delen",
        "sharedResult": "Gedeeld",
        "shareFailed": "Delen mislukt",
        "pause": "Pauzeren",
        "resume": "Hervatten"
      },
      "status": {
        "idle": "Gereed",
        "queued": "In wachtrij",
        "validating": "Instellingen controleren",
        "preparing": "Afbeeldingen voorbereiden",
        "rendering": "Rendereren",
        "encoding": "Coderen",
        "writing": "Opslaan",
        "succeeded": "Klaar",
        "failed": "Mislukt",
        "cancelled": "Geannuleerd",
        "running": "Bezig"
      },
      "limits": {
        "note": "Limiet: maximaal 4096 px per zijde en {pixels} megapixels per afbeelding."
      },
      "error": {
        "title": "Er ging iets mis",
        "code": "Foutcode",
        "retry": "Opnieuw proberen"
      },
      "automation": {
        "open": "AI-automatisering",
        "title": "Pagina-API",
        "note": "Automatiseringstools besturen deze pagina; ze omzeilen nooit de bestandskiezer.",
        "capabilities": "Mogelijkheden",
        "methods": "Methoden",
        "playwright": "Playwright-voorbeeld",
        "copy": "Contract kopiëren",
        "copied": "Gekopieerd"
      },
      "task": {
        "title": "Taak",
        "job": "Taak",
        "stage": "Fase",
        "progress": "Voortgang",
        "elapsed": "Verstreken",
        "eta": "Nog {eta}",
        "calculating": "berekenen",
        "logs": "Logboek",
        "copy": "Diagnose kopiëren",
        "copied": "Gekopieerd",
        "stalled": "De browser reageert al 10 seconden niet — de taak loopt mogelijk vast.",
        "downgrade": "Verkleinen naar {edge}px",
        "retry": "Opnieuw ({left} over)",
        "retrying": "Opnieuw over {seconds}s",
        "exhausted": "Geen pogingen meer",
        "paused": "Gepauzeerd — huidige afbeelding wordt afgerond"
      },
      "directory": {
        "pick": "Uitvoermap kiezen",
        "clear": "Downloads gebruiken",
        "active": "Schrijven naar {name}",
        "unsupported": "Deze browser kan niet in mappen schrijven; resultaten worden gedownload."
      },
      "faq": {
        "title": "Veelgestelde vragen",
        "q1": "Welke formaten kan ik gebruiken?",
        "a1": "Invoer: PNG, JPEG, WebP, GIF, APNG, SVG, AVIF, BMP. Uitvoer: PNG, JPEG, WebP.",
        "q2": "Waarom is SVG-uitvoer niet mogelijk?",
        "a2": "Een collage is een bitmap; vectoruitvoer voegt alleen risico toe. SVG als invoer wordt volledig ondersteund.",
        "q3": "Wat gebeurt er met geanimeerde afbeeldingen?",
        "a3": "Alleen het eerste frame wordt gebruikt. Geanimeerde uitvoer volgt in een latere versie.",
        "q4": "Werkt het offline?",
        "a4": "Ja, na één bezoek met een geslaagde generatie. Het eerste bezoek heeft internet nodig.",
        "q5": "Worden mijn afbeeldingen geüpload?",
        "a5": "Nee. Alles gebeurt in je browser; er wordt niets naar een server gestuurd.",
        "q6": "Is het echt gratis?",
        "a6": "Ja: geen account, geen limieten, geen watermerk."
      },
      "notice": {
        "title": "Overgeslagen of aangepast",
        "noise": "Systeembestand",
        "unsupported": "Niet-ondersteund formaat",
        "unreadable": "Kon niet lezen",
        "empty": "Leeg bestand",
        "overFileLimit": "Boven de limiet van 300 bestanden",
        "overByteLimit": "Boven de limiet van 300 MB",
        "zeroSize": "Afbeelding heeft geen pixels",
        "overPixels": "Groter dan 4096 px / 16,8 MP — verkleind",
        "downsampled": "Verkleind om te passen",
        "needExport": "{format} moet eerst als JPG of PNG worden geëxporteerd.",
        "heic": "HEIC / HEIF (iPhone-foto)"
      }
    }
  },
  "ko": {
    "collage": {
      "title": "일괄 이미지 콜라주 만들기",
      "subtitle": "여러 이미지를 소셜 미디어용 한 장으로 합칩니다. 모든 처리는 브라우저에서 이루어집니다.",
      "layouts": {
        "freeGrid": "자유 그리드",
        "ladder123": "1-2-3 계단",
        "nineGrid": "3×3 그리드",
        "horizontalStrip": "가로 스트립",
        "verticalStrip": "세로 스트립",
        "masonry": "메이슨리",
        "centerFocus": "중앙 집중",
        "radialRings": "동심원",
        "spiral": "나선",
        "randomScatter": "무작위 배치",
        "shapeStar": "별",
        "shapeHeart": "하트",
        "shapeCircle": "원",
        "shapeSquare": "사각형",
        "shapeTriangle": "삼각형",
        "hexHoneycomb": "육각 벌집",
        "zigzagPath": "지그재그 경로",
        "diagonalStairs": "대각 계단",
        "mirrorSymmetry": "거울 대칭",
        "hornCurve": "뿔 곡선",
        "branchingTree": "분기 트리",
        "pyramid": "피라미드",
        "concentricRings": "동심원 링",
        "fanBeams": "부채 빔",
        "petalRing": "꽃잎 링",
        "shards": "조각",
        "waveCurve": "물결"
      },
      "input": {
        "title": "1. 이미지 추가",
        "pickFiles": "이미지 선택",
        "pickFolder": "폴더 선택",
        "accepted": "{count}장 준비됨",
        "skipped": "{count}개 파일 건너뜀",
        "empty": "이미지가 없습니다. 폴더를 끌어오거나 위에서 파일을 선택하세요.",
        "firstFrame": "움직이는 파일은 첫 프레임을 사용합니다.",
        "downgraded": "너무 큰 이미지는 출력 크기에 맞춰 축소됩니다.",
        "fromLink": "링크에서 설정을 불러왔습니다. 이미지를 추가하세요.",
        "sort": "정렬",
        "sortModes": {
          "manual": "추가한 순서",
          "name": "이름",
          "natural": "자연 정렬",
          "modified": "수정한 날짜",
          "random": "무작위"
        },
        "restored": "지난 설정을 복원했습니다. 이미지는 저장되지 않으니 다시 추가하세요."
      },
      "layout": {
        "title": "2. 배치",
        "count": "{count}장"
      },
      "output": {
        "title": "3. 출력",
        "preset": "플랫폼 크기",
        "custom": "사용자 지정 크기",
        "width": "너비",
        "height": "높이",
        "background": "배경",
        "none": "투명",
        "gap": "간격",
        "padding": "여백",
        "radius": "모서리 반경",
        "allowDuplicate": "같은 이미지 중복 허용",
        "format": "형식",
        "count": "이미지 수",
        "safeArea": "안전 영역",
        "spec": {
          "official": "공식 규격",
          "recommended": "공식 권장",
          "compatibility": "호환 프리셋",
          "verified": "{date} 확인",
          "source": "출처"
        }
      },
      "action": {
        "generate": "생성",
        "cancel": "취소",
        "download": "다운로드",
        "downloadAll": "ZIP 다운로드",
        "reset": "초기화",
        "share": "설정 링크 복사",
        "shared": "링크가 복사되었습니다",
        "shareResult": "공유",
        "sharedResult": "공유됨",
        "shareFailed": "공유 실패",
        "pause": "일시정지",
        "resume": "계속"
      },
      "status": {
        "idle": "준비됨",
        "queued": "대기 중",
        "validating": "설정 확인 중",
        "preparing": "이미지 준비 중",
        "rendering": "렌더링 중",
        "encoding": "인코딩 중",
        "writing": "저장 중",
        "succeeded": "완료",
        "failed": "실패",
        "cancelled": "취소됨",
        "running": "처리 중"
      },
      "limits": {
        "note": "제한: 한 변 4096 px, 이미지당 {pixels} 메가픽셀."
      },
      "error": {
        "title": "문제가 발생했습니다",
        "code": "오류 코드",
        "retry": "다시 시도"
      },
      "automation": {
        "open": "AI 자동화",
        "title": "페이지 API",
        "note": "자동화 도구는 이 페이지를 조작합니다. 파일 선택기를 우회하지 않습니다.",
        "capabilities": "기능 목록",
        "methods": "메서드",
        "playwright": "Playwright 예시",
        "copy": "계약 복사",
        "copied": "복사됨"
      },
      "task": {
        "title": "작업",
        "job": "작업 ID",
        "stage": "단계",
        "progress": "진행률",
        "elapsed": "경과",
        "eta": "남음 {eta}",
        "calculating": "계산 중",
        "logs": "로그",
        "copy": "진단 복사",
        "copied": "복사됨",
        "stalled": "브라우저가 10초 동안 응답하지 않습니다. 작업이 멈췄을 수 있습니다.",
        "downgrade": "{edge}px로 줄이기",
        "retry": "다시 시도 ({left}회 남음)",
        "retrying": "{seconds}초 후 재시도",
        "exhausted": "재시도 횟수 소진",
        "paused": "일시정지됨 — 현재 이미지 마무리 중"
      },
      "directory": {
        "pick": "출력 폴더 선택",
        "clear": "다운로드 사용",
        "active": "{name}에 쓰는 중",
        "unsupported": "이 브라우저는 폴더에 쓸 수 없습니다. 결과는 다운로드됩니다."
      },
      "faq": {
        "title": "자주 묻는 질문",
        "q1": "어떤 형식을 지원하나요?",
        "a1": "입력: PNG, JPEG, WebP, GIF, APNG, SVG, AVIF, BMP. 출력: PNG, JPEG, WebP.",
        "q2": "SVG 출력은 왜 지원하지 않나요?",
        "a2": "콜라주는 비트맵입니다. 벡터 출력은 위험만 늘립니다. SVG 입력은 완전히 지원합니다.",
        "q3": "움직이는 이미지는 어떻게 되나요?",
        "a3": "첫 프레임만 사용합니다. 애니메이션 출력은 이후 버전에서 제공됩니다.",
        "q4": "오프라인에서도 되나요?",
        "a4": "한 번 방문해 생성에 성공한 뒤에는 가능합니다. 첫 방문에는 네트워크가 필요합니다.",
        "q5": "이미지가 업로드되나요?",
        "a5": "아니요. 모든 처리는 브라우저에서 이루어지며 서버로 전송되지 않습니다.",
        "q6": "정말 무료인가요?",
        "a6": "네. 계정도, 할당량도, 워터마크도 없습니다."
      },
      "notice": {
        "title": "건너뛰거나 조정됨",
        "noise": "시스템 파일",
        "unsupported": "지원하지 않는 형식",
        "unreadable": "읽을 수 없음",
        "empty": "빈 파일",
        "overFileLimit": "파일 300개 한도 초과",
        "overByteLimit": "300MB 한도 초과",
        "zeroSize": "픽셀이 없습니다",
        "overPixels": "4096 px / 16.8 MP 초과 — 축소됨",
        "downsampled": "맞게 축소됨",
        "needExport": "{format}은(는) 먼저 JPG 또는 PNG로 내보내야 합니다.",
        "heic": "HEIC / HEIF (iPhone 사진)"
      }
    }
  },
  "fr": {
    "collage": {
      "title": "Créateur de collages par lots",
      "subtitle": "Combinez de nombreuses images en une seule image pour les réseaux sociaux, entièrement dans le navigateur.",
      "layouts": {
        "freeGrid": "Grille libre",
        "ladder123": "Échelle 1-2-3",
        "nineGrid": "Grille 3×3",
        "horizontalStrip": "Bandeau horizontal",
        "verticalStrip": "Bandeau vertical",
        "masonry": "Mosaïque",
        "centerFocus": "Focalisation centrale",
        "radialRings": "Anneaux concentriques",
        "spiral": "Spirale",
        "randomScatter": "Dispersion aléatoire",
        "shapeStar": "Étoile",
        "shapeHeart": "Cœur",
        "shapeCircle": "Cercle",
        "shapeSquare": "Carré",
        "shapeTriangle": "Triangle",
        "hexHoneycomb": "Nid d’abeilles",
        "zigzagPath": "Chemin en zigzag",
        "diagonalStairs": "Escalier diagonal",
        "mirrorSymmetry": "Symétrie miroir",
        "hornCurve": "Courbe en corne",
        "branchingTree": "Arbre ramifié",
        "pyramid": "Pyramide",
        "concentricRings": "Anneaux concentriques",
        "fanBeams": "Faisceaux en éventail",
        "petalRing": "Anneau de pétales",
        "shards": "Éclats",
        "waveCurve": "Vague"
      },
      "input": {
        "title": "1. Ajouter des images",
        "pickFiles": "Choisir des images",
        "pickFolder": "Choisir un dossier",
        "accepted": "{count} images prêtes",
        "skipped": "{count} fichiers ignorés",
        "empty": "Aucune image pour le moment — déposez un dossier ou choisissez des fichiers.",
        "firstFrame": "Les fichiers animés utilisent la première image.",
        "downgraded": "Les images trop grandes sont réduites à la taille de sortie.",
        "fromLink": "Configuration chargée depuis un lien — ajoutez des images.",
        "sort": "Ordre",
        "sortModes": {
          "manual": "Ordre d’ajout",
          "name": "Nom",
          "natural": "Naturel",
          "modified": "Date de modification",
          "random": "Aléatoire"
        },
        "restored": "Derniers réglages restaurés. Les images ne sont pas conservées : ajoutez-les à nouveau."
      },
      "layout": {
        "title": "2. Disposition",
        "count": "{count} images"
      },
      "output": {
        "title": "3. Sortie",
        "preset": "Taille de plateforme",
        "custom": "Taille personnalisée",
        "width": "Largeur",
        "height": "Hauteur",
        "background": "Arrière-plan",
        "none": "Transparent",
        "gap": "Espacement",
        "padding": "Marge",
        "radius": "Rayon des coins",
        "allowDuplicate": "Autoriser la même image plusieurs fois",
        "format": "Format",
        "count": "Nombre d’images",
        "safeArea": "Zone de sécurité",
        "spec": {
          "official": "Spécification officielle",
          "recommended": "Recommandation officielle",
          "compatibility": "Préréglage compatible",
          "verified": "vérifié le {date}",
          "source": "Source"
        }
      },
      "action": {
        "generate": "Générer",
        "cancel": "Annuler",
        "download": "Télécharger",
        "downloadAll": "Télécharger le ZIP",
        "reset": "Réinitialiser",
        "share": "Copier le lien de configuration",
        "shared": "Lien copié",
        "shareResult": "Partager",
        "sharedResult": "Partagé",
        "shareFailed": "Échec du partage",
        "pause": "Mettre en pause",
        "resume": "Reprendre"
      },
      "status": {
        "idle": "Prêt",
        "queued": "En file",
        "validating": "Vérification des réglages",
        "preparing": "Préparation des images",
        "rendering": "Rendu",
        "encoding": "Encodage",
        "writing": "Enregistrement",
        "succeeded": "Terminé",
        "failed": "Échec",
        "cancelled": "Annulé",
        "running": "En cours"
      },
      "limits": {
        "note": "Limite : 4096 px par côté et {pixels} mégapixels par image."
      },
      "error": {
        "title": "Une erreur est survenue",
        "code": "Code d’erreur",
        "retry": "Réessayer"
      },
      "automation": {
        "open": "Automatisation IA",
        "title": "API de la page",
        "note": "Les outils d’automatisation pilotent cette page ; ils ne contournent jamais le sélecteur de fichiers.",
        "capabilities": "Capacités",
        "methods": "Méthodes",
        "playwright": "Exemple Playwright",
        "copy": "Copier le contrat",
        "copied": "Copié"
      },
      "task": {
        "title": "Tâche",
        "job": "Tâche",
        "stage": "Étape",
        "progress": "Progression",
        "elapsed": "Écoulé",
        "eta": "Restant {eta}",
        "calculating": "calcul en cours",
        "logs": "Journal",
        "copy": "Copier le diagnostic",
        "copied": "Copié",
        "stalled": "Le navigateur ne répond pas depuis 10 secondes ; la tâche est peut-être bloquée.",
        "downgrade": "Réduire à {edge}px",
        "retry": "Réessayer ({left} restants)",
        "retrying": "Nouvel essai dans {seconds}s",
        "exhausted": "Plus de tentatives",
        "paused": "En pause — fin de l’image en cours"
      },
      "directory": {
        "pick": "Choisir le dossier de sortie",
        "clear": "Utiliser les téléchargements",
        "active": "Écriture dans {name}",
        "unsupported": "Ce navigateur ne peut pas écrire dans un dossier ; les résultats seront téléchargés."
      },
      "faq": {
        "title": "Questions fréquentes",
        "q1": "Quels formats puis-je utiliser ?",
        "a1": "Entrée : PNG, JPEG, WebP, GIF, APNG, SVG, AVIF, BMP. Sortie : PNG, JPEG, WebP.",
        "q2": "Pourquoi pas d’export SVG ?",
        "a2": "Un collage est une image bitmap ; une sortie vectorielle n’ajouterait que des risques. L’entrée SVG est prise en charge.",
        "q3": "Que deviennent les images animées ?",
        "a3": "Seule la première image est utilisée. La sortie animée est prévue pour une version ultérieure.",
        "q4": "Fonctionne-t-il hors ligne ?",
        "a4": "Oui, après une visite avec une génération réussie. La première visite nécessite un réseau.",
        "q5": "Mes images sont-elles envoyées ?",
        "a5": "Non. Tout s’exécute dans votre navigateur ; rien n’est envoyé à un serveur.",
        "q6": "Est-ce vraiment gratuit ?",
        "a6": "Oui : sans compte, sans quota, sans filigrane."
      },
      "notice": {
        "title": "Ignorés ou ajustés",
        "noise": "Fichier système",
        "unsupported": "Format non pris en charge",
        "unreadable": "Lecture impossible",
        "empty": "Fichier vide",
        "overFileLimit": "Au-delà de la limite de 300 fichiers",
        "overByteLimit": "Au-delà de la limite de 300 Mo",
        "zeroSize": "L’image n’a aucun pixel",
        "overPixels": "Plus de 4096 px / 16,8 MP — réduite",
        "downsampled": "Réduite pour tenir",
        "needExport": "{format} doit d’abord être exporté en JPG ou PNG.",
        "heic": "HEIC / HEIF (photo iPhone)"
      }
    }
  },
  "de": {
    "collage": {
      "title": "Stapel-Bildcollage-Ersteller",
      "subtitle": "Kombiniere viele Bilder zu einem Social-Media-Bild – vollständig im Browser.",
      "layouts": {
        "freeGrid": "Freies Raster",
        "ladder123": "1-2-3-Staffel",
        "nineGrid": "3×3-Raster",
        "horizontalStrip": "Horizontaler Streifen",
        "verticalStrip": "Vertikaler Streifen",
        "masonry": "Mauerwerk",
        "centerFocus": "Mittiger Fokus",
        "radialRings": "Konzentrische Ringe",
        "spiral": "Spirale",
        "randomScatter": "Zufallsstreuung",
        "shapeStar": "Stern",
        "shapeHeart": "Herz",
        "shapeCircle": "Kreis",
        "shapeSquare": "Quadrat",
        "shapeTriangle": "Dreieck",
        "hexHoneycomb": "Hex-Wabe",
        "zigzagPath": "Zickzack-Pfad",
        "diagonalStairs": "Diagonale Treppe",
        "mirrorSymmetry": "Spiegelsymmetrie",
        "hornCurve": "Hornkurve",
        "branchingTree": "Verzweigter Baum",
        "pyramid": "Pyramide",
        "concentricRings": "Konzentrische Ringe",
        "fanBeams": "Fächerstrahlen",
        "petalRing": "Blütenblattring",
        "shards": "Scherben",
        "waveCurve": "Welle"
      },
      "input": {
        "title": "1. Bilder hinzufügen",
        "pickFiles": "Bilder wählen",
        "pickFolder": "Ordner wählen",
        "accepted": "{count} Bilder bereit",
        "skipped": "{count} Dateien übersprungen",
        "empty": "Noch keine Bilder – Ordner hierher ziehen oder oben Dateien wählen.",
        "firstFrame": "Animierte Dateien verwenden das erste Einzelbild.",
        "downgraded": "Zu große Bilder werden auf die Ausgabegröße verkleinert.",
        "fromLink": "Konfiguration aus einem Link geladen – Bilder hinzufügen.",
        "sort": "Reihenfolge",
        "sortModes": {
          "manual": "Wie hinzugefügt",
          "name": "Name",
          "natural": "Natürlich",
          "modified": "Änderungsdatum",
          "random": "Zufällig"
        },
        "restored": "Letzte Einstellungen wiederhergestellt. Bilder werden nicht gespeichert – bitte erneut hinzufügen."
      },
      "layout": {
        "title": "2. Layout",
        "count": "{count} Bilder"
      },
      "output": {
        "title": "3. Ausgabe",
        "preset": "Plattformgröße",
        "custom": "Eigene Größe",
        "width": "Breite",
        "height": "Höhe",
        "background": "Hintergrund",
        "none": "Transparent",
        "gap": "Abstand",
        "padding": "Rand",
        "radius": "Eckenradius",
        "allowDuplicate": "Dasselbe Bild mehrfach zulassen",
        "format": "Format",
        "count": "Anzahl der Bilder",
        "safeArea": "Sicherheitsbereich",
        "spec": {
          "official": "Offizielle Spezifikation",
          "recommended": "Offizielle Empfehlung",
          "compatibility": "Kompatibilitäts-Voreinstellung",
          "verified": "geprüft {date}",
          "source": "Quelle"
        }
      },
      "action": {
        "generate": "Erzeugen",
        "cancel": "Abbrechen",
        "download": "Herunterladen",
        "downloadAll": "ZIP herunterladen",
        "reset": "Zurücksetzen",
        "share": "Konfigurationslink kopieren",
        "shared": "Link kopiert",
        "shareResult": "Teilen",
        "sharedResult": "Geteilt",
        "shareFailed": "Teilen fehlgeschlagen",
        "pause": "Pausieren",
        "resume": "Fortsetzen"
      },
      "status": {
        "idle": "Bereit",
        "queued": "In Warteschlange",
        "validating": "Einstellungen prüfen",
        "preparing": "Bilder vorbereiten",
        "rendering": "Rendern",
        "encoding": "Kodieren",
        "writing": "Speichern",
        "succeeded": "Fertig",
        "failed": "Fehlgeschlagen",
        "cancelled": "Abgebrochen",
        "running": "Läuft"
      },
      "limits": {
        "note": "Grenze: 4096 px pro Seite und {pixels} Megapixel pro Bild."
      },
      "error": {
        "title": "Etwas ist schiefgelaufen",
        "code": "Fehlercode",
        "retry": "Erneut versuchen"
      },
      "automation": {
        "open": "KI-Automatisierung",
        "title": "Seiten-API",
        "note": "Automatisierungswerkzeuge steuern diese Seite; sie umgehen nie die Dateiauswahl.",
        "capabilities": "Fähigkeiten",
        "methods": "Methoden",
        "playwright": "Playwright-Beispiel",
        "copy": "Vertrag kopieren",
        "copied": "Kopiert"
      },
      "task": {
        "title": "Aufgabe",
        "job": "Auftrag",
        "stage": "Phase",
        "progress": "Fortschritt",
        "elapsed": "Verstrichen",
        "eta": "Rest {eta}",
        "calculating": "wird berechnet",
        "logs": "Protokoll",
        "copy": "Diagnose kopieren",
        "copied": "Kopiert",
        "stalled": "Der Browser antwortet seit 10 Sekunden nicht – die Aufgabe hängt möglicherweise.",
        "downgrade": "Auf {edge}px verkleinern",
        "retry": "Erneut ({left} übrig)",
        "retrying": "Neuer Versuch in {seconds}s",
        "exhausted": "Keine Versuche mehr",
        "paused": "Pausiert – aktuelles Bild wird abgeschlossen"
      },
      "directory": {
        "pick": "Ausgabeordner wählen",
        "clear": "Downloads verwenden",
        "active": "Schreibe nach {name}",
        "unsupported": "Dieser Browser kann nicht in Ordner schreiben; Ergebnisse werden heruntergeladen."
      },
      "faq": {
        "title": "Häufige Fragen",
        "q1": "Welche Formate werden unterstützt?",
        "a1": "Eingabe: PNG, JPEG, WebP, GIF, APNG, SVG, AVIF, BMP. Ausgabe: PNG, JPEG, WebP.",
        "q2": "Warum kein SVG-Export?",
        "a2": "Eine Collage ist ein Bitmap; Vektorausgabe würde nur Risiken hinzufügen. SVG als Eingabe wird voll unterstützt.",
        "q3": "Was passiert mit animierten Bildern?",
        "a3": "Es wird nur das erste Einzelbild verwendet. Animierte Ausgabe ist für eine spätere Version geplant.",
        "q4": "Funktioniert es offline?",
        "a4": "Ja, nach einem Besuch mit erfolgreicher Generierung. Der erste Besuch benötigt Netz.",
        "q5": "Werden meine Bilder hochgeladen?",
        "a5": "Nein. Alles läuft im Browser; nichts wird an einen Server gesendet.",
        "q6": "Ist es wirklich kostenlos?",
        "a6": "Ja: kein Konto, keine Kontingente, kein Wasserzeichen."
      },
      "notice": {
        "title": "Übersprungen oder angepasst",
        "noise": "Systemdatei",
        "unsupported": "Nicht unterstütztes Format",
        "unreadable": "Nicht lesbar",
        "empty": "Leere Datei",
        "overFileLimit": "Über dem Limit von 300 Dateien",
        "overByteLimit": "Über dem Limit von 300 MB",
        "zeroSize": "Bild hat keine Pixel",
        "overPixels": "Größer als 4096 px / 16,8 MP — verkleinert",
        "downsampled": "Zum Einpassen verkleinert",
        "needExport": "{format} muss zuerst als JPG oder PNG exportiert werden.",
        "heic": "HEIC / HEIF (iPhone-Foto)"
      }
    }
  }
}

export default collageMessages

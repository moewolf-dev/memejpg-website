/**
 * Collage tool messages, eight locales.
 *
 * Plain data with no imports so `scripts/check-i18n.mjs` can load it directly in
 * Node and the app can merge it into the shared i18n instance at import time.
 *
 * Keys live under `collage.*`; `collage.layouts.*` holds the fifteen layout names.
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
        "shapeTriangle": "Triangle"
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
        "fromLink": "Configuration loaded from a link — add images to render it."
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
        "safeArea": "Safe area"
      },
      "action": {
        "generate": "Generate",
        "cancel": "Cancel",
        "download": "Download",
        "downloadAll": "Download ZIP",
        "reset": "Reset",
        "share": "Copy config link",
        "shared": "Link copied"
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
        "cancelled": "Cancelled"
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
        "copied": "Copied"
      },
      "directory": {
        "pick": "Choose output folder",
        "clear": "Use downloads",
        "active": "Writing to {name}",
        "unsupported": "This browser cannot write folders; results download instead."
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
        "shapeTriangle": "三角形"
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
        "fromLink": "配置来自链接——导入图片即可渲染。"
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
        "safeArea": "安全区"
      },
      "action": {
        "generate": "开始生成",
        "cancel": "取消",
        "download": "下载",
        "downloadAll": "下载 ZIP",
        "reset": "重置",
        "share": "复制配置链接",
        "shared": "链接已复制"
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
        "cancelled": "已取消"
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
        "copied": "已复制"
      },
      "directory": {
        "pick": "选择输出目录",
        "clear": "改用下载",
        "active": "正在写入 {name}",
        "unsupported": "当前浏览器不支持写目录，结果将改为下载。"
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
        "shapeTriangle": "トライアングル"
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
        "fromLink": "リンクから設定を読み込みました。画像を追加してください。"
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
        "safeArea": "セーフエリア"
      },
      "action": {
        "generate": "生成",
        "cancel": "キャンセル",
        "download": "ダウンロード",
        "downloadAll": "ZIP をダウンロード",
        "reset": "リセット",
        "share": "設定リンクをコピー",
        "shared": "リンクをコピーしました"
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
        "cancelled": "キャンセル済み"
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
        "copied": "コピーしました"
      },
      "directory": {
        "pick": "出力フォルダーを選択",
        "clear": "ダウンロードを使用",
        "active": "{name} に書き込み中",
        "unsupported": "このブラウザーはフォルダーに書き込めません。結果はダウンロードされます。"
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
        "shapeTriangle": "Triángulo"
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
        "fromLink": "Configuración cargada desde un enlace: añade imágenes para generarla."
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
        "safeArea": "Área segura"
      },
      "action": {
        "generate": "Generar",
        "cancel": "Cancelar",
        "download": "Descargar",
        "downloadAll": "Descargar ZIP",
        "reset": "Restablecer",
        "share": "Copiar enlace de configuración",
        "shared": "Enlace copiado"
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
        "cancelled": "Cancelado"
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
        "copied": "Copiado"
      },
      "directory": {
        "pick": "Elegir carpeta de salida",
        "clear": "Usar descargas",
        "active": "Escribiendo en {name}",
        "unsupported": "Este navegador no puede escribir carpetas; los resultados se descargan."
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
        "shapeTriangle": "Driehoek"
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
        "fromLink": "Configuratie geladen uit een link — voeg afbeeldingen toe."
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
        "safeArea": "Veilige zone"
      },
      "action": {
        "generate": "Genereren",
        "cancel": "Annuleren",
        "download": "Downloaden",
        "downloadAll": "ZIP downloaden",
        "reset": "Herstellen",
        "share": "Configuratielink kopiëren",
        "shared": "Link gekopieerd"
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
        "cancelled": "Geannuleerd"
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
        "copied": "Gekopieerd"
      },
      "directory": {
        "pick": "Uitvoermap kiezen",
        "clear": "Downloads gebruiken",
        "active": "Schrijven naar {name}",
        "unsupported": "Deze browser kan niet in mappen schrijven; resultaten worden gedownload."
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
        "shapeTriangle": "삼각형"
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
        "fromLink": "링크에서 설정을 불러왔습니다. 이미지를 추가하세요."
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
        "safeArea": "안전 영역"
      },
      "action": {
        "generate": "생성",
        "cancel": "취소",
        "download": "다운로드",
        "downloadAll": "ZIP 다운로드",
        "reset": "초기화",
        "share": "설정 링크 복사",
        "shared": "링크가 복사되었습니다"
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
        "cancelled": "취소됨"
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
        "copied": "복사됨"
      },
      "directory": {
        "pick": "출력 폴더 선택",
        "clear": "다운로드 사용",
        "active": "{name}에 쓰는 중",
        "unsupported": "이 브라우저는 폴더에 쓸 수 없습니다. 결과는 다운로드됩니다."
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
        "shapeTriangle": "Triangle"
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
        "fromLink": "Configuration chargée depuis un lien — ajoutez des images."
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
        "safeArea": "Zone de sécurité"
      },
      "action": {
        "generate": "Générer",
        "cancel": "Annuler",
        "download": "Télécharger",
        "downloadAll": "Télécharger le ZIP",
        "reset": "Réinitialiser",
        "share": "Copier le lien de configuration",
        "shared": "Lien copié"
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
        "cancelled": "Annulé"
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
        "copied": "Copié"
      },
      "directory": {
        "pick": "Choisir le dossier de sortie",
        "clear": "Utiliser les téléchargements",
        "active": "Écriture dans {name}",
        "unsupported": "Ce navigateur ne peut pas écrire dans un dossier ; les résultats seront téléchargés."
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
        "shapeTriangle": "Dreieck"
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
        "fromLink": "Konfiguration aus einem Link geladen – Bilder hinzufügen."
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
        "safeArea": "Sicherheitsbereich"
      },
      "action": {
        "generate": "Erzeugen",
        "cancel": "Abbrechen",
        "download": "Herunterladen",
        "downloadAll": "ZIP herunterladen",
        "reset": "Zurücksetzen",
        "share": "Konfigurationslink kopieren",
        "shared": "Link kopiert"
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
        "cancelled": "Abgebrochen"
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
        "copied": "Kopiert"
      },
      "directory": {
        "pick": "Ausgabeordner wählen",
        "clear": "Downloads verwenden",
        "active": "Schreibe nach {name}",
        "unsupported": "Dieser Browser kann nicht in Ordner schreiben; Ergebnisse werden heruntergeladen."
      }
    }
  }
}

export default collageMessages

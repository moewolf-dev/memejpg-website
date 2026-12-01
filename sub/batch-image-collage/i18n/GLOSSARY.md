# 术语表（collage.*）

> 目的：8 种语言对同一批术语保持一致，避免"九宫格"在德语里被译成三种说法。
> 新增或修改文案时必须先查本表；表里没有的先补一行再翻译。

## 核心术语

| 概念 | en | zh | ja | ko | es | fr | de | nl |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Collage | Collage | 拼接 / 拼图 | コラージュ | 콜라주 | Collage | Collage | Collage | Collage |
| Layout | Layout | 布局 | レイアウト | 배치 | Diseño | Disposition | Layout | Indeling |
| Output | Output | 输出 | 出力 | 출력 | Salida | Sortie | Ausgabe | Uitvoer |
| Slot / cell | Slot | 槽位 | スロット | 슬롯 | Hueco | Emplacement | Platz | Vak |
| Gap | Gap | 间距 | 間隔 | 간격 | Separación | Espacement | Abstand | Tussenruimte |
| Padding | Padding | 边距 | 余白 | 여백 | Margen | Marge | Rand | Marge |
| Corner radius | Corner radius | 圆角 | 角の丸み | 모서리 반경 | Radio de esquina | Rayon des coins | Eckenradius | Hoekradius |
| Preset | Preset | 预设 | プリセット | 프리셋 | Preajuste / Tamaño | Préréglage | Voreinstellung | Voorinstelling |
| Batch | Batch | 批量 | 一括 | 일괄 | Por lotes | Par lots | Stapel | Batch |
| Seed | Seed | 种子 | シード | 시드 | Semilla | Graine | Startwert | Seed |
| Frame (first) | First frame | 首帧 | 先頭フレーム | 첫 프레임 | Primer fotograma | Première image | Erstes Einzelbild | Eerste frame |
| Transparent | Transparent | 透明 | 透明 | 투명 | Transparente | Transparent | Transparent | Transparant |
| Safe area | Safe area | 安全区 | セーフエリア | 안전 영역 | Área segura | Zone de sécurité | Sicherheitsbereich | Veilige zone |

## 布局名称（15 个 P0 布局）

固定译法，不要在 UI 里临时意译：

| id | en | zh | ja | ko |
| --- | --- | --- | --- | --- |
| free-grid | Free grid | 自由网格 | 自由グリッド | 자유 그리드 |
| ladder-123 | 1-2-3 ladder | 1-2-3 分层 | 1-2-3 ラダー | 1-2-3 계단 |
| nine-grid | Nine grid | 九宫格 | 九分割グリッド | 3×3 그리드 |
| horizontal-strip | Horizontal strip | 横向长条 | 横ストリップ | 가로 스트립 |
| vertical-strip | Vertical strip | 纵向长条 | 縦ストリップ | 세로 스트립 |
| masonry | Masonry | 瀑布流 | メイソンリー | 메이슨리 |
| center-focus | Center focus | 中心聚焦 | 中央フォーカス | 중앙 집중 |
| radial-rings | Concentric rings | 同心环 | 同心リング | 동심원 |
| spiral | Spiral | 螺旋 | スパイラル | 나선 |
| random-scatter | Random scatter | 随机散点 | ランダム配置 | 무작위 배치 |
| shape-star | Star | 星形 | スター | 별 |
| shape-heart | Heart | 心形 | ハート | 하트 |
| shape-circle | Circle | 圆形 | サークル | 원 |
| shape-square | Square | 方形 | スクエア | 사각형 |
| shape-triangle | Triangle | 三角形 | トライアングル | 삼각형 |

## 禁止事项

1. **不要把技术错误码翻译成自然语言。** `COL-2002` 在所有语言里都显示为 `COL-2002`。
2. **不要翻译品牌与格式名**：`MemeJPG`、`PNG`、`JPEG`、`WebP`、`ZIP`、`Playwright`。
3. **不要给占位符加空格或改名**：`{count}` 必须原样保留，否则 `npm run i18n:check` 会失败。
4. **不要在文案里写死像素上限**：用 `{pixels}` 占位符，数字来自 `limits`。

## 维护流程

1. 新增 key → 先改 `en`（唯一基准）→ 再补其余 7 种。
2. 运行 `npm run i18n:check`（CI 也会跑）。
3. 若某个词在某种语言里确实与英文同形（如法语 `Format`），把它加进 `scripts/check-i18n.mjs` 的 `COGNATE_ALLOWLIST`，并在此表备注。
4. 修改已有术语必须同步更新本表，否则视为未完成。

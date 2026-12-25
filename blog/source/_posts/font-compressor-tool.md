---
title: Online Font Compressor Tool - Subset TTF, OTF and WOFF Fonts in Your Browser
date: 2024-12-19 13:00:00
categories:
  - Online Tools
  - Web Development
tags:
  - Font Compression
  - Web Fonts
  - Performance Optimization
  - File Size Reduction
  - Typography
---

Cut a font down to just the characters you need. Upload a TTF, OTF or WOFF font, enter your text and download a smaller subset as OTF or WOFF. Subsetting happens in your browser — the font is never uploaded.

<!-- more -->

## English

**Tool: [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

### What it does

Creates a smaller subset of a font that contains only the characters you need, entirely in your browser. Upload a font, type the text to keep, and download the result as OTF and/or WOFF.

### Key features

- **Character subsetting** — keep exactly the characters you enter plus `.notdef`; characters the font lacks are skipped and shown in the character preview.
- **Input TTF, OTF or WOFF** — WOFF2 input is not supported.
- **OTF + WOFF output** — a TTF input is re-encoded as OpenType/CFF, so the download is `.otf`; WOFF is a real WOFF 1.0 wrapper.
- **Live font preview** — test your own sample text with the uploaded font (the preview shows the original, not the subset).
- **Preset character sets** — add digits, Latin letters, punctuation, common symbols or common Chinese characters with one click.

### How to use

1. Drop a `.ttf`, `.otf` or `.woff` file or choose it with the file picker.
2. Type or paste the characters you want to keep, or use a preset.
3. Tick OTF and/or WOFF, press **Process Font** and download each result.

### Privacy and limits

Fonts stay on your device; the page's Google Analytics script does not receive font data, and results exist in memory until you close or reload the page. The subset does not preserve OpenType layout features (kerning, ligatures, GSUB/GPOS), variable-font axes or colour/bitmap tables, so verify complex scripts in the target browser before shipping. WOFF2, EOT and SVG outputs are not produced. Large fonts are limited by device memory; the automation API caps text at 200,000 characters.

**Tool URL: [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

---

## 中文

**工具：[fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

### 工具简介

在浏览器内生成只包含所需字符的字体子集。上传字体、输入要保留的文字，即可下载 OTF 和/或 WOFF 格式的结果。

### 主要功能

- **字符子集化**：只保留你输入的字符以及 `.notdef`；原字体缺少的字符会被跳过，并在字符预览中标记。
- **支持 TTF、OTF、WOFF 输入**：不支持 WOFF2 输入。
- **OTF 与 WOFF 输出**：TTF 输入会被重新编码为 OpenType/CFF，因此下载为 `.otf`；WOFF 是真正的 WOFF 1.0 封装。
- **字体实时预览**：用上传的字体测试示例文字（预览显示的是原字体，不是子集）。
- **预设字符集**：一键加入数字、拉丁字母、标点、常用符号或常用汉字。

### 使用方法

1. 拖入 `.ttf`、`.otf` 或 `.woff` 文件，或通过文件选择器选择。
2. 输入或粘贴要保留的字符，也可以使用预设。
3. 勾选 OTF 和/或 WOFF，点击 **Process Font**，逐个下载结果。

### 隐私与限制

字体不会离开你的设备；页面的 Google Analytics 脚本不会收到字体数据，结果只保留在内存中，关闭或刷新页面即消失。子集不会保留 OpenType 排版特性（字距调整、连字、GSUB/GPOS）、可变字体轴或彩色/位图表，因此在发布前请在目标浏览器中测试复杂文字。不提供 WOFF2、EOT 或 SVG 输出。大字体受设备内存限制；自动化 API 对文本上限为 200,000 个字符。

**工具地址：[fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

---

## 日本語

**ツール：[fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

### 概要

必要な文字だけを含むフォントのサブセットをブラウザ内で作成します。フォントをアップロードし、残したい文字を入力すると、OTF および／または WOFF でダウンロードできます。

### 主な機能

- **文字のサブセット化**：入力した文字と `.notdef` だけを残します。フォントにない文字はスキップされ、文字プレビューで確認できます。
- **入力は TTF・OTF・WOFF**：WOFF2 の入力には対応しません。
- **OTF と WOFF の出力**：TTF 入力は OpenType/CFF に再エンコードされ `.otf` として保存されます。WOFF は実際の WOFF 1.0 ラッパーです。
- **フォントのライブプレビュー**：アップロードしたフォントで任意の文字列を確認できます（プレビューはサブセットではなく元のフォント）。
- **プリセット文字セット**：数字、ラテン文字、約物、一般的な記号、よく使う漢字をワンクリックで追加。

### 使い方

1. `.ttf`、`.otf`、`.woff` ファイルをドロップするか、ファイルピッカーで選びます。
2. 残したい文字を入力・貼り付けするか、プリセットを使います。
3. OTF と／または WOFF にチェックを入れ、**Process Font** を押して各結果をダウンロードします。

### プライバシーと制限

フォントは端末の外に出ず、Google Analytics スクリプトにもフォントデータは渡されません。結果はメモリ上にのみ存在し、ページを閉じるか更新すると消えます。サブセットでは OpenType のレイアウト機能（カーニング、合字、GSUB/GPOS）、可変フォントの軸、カラー／ビットマップテーブルは保持されないため、複雑なスクリプトは公開前にブラウザで確認してください。WOFF2・EOT・SVG の出力はありません。大きなフォントはメモリに依存し、自動化 API のテキスト上限は 200,000 文字です。

**ツール URL：[fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

---

## Español

**Herramienta: [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

### Qué hace

Crea un subconjunto más pequeño de una fuente que contiene solo los caracteres que necesitas, todo en tu navegador. Sube una fuente, escribe el texto que quieres conservar y descarga el resultado como OTF y/o WOFF.

### Funciones principales

- **Subconjunto de caracteres** — conserva exactamente los caracteres que escribes más `.notdef`; los que la fuente no tiene se omiten y se marcan en la vista previa.
- **Entrada TTF, OTF o WOFF** — la entrada WOFF2 no es compatible.
- **Salida OTF + WOFF** — una entrada TTF se recodifica como OpenType/CFF, así que se descarga como `.otf`; WOFF es una auténtica envoltura WOFF 1.0.
- **Vista previa en vivo** — prueba tu propio texto con la fuente subida (la vista previa muestra la original, no el subconjunto).
- **Juegos de caracteres predefinidos** — añade cifras, letras latinas, puntuación, símbolos comunes o caracteres chinos comunes con un clic.

### Cómo se usa

1. Arrastra un archivo `.ttf`, `.otf` o `.woff` o elígelo con el selector.
2. Escribe o pega los caracteres que quieres conservar, o usa un preajuste.
3. Marca OTF y/o WOFF, pulsa **Process Font** y descarga cada resultado.

### Privacidad y límites

Las fuentes no salen de tu dispositivo; el script de Google Analytics no recibe datos de la fuente y los resultados solo viven en memoria hasta cerrar o recargar la página. El subconjunto no conserva las características de composición OpenType (kerning, ligaduras, GSUB/GPOS), los ejes de fuente variable ni las tablas de color/bitmap, así que comprueba los idiomas complejos en el navegador de destino antes de publicarlos. No se genera WOFF2, EOT ni SVG. Las fuentes grandes dependen de la memoria y la API de automatización limita el texto a 200.000 caracteres.

**URL de la herramienta: [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

---

## Nederlands

**Tool: [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

### Wat het doet

Maakt een kleinere subset van een lettertype met alleen de tekens die je nodig hebt, volledig in je browser. Upload een lettertype, typ de tekst die je wilt behouden en download het resultaat als OTF en/of WOFF.

### Belangrijkste functies

- **Tekensubset** — behoudt precies de ingevoerde tekens plus `.notdef`; ontbrekende tekens worden overgeslagen en in het tekensvoorbeeld gemarkeerd.
- **Invoer TTF, OTF of WOFF** — WOFF2-invoer wordt niet ondersteund.
- **OTF + WOFF-uitvoer** — TTF-invoer wordt opnieuw gecodeerd als OpenType/CFF, dus de download is `.otf`; WOFF is een echte WOFF 1.0-wrapper.
- **Live lettertypevoorbeeld** — test je eigen tekst met het geüploade lettertype (het voorbeeld toont het origineel, niet de subset).
- **Vooraf ingestelde tekensets** — voeg cijfers, Latijnse letters, leestekens, veelgebruikte symbolen of veelgebruikte Chinese tekens toe met één klik.

### Zo gebruik je het

1. Sleep een `.ttf`-, `.otf`- of `.woff`-bestand of kies het via de bestandskeuze.
2. Typ of plak de tekens die je wilt behouden, of gebruik een preset.
3. Vink OTF en/of WOFF aan, klik op **Process Font** en download elk resultaat.

### Privacy en beperkingen

Lettertypen blijven op je apparaat; het Google Analytics-script ontvangt geen lettergegevens en resultaten staan alleen in het geheugen tot je de pagina sluit of vernieuwt. De subset behoudt geen OpenType-layoutfuncties (spatiëring, ligaturen, GSUB/GPOS), variabele assen of kleur-/bitmaptabellen, dus test complexe schriften in de doelbrowser voordat je ze publiceert. WOFF2, EOT en SVG worden niet gemaakt. Grote lettertypen zijn afhankelijk van het geheugen en de automatiserings-API staat maximaal 200.000 tekens toe.

**Tool-URL: [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

---

## 한국어

**도구: [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

### 기능 소개

필요한 문자만 담은 더 작은 폰트 하위 집합을 브라우저 안에서 만듭니다. 폰트를 업로드하고 유지할 텍스트를 입력한 뒤 OTF 및/또는 WOFF로 내려받습니다.

### 주요 기능

- **문자 하위 집합** — 입력한 문자와 `.notdef`만 유지합니다. 폰트에 없는 문자는 건너뛰며 문자 미리보기에 표시됩니다.
- **TTF, OTF, WOFF 입력** — WOFF2 입력은 지원하지 않습니다.
- **OTF + WOFF 출력** — TTF 입력은 OpenType/CFF로 다시 인코딩되어 `.otf`로 저장됩니다. WOFF는 실제 WOFF 1.0 래퍼입니다.
- **실시간 폰트 미리보기** — 업로드한 폰트로 원하는 문장을 확인합니다 (미리보기는 하위 집합이 아닌 원본 폰트).
- **문자 집합 프리셋** — 숫자, 라틴 문자, 문장 부호, 흔한 기호, 흔한 한자를 한 번에 추가합니다.

### 사용 방법

1. `.ttf`, `.otf`, `.woff` 파일을 끌어다 놓거나 파일 선택기로 고릅니다.
2. 유지할 문자를 입력하거나 붙여넣고, 필요하면 프리셋을 씁니다.
3. OTF 및/또는 WOFF를 체크하고 **Process Font**를 누른 뒤 각각 내려받습니다.

### 개인정보 보호 및 제한

폰트는 기기를 떠나지 않으며 Google Analytics 스크립트에도 폰트 데이터가 전달되지 않습니다. 결과는 메모리에만 있어 페이지를 닫거나 새로고침하면 사라집니다. 하위 집합은 OpenType 레이아웃 기능(커닝, 합자, GSUB/GPOS), 가변 폰트 축, 색상/비트맵 테이블을 보존하지 않으므로 복잡한 문자 체계는 배포 전에 대상 브라우저에서 확인하세요. WOFF2, EOT, SVG 출력은 없습니다. 큰 폰트는 메모리에 좌우되며 자동화 API의 텍스트 한도는 200,000자입니다.

**도구 URL: [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

---

## Français

**Outil : [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

### Ce que fait l'outil

Crée un sous-ensemble plus léger d'une police ne contenant que les caractères dont vous avez besoin, entièrement dans votre navigateur. Téléversez une police, saisissez le texte à conserver, puis téléchargez le résultat en OTF et/ou WOFF.

### Fonctionnalités principales

- **Sous-ensemble de caractères** — conserve exactement les caractères saisis plus `.notdef` ; ceux absents de la police sont ignorés et signalés dans l'aperçu.
- **Entrée TTF, OTF ou WOFF** — l'entrée WOFF2 n'est pas prise en charge.
- **Sortie OTF + WOFF** — une entrée TTF est réencodée en OpenType/CFF, d'où un téléchargement `.otf` ; WOFF est un véritable conteneur WOFF 1.0.
- **Aperçu en direct** — testez votre propre texte avec la police importée (l'aperçu montre l'originale, pas le sous-ensemble).
- **Jeux de caractères préréglés** — ajoutez chiffres, lettres latines, ponctuation, symboles courants ou caractères chinois courants en un clic.

### Comment l'utiliser

1. Déposez un fichier `.ttf`, `.otf` ou `.woff` ou choisissez-le via le sélecteur.
2. Saisissez ou collez les caractères à conserver, ou utilisez un préréglage.
3. Cochez OTF et/ou WOFF, cliquez sur **Process Font** et téléchargez chaque résultat.

### Confidentialité et limites

Les polices restent sur votre appareil ; le script Google Analytics ne reçoit aucune donnée de police et les résultats ne vivent en mémoire que jusqu'à la fermeture ou au rechargement. Le sous-ensemble ne conserve pas les fonctions de mise en page OpenType (crénage, ligatures, GSUB/GPOS), les axes variables ni les tables de couleur/bitmap : vérifiez les écritures complexes dans le navigateur cible avant de les publier. WOFF2, EOT et SVG ne sont pas produits. Les grosses polices dépendent de la mémoire et l'API d'automatisation limite le texte à 200 000 caractères.

**URL de l'outil : [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

---

## Deutsch

**Tool: [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

### Was das Tool macht

Erstellt eine kleinere Teilmenge einer Schrift, die nur die benötigten Zeichen enthält – komplett im Browser. Lade eine Schrift hoch, tippe den zu behaltenden Text ein und lade das Ergebnis als OTF und/oder WOFF herunter.

### Hauptfunktionen

- **Zeichen-Subset** – behält genau die eingegebenen Zeichen plus `.notdef`; Zeichen, die die Schrift nicht hat, werden übersprungen und in der Zeichenvorschau markiert.
- **Eingabe TTF, OTF oder WOFF** – WOFF2 als Eingabe wird nicht unterstützt.
- **OTF- und WOFF-Ausgabe** – TTF-Eingaben werden als OpenType/CFF neu kodiert, daher der Download `.otf`; WOFF ist ein echter WOFF-1.0-Container.
- **Live-Schriftvorschau** – teste eigenen Text mit der hochgeladenen Schrift (die Vorschau zeigt die Original-Schrift, nicht das Subset).
- **Zeichensatz-Vorlagen** – füge Ziffern, lateinische Buchstaben, Satzzeichen, gängige Symbole oder häufige chinesische Zeichen per Klick hinzu.

### So funktioniert's

1. Ziehe eine `.ttf`-, `.otf`- oder `.woff`-Datei hinein oder wähle sie über die Dateiauswahl.
2. Tippe oder füge die zu behaltenden Zeichen ein oder nutze eine Vorlage.
3. Hake OTF und/oder WOFF an, klicke auf **Process Font** und lade jedes Ergebnis herunter.

### Datenschutz und Grenzen

Schriften verlassen dein Gerät nicht; das Google-Analytics-Skript erhält keine Schriftdaten und Ergebnisse liegen nur im Speicher bis zum Schließen oder Neuladen. Das Subset bewahrt keine OpenType-Layoutfunktionen (Kerning, Ligaturen, GSUB/GPOS), variable Achsen oder Farb-/Bitmap-Tabellen – prüfe komplexe Schriften vor dem Einsatz im Zielbrowser. WOFF2, EOT und SVG werden nicht erzeugt. Große Schriften hängen vom Speicher ab und die Automatisierungs-API begrenzt den Text auf 200.000 Zeichen.

**Tool-URL: [fontcompressor.memejpg.com](https://fontcompressor.memejpg.com)**

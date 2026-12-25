---
title: Online Color Tone Editor - Adjust Photo Colors and Batch Export JPEG
date: 2026-02-03 10:30:00
categories:
  - Online Tools
  - Image Processing
tags:
  - Color Tone
  - Color Correction
  - Photo Editing
  - Batch Processing
  - JPEG
---

Adjust the colour tone of your photos with ten controls and ten presets, preview changes live and batch export JPEG files. Everything runs locally in your browser.

<!-- more -->

## English

**Tool: [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

### What it does

Adjusts the colour tone of your photos with ten controls — one at a time or as a batch — and exports JPEG files. Everything happens in your browser: images are drawn to a canvas and processed locally.

### Key features

- **Ten controls** — Brightness, Contrast, Saturation, Vibrance, Hue, Temperature, Tint, Exposure, Highlights and Shadows; nine range from −100 to 100 and Hue from −180 to 180.
- **Ten presets** — Original, Warm Vintage, Cool Modern, High Contrast, Soft Portrait, Vibrant Landscape, Black & White, Sunset Glow, Film Grain and Bright & Airy.
- **Live preview and cancel** — the preview updates after each change, and Cancel stops the batch at the next file boundary.
- **Custom presets** — save the current look as a custom preset; it stays in this browser's localStorage.
- **JPEG export** — download one `_processed.jpg` or use Download All for a ZIP; output is always JPEG at quality 0.9 and original dimensions.

### How to use

1. Open the editor and click **Select Images**; add more with **Add More**.
2. Pick a preset or move the sliders and check the preview.
3. Optionally save the look with **Save as Custom Preset**.
4. Use **Download** per image, or **Download All** (a ZIP when several images exist).

### Privacy and limits

Images never leave the device — they are read with `URL.createObjectURL` and drawn to a canvas. The only persistent data is your custom presets. Results live in page memory and disappear on reload. There is no hard file-count limit, but large batches depend on device memory and images are processed at original resolution. Output is JPEG only (quality 0.9), so PNG/WebP transparency is lost; there is no crop, resize, format choice or EXIF rotation beyond what the browser does.

**Tool URL: [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

---

## 中文

**工具：[memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

### 工具简介

用十个控件调整照片色调，可以逐张处理，也可以批量处理，并导出 JPEG 文件。全部在浏览器内完成：图片绘制到画布后在本地处理。

### 主要功能

- **十个控件**：亮度、对比度、饱和度、自然饱和度、色相、色温、色调、曝光、高光、阴影；其中九项范围 -100 到 100，色相为 -180 到 180。
- **十种预设**：原图、温暖复古、清冷现代、高对比度、柔和人像、鲜艳风景、黑白、日落余晖、胶片颗粒、明亮通透。
- **实时预览与取消**：每次修改后预览自动更新；取消会在下一个文件边界停止批量任务。
- **自定义预设**：可将当前效果保存为自定义预设，保存在当前浏览器的 localStorage 中。
- **JPEG 导出**：下载单张 `_processed.jpg`，或用“全部下载”打包 ZIP；输出始终为质量 0.9 的 JPEG，保持原始尺寸。

### 使用方法

1. 打开编辑器并点击 **Select Images**，用 **Add More** 添加更多图片。
2. 选择预设或移动滑块，并查看预览。
3. 可选：用 **Save as Custom Preset** 保存当前效果。
4. 用 **Download** 下载单张，或用 **Download All**（多张时生成 ZIP）。

### 隐私与限制

图片不会离开设备：它们通过 `URL.createObjectURL` 读取并绘制到画布。唯一持久保存的是自定义预设。结果只存在页面内存中，刷新即消失。没有硬性文件数量限制，但大批量受设备内存影响，且按原始分辨率处理。输出只能是 JPEG（质量 0.9），所以 PNG/WebP 的透明通道会丢失；没有裁剪、缩放或格式选择，也没有超出浏览器本身行为的 EXIF 旋转处理。

**工具地址：[memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

---

## 日本語

**ツール：[memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

### 概要

10 個のコントロールで写真の色調を調整し、1 枚ずつでもバッチでも JPEG として書き出せます。すべてブラウザ内で、画像をキャンバスに描画してローカルに処理します。

### 主な機能

- **10 個のコントロール**：明るさ、コントラスト、彩度、自然な彩度、色相、色温度、色合い、露出、ハイライト、シャドウ。9 項目は -100〜100、色相は -180〜180 です。
- **10 個のプリセット**：オリジナル、ウォームヴィンテージ、クールモダン、ハイコントラスト、ソフトポートレート、ビビッドランドスケープ、モノクロ、サンセットグロウ、フィルムグレイン、ブライト＆エアリー。
- **ライブプレビューとキャンセル**：変更のたびにプレビューが更新され、キャンセルは次のファイル境界でバッチを止めます。
- **カスタムプリセット**：現在の見た目を保存でき、このブラウザの localStorage に残ります。
- **JPEG 書き出し**：`_processed.jpg` を 1 枚ずつ、または Download All で ZIP にして保存。出力は常に画質 0.9 の JPEG で、元の寸法を保ちます。

### 使い方

1. エディターを開き **Select Images** をクリック、**Add More** で画像を追加します。
2. プリセットを選ぶかスライダーを動かし、プレビューを確認します。
3. 必要なら **Save as Custom Preset** で保存します。
4. **Download** で 1 枚ずつ、**Download All** でまとめて保存します（複数なら ZIP）。

### プライバシーと制限

画像は端末の外に出ません。`URL.createObjectURL` で読み込み、キャンバスに描画します。永続的に保存されるのはカスタムプリセットだけです。結果はページのメモリ内にのみあり、更新すると消えます。ファイル数の上限はありませんが、大きなバッチは端末のメモリに依存し、元の解像度で処理されます。出力は JPEG のみ（画質 0.9）なので PNG/WebP の透過は失われ、トリミング、リサイズ、形式選択、ブラウザ標準を超える EXIF 回転には対応しません。

**ツール URL：[memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

---

## Español

**Herramienta: [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

### Qué hace

Ajusta la tonalidad de tus fotos con diez controles, de una en una o por lotes, y exporta archivos JPEG. Todo ocurre en el navegador: las imágenes se dibujan en un lienzo y se procesan en local.

### Funciones principales

- **Diez controles** — Brillo, Contraste, Saturación, Intensidad, Tono, Temperatura, Matiz, Exposición, Luces y Sombras; nueve van de −100 a 100 y el Tono de −180 a 180.
- **Diez ajustes predefinidos** — Original, Vintage cálido, Moderno frío, Alto contraste, Retrato suave, Paisaje vibrante, Blanco y negro, Resplandor del atardecer, Grano de película y Brillante y aireado.
- **Vista previa en vivo y cancelar** — la vista previa se actualiza tras cada cambio y Cancelar detiene el lote al siguiente archivo.
- **Ajustes propios** — guarda el aspecto actual como ajuste personalizado; queda en el localStorage de este navegador.
- **Exportación JPEG** — descarga un archivo `_processed.jpg` o usa Descargar todo para un ZIP; la salida es siempre JPEG con calidad 0.9 y las dimensiones originales.

### Cómo se usa

1. Abre el editor y pulsa **Select Images**; añade más con **Add More**.
2. Elige un ajuste o mueve los controles y revisa la vista previa.
3. Opcionalmente guarda el aspecto con **Save as Custom Preset**.
4. Usa **Download** por imagen o **Download All** (un ZIP si hay varias).

### Privacidad y límites

Las imágenes no salen del dispositivo: se leen con `URL.createObjectURL` y se dibujan en un lienzo. El único dato persistente son tus ajustes personalizados. Los resultados viven en la memoria de la página y desaparecen al recargar. No hay límite fijo de archivos, pero los lotes grandes dependen de la memoria del dispositivo y se procesan a resolución original. La salida es solo JPEG (calidad 0.9), así que se pierde la transparencia de PNG/WebP; no hay recorte, cambio de tamaño, elección de formato ni rotación EXIF más allá de lo que hace el navegador.

**URL de la herramienta: [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

---

## Nederlands

**Tool: [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

### Wat het doet

Past de kleurtoon van je foto's aan met tien regelaars, één voor één of in een batch, en exporteert JPEG-bestanden. Alles gebeurt in je browser: afbeeldingen worden op een canvas getekend en lokaal verwerkt.

### Belangrijkste functies

- **Tien regelaars** — Helderheid, Contrast, Verzadiging, Levendigheid, Tint (kleurtoon), Temperatuur, Tint (kleurzweem), Belichting, Hooglichten en Schaduwen; negen lopen van −100 tot 100 en Tint (kleurtoon) van −180 tot 180.
- **Tien presets** — Origineel, Warm vintage, Koel modern, Hoog contrast, Zacht portret, Levendig landschap, Zwart-wit, Zonsonderganggloed, Filmkorrel en Helder en luchtig.
- **Live voorbeeld en annuleren** — het voorbeeld werkt bij na elke wijziging en Annuleren stopt de batch bij het volgende bestand.
- **Eigen presets** — sla de huidige look op als eigen preset; die blijft in de localStorage van deze browser.
- **JPEG-export** — download één `_processed.jpg` of gebruik Alles downloaden voor een ZIP; de uitvoer is altijd JPEG met kwaliteit 0.9 en de oorspronkelijke afmetingen.

### Zo gebruik je het

1. Open de editor en klik op **Select Images**; voeg meer toe met **Add More**.
2. Kies een preset of verplaats de regelaars en bekijk het voorbeeld.
3. Sla de look eventueel op met **Save as Custom Preset**.
4. Gebruik **Download** per afbeelding of **Download All** (een ZIP bij meerdere afbeeldingen).

### Privacy en beperkingen

Afbeeldingen verlaten je apparaat niet: ze worden gelezen met `URL.createObjectURL` en op een canvas getekend. De enige blijvend opgeslagen data zijn je eigen presets. Resultaten staan alleen in het paginageheugen en verdwijnen bij vernieuwen. Er is geen harde limiet op het aantal bestanden, maar grote batches zijn afhankelijk van het apparaatgeheugen en worden op de oorspronkelijke resolutie verwerkt. De uitvoer is alleen JPEG (kwaliteit 0.9), dus transparantie van PNG/WebP gaat verloren; er is geen bijsnijden, schalen, formaatkeuze of EXIF-rotatie buiten wat de browser doet.

**Tool-URL: [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

---

## 한국어

**도구: [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

### 기능 소개

열 가지 컨트롤로 사진의 색조를 조정하고 한 장씩 또는 일괄로 JPEG 파일을 내보냅니다. 모든 작업은 브라우저 안에서 이루어지며 이미지를 캔버스에 그려 로컬에서 처리합니다.

### 주요 기능

- **열 가지 컨트롤** — 밝기, 대비, 채도, 생동감, 색상, 색온도, 색조, 노출, 하이라이트, 그림자. 아홉 항목은 −100~100, 색상은 −180~180 범위입니다.
- **열 가지 프리셋** — 원본, 따뜻한 빈티지, 쿨 모던, 고대비, 부드러운 인물, 생생한 풍경, 흑백, 노을 빛, 필름 그레인, 밝고 화사한.
- **실시간 미리보기와 취소** — 값을 바꾸면 미리보기가 갱신되고, 취소하면 다음 파일 경계에서 일괄 작업이 멈춥니다.
- **사용자 지정 프리셋** — 현재 효과를 사용자 지정 프리셋으로 저장하며 이 브라우저의 localStorage에 남습니다.
- **JPEG 내보내기** — `_processed.jpg` 한 장을 내려받거나 Download All로 ZIP을 받습니다. 출력은 항상 품질 0.9의 JPEG이며 원본 크기를 유지합니다.

### 사용 방법

1. 편집기를 열고 **Select Images**를 클릭한 뒤 **Add More**로 이미지를 더 추가합니다.
2. 프리셋을 고르거나 슬라이더를 움직이고 미리보기를 확인합니다.
3. 원하면 **Save as Custom Preset**으로 저장합니다.
4. **Download**로 한 장씩, 또는 **Download All**로 모두 받습니다 (여러 장이면 ZIP).

### 개인정보 보호 및 제한

이미지는 기기를 떠나지 않습니다. `URL.createObjectURL`로 읽어 캔버스에 그립니다. 영구히 저장되는 것은 사용자 지정 프리셋뿐입니다. 결과는 페이지 메모리에만 있어 새로고침하면 사라집니다. 파일 수 제한은 없지만 큰 작업은 기기 메모리에 좌우되며 원본 해상도로 처리합니다. 출력은 JPEG뿐(품질 0.9)이므로 PNG/WebP의 투명도는 사라지고, 자르기, 크기 조정, 형식 선택, 브라우저 기본을 넘는 EXIF 회전은 없습니다.

**도구 URL: [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

---

## Français

**Outil : [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

### Ce que fait l'outil

Ajuste la tonalité de vos photos avec dix réglages, une par une ou par lot, et exporte des fichiers JPEG. Tout se passe dans le navigateur : les images sont dessinées sur un canvas et traitées localement.

### Fonctionnalités principales

- **Dix réglages** — Luminosité, Contraste, Saturation, Vibrance, Teinte, Température, Virage, Exposition, Hautes lumières et Ombres ; neuf vont de −100 à 100 et la Teinte de −180 à 180.
- **Dix préréglages** — Original, Vintage chaleureux, Moderne et frais, Fort contraste, Portrait doux, Paysage éclatant, Noir et blanc, Lueur du couchant, Grain de pellicule et Clair et aéré.
- **Aperçu en direct et annulation** — l'aperçu se met à jour à chaque modification et Annuler arrête le lot à la limite du fichier suivant.
- **Préréglages personnalisés** — enregistrez le rendu actuel comme préréglage ; il reste dans le localStorage de ce navigateur.
- **Export JPEG** — téléchargez un `_processed.jpg` ou utilisez Tout télécharger pour un ZIP ; la sortie est toujours en JPEG qualité 0.9 aux dimensions d'origine.

### Comment l'utiliser

1. Ouvrez l'éditeur et cliquez sur **Select Images** ; ajoutez-en avec **Add More**.
2. Choisissez un préréglage ou déplacez les réglages et vérifiez l'aperçu.
3. Enregistrez éventuellement le rendu via **Save as Custom Preset**.
4. Utilisez **Download** par image ou **Download All** (un ZIP s'il y en a plusieurs).

### Confidentialité et limites

Les images ne quittent pas l'appareil : elles sont lues avec `URL.createObjectURL` et dessinées sur un canvas. Seuls vos préréglages personnalisés sont conservés. Les résultats restent en mémoire de page et disparaissent au rechargement. Il n'y a pas de limite fixe de fichiers, mais les gros lots dépendent de la mémoire de l'appareil et sont traités à la résolution d'origine. La sortie est uniquement JPEG (qualité 0.9), la transparence PNG/WebP est donc perdue ; pas de recadrage, redimensionnement, choix de format ni rotation EXIF au-delà de ce que fait le navigateur.

**URL de l'outil : [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

---

## Deutsch

**Tool: [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

### Was das Tool macht

Passt den Farbton deiner Fotos mit zehn Reglern an – einzeln oder im Stapel – und exportiert JPEG-Dateien. Alles läuft im Browser: Bilder werden auf ein Canvas gezeichnet und lokal verarbeitet.

### Hauptfunktionen

- **Zehn Regler** – Helligkeit, Kontrast, Sättigung, Lebendigkeit, Farbton, Temperatur, Farbstich, Belichtung, Lichter und Schatten; neun reichen von −100 bis 100 und der Farbton von −180 bis 180.
- **Zehn Voreinstellungen** – Original, Warmes Vintage, Kühl modern, Hoher Kontrast, Sanftes Porträt, Lebendige Landschaft, Schwarzweiß, Sonnenuntergangsglühen, Filmkorn und Hell und luftig.
- **Live-Vorschau und Abbrechen** – die Vorschau aktualisiert sich bei jeder Änderung und Abbrechen stoppt den Stapel an der nächsten Dateigrenze.
- **Eigene Voreinstellungen** – speichere den aktuellen Look als eigene Voreinstellung; er bleibt im localStorage dieses Browsers.
- **JPEG-Export** – lade eine `_processed.jpg` herunter oder nutze Download All für ein ZIP; die Ausgabe ist immer JPEG mit Qualität 0.9 und den Originalmaßen.

### So funktioniert's

1. Öffne den Editor und klicke auf **Select Images**; füge mit **Add More** weitere hinzu.
2. Wähle eine Voreinstellung oder bewege die Regler und prüfe die Vorschau.
3. Speichere den Look bei Bedarf mit **Save as Custom Preset**.
4. Nutze **Download** pro Bild oder **Download All** (bei mehreren Bildern ein ZIP).

### Datenschutz und Grenzen

Bilder verlassen dein Gerät nicht: Sie werden mit `URL.createObjectURL` gelesen und auf ein Canvas gezeichnet. Dauerhaft gespeichert werden nur deine eigenen Voreinstellungen. Ergebnisse liegen nur im Seitenspeicher und verschwinden beim Neuladen. Es gibt kein festes Dateilimit, aber große Stapel hängen vom Gerätespeicher ab und werden in Originalauflösung verarbeitet. Die Ausgabe ist nur JPEG (Qualität 0.9), Transparenz von PNG/WebP geht also verloren; kein Zuschneiden, Skalieren, Formatwahl oder EXIF-Drehung über das Browserverhalten hinaus.

**Tool-URL: [memejpg.com/tools/color-tone](https://memejpg.com/tools/color-tone)**

/**
 * ja site dictionary.
 *
 * One file per language: editing a translation does not require scrolling past the
 * other seven trees. `tests/unit/i18n-site.spec.ts` enforces key parity across all
 * files; `npm run check` fails if a key is missing anywhere.
 */
export default {
  notFound: {
    title: '404 - ページが見つかりません',
    body: 'お探しのページは削除されたか、名前が変更されたか、一時的に利用できません。',
    home: 'ホームへ戻る',
  },
  clientAuth: {
    redirecting: 'アプリへ移動中…',
    wait: 'MemeJPG アプリにログインしています。しばらくお待ちください。',
    openAgain: 'MemeJPG をもう一度開く',
    directLink: '直接ディープリンク',
  },

  nav: {
    onlineTools: 'オンラインツール',
    pricing: '料金',
    download: 'ダウンロード',
    language: '言語',
    home: 'ホーム',
    about: 'について',
    blog: 'ブログ',
    slogan: 'シンプルな画像ツール',
    theme: {
      light: 'ライトモード',
      dark: 'ダークモード',
      auto: '自動',
    },
  },
  hero: {
    title: 'MemeJPGへようこそ',
    subtitle: 'すべての画像編集ニーズに対応',
    exploreTools: 'ツールを探索',
    newApp: '新着: Macアプリが利用可能',
  },
  download: {
    requirements: 'Ubuntu 24.04 以降が必要です（webkit2gtk-4.1）。',
    title: 'MemeJPG をダウンロード',
    subtitle: 'Windows、macOS、Linux に対応',
    platforms: {
      windows: 'Windows',
      macos: 'macOS',
      linux: 'Linux',
    },
    chip: {
      silicon: 'Apple Silicon (M1/M2/M3)',
      intel: 'Intel チップ',
      x64: 'x64',
      arm64: 'ARM64',
    },
    button: {
      dmg: '.dmg をダウンロード',
      exe: '.exe をダウンロード',
      msi: '.msi をダウンロード',
      deb: '.deb をダウンロード',
      rpm: '.rpm をダウンロード',
      appimage: '.AppImage をダウンロード',
    },
    format: {
      installer: 'インストーラー',
      portable: 'ポータブル',
      package: 'パッケージ',
    },
    designedFor: 'プラットフォームを選択',
    requires: 'システム要件',
    requiresWindows: 'Windows 10 以降が必要です。',
    requiresMac: 'macOS 11.0 以降が必要です。',
    requiresLinux: '最新の主要な Linux ディストリビューションに対応しています。',
    otherPlatforms: '他のプラットフォームをお探しですか？',
    comingSoon: '近日公開',
    history: '過去のバージョン',
    loading: 'バージョンを読み込み中…',
    latest: '最新',
    backToDownload: 'ダウンロードへ戻る',
    versionHistory: 'バージョン履歴',
    versionHistorySubtitle: 'MemeJPG の過去バージョンをダウンロードできます。',
    unableToLoad: 'バージョンを読み込めません',
    retry: '再試行',
    noVersionsFound: 'バージョンが見つかりません',
    version: 'バージョン',
    releasedOn: '公開日：',
    appleSilicon: 'Apple Silicon',
    universal: 'ユニバーサル',
    unknownDate: '日付不明',
    allVersions: 'すべてのバージョン',
    intel: 'Intel',
  },
  home: {
    heroTitle: 'MemeJPGツールで',
    heroTitleHighlight: '画像をマスター',
    heroSubtitleFallback: 'すべての人のためのオンライン画像ツール。ブラウザで即座にリサイズ、圧縮、背景削除など。',
    freeOnlineTools: '無料オンラインツール',
    downloadForMac: 'アプリをダウンロード',
    ourTools: '私たちのツール',
    professionalTools: 'プロフェッショナルグレードのツール、完全無料。',
  },
  tools: {
    collage: {
      name: '画像一括コラージュメーカー',
      description: '複数の画像を1枚のSNS向け画像にまとめます。すべてブラウザ内で処理します。',
    },
    sorryCard: {
      name: 'お詫びカード',
      description: 'あらゆる場合に心こもったお詫びカードを作成します。',
    },
    greetingCard: {
      name: 'グリーティングカード生成器',
      description: 'カスタムメッセージ付きのパーソナライズしたグリーティングカードを生成します。',
    },
    birthdayCard: {
      name: '誕生日カード作成器',
      description: '特別な日を祝うための楽しい誕生日カードをデザインします。',
    },
    title: '私たちの画像編集ツール',
    backgroundRemover: {
      name: '背景除去ツール',
      description:
        '先進的なAI技術を使用して画像の背景を自動的にバッチ除去。商品写真、ポートレート、透明画像の作成に最適です。',
    },
    fontCompressor: {
      name: 'フォント圧縮ツール',
      description:
        'Webパフォーマンス向上のためにフォントパッケージサイズを圧縮。品質を損なうことなく読み込み時間を短縮し、ウェブサイトのタイポグラフィを最適化。',
    },
    imageRenamer: {
      name: '画像リネームツール',
      description:
        'カスタマイズ可能な命名パターンで複数の画像を効率的にバッチリネーム。写真コレクションを簡単に整理できます。',
    },
    imageResizer: {
      name: '画像リサイズツール',
      description:
        '画像を特定の寸法にバッチでリサイズ・クロップ。ソーシャルメディア、Web最適化、一貫した画像サイズの維持に最適。',
    },
    imageCompressor: {
      name: '画像圧縮ツール',
      description:
        '品質を損なうことなく画像ファイルサイズをバッチ圧縮。ストレージスペースを削減し、ウェブサイトの読み込み速度を向上。',
    },
    icoConverter: {
      name: 'ICOコンバーター',
      description:
        'ファビコン作成のために画像をICO形式に変換。ウェブサイトやアプリケーション用の高品質アイコンを生成。',
    },
    imageBeautifier: {
      name: '画像美化ツール',
      description:
        'AIフィルターで複数の画像を強化・美化。写真品質の向上、色調整、プロフェッショナルエフェクトの適用。',
    },
    privateDomainTrafficGenerator: {
      name: 'プライベートドメイントラフィック画像ジェネレーター',
      description:
        'スマートテキスト難読化技術により、プライベートドメイントラフィック変換用の検出耐性画像を生成。コンテンツフィルターを回避する魅力的なビジュアルを作成。',
    },
    businessCardGenerator: {
      name: '名刺ジェネレーター',
      description:
        'カスタマイズ可能なテンプレートとデザインでプロフェッショナルな名刺を作成。ネットワーキングやビジネス目的のための高品質な名刺を生成。',
    },
    qrCodeGenerator: {
      name: 'QRコード生成器',
      description:
        'URL、テキスト、連絡先情報など、様々な用途のQRコードを生成。ビジネスや個人用途でカスタマイズ可能なQRコードを作成。',
    },
    bookmarkGenerator: {
      name: 'ブックマーク生成器',
      description:
        '読書や整理のための美しいブックマークを作成。カスタムテキスト、画像、レイアウトでパーソナライズされたブックマークをデザイン。',
    },
    invitationGenerator: {
      name: '招待状生成器',
      description:
        'イベント、パーティー、特別な機会のためのエレガントな招待状を生成。カスタマイズ可能なテンプレートでプロフェッショナルな招待状を作成。',
    },
    giftCardGenerator: {
      name: 'ギフトカード生成器',
      description:
        'ビジネスや個人用途のための魅力的なギフトカードを作成。様々なテーマと額面のカスタムギフトカードをデザイン。',
    },
    serviceCardGenerator: {
      name: 'サービスカード生成器',
      description:
        'アフターサービスとカスタマーサービスのためのプロフェッショナルなサービスカードを生成。連絡先詳細付きの情報的サービスカードを作成。',
    },
    membershipCardGenerator: {
      name: 'メンバーシップカード生成器',
      description:
        'クラブ、組織、ビジネスのためのメンバーシップカードを作成。メンバー情報付きのプロフェッショナルなメンバーシップカードをデザイン。',
    },
    colorTone: {
      name: 'カラートーン生成器',
      description: '画像から美しいカラーパレットを抽出するか、デザイン用の新しいカラーコンビネーションを生成します。',
    },
    redEnvelope: {
      name: '赤い封筒カバー生成器',
      description: '特別な機会のためのカスタム赤い封筒カバーをデザイン。ユニークでお祝いのデジタル赤い封筒を作成します。',
    },
    tryNow: '今すぐ試す',
    comingSoon: '近日公開',
    launchTool: 'ツールを起動',
    toolsPage: {
      title: 'オンラインツール',
      subtitle: '無料のオンライン画像ユーティリティの完全なスイートを探索してください。',
    },
  },
  features: {
    title: 'なぜMemeJPGを選ぶのか？',
    fast: {
      title: '高速・効率的',
      description: '最適化されたアルゴリズムによる超高速処理で迅速な結果を提供。',
    },
    privacy: {
      title: 'プライバシー第一',
      description:
        'すべての処理はブラウザ内で行われます。画像がデバイスから離れることはありません。',
    },
    free: {
      title: '無料で使用',
      description: 'すべてのツールは完全無料で、隠れた費用やサブスクリプションはありません。',
    },
  },
  footer: {
    copyright: 'MemeJPG - すべての画像編集ニーズに対応。',
    friendlyLinks: 'リンク',
  },
  about: {
    title: 'MemeJPGについて',
    subtitle:
      'すべての画像編集ニーズのワンストップ先。ブラウザで完全に動作する強力で無料、プライバシー重視のツールを提供します。',
    mission: {
      title: '私たちの使命',
      description1:
        'MemeJPGでは、強力な画像編集ツールは誰でもアクセスできるべきだと信じています。私たちの使命は、プライバシーを尊重し、ダウンロードや購読を必要としない高品質なブラウザベースの画像処理ツールを提供することです。',
      description2:
        'ミーム作成、Web用画像最適化、または簡単な画像編集が必要な場合でも、私たちの使いやすいツールスイートがサポートします。',
      tagline: 'シンプル。高速。安全。',
    },
    tools: {
      title: '私たちのツール',
      tryNow: '今すぐ試す',
      available: '利用可能',
      comingSoon: '近日公開',
      features: '機能：',
    },
    values: {
      title: '私たちの違い',
      privacy: {
        title: 'プライバシー第一',
        description:
          'すべての画像処理はブラウザ内でローカルに行われます。画像がデバイスから離れることはありません。',
      },
      free: {
        title: '常に無料',
        description:
          'サブスクリプション、隠れた料金、制限はありません。すべてのツールは完全に無料で使用できます。',
      },
      noInstall: {
        title: 'インストール不要',
        description:
          'ブラウザベースのツールは、ダウンロード、インストール、システム要件が不要です。',
      },
    },
    contact: {
      title: 'お問い合わせ',
      description: '質問、提案、または貢献したいことがありますか？ぜひお聞かせください！',
      github: 'GitHub',
      email: 'メール',
      twitter: 'Twitter',
    },
    toolsDetail: {
      backgroundRemover: {
        name: '背景除去ツール',
        description: '先進的なAI技術を使用して複数の画像の背景を自動的にバッチ除去。',
        features: [
          '複数画像のバッチ処理',
          'AI駆動の背景除去',
          '高品質透明PNG出力',
          '様々な画像形式をサポート',
          '手動編集不要',
        ],
      },
      fontCompressor: {
        name: 'フォント圧縮ツール',
        description:
          'テキストの品質と可読性を維持しながら、より高速なWeb読み込みのためにフォントファイルサイズを最適化。',
        features: [
          '大幅なファイルサイズ削減',
          'フォント品質と可読性の維持',
          '複数フォント形式のサポート',
          'Webパフォーマンス最適化',
          'バッチフォント処理',
        ],
      },
      imageRenamer: {
        name: '画像リネームツール',
        description: 'カスタマイズ可能な命名パターンとルールで複数の画像を一度に効率的にリネーム。',
        features: [
          '複数ファイルのバッチリネーム',
          'カスタマイズ可能な命名パターン',
          'プレフィックスとサフィックスオプション',
          '連続番号付け',
          '適用前のプレビュー',
        ],
      },
      imageResizer: {
        name: '画像リサイズ・クロップツール',
        description:
          '品質とアスペクト比を維持しながら、複数の画像を特定の寸法にリサイズ・クロップ。',
        features: [
          'バッチリサイズとクロップ',
          'カスタム寸法設定',
          'アスペクト比保持',
          '複数出力形式',
          '品質最適化',
        ],
      },
      imageCompressor: {
        name: '画像圧縮ツール',
        description: '視覚品質を損なうことなく、複数の画像を同時に圧縮してファイルサイズを削減。',
        features: [
          'バッチ圧縮処理',
          'ロスレスとロッシーオプション',
          '大幅なサイズ削減',
          '品質保持',
          '複数形式サポート',
        ],
      },
      icoConverter: {
        name: 'ICOコンバーター',
        description:
          '複数サイズバリアントでファビコンやWindowsアイコンを作成するために画像をICO形式に変換。',
        features: [
          '複数ICOサイズ生成',
          'ファビコン作成サポート',
          '高品質変換',
          'Windowsアイコン互換性',
          'バッチ処理機能',
        ],
      },
      imageBeautifier: {
        name: '画像美化ツール',
        description: '先進的なAIフィルターと強化アルゴリズムを使用して複数の画像を美化・強化。',
        features: [
          'AI駆動の画像強化',
          'バッチ美化処理',
          '複数フィルターオプション',
          '色補正と最適化',
          '自動品質改善',
          '明度とコントラスト調整',
        ],
      },
      privateDomainTrafficGenerator: {
        name: 'プライベートドメイントラフィック画像ジェネレーター',
        description:
          'スマートテキスト難読化技術により、プライベートドメイントラフィック変換用の検出耐性画像を生成。コンテンツフィルターを回避する魅力的なビジュアルを作成。',
        features: [
          'インテリジェントテキスト難読化アルゴリズム',
          '検出耐性画像生成',
          'コンテンツフィルター回避技術',
          'プライベートドメイントラフィック最適化',
          'コンバージョン重視のビジュアルデザイン',
          'アンチ検出パターン生成',
        ],
      },
      businessCardGenerator: {
        name: '名刺ジェネレーター',
        description: 'カスタマイズ可能なテンプレートとデザインでプロフェッショナルな名刺を作成。ネットワーキング、ビジネスミーティング、プロフェッショナルブランディングに最適。',
        features: [
          'プロフェッショナルな名刺テンプレート',
          'カスタマイズ可能な連絡先情報フィールド',
          '複数のデザインテーマと色',
          '高品質の印刷準備済み出力',
          'デジタルカード用のQRコード統合',
          '即座のプレビューとダウンロード',
        ],
      },
      sorryCard: {
        name: 'お詫びカードジェネレーター',
        description: '個人的および専門的な状況のための心からのお詫びカードを作成。美しくデザインされたカードで真の後悔を表現。',
        features: [
          '心からのお詫びカードテンプレート',
          'カスタマイズ可能なお詫びメッセージ',
          '個人的および専門的なテーマ',
          '感情的なデザイン要素',
          '複数のカード形式が利用可能',
          '簡単なパーソナライズオプション',
        ],
      },
      greetingCard: {
        name: 'グリーティングカードジェネレーター',
        description: '休日、お祝い、特別な機会のためのパーソナライズされたグリーティングカードを生成。カスタムメッセージとデザインで記憶に残るカードを作成。',
        features: [
          '休日と季節のカードテンプレート',
          'カスタマイズ可能なグリーティングメッセージ',
          'お祝いのデザイン要素',
          '複数の機会カテゴリ',
          '写真統合機能',
          '印刷とデジタル共有オプション',
        ],
      },
      birthdayCard: {
        name: '誕生日カードジェネレーター',
        description: '友人、家族、同僚のための楽しくパーソナライズされた誕生日カードをデザイン。カスタムデザインでユニークな誕生日の願いを作成。',
        features: [
          '年齢に適した誕生日テーマ',
          'カスタマイズ可能な誕生日メッセージ',
          '楽しくカラフルなデザイン要素',
          '写真アップロードと統合',
          '複数のカードサイズオプション',
          '即座のダウンロードと共有',
        ],
      },
      qrCodeGenerator: {
        name: 'QRコード生成器',
        description: 'URL、テキスト、連絡先情報、WiFi認証情報など、様々な用途のQRコードを生成。現代のデジタルインタラクション用のスキャン可能なコードを作成。',
        features: [
          '複数のQRコードデータタイプ',
          'URL、テキスト、連絡先QRコード',
          'WiFiとソーシャルメディアQRコード',
          'カスタマイズ可能なデザインと色',
          '高解像度出力形式',
          'バッチQRコード生成',
        ],
      },
      bookmarkGenerator: {
        name: 'ブックマーク生成器',
        description: '読書愛好家と学生のための美しいブックマークを作成。引用、画像、カスタムレイアウトでパーソナライズされたブックマークをデザイン。',
        features: [
          '教育的および文学的なテーマ',
          'カスタマイズ可能なブックマークデザイン',
          '引用と画像統合',
          '複数のブックマークサイズ',
          '印刷準備済みPDF出力',
          'ラミネート対応形式',
        ],
      },
      invitationGenerator: {
        name: '招待状生成器',
        description: 'イベント、パーティー、結婚式、特別な機会のためのエレガントな招待状を生成。カスタマイズ可能なテンプレートでプロフェッショナルな招待状を作成。',
        features: [
          'イベント固有の招待テンプレート',
          '結婚式とパーティーデザイン',
          'RSVP情報統合',
          '日付と時刻のカスタマイズ',
          '複数の招待形式',
          'デジタルと印刷準備済みオプション',
        ],
      },
      giftCardGenerator: {
        name: 'ギフトカード生成器',
        description: 'ビジネス、特別な機会、個人的なギフトのための魅力的なギフトカードを作成。様々なテーマと額面のカスタムギフトカードをデザイン。',
        features: [
          'ビジネスと個人的なギフトカード',
          '複数の額面オプション',
          '季節的およびテーマ別デザイン',
          'セキュリティ機能とコード',
          'バーコードとQRコード統合',
          'プロフェッショナルブランディングオプション',
        ],
      },
      serviceCardGenerator: {
        name: 'サービスカード生成器',
        description: 'アフターサービス、カスタマーサービス、ビジネスコミュニケーションのためのプロフェッショナルなサービスカードを生成。連絡先詳細付きの情報的カードを作成。',
        features: [
          'プロフェッショナルなサービスカードテンプレート',
          '連絡先情報フィールド',
          'サービス説明エリア',
          '会社ブランディング統合',
          '複数のカード形式',
          'カスタマーサポートテーマ',
          '有効期限機能',
          'プロフェッショナルなカードデザイン',
        ],
      },
      membershipCardGenerator: {
        name: 'メンバーシップカード生成器',
        description: 'クラブ、組織、ジム、ビジネスのためのメンバーシップカードを作成。メンバー情報と特典付きのプロフェッショナルなカードをデザイン。',
        features: [
          'クラブと組織テンプレート',
          'メンバー情報フィールド',
          'メンバー特典リスト',
          'バーコードとID統合',
          '有効期限機能',
          'プロフェッショナルなカードデザイン',
        ],
      },
    },
  },
  auth: {
    orContinueWith: 'または次で続行',
    email: 'メールアドレス',
    password: 'パスワード',
    confirmPassword: 'パスワード確認',
    logout: 'ログアウト',
    login: {
      forgotPassword: 'パスワードをお忘れですか？',
      title: 'ログイン',
      subtitle: 'おかえりなさい！続行するにはログインしてください。',
      submit: 'ログイン',
      noAccount: 'アカウントをお持ちではありませんか？',
      signUp: '新規登録',
    },
    register: {
      title: '新規登録',
      subtitle: 'アカウントを作成して始めましょう。',
      submit: 'アカウント作成',
      hasAccount: '既にアカウントをお持ちですか？',
      signIn: 'ログイン',
      success: 'アカウントが作成されました！ログインページに移動中...',
    },
    profile: {
      title: 'プロフィール',
      subtitle: 'アカウント設定を管理',
      notLoggedIn: 'ログインしていません',
      pleaseLogin: 'プロフィールを表示するにはログインしてください。',
      verified: '確認済み',
      unverified: '未確認',
      accountDetails: 'アカウント詳細',
      userId: 'ユーザーID',
      actions: 'アクション',
    },
    validation: {
      emailRequired: 'メールアドレスは必須です',
      emailInvalid: '有効なメールアドレスを入力してください',
      passwordRequired: 'パスワードは必須です',
      passwordMinLength: 'パスワードは6文字以上必要です',
      confirmPasswordRequired: 'パスワードを確認してください',
      passwordMismatch: 'パスワードが一致しません',
      turnstileRequired: 'セキュリティ検証を完了してください',
    },
    forgotPassword: {
      title: 'パスワードをリセット',
      subtitle: 'パスワードリセットリンクを受け取るためにメールアドレスを入力してください。',
      submit: 'リセットリンクを送信',
      success: 'このメールアドレスにアカウントが存在する場合、パスワードリセットリンクが送信されます。',
      error: 'リセットリンクの送信に失敗しました。もう一度お試しください。',
      backToLogin: 'ログインに戻る',
    },
  },

  ui: {
    product: '製品',
    tools: 'ツール',
    pricing: '料金',
    resources: 'リソース',
    blog: 'ブログ',
    aboutUs: '私たちについて',
    privacy: 'プライバシーポリシー',
    terms: '利用規約',
    current: '現在',
    oneTime: '買い切り',
    featureComparison: '機能比較',
    feature: '機能',
    loading: '読み込み中',
    status: 'ステータス',
    amount: '金額',
    currency: '通貨',
    created: '作成日',
    loadingOrders: '注文を読み込み中…',
    noPayments: '支払いはまだありません。',
    other: 'その他',
  },

}

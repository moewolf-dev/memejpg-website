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
    docs: 'ドキュメント',
    openMenu: 'メニューを開く',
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
    documentPhotoResizer: {
      name: '証明写真サイズ変換ツール',
      description: '写真を 1 インチ、2.5 インチ、3 インチ、パスポート、ビザなどのサイズに変換。PNG／JPG の一括出力に対応し、ブラウザー内で処理します。',
    },
    socialAvatarMaker: {
      name: 'SNS アバターサイズメーカー',
      description: '画像を SNS 向けの正方形プロフィールサイズに変換。PNG／JPG の一括出力に対応し、ブラウザー内で処理します。',
    },
    exifCleaner: {
      name: 'EXIF プライバシー消去ツール',
      description: 'EXIF/GPS メタデータをローカル削除。',
    },
    trimBorders: {
      name: '画像の余白自動トリム',
      description: '透明・単色の余白を自動トリム。',
    },
    imageDiff: {
      name: '画像差分ヒートマップ',
      description: '1 画素ずつの差分ヒートマップ。',
    },
    imageSizeReport: {
      name: '画像サイズ一覧レポート',
      description: '画像の寸法とバイト数を一括取得し、CSV または JSON でローカル出力。',
    },
    nineGridSlice: {
      name: '九宮格スライサー',
      description: '1 枚の画像を 3×3 の 9 枚に切り分け、ZIP でまとめてダウンロード。',
    },
    colorblindSim: {
      name: '色覚シミュレーター',
      description: '赤色盲・緑色盲・青色盲・全色盲の見え方をローカルで確認。',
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
        'ブラウザー内の輝度・エッジフィルターで、単色や単純な背景を一括除去します。シンプルな商品写真やグラフィック向け。複雑な背景は手動修正が必要な場合があります。',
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
        '美白とぼかしの調整で 1 枚の写真を明るく滑らかにします。1 回に 1 枚、出力は最大 800×600、すべてブラウザー内で処理します。',
    },
    privateDomainTrafficGenerator: {
      name: 'プライベートドメイントラフィック画像ジェネレーター',
      description:
        '短いテキストを、3 種類の固定サイズでテキストと絵文字を混ぜた装飾画像に変換。密度とランダムな色を調整でき、最大 200 文字。',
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
      name: 'カラートーン編集ツール',
      description: '10 種類の調整項目と 10 種類のプリセットで写真の色味を調整し、リアルタイムにプレビュー。ブラウザー内で JPEG または ZIP をまとめて書き出します。',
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

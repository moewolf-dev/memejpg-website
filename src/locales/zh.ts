/**
 * zh site dictionary.
 *
 * One file per language: editing a translation does not require scrolling past the
 * other seven trees. `tests/unit/i18n-site.spec.ts` enforces key parity across all
 * files; `npm run check` fails if a key is missing anywhere.
 */
export default {
  notFound: {
    title: '404 - 页面未找到',
    body: '你要找的页面可能已被删除、改名，或暂时不可用。',
    home: '返回首页',
  },
  clientAuth: {
    redirecting: '正在跳转到应用…',
    wait: '正在为你登录 MemeJPG 应用，请稍候。',
    openAgain: '再次打开 MemeJPG',
    directLink: '直接深链',
  },

  nav: {
    onlineTools: '在线工具',
    pricing: '价格',
    language: '语言',
    home: '首页',
    about: '关于',
    blog: '博客',
    download: '下载',
    slogan: '简化图片处理',
    theme: {
      light: '浅色模式',
      dark: '深色模式',
      auto: '自动',
    },
  },
  hero: {
    title: '欢迎来到 MemeJPG',
    subtitle: '满足您所有的图片编辑需求',
    exploreTools: '探索工具',
    newApp: '新功能：Mac 客户端可用',
  },
  download: {
    requirements: '需要 Ubuntu 24.04 或更高版本（webkit2gtk-4.1）。',
    title: '下载 MemeJPG',
    subtitle: '适用于 Windows、macOS 和 Linux',
    platforms: {
      windows: 'Windows',
      macos: 'macOS',
      linux: 'Linux',
    },
    chip: {
      silicon: 'Apple Silicon (M1/M2/M3)',
      intel: 'Intel 芯片',
      x64: 'x64',
      arm64: 'ARM64',
    },
    button: {
      dmg: '下载 .dmg',
      exe: '下载 .exe',
      msi: '下载 .msi',
      deb: '下载 .deb',
      rpm: '下载 .rpm',
      appimage: '下载 .AppImage',
    },
    format: {
      installer: '安装程序',
      portable: '便携版',
      package: '软件包',
    },
    designedFor: '选择您的平台',
    requires: '系统要求',
    requiresWindows: '需要 Windows 10 或更高版本。',
    requiresMac: '需要 macOS 11.0 或更高版本。',
    requiresLinux: '兼容大多数现代 Linux 发行版。',
    otherPlatforms: '寻找其他平台？',
    comingSoon: '即将推出',
    history: '历史版本',
    loading: '加载版本中...',
    latest: '最新版本',
    backToDownload: '返回下载',
    versionHistory: '版本历史',
    versionHistorySubtitle: '下载 MemeJPG 的旧版本。',
    unableToLoad: '无法加载版本',
    retry: '重试',
    noVersionsFound: '未找到版本',
    version: '版本',
    releasedOn: '发布日期：',
    appleSilicon: 'Apple Silicon',
    intel: 'Intel',
    universal: '通用',
    unknownDate: '未知日期',
    allVersions: '所有版本',
  },
  home: {
    heroTitle: '使用',
    heroTitleHighlight: 'MemeJPG 工具',
    heroSubtitleFallback: '所有人的在线图片工具。在浏览器中即时调整大小、压缩、移除背景等。',
    freeOnlineTools: '免费在线工具',
    downloadForMac: '下载应用',
    ourTools: '我们的工具',
    professionalTools: '专业级工具，完全免费。',
  },
  tools: {
    collage: {
      name: '批量图片拼接器',
      description: '把多张图片拼成一张适合社交平台发布的图，全程在浏览器本地完成。',
    },
    sorryCard: {
      name: '道歉卡',
      description: '为任何场合创建真挚的道歉卡。',
    },
    greetingCard: {
      name: '祝福卡片生成器',
      description: '生成带有自定义消息的个性化祝福卡片。',
    },
    birthdayCard: {
      name: '生日卡片创建器',
      description: '设计有趣的生日卡片来庆祝他们的特殊日子。',
    },
    title: '我们的图片编辑工具',
    backgroundRemover: {
      name: '背景移除器',
      description: '使用先进的AI技术自动批量移除图片背景。非常适合产品照片、人像和创建透明图片。',
    },
    fontCompressor: {
      name: '字体压缩器',
      description: '压缩字体包大小以提高网页性能。减少加载时间并优化您网站的排版，同时不损失质量。',
    },
    imageRenamer: {
      name: '图片重命名器',
      description: '使用可自定义的命名模式高效地批量重命名多张图片。轻松整理您的照片收藏。',
    },
    imageResizer: {
      name: '图片调整器',
      description: '批量调整和裁剪图片到特定尺寸。非常适合社交媒体、网页优化和保持一致的图片尺寸。',
    },
    imageCompressor: {
      name: '图片压缩器',
      description: '批量压缩图片文件大小而不损失质量。减少存储空间并提高网站加载速度。',
    },
    icoConverter: {
      name: 'ICO转换器',
      description: '将图片转换为ICO格式以创建网站图标。为网站和应用程序生成高质量图标。',
    },
    imageBeautifier: {
      name: '图片美化器',
      description: '使用AI滤镜增强和美化多张图片。提高照片质量、调整颜色并应用专业效果。',
    },
    privateDomainTrafficGenerator: {
      name: '私域流量图片生成器',
      description:
        '智能文本混淆技术，生成抗检测的私域流量转化图片。创建能够绕过内容过滤器的引人注目的视觉内容。',
    },
    businessCardGenerator: {
      name: '名片生成器',
      description:
        '使用可定制的模板和设计创建专业名片。为网络和商业目的生成高质量名片。',
    },
    qrCodeGenerator: {
      name: '二维码生成器',
      description:
        '为各种用途生成二维码，包括网址、文本、联系信息等。为商业和个人用途创建可定制的二维码。',
    },
    bookmarkGenerator: {
      name: '书签生成器',
      description:
        '为阅读和组织创建美丽的书签。设计带有自定义文本、图像和布局的个性化书签。',
    },
    invitationGenerator: {
      name: '邀请函生成器',
      description:
        '为活动、派对和特殊场合生成优雅的邀请函。使用可定制的模板创建专业邀请函。',
    },
    giftCardGenerator: {
      name: '礼品卡生成器',
      description:
        '为企业和个人使用创建吸引人的礼品卡。设计具有各种主题和面额的定制礼品卡。',
    },
    serviceCardGenerator: {
      name: '售后服务卡生成器',
      description:
        '为售后支持和客户服务生成专业的服务卡。创建包含联系详情的信息性服务卡。',
    },
    membershipCardGenerator: {
      name: '会员卡生成器',
      description:
        '为俱乐部、组织和企业创建会员卡。设计包含会员信息的专业会员卡。',
    },
    colorTone: {
      name: '配色生成器',
      description: '从图片中提取精美的配色方案，或为您的设计生成新的颜色组合。',
    },
    redEnvelope: {
      name: '红包封面生成器',
      description: '为特殊场合设计自定义红包封面。创建独特且喜庆的电子红包。',
    },
    tryNow: '立即试用',
    comingSoon: '即将推出',
    launchTool: '启动工具',
    toolsPage: {
      title: '在线工具',
      subtitle: '探索我们完整的免费在线图片工具套件。',
    },
  },
  features: {
    title: '为什么选择 MemeJPG？',
    fast: {
      title: '快速高效',
      description: '采用优化算法的闪电般快速处理，快速获得结果。',
    },
    privacy: {
      title: '隐私优先',
      description: '所有处理都在您的浏览器中进行。您的图片永远不会离开您的设备。',
    },
    free: {
      title: '免费使用',
      description: '我们所有的工具都是完全免费的，没有隐藏费用或订阅。',
    },
  },
  footer: {
    copyright: 'MemeJPG - 满足您所有的图片编辑需求。',
    friendlyLinks: '友情链接',
  },
  about: {
    title: '关于 MemeJPG',
    subtitle:
      '您所有图片编辑需求的一站式目的地。我们提供强大、免费且注重隐私的工具，完全在您的浏览器中运行。',
    mission: {
      title: '我们的使命',
      description1:
        '在MemeJPG，我们相信强大的图片编辑工具应该人人都能使用。我们的使命是提供高质量、基于浏览器的图片处理工具，尊重您的隐私，无需下载或订阅。',
      description2:
        '无论您是在制作表情包、为网页优化图片，还是只需要快速图片编辑，我们的工具套件都能满足您的需求。',
      tagline: '简单。快速。安全。',
    },
    tools: {
      title: '我们的工具',
      tryNow: '立即试用',
      available: '可用',
      comingSoon: '即将推出',
      features: '功能：',
    },
    values: {
      title: '我们的不同之处',
      privacy: {
        title: '隐私优先',
        description: '所有图片处理都在您的浏览器本地进行。您的图片永远不会离开您的设备。',
      },
      free: {
        title: '永远免费',
        description: '无订阅、无隐藏费用、无限制。我们所有的工具都完全免费使用。',
      },
      noInstall: {
        title: '无需安装',
        description: '基于浏览器的工具意味着无需下载、无需安装、无系统要求。',
      },
    },
    contact: {
      title: '联系我们',
      description: '有问题、建议或想要贡献？我们很乐意听到您的声音！',
      github: 'GitHub',
      email: '邮件联系',
      twitter: 'Twitter',
    },
    toolsDetail: {
      backgroundRemover: {
        name: '背景移除器',
        description: '使用先进的AI技术自动批量移除多张图片的背景。',
        features: [
          '多图片批量处理',
          'AI驱动的背景移除',
          '高质量透明PNG输出',
          '支持多种图片格式',
          '无需手动编辑',
        ],
      },
      fontCompressor: {
        name: '字体压缩器',
        description: '优化字体文件大小以加快网页加载速度，同时保持文本质量和可读性。',
        features: [
          '显著减少文件大小',
          '保持字体质量和可读性',
          '支持多种字体格式',
          '网页性能优化',
          '批量字体处理',
        ],
      },
      imageRenamer: {
        name: '图片重命名器',
        description: '使用可自定义的命名模式和规则高效地一次性重命名多张图片。',
        features: [
          '多文件批量重命名',
          '可自定义命名模式',
          '前缀和后缀选项',
          '序列编号',
          '应用前预览更改',
        ],
      },
      imageResizer: {
        name: '图片调整器和裁剪器',
        description: '将多张图片调整和裁剪到特定尺寸，同时保持质量和宽高比。',
        features: ['批量调整和裁剪', '自定义尺寸设置', '宽高比保持', '多种输出格式', '质量优化'],
      },
      imageCompressor: {
        name: '图片压缩器',
        description: '同时压缩多张图片以减少文件大小，而不影响视觉质量。',
        features: ['批量压缩处理', '无损和有损选项', '显著减少大小', '质量保持', '多格式支持'],
      },
      icoConverter: {
        name: 'ICO转换器',
        description: '将图片转换为ICO格式，用于创建网站图标和Windows图标，支持多种尺寸变体。',
        features: [
          '多ICO尺寸生成',
          '网站图标创建支持',
          '高质量转换',
          'Windows图标兼容',
          '批量处理能力',
        ],
      },
      imageBeautifier: {
        name: '图片美化器',
        description: '使用先进的AI滤镜和增强算法美化和增强多张图片。',
        features: [
          'AI驱动的图片增强',
          '批量美化处理',
          '多种滤镜选项',
          '颜色校正和优化',
          '自动质量改善',
          '亮度和对比度调整',
        ],
      },
      privateDomainTrafficGenerator: {
        name: '私域流量图片生成器',
        description:
          '智能文本混淆技术，生成抗检测的私域流量转化图片。创建能够绕过内容过滤器的引人注目的视觉内容。',
        features: [
          '智能文本混淆算法',
          '抗检测图片生成',
          '内容过滤器绕过技术',
          '私域流量优化',
          '转化导向的视觉设计',
          '反检测模式生成',
        ],
      },
      businessCardGenerator: {
        name: '名片生成器',
        description:
          '创建专业名片，具有可自定义的模板和设计。非常适合网络交流、商务会议和专业品牌建设。',
        features: [
          '专业名片模板',
          '可自定义联系信息字段',
          '多种设计主题和颜色',
          '高质量可打印输出',
          '数字名片的二维码集成',
          '即时预览和下载',
        ],
      },
      sorryCard: {
        name: '道歉卡生成器',
        description:
          '为个人和专业场合创建真诚的道歉卡。用精美设计的卡片表达真诚的歉意。',
        features: [
          '真诚道歉卡模板',
          '可自定义道歉信息',
          '个人和专业主题',
          '情感化设计元素',
          '多种卡片格式可选',
          '简易个性化选项',
        ],
      },
      greetingCard: {
        name: '祝福卡片生成器',
        description:
          '为节日、庆祝活动和特殊场合生成个性化祝福卡片。创建具有自定义信息和设计的难忘卡片。',
        features: [
          '节日和季节卡片模板',
          '可自定义祝福信息',
          '节日设计元素',
          '多种场合类别',
          '照片集成功能',
          '打印和数字分享选项',
        ],
      },
      birthdayCard: {
        name: '生日卡片生成器',
        description:
          '为朋友、家人和同事设计有趣的个性化生日卡片。创建具有自定义设计的独特生日祝福。',
        features: [
          '适合年龄的生日主题',
          '可自定义生日信息',
          '有趣多彩的设计元素',
          '照片上传和集成',
          '多种卡片尺寸选项',
          '即时下载和分享',
        ],
      },
      qrCodeGenerator: {
        name: '二维码生成器',
        description:
          '为各种用途生成二维码，包括网址、文本、联系信息、WiFi凭据等。为现代数字交互创建可扫描代码。',
        features: [
          '多种二维码数据类型',
          '网址、文本和联系人二维码',
          'WiFi和社交媒体二维码',
          '可自定义设计和颜色',
          '高分辨率输出格式',
          '批量二维码生成',
        ],
      },
      bookmarkGenerator: {
        name: '书签生成器',
        description:
          '为阅读爱好者和学生创建美丽的书签。设计带有名言、图片和自定义布局的个性化书签。',
        features: [
          '教育和文学主题',
          '可自定义书签设计',
          '名言和图片集成',
          '多种书签尺寸',
          '可打印PDF输出',
          '适合覆膜的格式',
        ],
      },
      invitationGenerator: {
        name: '邀请函生成器',
        description:
          '为活动、聚会、婚礼和特殊场合生成优雅的邀请函。使用可自定义的模板创建专业邀请函。',
        features: [
          '特定活动邀请模板',
          '婚礼和聚会设计',
          'RSVP信息集成',
          '日期和时间自定义',
          '多种邀请格式',
          '数字和可打印选项',
        ],
      },
      giftCardGenerator: {
        name: '礼品卡生成器',
        description:
          '为企业、特殊场合和个人礼品创建吸引人的礼品卡。设计具有各种主题和面额的定制礼品卡。',
        features: [
          '商业和个人礼品卡',
          '多种面额选项',
          '季节性和主题设计',
          '安全功能和代码',
          '条码和二维码集成',
          '专业品牌选项',
        ],
      },
      serviceCardGenerator: {
        name: '售后服务卡生成器',
        description:
          '为售后支持、客户服务和业务沟通生成专业服务卡。创建包含联系详情的信息性卡片。',
        features: [
          '专业服务卡模板',
          '联系信息字段',
          '服务描述区域',
          '公司品牌集成',
          '多种卡片格式',
          '客户支持主题',
          '到期日期功能',
          '专业卡片设计',
        ],
      },
      membershipCardGenerator: {
        name: '会员卡生成器',
        description:
          '为俱乐部、组织、健身房和企业创建会员卡。设计包含会员信息和权益的专业卡片。',
        features: [
          '俱乐部和组织模板',
          '会员信息字段',
          '会员权益列表',
          '条码和ID集成',
          '到期日期功能',
          '专业卡片设计',
        ],
      },
    },
  },
  auth: {
    orContinueWith: '或使用以下方式继续',
    email: '邮箱',
    password: '密码',
    confirmPassword: '确认密码',
    logout: '退出登录',
    login: {
      title: '登录',
      subtitle: '欢迎回来！请登录以继续。',
      submit: '登录',
      noAccount: '还没有账户？',
      signUp: '注册',
      forgotPassword: '忘记密码？',
    },
    register: {
      title: '注册',
      subtitle: '创建您的账户以开始使用。',
      submit: '创建账户',
      hasAccount: '已有账户？',
      signIn: '登录',
      success: '账户创建成功！正在跳转到登录页面...',
    },
    forgotPassword: {
      title: '重置密码',
      subtitle: '输入您的邮箱以接收密码重置链接。',
      submit: '发送重置链接',
      success: '如果该邮箱存在账户，您将收到密码重置链接。',
      error: '发送重置链接失败，请重试。',
      backToLogin: '返回登录',
    },
    profile: {
      title: '个人中心',
      subtitle: '管理您的账户设置',
      notLoggedIn: '未登录',
      pleaseLogin: '请登录以查看您的个人资料。',
      verified: '已验证',
      unverified: '未验证',
      accountDetails: '账户详情',
      userId: '用户 ID',
      actions: '操作',
    },
    validation: {
      emailRequired: '请输入邮箱',
      emailInvalid: '请输入有效的邮箱地址',
      passwordRequired: '请输入密码',
      passwordMinLength: '密码至少需要6个字符',
      confirmPasswordRequired: '请确认您的密码',
      passwordMismatch: '两次输入的密码不一致',
      turnstileRequired: '请完成安全验证',
    },
  },

  ui: {
    product: '产品',
    tools: '工具',
    pricing: '价格',
    resources: '资源',
    blog: '博客',
    aboutUs: '关于我们',
    privacy: '隐私政策',
    terms: '服务条款',
    current: '当前',
    oneTime: '一次性',
    featureComparison: '功能对比',
    feature: '功能',
    loading: '加载中',
    status: '状态',
    amount: '金额',
    currency: '币种',
    created: '创建时间',
    loadingOrders: '正在加载订单…',
    noPayments: '暂无支付记录。',
    other: '其他',
  },

}

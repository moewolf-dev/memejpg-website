/**
 * ko site dictionary.
 *
 * One file per language: editing a translation does not require scrolling past the
 * other seven trees. `tests/unit/i18n-site.spec.ts` enforces key parity across all
 * files; `npm run check` fails if a key is missing anywhere.
 */
export default {
  notFound: {
    title: '404 - 페이지를 찾을 수 없음',
    body: '찾으시는 페이지가 삭제되었거나 이름이 변경되었거나 일시적으로 사용할 수 없습니다.',
    home: '홈으로 이동',
  },
  clientAuth: {
    redirecting: '앱으로 이동 중…',
    wait: 'MemeJPG 앱에 로그인하는 중입니다. 잠시만 기다려 주세요.',
    openAgain: 'MemeJPG 다시 열기',
    directLink: '직접 딥링크',
  },

  nav: {
    onlineTools: '온라인 도구',
    pricing: '가격',
    download: '다운로드',
    language: '언어',
    home: '홈',
    about: '소개',
    blog: '블로그',
    slogan: '간단한 이미지 도구',
    theme: {
      light: '라이트 모드',
      dark: '다크 모드',
      auto: '자동',
    },
  },
  hero: {
    title: 'MemeJPG에 오신 것을 환영합니다',
    subtitle: '모든 이미지 편집 요구사항을 처리하세요',
    exploreTools: '도구 탐색',
    newApp: '새로운 기능: Mac 앱 사용 가능',
  },
  tools: {
    collage: {
      name: '일괄 이미지 콜라주 만들기',
      description: '여러 이미지를 소셜 미디어용 한 장으로 합칩니다. 모두 브라우저에서 처리됩니다.',
    },
    sorryCard: {
      name: '사과 카드',
      description: '모든 경우에 진심 어린 사과 카드를 만드세요.',
    },
    greetingCard: {
      name: '인사말 카드 생성기',
      description: '맞춤 메시지로 개인화된 인사말 카드를 생성합니다.',
    },
    birthdayCard: {
      name: '생일 카드 생성기',
      description: '특별한 날을 축하하기 위한 재미있는 생일 카드를 디자인합니다.',
    },
    title: '우리의 이미지 편집 도구',
    backgroundRemover: {
      name: '배경 제거기',
      description:
        '고급 AI 기술을 사용하여 이미지의 배경을 자동으로 일괄 제거합니다. 제품 사진, 인물 사진 및 투명 이미지 생성에 완벽합니다.',
    },
    fontCompressor: {
      name: '폰트 압축기',
      description:
        '더 나은 웹 성능을 위해 폰트 파일 크기를 압축합니다. 로딩 시간을 줄이고 품질 손실 없이 웹사이트의 타이포그래피를 최적화합니다.',
    },
    imageRenamer: {
      name: '이미지 이름 변경기',
      description:
        '사용자 정의 가능한 명명 패턴으로 여러 이미지를 효율적으로 일괄 이름 변경합니다. 사진 컬렉션을 쉽게 정리하세요.',
    },
    imageResizer: {
      name: '이미지 크기 조정기',
      description:
        '이미지를 특정 크기로 일괄 크기 조정 및 자르기합니다. 소셜 미디어, 웹 최적화 및 일관된 이미지 크기 유지에 완벽합니다.',
    },
    imageCompressor: {
      name: '이미지 압축기',
      description:
        '품질 손실 없이 이미지 파일 크기를 일괄 압축합니다. 저장 공간을 줄이고 웹사이트 로딩 속도를 향상시킵니다.',
    },
    icoConverter: {
      name: 'ICO 변환기',
      description:
        '파비콘 생성을 위해 이미지를 ICO 형식으로 변환합니다. 웹사이트와 애플리케이션용 고품질 아이콘을 생성합니다.',
    },
    imageBeautifier: {
      name: '이미지 미화기',
      description:
        'AI 필터로 여러 이미지를 향상시키고 미화합니다. 사진 품질을 개선하고 색상을 조정하며 전문적인 효과를 적용합니다.',
    },
    privateDomainTrafficGenerator: {
      name: '프라이빗 도메인 트래픽 이미지 생성기',
      description:
        '프라이빗 도메인 트래픽 전환을 위한 탐지 저항 이미지를 생성하는 스마트 텍스트 난독화. 콘텐츠 필터를 우회하는 매력적인 비주얼을 만듭니다.',
    },
    businessCardGenerator: {
      name: '명함 생성기',
      description:
        '사용자 정의 가능한 템플릿과 디자인으로 전문적인 명함을 만듭니다. 네트워킹 및 비즈니스 목적을 위한 고품질 명함을 생성합니다.',
    },
    qrCodeGenerator: {
      name: 'QR 코드 생성기',
      description:
        'URL, 텍스트, 연락처 정보 등을 포함한 다양한 용도의 QR 코드를 생성합니다. 비즈니스 및 개인 사용을 위한 사용자 정의 가능한 QR 코드를 만듭니다.',
    },
    bookmarkGenerator: {
      name: '북마크 생성기',
      description:
        '읽기 및 정리를 위한 아름다운 북마크를 만듭니다. 사용자 정의 텍스트, 이미지 및 레이아웃으로 개인화된 북마크를 디자인합니다.',
    },
    invitationGenerator: {
      name: '초대장 생성기',
      description:
        '이벤트, 파티 및 특별한 행사를 위한 우아한 초대장을 생성합니다. 사용자 정의 가능한 템플릿으로 전문적인 초대장을 만듭니다.',
    },
    giftCardGenerator: {
      name: '기프트 카드 생성기',
      description:
        '비즈니스 및 개인 사용을 위한 매력적인 기프트 카드를 만듭니다. 다양한 테마와 액면가의 사용자 정의 기프트 카드를 디자인합니다.',
    },
    serviceCardGenerator: {
      name: '서비스 카드 생성기',
      description:
        '애프터 서비스 및 고객 서비스를 위한 전문적인 서비스 카드를 생성합니다. 연락처 세부 정보가 포함된 정보성 서비스 카드를 만듭니다.',
    },
    membershipCardGenerator: {
      name: '멤버십 카드 생성기',
      description:
        '클럽, 조직 및 비즈니스를 위한 멤버십 카드를 만듭니다. 회원 정보가 포함된 전문적인 멤버십 카드를 디자인합니다.',
    },
    colorTone: {
      name: '컬러 톤 생성기',
      description: '이미지에서 아름다운 컬러 팔레트를 추출하거나 디자인을 위한 새로운 컬러 조합을 생성합니다.',
    },
    redEnvelope: {
      name: '홍봉투 커버 생성기',
      description: '특별한 행사를 위한 사용자 정의 홍봉투 커버를 디자인합니다. 독특하고 축제적인 디지털 홍봉투를 만듭니다.',
    },
    tryNow: '지금 시도',
    comingSoon: '곧 출시',
    launchTool: '도구 실행',
    toolsPage: {
      title: '온라인 도구',
      subtitle: '무료 온라인 이미지 유틸리티의 전체 제품군을 탐색하세요.',
    },
  },
  features: {
    title: '왜 MemeJPG를 선택해야 할까요?',
    fast: {
      title: '빠르고 효율적',
      description: '빠른 결과를 위한 최적화된 알고리즘으로 번개같이 빠른 처리.',
    },
    privacy: {
      title: '프라이버시 우선',
      description: '모든 처리는 브라우저에서 발생합니다. 이미지가 기기를 떠나지 않습니다.',
    },
    free: {
      title: '무료 사용',
      description: '모든 도구는 숨겨진 비용이나 구독 없이 완전히 무료입니다.',
    },
  },
  footer: {
    copyright: 'MemeJPG - 모든 이미지 편집 요구사항을 처리합니다.',
    friendlyLinks: '친구 링크',
  },
  download: {
    requirements: 'Ubuntu 24.04 이상이 필요합니다(webkit2gtk-4.1).',
    title: 'MemeJPG 다운로드',
    subtitle: 'Windows, macOS, Linux 지원',
    platforms: {
      windows: 'Windows',
      macos: 'macOS',
      linux: 'Linux',
    },
    chip: {
      silicon: 'Apple Silicon (M1/M2/M3)',
      intel: 'Intel 칩',
      x64: 'x64',
      arm64: 'ARM64',
    },
    button: {
      dmg: '.dmg 다운로드',
      exe: '.exe 다운로드',
      msi: '.msi 다운로드',
      deb: '.deb 다운로드',
      rpm: '.rpm 다운로드',
      appimage: '.AppImage 다운로드',
    },
    format: {
      installer: '설치 프로그램',
      portable: '포터블',
      package: '패키지',
    },
    designedFor: '플랫폼 선택',
    requires: '시스템 요구 사항',
    requiresWindows: 'Windows 10 이상이 필요합니다.',
    requiresMac: 'macOS 11.0 이상이 필요합니다.',
    requiresLinux: '대부분의 최신 Linux 배포판과 호환됩니다.',
    otherPlatforms: '다른 플랫폼을 찾으시나요?',
    comingSoon: '출시 예정',
    history: '이전 버전',
    loading: '버전 불러오는 중…',
    latest: '최신',
    backToDownload: '다운로드로 돌아가기',
    versionHistory: '버전 기록',
    versionHistorySubtitle: 'MemeJPG의 이전 버전을 다운로드하세요.',
    unableToLoad: '버전을 불러올 수 없습니다',
    retry: '다시 시도',
    noVersionsFound: '버전을 찾을 수 없습니다',
    version: '버전',
    releasedOn: '출시일:',
    appleSilicon: 'Apple Silicon',
    universal: '유니버설',
    unknownDate: '날짜 미상',
    allVersions: '모든 버전',
    intel: 'Intel',
  },
  home: {
    heroTitle: 'MemeJPG 도구로',
    heroTitleHighlight: '이미지를 마스터하세요',
    heroSubtitleFallback: '모든 사람을 위한 온라인 이미지 도구. 브라우저에서 즉시 크기 조정, 압축, 배경 제거 등을 수행하세요.',
    freeOnlineTools: '무료 온라인 도구',
    downloadForMac: '앱 다운로드',
    ourTools: '우리의 도구',
    professionalTools: '전문가급 도구, 완전 무료.',
  },
  auth: {
    orContinueWith: '또는 다음으로 계속',
    email: '이메일',
    password: '비밀번호',
    confirmPassword: '비밀번호 확인',
    logout: '로그아웃',
    login: {
      forgotPassword: '비밀번호를 잊으셨나요?',
      title: '로그인',
      subtitle: '다시 오신 것을 환영합니다! 계속하려면 로그인하세요.',
      submit: '로그인',
      noAccount: '계정이 없으신가요?',
      signUp: '회원가입',
    },
    register: {
      title: '회원가입',
      subtitle: '시작하려면 계정을 만드세요.',
      submit: '계정 만들기',
      hasAccount: '이미 계정이 있으신가요?',
      signIn: '로그인',
      success: '계정이 성공적으로 생성되었습니다! 로그인 페이지로 이동 중...',
    },
    profile: {
      title: '프로필',
      subtitle: '계정 설정 관리',
      notLoggedIn: '로그인하지 않음',
      pleaseLogin: '프로필을 보려면 로그인하세요.',
      verified: '인증됨',
      unverified: '미인증',
      accountDetails: '계정 정보',
      userId: '사용자 ID',
      actions: '작업',
    },
    validation: {
      emailRequired: '이메일을 입력하세요',
      emailInvalid: '유효한 이메일 주소를 입력하세요',
      passwordRequired: '비밀번호를 입력하세요',
      passwordMinLength: '비밀번호는 최소 6자 이상이어야 합니다',
      confirmPasswordRequired: '비밀번호를 확인하세요',
      passwordMismatch: '비밀번호가 일치하지 않습니다',
      turnstileRequired: '보안 검증을 완료하세요',
    },
    forgotPassword: {
      title: '비밀번호 재설정',
      subtitle: '비밀번호 재설정 링크를 받으려면 이메일 주소를 입력하세요.',
      submit: '재설정 링크 보내기',
      success: '이 이메일 주소로 계정이 존재하는 경우 비밀번호 재설정 링크가 전송됩니다.',
      error: '재설정 링크 전송에 실패했습니다. 다시 시도해 주세요.',
      backToLogin: '로그인으로 돌아가기',
    },
  },
  about: {
    title: 'MemeJPG 소개',
    subtitle:
      '모든 이미지 편집 요구사항을 위한 원스톱 목적지. 브라우저에서 완전히 작동하는 강력하고 무료이며 개인정보를 중시하는 도구를 제공합니다.',
    mission: {
      title: '우리의 사명',
      description1:
        'MemeJPG에서는 강력한 이미지 편집 도구가 모든 사람이 접근할 수 있어야 한다고 믿습니다. 우리의 사명은 개인정보를 존중하고 다운로드나 구독이 필요 없는 고품질 브라우저 기반 이미지 처리 도구를 제공하는 것입니다.',
      description2:
        '밈을 만들거나, 웹용 이미지를 최적화하거나, 빠른 이미지 편집이 필요한 경우에도 우리의 사용하기 쉬운 도구 제품군이 도와드립니다.',
      tagline: '간단합니다. 빠릅니다. 안전합니다.',
    },
    tools: {
      title: '우리의 도구',
      tryNow: '지금 시도',
      available: '사용 가능',
      comingSoon: '곧 출시',
      features: '기능:',
    },
    values: {
      title: '우리가 다른 이유',
      privacy: {
        title: '개인정보 우선',
        description: '모든 이미지 처리는 브라우저에서 로컬로 수행됩니다. 이미지가 기기를 떠나지 않습니다.',
      },
      free: {
        title: '항상 무료',
        description: '구독, 숨겨진 수수료, 제한이 없습니다. 모든 도구는 완전히 무료로 사용할 수 있습니다.',
      },
      noInstall: {
        title: '설치 불필요',
        description: '브라우저 기반 도구는 다운로드, 설치 및 시스템 요구사항이 필요하지 않습니다.',
      },
    },
    contact: {
      title: '문의하기',
      description: '질문, 제안 또는 기여하고 싶으신가요? 여러분의 의견을 듣고 싶습니다!',
      github: 'GitHub',
      email: '이메일 보내기',
      twitter: 'Twitter',
    },
    toolsDetail: {
      backgroundRemover: {
        name: '배경 제거기',
        description: '고급 AI 기술을 사용하여 여러 이미지의 배경을 자동으로 일괄 제거합니다.',
        features: [
          '여러 이미지의 일괄 처리',
          'AI 기반 배경 제거',
          '고품질 투명 PNG 출력',
          '다양한 이미지 형식 지원',
          '수동 편집 불필요',
        ],
      },
      fontCompressor: {
        name: '폰트 압축기',
        description: '텍스트 품질과 가독성을 유지하면서 더 빠른 웹 로딩을 위해 폰트 파일 크기를 최적화합니다.',
        features: [
          '파일 크기 대폭 감소',
          '폰트 품질 및 가독성 유지',
          '다중 폰트 형식 지원',
          '웹 성능 최적화',
          '일괄 폰트 처리',
        ],
      },
      imageRenamer: {
        name: '이미지 이름 변경기',
        description: '사용자 정의 가능한 명명 패턴과 규칙으로 여러 이미지를 한 번에 효율적으로 이름을 변경합니다.',
        features: [
          '여러 파일의 일괄 이름 변경',
          '사용자 정의 가능한 명명 패턴',
          '접두사 및 접미사 옵션',
          '순차 번호 매기기',
          '변경 사항 적용 전 미리보기',
        ],
      },
      imageResizer: {
        name: '이미지 크기 조정 및 자르기 도구',
        description: '품질과 종횡비를 유지하면서 여러 이미지를 특정 크기로 조정 및 자릅니다.',
        features: [
          '일괄 크기 조정 및 자르기',
          '사용자 정의 크기 설정',
          '종횡비 유지',
          '다중 출력 형식',
          '품질 최적화',
        ],
      },
      imageCompressor: {
        name: '이미지 압축기',
        description: '시각적 품질을 손상시키지 않고 여러 이미지를 동시에 압축하여 파일 크기를 줄입니다.',
        features: [
          '일괄 압축 처리',
          '무손실 및 손실 옵션',
          '크기 대폭 감소',
          '품질 유지',
          '다중 형식 지원',
        ],
      },
      icoConverter: {
        name: 'ICO 변환기',
        description: '여러 크기 변형으로 파비콘 및 Windows 아이콘을 만들기 위해 이미지를 ICO 형식으로 변환합니다.',
        features: [
          '다중 ICO 크기 생성',
          '파비콘 생성 지원',
          '고품질 변환',
          'Windows 아이콘 호환성',
          '일괄 처리 기능',
        ],
      },
      imageBeautifier: {
        name: '이미지 미화기',
        description: '고급 AI 필터 및 향상 알고리즘을 사용하여 여러 이미지를 미화하고 향상시킵니다.',
        features: [
          'AI 기반 이미지 향상',
          '일괄 미화 처리',
          '다중 필터 옵션',
          '색상 보정 및 최적화',
          '자동 품질 개선',
          '밝기 및 대비 조정',
        ],
      },
      privateDomainTrafficGenerator: {
        name: '프라이빗 도메인 트래픽 이미지 생성기',
        description: '프라이빗 도메인 트래픽 전환을 위한 탐지 저항 이미지를 생성하는 스마트 텍스트 난독화 기술. 콘텐츠 필터를 우회하는 매력적인 비주얼을 만듭니다.',
        features: [
          '지능형 텍스트 난독화 알고리즘',
          '탐지 저항 이미지 생성',
          '콘텐츠 필터 회피 기술',
          '프라이빗 도메인 트래픽 최적화',
          '전환 중심 비주얼 디자인',
          '안티 탐지 패턴 생성',
        ],
      },
      businessCardGenerator: {
        name: '명함 생성기',
        description: '사용자 정의 가능한 템플릿과 디자인으로 전문적인 명함을 만듭니다. 네트워킹, 비즈니스 미팅 및 전문 브랜딩에 완벽합니다.',
        features: [
          '전문적인 명함 템플릿',
          '사용자 정의 가능한 연락처 정보 필드',
          '다양한 디자인 테마 및 색상',
          '고품질 인쇄 준비 출력',
          '디지털 카드용 QR 코드 통합',
          '즉시 미리보기 및 다운로드',
        ],
      },
      sorryCard: {
        name: '사과 카드 생성기',
        description: '개인 및 전문적인 상황을 위한 진심 어린 사과 카드를 만듭니다. 아름답게 디자인된 카드로 진정한 후회를 표현합니다.',
        features: [
          '진심 어린 사과 카드 템플릿',
          '사용자 정의 가능한 사과 메시지',
          '개인 및 전문 테마',
          '감정적 디자인 요소',
          '다양한 카드 형식 사용 가능',
          '쉬운 개인화 옵션',
        ],
      },
      greetingCard: {
        name: '인사말 카드 생성기',
        description: '휴일, 축하 및 특별한 행사를 위한 개인화된 인사말 카드를 생성합니다. 사용자 정의 메시지와 디자인으로 기억에 남는 카드를 만듭니다.',
        features: [
          '휴일 및 계절 카드 템플릿',
          '사용자 정의 가능한 인사말 메시지',
          '축제 디자인 요소',
          '다양한 행사 카테고리',
          '사진 통합 기능',
          '인쇄 및 디지털 공유 옵션',
        ],
      },
      birthdayCard: {
        name: '생일 카드 생성기',
        description: '친구, 가족 및 동료를 위한 재미있고 개인화된 생일 카드를 디자인합니다. 사용자 정의 디자인으로 독특한 생일 소원을 만듭니다.',
        features: [
          '연령에 적합한 생일 테마',
          '사용자 정의 가능한 생일 메시지',
          '재미있고 다채로운 디자인 요소',
          '사진 업로드 및 통합',
          '다양한 카드 크기 옵션',
          '즉시 다운로드 및 공유',
        ],
      },
      qrCodeGenerator: {
        name: 'QR 코드 생성기',
        description: 'URL, 텍스트, 연락처 정보, WiFi 자격 증명 등을 포함한 다양한 용도의 QR 코드를 생성합니다. 현대적인 디지털 상호작용을 위한 스캔 가능한 코드를 만듭니다.',
        features: [
          '다양한 QR 코드 데이터 유형',
          'URL, 텍스트 및 연락처 QR 코드',
          'WiFi 및 소셜 미디어 QR 코드',
          '사용자 정의 가능한 디자인 및 색상',
          '고해상도 출력 형식',
          '일괄 QR 코드 생성',
        ],
      },
      bookmarkGenerator: {
        name: '북마크 생성기',
        description: '독서 애호가 및 학생을 위한 아름다운 북마크를 만듭니다. 인용문, 이미지 및 사용자 정의 레이아웃으로 개인화된 북마크를 디자인합니다.',
        features: [
          '교육 및 문학 테마',
          '사용자 정의 가능한 북마크 디자인',
          '인용문 및 이미지 통합',
          '다양한 북마크 크기',
          '인쇄 준비 PDF 출력',
          '라미네이션 친화적 형식',
        ],
      },
      invitationGenerator: {
        name: '초대장 생성기',
        description: '이벤트, 파티, 결혼식 및 특별한 행사를 위한 우아한 초대장을 생성합니다. 사용자 정의 가능한 템플릿으로 전문적인 초대장을 만듭니다.',
        features: [
          '이벤트별 초대장 템플릿',
          '결혼식 및 파티 디자인',
          'RSVP 정보 통합',
          '날짜 및 시간 사용자 정의',
          '다양한 초대장 형식',
          '디지털 및 인쇄 준비 옵션',
        ],
      },
      giftCardGenerator: {
        name: '기프트 카드 생성기',
        description: '비즈니스, 특별한 행사 및 개인 선물을 위한 매력적인 기프트 카드를 만듭니다. 다양한 테마와 액면가의 사용자 정의 기프트 카드를 디자인합니다.',
        features: [
          '비즈니스 및 개인 기프트 카드',
          '다양한 액면가 옵션',
          '계절 및 테마 디자인',
          '보안 기능 및 코드',
          '바코드 및 QR 코드 통합',
          '전문 브랜딩 옵션',
        ],
      },
      serviceCardGenerator: {
        name: '서비스 카드 생성기',
        description: '애프터 서비스, 고객 서비스 및 비즈니스 커뮤니케이션을 위한 전문적인 서비스 카드를 생성합니다. 연락처 세부 정보가 포함된 정보성 카드를 만듭니다.',
        features: [
          '전문적인 서비스 카드 템플릿',
          '연락처 정보 필드',
          '서비스 설명 영역',
          '회사 브랜딩 통합',
          '다양한 카드 형식',
          '고객 지원 테마',
          '만료 날짜 기능',
          '전문적인 카드 디자인',
        ],
      },
      membershipCardGenerator: {
        name: '멤버십 카드 생성기',
        description: '클럽, 조직, 체육관 및 비즈니스를 위한 멤버십 카드를 만듭니다. 회원 정보 및 혜택이 포함된 전문적인 카드를 디자인합니다.',
        features: [
          '클럽 및 조직 템플릿',
          '회원 정보 필드',
          '회원 혜택 목록',
          '바코드 및 ID 통합',
          '만료 날짜 기능',
          '전문적인 카드 디자인',
        ],
      },
    },
  },

  ui: {
    product: '제품',
    tools: '도구',
    pricing: '가격',
    resources: '리소스',
    blog: '블로그',
    aboutUs: '회사 소개',
    privacy: '개인정보 처리방침',
    terms: '이용약관',
    current: '현재',
    oneTime: '1회 결제',
    featureComparison: '기능 비교',
    feature: '기능',
    loading: '불러오는 중',
    status: '상태',
    amount: '금액',
    currency: '통화',
    created: '생성일',
    loadingOrders: '주문을 불러오는 중…',
    noPayments: '결제 내역이 없습니다.',
    other: '기타',
  },

}

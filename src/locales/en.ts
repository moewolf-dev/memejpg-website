/**
 * en site dictionary.
 *
 * One file per language: editing a translation does not require scrolling past the
 * other seven trees. `tests/unit/i18n-site.spec.ts` enforces key parity across all
 * files; `npm run check` fails if a key is missing anywhere.
 */
export default {
  notFound: {
    title: '404 - Page Not Found',
    body: 'The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.',
    home: 'Go to Homepage',
  },
  clientAuth: {
    redirecting: 'Redirecting to App...',
    wait: 'Please wait while we log you in to the MemeJPG App.',
    openAgain: 'Open MemeJPG Again',
    directLink: 'Direct deep link',
  },

  nav: {
    onlineTools: 'Online Tools',
    pricing: 'Pricing',
    language: 'Language',
    home: 'Home',
    about: 'About',
    blog: 'Blog',
    download: 'Download',
    slogan: 'Image Tools Made Simple',
    theme: {
      light: 'Light Mode',
      dark: 'Dark Mode',
      auto: 'Auto',
    },
  },
  hero: {
    title: 'Welcome to MemeJPG',
    subtitle: 'Handle all your image editing needs',
    exploreTools: 'Explore Tools',
    newApp: 'New: Mac App Available',
  },
  download: {
    requirements: 'Requires Ubuntu 24.04 or newer (webkit2gtk-4.1).',
    title: 'Download MemeJPG',
    subtitle: 'Available for Windows, macOS, and Linux',
    platforms: {
      windows: 'Windows',
      macos: 'macOS',
      linux: 'Linux',
    },
    chip: {
      silicon: 'Apple Silicon (M1/M2/M3)',
      intel: 'Intel Chip',
      x64: 'x64',
      arm64: 'ARM64',
    },
    button: {
      dmg: 'Download .dmg',
      exe: 'Download .exe',
      msi: 'Download .msi',
      deb: 'Download .deb',
      rpm: 'Download .rpm',
      appimage: 'Download .AppImage',
    },
    format: {
      installer: 'Installer',
      portable: 'Portable',
      package: 'Package',
    },
    designedFor: 'Choose Your Platform',
    requires: 'System Requirements',
    requiresWindows: 'Requires Windows 10 or later.',
    requiresMac: 'Requires macOS 11.0 or later.',
    requiresLinux: 'Compatible with most modern Linux distributions.',
    otherPlatforms: 'Looking for other platforms?',
    comingSoon: 'Coming Soon',
    history: 'History Versions',
    loading: 'Loading version...',
    latest: 'Latest',
    backToDownload: 'Back to Download',
    versionHistory: 'Version History',
    versionHistorySubtitle: 'Download previous versions of MemeJPG.',
    unableToLoad: 'Unable to load versions',
    retry: 'Retry',
    noVersionsFound: 'No versions found',
    version: 'Version',
    releasedOn: 'Released on:',
    appleSilicon: 'Apple Silicon',
    intel: 'Intel',
    universal: 'Universal',
    unknownDate: 'Unknown date',
    allVersions: 'All Versions',
  },
  home: {
    heroTitle: 'Master Your Images with',
    heroTitleHighlight: 'MemeJPG Tools',
    heroSubtitleFallback: 'Online image tools for everyone. Resize, compress, remove backgrounds, and more—instantly in your browser.',
    freeOnlineTools: 'Free Online Tools',
    downloadForMac: 'Download App',
    ourTools: 'Our Tools',
    professionalTools: 'Professional grade tools, completely free.',
  },
  'tools': {
    collage: {
      name: 'Batch Image Collage Maker',
      description: 'Combine many pictures into one social-media-ready image, entirely in your browser.',
    },
    sorryCard: {
      name: 'Apology Card',
      description: 'Create heartfelt apology cards for any occasion.',
    },
    greetingCard: {
      name: 'Greeting Card Generator',
      description: 'Generate personalized greeting cards with custom messages.',
    },
    birthdayCard: {
      name: 'Birthday Card Creator',
      description: 'Design fun birthday cards to celebrate their special day.',
    },
    title: 'Our Image Editing Tools',
    backgroundRemover: {
      name: 'Background Remover',
      description:
        'Remove backgrounds from images in batches automatically using advanced AI technology. Perfect for product photos, portraits, and creating transparent images.',
    },
    fontCompressor: {
      name: 'Font Compressor',
      description:
        "Compress font package sizes for better web performance. Reduce loading times and optimize your website's typography without losing quality.",
    },
    imageRenamer: {
      name: 'Image Renamer',
      description:
        'Rename multiple images in batches efficiently with customizable naming patterns. Organize your photo collections with ease.',
    },
    imageResizer: {
      name: 'Image Resizer',
      description:
        'Resize and crop images in batches to specific dimensions. Perfect for social media, web optimization, and maintaining consistent image sizes.',
    },
    imageCompressor: {
      name: 'Image Compressor',
      description:
        'Compress image file sizes in batches without losing quality. Reduce storage space and improve website loading speeds.',
    },
    icoConverter: {
      name: 'ICO Converter',
      description:
        'Convert images to ICO format for favicon creation. Generate high-quality icons for websites and applications.',
    },
    imageBeautifier: {
      name: 'Image Beautifier',
      description:
        'Enhance and beautify multiple images with AI filters. Improve photo quality, adjust colors, and apply professional effects.',
    },
    privateDomainTrafficGenerator: {
      name: 'Private Domain Traffic Image Generator',
      description:
        'Smart text obfuscation to generate detection-resistant images for private domain traffic conversion. Create compelling visuals that bypass content filters.',
    },
    businessCardGenerator: {
      name: 'Business Card Generator',
      description:
        'Create professional business cards with customizable templates and designs. Generate high-quality business cards for networking and professional purposes.',
    },
    qrCodeGenerator: {
      name: 'QR Code Generator',
      description:
        'Generate QR codes for various purposes including URLs, text, contact information, and more. Create customizable QR codes for business and personal use.',
    },
    bookmarkGenerator: {
      name: 'Bookmark Generator',
      description:
        'Create beautiful bookmarks for reading and organization. Design personalized bookmarks with custom text, images, and layouts.',
    },
    invitationGenerator: {
      name: 'Invitation Generator',
      description:
        'Generate elegant invitations for events, parties, and special occasions. Create professional invitations with customizable templates.',
    },
    giftCardGenerator: {
      name: 'Gift Card Generator',
      description:
        'Create attractive gift cards for businesses and personal use. Design custom gift cards with various themes and denominations.',
    },
    serviceCardGenerator: {
      name: 'Service Card Generator',
      description:
        'Generate professional service cards for after-sales support and customer service. Create informative service cards with contact details.',
    },
    membershipCardGenerator: {
      name: 'Membership Card Generator',
      description:
        'Create membership cards for clubs, organizations, and businesses. Design professional membership cards with member information.',
    },
    colorTone: {
      name: 'Color Tone Maker',
      description: 'Extract beautiful color palettes from images or generate new color combinations for your designs.',
    },
    redEnvelope: {
      name: 'Red Envelope Cover Generator',
      description: 'Design custom red envelope covers for special occasions. Create unique and festive digital red envelopes.',
    },
    tryNow: 'Try Now',
    comingSoon: 'Coming Soon',
    launchTool: 'Launch Tool',
    toolsPage: {
      title: 'Online Tools',
      subtitle: 'Explore our complete suite of free online image utilities.',
    },
  },
  features: {
    title: 'Why Choose MemeJPG?',
    fast: {
      title: 'Fast & Efficient',
      description: 'Lightning-fast processing with optimized algorithms for quick results.',
    },
    privacy: {
      title: 'Privacy First',
      description: 'All processing happens in your browser. Your images never leave your device.',
    },
    free: {
      title: 'Free to Use',
      description: 'All our tools are completely free with no hidden costs or subscriptions.',
    },
  },
  footer: {
    copyright: 'MemeJPG - Handle all your image editing needs.',
    friendlyLinks: 'Friendly Links',
  },
  about: {
    title: 'About MemeJPG',
    subtitle:
      'Your one-stop destination for all image editing needs. We provide powerful, free, and privacy-focused tools that work entirely in your browser.',
    mission: {
      title: 'Our Mission',
      description1:
        "At MemeJPG, we believe that powerful image editing tools should be accessible to everyone. Our mission is to provide high-quality, browser-based image processing tools that respect your privacy and don't require any downloads or subscriptions.",
      description2:
        "Whether you're creating memes, optimizing images for the web, or just need quick image edits, we've got you covered with our suite of easy-to-use tools.",
      tagline: 'Simple. Fast. Secure.',
    },
    tools: {
      title: 'Our Tools',
      tryNow: 'Try Now',
      available: 'Available',
      comingSoon: 'Coming Soon',
      features: 'Features:',
    },
    values: {
      title: "Why We're Different",
      privacy: {
        title: 'Privacy First',
        description:
          'All image processing happens locally in your browser. Your images never leave your device.',
      },
      free: {
        title: 'Always Free',
        description:
          'No subscriptions, no hidden fees, no limits. All our tools are completely free to use.',
      },
      noInstall: {
        title: 'No Installation',
        description:
          'Browser-based tools mean no downloads, no installations, and no system requirements.',
      },
    },
    contact: {
      title: 'Get in Touch',
      description:
        "Have questions, suggestions, or want to contribute? We'd love to hear from you!",
      github: 'GitHub',
      email: 'Email Us',
      twitter: 'Twitter',
    },
    toolsDetail: {
      backgroundRemover: {
        name: 'Background Remover',
        description:
          'Automatically remove backgrounds from multiple images in batches using advanced AI technology.',
        features: [
          'Batch processing for multiple images',
          'AI-powered background removal',
          'High-quality transparent PNG output',
          'Support for various image formats',
          'No manual editing required',
        ],
      },
      fontCompressor: {
        name: 'Font Compressor',
        description:
          'Optimize font file sizes for faster web loading while maintaining text quality and readability.',
        features: [
          'Significant file size reduction',
          'Maintains font quality and readability',
          'Support for multiple font formats',
          'Web performance optimization',
          'Batch font processing',
        ],
      },
      imageRenamer: {
        name: 'Image Renamer',
        description:
          'Efficiently rename multiple images at once with customizable naming patterns and rules.',
        features: [
          'Batch renaming for multiple files',
          'Customizable naming patterns',
          'Prefix and suffix options',
          'Sequential numbering',
          'Preview before applying changes',
        ],
      },
      imageResizer: {
        name: 'Image Resizer & Cropper',
        description:
          'Resize and crop multiple images to specific dimensions while maintaining quality and aspect ratios.',
        features: [
          'Batch resizing and cropping',
          'Custom dimension settings',
          'Aspect ratio preservation',
          'Multiple output formats',
          'Quality optimization',
        ],
      },
      imageCompressor: {
        name: 'Image Compressor',
        description:
          'Compress multiple images simultaneously to reduce file sizes without compromising visual quality.',
        features: [
          'Batch compression processing',
          'Lossless and lossy options',
          'Significant size reduction',
          'Quality preservation',
          'Multiple format support',
        ],
      },
      icoConverter: {
        name: 'ICO Converter',
        description:
          'Convert images to ICO format for creating favicons and Windows icons with multiple size variants.',
        features: [
          'Multiple ICO size generation',
          'Favicon creation support',
          'High-quality conversion',
          'Windows icon compatibility',
          'Batch processing capability',
        ],
      },
      imageBeautifier: {
        name: 'Image Beautifier',
        description:
          'Enhance and beautify multiple images using advanced AI filters and enhancement algorithms.',
        features: [
          'AI-powered image enhancement',
          'Batch beautification processing',
          'Multiple filter options',
          'Color correction and optimization',
          'Automatic quality improvement',
          'Brightness and contrast adjustment',
        ],
      },
      privateDomainTrafficGenerator: {
        name: 'Private Domain Traffic Image Generator',
        description:
          'Smart text obfuscation technology to generate detection-resistant images for private domain traffic conversion. Create compelling visuals that bypass content filters.',
        features: [
          'Intelligent text obfuscation algorithms',
          'Detection-resistant image generation',
          'Content filter bypass technology',
          'Private domain traffic optimization',
          'Conversion-focused visual design',
          'Anti-detection pattern generation',
        ],
      },
      businessCardGenerator: {
        name: 'Business Card Generator',
        description:
          'Create professional business cards with customizable templates and designs. Perfect for networking, business meetings, and professional branding.',
        features: [
          'Professional business card templates',
          'Customizable contact information fields',
          'Multiple design themes and colors',
          'High-quality print-ready output',
          'QR code integration for digital cards',
          'Instant preview and download',
        ],
      },
      sorryCard: {
        name: 'Apology Card Generator',
        description:
          'Create heartfelt apology cards for personal and professional situations. Express genuine remorse with beautifully designed cards.',
        features: [
          'Heartfelt apology card templates',
          'Customizable apology messages',
          'Personal and professional themes',
          'Emotional design elements',
          'Multiple card formats available',
          'Easy personalization options',
        ],
      },
      greetingCard: {
        name: 'Greeting Card Generator',
        description:
          'Generate personalized greeting cards for holidays, celebrations, and special occasions. Create memorable cards with custom messages and designs.',
        features: [
          'Holiday and seasonal card templates',
          'Customizable greeting messages',
          'Festive design elements',
          'Multiple occasion categories',
          'Photo integration capabilities',
          'Print and digital sharing options',
        ],
      },
      birthdayCard: {
        name: 'Birthday Card Generator',
        description:
          'Design fun and personalized birthday cards for friends, family, and colleagues. Create unique birthday wishes with custom designs.',
        features: [
          'Age-appropriate birthday themes',
          'Customizable birthday messages',
          'Fun and colorful design elements',
          'Photo upload and integration',
          'Multiple card size options',
          'Instant download and sharing',
        ],
      },
      qrCodeGenerator: {
        name: 'QR Code Generator',
        description:
          'Generate QR codes for various purposes including URLs, text, contact information, WiFi credentials, and more. Create scannable codes for modern digital interactions.',
        features: [
          'Multiple QR code data types',
          'URL, text, and contact QR codes',
          'WiFi and social media QR codes',
          'Customizable design and colors',
          'High-resolution output formats',
          'Batch QR code generation',
        ],
      },
      bookmarkGenerator: {
        name: 'Bookmark Generator',
        description:
          'Create beautiful bookmarks for reading enthusiasts and students. Design personalized bookmarks with quotes, images, and custom layouts.',
        features: [
          'Educational and literary themes',
          'Customizable bookmark designs',
          'Quote and image integration',
          'Multiple bookmark sizes',
          'Print-ready PDF output',
          'Lamination-friendly formats',
        ],
      },
      invitationGenerator: {
        name: 'Invitation Generator',
        description:
          'Generate elegant invitations for events, parties, weddings, and special occasions. Create professional invitations with customizable templates.',
        features: [
          'Event-specific invitation templates',
          'Wedding and party designs',
          'RSVP information integration',
          'Date and time customization',
          'Multiple invitation formats',
          'Digital and print-ready options',
        ],
      },
      giftCardGenerator: {
        name: 'Gift Card Generator',
        description:
          'Create attractive gift cards for businesses, special occasions, and personal gifts. Design custom gift cards with various themes and denominations.',
        features: [
          'Business and personal gift cards',
          'Multiple denomination options',
          'Seasonal and themed designs',
          'Security features and codes',
          'Barcode and QR code integration',
          'Professional branding options',
        ],
      },
      serviceCardGenerator: {
        name: 'Service Card Generator',
        description:
          'Generate professional service cards for after-sales support, customer service, and business communication. Create informative cards with contact details.',
        features: [
          'Professional service card templates',
          'Contact information fields',
          'Service description areas',
          'Company branding integration',
          'Multiple card formats',
          'Customer support themes',
          'Expiration date features',
          'Professional card designs',
        ],
      },
      membershipCardGenerator: {
        name: 'Membership Card Generator',
        description:
          'Create branded membership cards for clubs, gyms and loyalty programs, with member details and a scannable code.',
        features: [
          'Custom card layouts and branding',
          'Member name, photo and ID fields',
          'Barcode and QR support',
          'Batch generation from a member list',
          'Print-ready export sizes',
          'Templates for clubs and gyms',
        ],
      },
    },
  },
  auth: {
    orContinueWith: 'Or continue with',
    email: 'Email',
    password: 'Password',
    confirmPassword: 'Confirm Password',
    logout: 'Sign Out',
    login: {
      title: 'Sign In',
      subtitle: 'Welcome back! Please sign in to continue.',
      submit: 'Sign In',
      noAccount: "Don't have an account?",
      signUp: 'Sign Up',
      forgotPassword: 'Forgot password?',
    },
    register: {
      title: 'Sign Up',
      subtitle: 'Create your account to get started.',
      submit: 'Create Account',
      hasAccount: 'Already have an account?',
      signIn: 'Sign In',
      success: 'Account created successfully! Redirecting to login...',
    },
    forgotPassword: {
      title: 'Reset Password',
      subtitle: 'Enter your email to receive a password reset link.',
      submit: 'Send Reset Link',
      success: 'If an account exists with this email, you will receive a password reset link.',
      error: 'Failed to send reset link. Please try again.',
      backToLogin: 'Back to Sign In',
    },
    profile: {
      title: 'Profile',
      subtitle: 'Manage your account settings',
      notLoggedIn: 'Not Logged In',
      pleaseLogin: 'Please sign in to view your profile.',
      verified: 'Verified',
      unverified: 'Unverified',
      accountDetails: 'Account Details',
      userId: 'User ID',
      actions: 'Actions',
    },
    validation: {
      emailRequired: 'Email is required',
      emailInvalid: 'Please enter a valid email',
      passwordRequired: 'Password is required',
      passwordMinLength: 'Password must be at least 6 characters',
      confirmPasswordRequired: 'Please confirm your password',
      passwordMismatch: 'Passwords do not match',
      turnstileRequired: 'Please complete the security verification',
    },
  },

  ui: {
    product: 'Product',
    tools: 'Tools',
    pricing: 'Pricing',
    resources: 'Resources',
    blog: 'Blog',
    aboutUs: 'About Us',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    current: 'Current',
    oneTime: 'One-time',
    featureComparison: 'Feature comparison',
    feature: 'Feature',
    loading: 'Loading',
    status: 'Status',
    amount: 'Amount',
    currency: 'Currency',
    created: 'Created',
    loadingOrders: 'Loading orders...',
    noPayments: 'No payments yet.',
    other: 'Other',
  },

}

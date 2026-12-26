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
    docs: 'Docs',
    openMenu: 'Open menu',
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
    documentPhotoResizer: {
      name: 'Document Photo Resizer',
      description: 'Convert photos to 1-inch, 2.5-inch, 3-inch, passport and visa sizes. Batch export PNG or JPG locally.',
    },
    socialAvatarMaker: {
      name: 'Social Avatar Maker',
      description: 'Crop any image to square profile sizes for social platforms. Batch export PNG or JPG locally.',
    },
    exifCleaner: {
      name: 'EXIF Privacy Cleaner',
      description: 'Remove EXIF/GPS metadata locally.',
    },
    trimBorders: {
      name: 'Trim Image Borders',
      description: 'Auto-crop transparent or solid borders.',
    },
    imageDiff: {
      name: 'Image Diff Heatmap',
      description: 'Pixel-by-pixel diff heatmap.',
    },
    imageSizeReport: {
      name: 'Image Size Report',
      description: 'Batch list image dimensions and byte sizes; export CSV or JSON locally.',
    },
    nineGridSlice: {
      name: 'Nine-Grid Image Slicer',
      description: 'Slice one image into 9 tiles and download them as a ZIP locally.',
    },
    colorblindSim: {
      name: 'Color Blindness Simulator',
      description: 'Preview protanopia, deuteranopia, tritanopia and achromatopsia locally.',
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
        'Remove light or dark backgrounds from images in batches using a luminance and edge filter in your browser. Best for simple product photos and graphics; complex scenes may need manual cleanup.',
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
        'Brighten and smooth a photo with adjustable whitening and blur controls. One image at a time, up to 800×600 output, processed locally in your browser.',
    },
    privateDomainTrafficGenerator: {
      name: 'Private Domain Traffic Image Generator',
      description:
        'Turn short text into stylized text-and-emoji images in three fixed sizes, with adjustable density and random colours. Up to 200 characters; a decorative privacy/obfuscation tool.',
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
      name: 'Color Tone Editor',
      description: 'Adjust photo colour with ten controls and ten presets, preview changes live and batch export JPEG or ZIP locally in your browser.',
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

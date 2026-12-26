/**
 * fr site dictionary.
 *
 * One file per language: editing a translation does not require scrolling past the
 * other seven trees. `tests/unit/i18n-site.spec.ts` enforces key parity across all
 * files; `npm run check` fails if a key is missing anywhere.
 */
export default {
  notFound: {
    title: '404 - Page introuvable',
    body: 'La page que vous cherchez a peut-être été supprimée, renommée ou est temporairement indisponible.',
    home: 'Retour à l’accueil',
  },
  clientAuth: {
    redirecting: 'Redirection vers l’application…',
    wait: 'Patientez pendant la connexion à l’application MemeJPG.',
    openAgain: 'Rouvrir MemeJPG',
    directLink: 'Lien direct',
  },

  nav: {
    onlineTools: 'Outils en ligne',
    pricing: 'Tarifs',
    download: 'Télécharger',
    language: 'Langue',
    home: 'Accueil',
    about: 'À propos',
    blog: 'Blog',
    docs: 'Documentation',
    openMenu: 'Ouvrir le menu',
    slogan: "Outils d'Image Simples",
    theme: {
      light: 'Mode Clair',
      dark: 'Mode Sombre',
      auto: 'Automatique',
    },
  },
  hero: {
    title: 'Bienvenue sur MemeJPG',
    subtitle: "Gérez tous vos besoins d'édition d'images",
    exploreTools: 'Explorer les Outils',
    newApp: 'Nouveau : Application Mac Disponible',
  },
  tools: {
    collage: {
      name: 'Créateur de collages par lots',
      description: 'Combinez plusieurs images en une seule prête pour les réseaux sociaux, entièrement dans votre navigateur.',
    },
    documentPhotoResizer: {
      name: 'Redimensionneur de photos d’identité',
      description: 'Convertissez vos photos aux formats 1, 2,5 et 3 pouces, passeport et visa. Export par lot en PNG ou JPG, traité localement.',
    },
    socialAvatarMaker: {
      name: 'Créateur d’avatars pour réseaux sociaux',
      description: 'Recadrez toute image en photo de profil carrée pour les réseaux sociaux. Export par lot en PNG ou JPG, traité localement.',
    },
    exifCleaner: {
      name: 'Nettoyeur de confidentialité EXIF',
      description: 'Retirez les métadonnées EXIF/GPS en local.',
    },
    trimBorders: {
      name: 'Rogner les bordures d’image',
      description: 'Recadrez marges transparentes ou unies.',
    },
    imageDiff: {
      name: 'Carte thermique des différences',
      description: 'Carte thermique des différences.',
    },
    imageSizeReport: {
      name: 'Rapport de tailles d’images',
      description: 'Lisez dimensions et poids de plusieurs images et exportez CSV ou JSON en local.',
    },
    nineGridSlice: {
      name: 'Découpeur en grille 3×3',
      description: 'Découpez une image en 9 tuiles et téléchargez un ZIP en local.',
    },
    colorblindSim: {
      name: 'Simulateur de daltonisme',
      description: 'Prévisualisez protanopie, deutéranopie, tritanopie et achromatopsie en local.',
    },
    sorryCard: {
      name: "Carte d'Excuses",
      description: "Créez des cartes d'excuses sincères pour toute occasion.",
    },
    greetingCard: {
      name: 'Générateur de Cartes de Vœux',
      description: 'Générez des cartes de vœux personnalisées avec des messages personnalisés.',
    },
    birthdayCard: {
      name: "Créateur de Cartes d'Anniversaire",
      description: "Concevez des cartes d'anniversaire amusantes pour célébrer leur jour spécial.",
    },
    title: "Nos Outils d'Édition d'Images",
    backgroundRemover: {
      name: "Suppresseur d'Arrière-plan",
      description:
        "Supprimez les arrière-plans clairs ou sombres de plusieurs images grâce à un filtre de luminance et de contours dans votre navigateur. Idéal pour les photos produit et graphiques simples ; les scènes complexes peuvent nécessiter une retouche manuelle.",
    },
    fontCompressor: {
      name: 'Compresseur de Polices',
      description:
        'Compressez les tailles de fichiers de polices pour de meilleures performances web. Réduisez les temps de chargement et optimisez la typographie de votre site web sans perte de qualité.',
    },
    imageRenamer: {
      name: "Renommeur d'Images",
      description:
        'Renommez efficacement plusieurs images par lots avec des modèles de nommage personnalisables. Organisez vos collections de photos avec facilité.',
    },
    imageResizer: {
      name: "Redimensionneur d'Images",
      description:
        "Redimensionnez et recadrez les images par lots selon des dimensions spécifiques. Parfait pour les réseaux sociaux, l'optimisation web et le maintien de tailles d'images cohérentes.",
    },
    imageCompressor: {
      name: "Compresseur d'Images",
      description:
        "Compressez les tailles de fichiers d'images par lots sans compromettre la qualité visuelle. Réduisez l'espace de stockage et améliorez les vitesses de chargement du site web.",
    },
    icoConverter: {
      name: 'Convertisseur ICO',
      description:
        'Convertissez les images au format ICO pour la création de favicons. Générez des icônes de haute qualité pour les sites web et applications.',
    },
    imageBeautifier: {
      name: "Embellisseur d'Images",
      description:
        'Éclaircissez et lissez une photo avec des réglages de blanchiment et de flou. Une image à la fois, sortie jusqu’à 800×600, traitée dans votre navigateur.',
    },
    privateDomainTrafficGenerator: {
      name: "Générateur d'Images de Trafic de Domaine Privé",
      description:
        'Transformez un texte court en images décoratives mêlant texte et emojis, en trois tailles fixes, avec densité réglable et couleurs aléatoires. Jusqu’à 200 caractères.',
    },
    businessCardGenerator: {
      name: 'Générateur de Cartes de Visite',
      description:
        'Créez des cartes de visite professionnelles avec des modèles et designs personnalisables. Générez des cartes de visite de haute qualité pour le réseautage et les besoins professionnels.',
    },
    qrCodeGenerator: {
      name: 'Générateur de QR Code',
      description:
        'Générez des QR codes pour diverses utilisations, notamment des URL, du texte, des informations de contact, etc. Créez des QR codes personnalisables pour un usage professionnel et personnel.',
    },
    bookmarkGenerator: {
      name: 'Générateur de Signets',
      description:
        'Créez de beaux signets pour la lecture et l\'organisation. Concevez des signets personnalisés avec du texte, des images et des mises en page personnalisés.',
    },
    invitationGenerator: {
      name: "Générateur d'Invitations",
      description:
        'Générez des invitations élégantes pour des événements, des fêtes et des occasions spéciales. Créez des invitations professionnelles avec des modèles personnalisables.',
    },
    giftCardGenerator: {
      name: 'Générateur de Cartes Cadeaux',
      description:
        'Créez des cartes cadeaux attrayantes pour les entreprises et un usage personnel. Concevez des cartes cadeaux personnalisées avec divers thèmes et montants.',
    },
    serviceCardGenerator: {
      name: 'Générateur de Cartes de Service',
      description:
        'Générez des cartes de service professionnelles pour le support après-vente et le service client. Créez des cartes de service informatives avec des détails de contact.',
    },
    membershipCardGenerator: {
      name: 'Générateur de Cartes de Membre',
      description:
        'Créez des cartes de membre pour les clubs, organisations et entreprises. Concevez des cartes de membre professionnelles avec des informations sur les membres.',
    },
    colorTone: {
      name: 'Éditeur de tonalité',
      description: 'Ajustez la tonalité de vos photos avec dix réglages et dix préréglages, prévisualisez en direct et exportez par lot en JPEG ou ZIP dans votre navigateur.',
    },
    redEnvelope: {
      name: 'Générateur de Couverture d\'Enveloppe Rouge',
      description: 'Concevez des couvertures d\'enveloppe rouge personnalisées pour des occasions spéciales. Créez des enveloppes rouges numériques uniques et festives.',
    },
    tryNow: 'Essayer Maintenant',
    comingSoon: 'Bientôt Disponible',
    launchTool: 'Lancer l\'Outil',
    toolsPage: {
      title: 'Outils en Ligne',
      subtitle: 'Explorez notre suite complète d\'utilitaires d\'images en ligne gratuits.',
    },
  },
  features: {
    title: 'Pourquoi choisir MemeJPG ?',
    fast: {
      title: 'Rapide et Efficace',
      description:
        'Traitement ultra-rapide avec des algorithmes optimisés pour des résultats rapides.',
    },
    privacy: {
      title: "Confidentialité d'Abord",
      description:
        'Tout le traitement se fait dans votre navigateur. Vos images ne quittent jamais votre appareil.',
    },
    free: {
      title: 'Gratuit à Utiliser',
      description: 'Tous nos outils sont entièrement gratuits sans coûts cachés ou abonnements.',
    },
  },
  footer: {
    copyright: "MemeJPG - Gérez tous vos besoins d'édition d'images.",
    friendlyLinks: 'Liens Amis',
  },
  download: {
    requirements: 'Nécessite Ubuntu 24.04 ou plus récent (webkit2gtk-4.1).',
    title: 'Télécharger MemeJPG',
    subtitle: 'Disponible pour Windows, macOS et Linux',
    platforms: {
      windows: 'Windows',
      macos: 'macOS',
      linux: 'Linux',
    },
    chip: {
      silicon: 'Apple Silicon (M1/M2/M3)',
      intel: 'Puce Intel',
      x64: 'x64',
      arm64: 'ARM64',
    },
    button: {
      dmg: 'Télécharger .dmg',
      exe: 'Télécharger .exe',
      msi: 'Télécharger .msi',
      deb: 'Télécharger .deb',
      rpm: 'Télécharger .rpm',
      appimage: 'Télécharger .AppImage',
    },
    format: {
      installer: 'Programme d’installation',
      portable: 'Portable',
      package: 'Paquet',
    },
    designedFor: 'Choisissez votre plateforme',
    requires: 'Configuration requise',
    requiresWindows: 'Nécessite Windows 10 ou ultérieur.',
    requiresMac: 'Nécessite macOS 11.0 ou ultérieur.',
    requiresLinux: 'Compatible avec la plupart des distributions Linux récentes.',
    otherPlatforms: 'Vous cherchez d’autres plateformes ?',
    comingSoon: 'Bientôt disponible',
    history: 'Versions précédentes',
    loading: 'Chargement de la version…',
    latest: 'Dernière',
    backToDownload: 'Retour au téléchargement',
    versionHistory: 'Historique des versions',
    versionHistorySubtitle: 'Téléchargez les versions précédentes de MemeJPG.',
    unableToLoad: 'Impossible de charger les versions',
    retry: 'Réessayer',
    noVersionsFound: 'Aucune version trouvée',
    version: 'Version',
    releasedOn: 'Publiée le :',
    appleSilicon: 'Apple Silicon',
    universal: 'Universelle',
    unknownDate: 'Date inconnue',
    allVersions: 'Toutes les versions',
    intel: 'Intel',
  },
  home: {
    heroTitle: 'Maîtrisez Vos Images avec',
    heroTitleHighlight: 'Outils MemeJPG',
    heroSubtitleFallback: 'Outils d\'images en ligne pour tous. Redimensionnez, compressez, supprimez les arrière-plans, et plus encore—instantanément dans votre navigateur.',
    freeOnlineTools: 'Outils en Ligne Gratuits',
    downloadForMac: "Télécharger l'application",
    ourTools: 'Nos Outils',
    professionalTools: 'Outils de niveau professionnel, entièrement gratuits.',
  },
  auth: {
    orContinueWith: 'Ou continuer avec',
    email: 'E-mail',
    password: 'Mot de passe',
    confirmPassword: 'Confirmer le mot de passe',
    logout: 'Déconnexion',
    login: {
      forgotPassword: 'Mot de passe oublié ?',
      title: 'Connexion',
      subtitle: 'Bon retour ! Connectez-vous pour continuer.',
      submit: 'Se connecter',
      noAccount: "Pas de compte ?",
      signUp: "S'inscrire",
    },
    register: {
      title: 'Inscription',
      subtitle: 'Créez votre compte pour commencer.',
      submit: 'Créer un compte',
      hasAccount: 'Vous avez déjà un compte ?',
      signIn: 'Se connecter',
      success: 'Compte créé avec succès ! Redirection vers la connexion...',
    },
    profile: {
      title: 'Profil',
      subtitle: 'Gérez les paramètres de votre compte',
      notLoggedIn: 'Non connecté',
      pleaseLogin: 'Veuillez vous connecter pour voir votre profil.',
      verified: 'Vérifié',
      unverified: 'Non vérifié',
      accountDetails: 'Détails du compte',
      userId: 'ID utilisateur',
      actions: 'Actions',
    },
    validation: {
      emailRequired: "L'e-mail est requis",
      emailInvalid: 'Veuillez entrer une adresse e-mail valide',
      passwordRequired: 'Le mot de passe est requis',
      passwordMinLength: 'Le mot de passe doit contenir au moins 6 caractères',
      confirmPasswordRequired: 'Veuillez confirmer votre mot de passe',
      passwordMismatch: 'Les mots de passe ne correspondent pas',
      turnstileRequired: 'Veuillez compléter la vérification de sécurité',
    },
    forgotPassword: {
      title: 'Réinitialiser le Mot de Passe',
      subtitle: 'Entrez votre e-mail pour recevoir un lien de réinitialisation de mot de passe.',
      submit: 'Envoyer le Lien de Réinitialisation',
      success: 'Si un compte existe avec cet e-mail, vous recevrez un lien de réinitialisation de mot de passe.',
      error: 'Échec de l\'envoi du lien de réinitialisation. Veuillez réessayer.',
      backToLogin: 'Retour à la Connexion',
    },
  },
  about: {
    title: 'À Propos de MemeJPG',
    subtitle:
      'Votre destination unique pour tous vos besoins d\'édition d\'images. Nous fournissons des outils puissants, gratuits et axés sur la confidentialité qui fonctionnent entièrement dans votre navigateur.',
    mission: {
      title: 'Notre Mission',
      description1:
        'Chez MemeJPG, nous croyons que des outils d\'édition d\'images puissants devraient être accessibles à tous. Notre mission est de fournir des outils de traitement d\'images de haute qualité basés sur le navigateur qui respectent votre vie privée et ne nécessitent aucun téléchargement ou abonnement.',
      description2:
        'Que vous créiez des mèmes, optimisiez des images pour le web, ou ayez simplement besoin d\'éditions d\'images rapides, nous vous couvrons avec notre suite d\'outils faciles à utiliser.',
      tagline: 'Simple. Rapide. Sécurisé.',
    },
    tools: {
      title: 'Nos Outils',
      tryNow: 'Essayer Maintenant',
      available: 'Disponible',
      comingSoon: 'Bientôt Disponible',
      features: 'Fonctionnalités :',
    },
    values: {
      title: 'Pourquoi Nous Sommes Différents',
      privacy: {
        title: 'Confidentialité d\'Abord',
        description:
          'Tout le traitement d\'images se fait localement dans votre navigateur. Vos images ne quittent jamais votre appareil.',
      },
      free: {
        title: 'Toujours Gratuit',
        description:
          'Aucun abonnement, aucun frais caché, aucune limite. Tous nos outils sont entièrement gratuits à utiliser.',
      },
      noInstall: {
        title: 'Aucune Installation',
        description:
          'Les outils basés sur le navigateur signifient aucun téléchargement, aucune installation et aucune exigence système.',
      },
    },
    contact: {
      title: 'Contactez-Nous',
      description:
        'Vous avez des questions, des suggestions ou souhaitez contribuer ? Nous serions ravis de vous entendre !',
      github: 'GitHub',
      email: 'Nous Écrire',
      twitter: 'Twitter',
    },
    },

  ui: {
    product: 'Produit',
    tools: 'Outils',
    pricing: 'Tarifs',
    resources: 'Ressources',
    blog: 'Blog',
    aboutUs: 'À propos',
    privacy: 'Politique de confidentialité',
    terms: 'Conditions d’utilisation',
    current: 'Actuel',
    oneTime: 'Paiement unique',
    featureComparison: 'Comparaison des fonctionnalités',
    feature: 'Fonctionnalité',
    loading: 'Chargement',
    status: 'Statut',
    amount: 'Montant',
    currency: 'Devise',
    created: 'Créé',
    loadingOrders: 'Chargement des commandes…',
    noPayments: 'Aucun paiement pour le moment.',
    other: 'Autres',
  },

}

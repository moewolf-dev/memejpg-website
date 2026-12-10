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
        "Supprimez automatiquement les arrière-plans des images par lots en utilisant une technologie IA avancée. Parfait pour les photos de produits, les portraits et la création d'images transparentes.",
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
        'Améliorez et embellissez plusieurs images avec des filtres IA. Améliorez la qualité des photos, ajustez les couleurs et appliquez des effets professionnels.',
    },
    privateDomainTrafficGenerator: {
      name: "Générateur d'Images de Trafic de Domaine Privé",
      description:
        'Obfuscation intelligente de texte pour générer des images résistantes à la détection pour la conversion de trafic de domaine privé. Créez des visuels attrayants qui contournent les filtres de contenu.',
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
      name: 'Générateur de Palette de Couleurs',
      description: 'Extrayez de belles palettes de couleurs d\'images ou générez de nouvelles combinaisons de couleurs pour vos designs.',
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
    toolsDetail: {
      backgroundRemover: {
        name: 'Suppresseur d\'Arrière-plan',
        description: 'Supprimez automatiquement les arrière-plans de plusieurs images par lots en utilisant une technologie IA avancée.',
        features: [
          'Traitement par lots pour plusieurs images',
          'Suppression d\'arrière-plan alimentée par IA',
          'Sortie PNG transparente de haute qualité',
          'Support de divers formats d\'images',
          'Aucune édition manuelle requise',
        ],
      },
      fontCompressor: {
        name: 'Compresseur de Polices',
        description: 'Optimisez les tailles de fichiers de polices pour un chargement web plus rapide tout en maintenant la qualité et la lisibilité du texte.',
        features: [
          'Réduction significative de la taille des fichiers',
          'Maintient la qualité et la lisibilité de la police',
          'Support de plusieurs formats de polices',
          'Optimisation des performances web',
          'Traitement par lots de polices',
        ],
      },
      imageRenamer: {
        name: 'Renommeur d\'Images',
        description: 'Renommez efficacement plusieurs images à la fois avec des modèles et règles de nommage personnalisables.',
        features: [
          'Renommage par lots pour plusieurs fichiers',
          'Modèles de nommage personnalisables',
          'Options de préfixe et de suffixe',
          'Numérotation séquentielle',
          'Aperçu avant d\'appliquer les modifications',
        ],
      },
      imageResizer: {
        name: 'Redimensionneur et Recadreur d\'Images',
        description: 'Redimensionnez et recadrez plusieurs images à des dimensions spécifiques tout en maintenant la qualité et les ratios d\'aspect.',
        features: [
          'Redimensionnement et recadrage par lots',
          'Paramètres de dimensions personnalisés',
          'Préservation du ratio d\'aspect',
          'Plusieurs formats de sortie',
          'Optimisation de la qualité',
        ],
      },
      imageCompressor: {
        name: 'Compresseur d\'Images',
        description: 'Compressez plusieurs images simultanément pour réduire les tailles de fichiers sans compromettre la qualité visuelle.',
        features: [
          'Traitement de compression par lots',
          'Options sans perte et avec perte',
          'Réduction significative de la taille',
          'Préservation de la qualité',
          'Support de plusieurs formats',
        ],
      },
      icoConverter: {
        name: 'Convertisseur ICO',
        description: 'Convertissez les images au format ICO pour créer des favicons et des icônes Windows avec plusieurs variantes de taille.',
        features: [
          'Génération de plusieurs tailles ICO',
          'Support de création de favicon',
          'Conversion de haute qualité',
          'Compatibilité avec les icônes Windows',
          'Capacité de traitement par lots',
        ],
      },
      imageBeautifier: {
        name: 'Embellisseur d\'Images',
        description: 'Améliorez et embellissez plusieurs images en utilisant des filtres IA avancés et des algorithmes d\'amélioration.',
        features: [
          'Amélioration d\'images alimentée par IA',
          'Traitement d\'embellissement par lots',
          'Plusieurs options de filtres',
          'Correction et optimisation des couleurs',
          'Amélioration automatique de la qualité',
          'Ajustement de la luminosité et du contraste',
        ],
      },
      privateDomainTrafficGenerator: {
        name: 'Générateur d\'Images de Trafic de Domaine Privé',
        description: 'Technologie d\'obfuscation de texte intelligente pour générer des images résistantes à la détection pour la conversion de trafic de domaine privé. Créez des visuels attrayants qui contournent les filtres de contenu.',
        features: [
          'Algorithmes d\'obfuscation de texte intelligents',
          'Génération d\'images résistantes à la détection',
          'Technologie de contournement des filtres de contenu',
          'Optimisation du trafic de domaine privé',
          'Conception visuelle axée sur la conversion',
          'Génération de motifs anti-détection',
        ],
      },
      businessCardGenerator: {
        name: 'Générateur de Cartes de Visite',
        description: 'Créez des cartes de visite professionnelles avec des modèles et designs personnalisables. Parfait pour le réseautage, les réunions d\'affaires et le branding professionnel.',
        features: [
          'Modèles de cartes de visite professionnels',
          'Champs d\'informations de contact personnalisables',
          'Plusieurs thèmes et couleurs de design',
          'Sortie de haute qualité prête pour l\'impression',
          'Intégration de QR code pour les cartes numériques',
          'Aperçu et téléchargement instantanés',
        ],
      },
      sorryCard: {
        name: 'Générateur de Cartes d\'Excuses',
        description: 'Créez des cartes d\'excuses sincères pour des situations personnelles et professionnelles. Exprimez un véritable remords avec des cartes magnifiquement conçues.',
        features: [
          'Modèles de cartes d\'excuses sincères',
          'Messages d\'excuses personnalisables',
          'Thèmes personnels et professionnels',
          'Éléments de design émotionnels',
          'Plusieurs formats de cartes disponibles',
          'Options de personnalisation faciles',
        ],
      },
      greetingCard: {
        name: 'Générateur de Cartes de Vœux',
        description: 'Générez des cartes de vœux personnalisées pour les vacances, les célébrations et les occasions spéciales. Créez des cartes mémorables avec des messages et designs personnalisés.',
        features: [
          'Modèles de cartes de vacances et saisonniers',
          'Messages de vœux personnalisables',
          'Éléments de design festifs',
          'Plusieurs catégories d\'occasions',
          'Capacités d\'intégration de photos',
          'Options de partage imprimé et numérique',
        ],
      },
      birthdayCard: {
        name: 'Générateur de Cartes d\'Anniversaire',
        description: 'Concevez des cartes d\'anniversaire amusantes et personnalisées pour les amis, la famille et les collègues. Créez des souhaits d\'anniversaire uniques avec des designs personnalisés.',
        features: [
          'Thèmes d\'anniversaire adaptés à l\'âge',
          'Messages d\'anniversaire personnalisables',
          'Éléments de design amusants et colorés',
          'Téléchargement et intégration de photos',
          'Plusieurs options de taille de carte',
          'Téléchargement et partage instantanés',
        ],
      },
      qrCodeGenerator: {
        name: 'Générateur de QR Code',
        description: 'Générez des QR codes pour diverses utilisations, notamment des URL, du texte, des informations de contact, des identifiants WiFi, etc. Créez des codes scannables pour les interactions numériques modernes.',
        features: [
          'Plusieurs types de données QR code',
          'QR codes URL, texte et contact',
          'QR codes WiFi et réseaux sociaux',
          'Design et couleurs personnalisables',
          'Formats de sortie haute résolution',
          'Génération de QR codes par lots',
        ],
      },
      bookmarkGenerator: {
        name: 'Générateur de Signets',
        description: 'Créez de beaux signets pour les amateurs de lecture et les étudiants. Concevez des signets personnalisés avec des citations, des images et des mises en page personnalisées.',
        features: [
          'Thèmes éducatifs et littéraires',
          'Designs de signets personnalisables',
          'Intégration de citations et d\'images',
          'Plusieurs tailles de signets',
          'Sortie PDF prête pour l\'impression',
          'Formats adaptés au laminage',
        ],
      },
      invitationGenerator: {
        name: 'Générateur d\'Invitations',
        description: 'Générez des invitations élégantes pour des événements, des fêtes, des mariages et des occasions spéciales. Créez des invitations professionnelles avec des modèles personnalisables.',
        features: [
          'Modèles d\'invitation spécifiques aux événements',
          'Designs de mariage et de fête',
          'Intégration d\'informations RSVP',
          'Personnalisation de date et heure',
          'Plusieurs formats d\'invitation',
          'Options numériques et prêtes pour l\'impression',
        ],
      },
      giftCardGenerator: {
        name: 'Générateur de Cartes Cadeaux',
        description: 'Créez des cartes cadeaux attrayantes pour les entreprises, les occasions spéciales et les cadeaux personnels. Concevez des cartes cadeaux personnalisées avec divers thèmes et montants.',
        features: [
          'Cartes cadeaux professionnelles et personnelles',
          'Plusieurs options de montant',
          'Designs saisonniers et thématiques',
          'Fonctionnalités de sécurité et codes',
          'Intégration de codes-barres et QR codes',
          'Options de branding professionnel',
        ],
      },
      serviceCardGenerator: {
        name: 'Générateur de Cartes de Service',
        description: 'Générez des cartes de service professionnelles pour le support après-vente, le service client et la communication d\'affaires. Créez des cartes informatives avec des détails de contact.',
        features: [
          'Modèles de cartes de service professionnels',
          'Champs d\'informations de contact',
          'Zones de description de service',
          'Intégration de branding d\'entreprise',
          'Plusieurs formats de cartes',
          'Thèmes de support client',
          'Fonctionnalités de date d\'expiration',
          'Designs de cartes professionnels',
        ],
      },
      membershipCardGenerator: {
        name: 'Générateur de Cartes de Membre',
        description: 'Créez des cartes de membre pour les clubs, organisations, salles de sport et entreprises. Concevez des cartes de membre professionnelles avec des informations sur les membres et des avantages.',
        features: [
          'Modèles de clubs et organisations',
          'Champs d\'informations sur les membres',
          'Listes d\'avantages des membres',
          'Intégration de codes-barres et ID',
          'Fonctionnalités de date d\'expiration',
          'Designs de cartes professionnels',
        ],
      },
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

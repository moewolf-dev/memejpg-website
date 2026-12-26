/**
 * de site dictionary.
 *
 * One file per language: editing a translation does not require scrolling past the
 * other seven trees. `tests/unit/i18n-site.spec.ts` enforces key parity across all
 * files; `npm run check` fails if a key is missing anywhere.
 */
export default {
  notFound: {
    title: '404 - Seite nicht gefunden',
    body: 'Die gesuchte Seite wurde möglicherweise entfernt, umbenannt oder ist vorübergehend nicht verfügbar.',
    home: 'Zur Startseite',
  },
  clientAuth: {
    redirecting: 'Weiterleitung zur App…',
    wait: 'Bitte warten, während wir dich bei der MemeJPG-App anmelden.',
    openAgain: 'MemeJPG erneut öffnen',
    directLink: 'Direkter Deep-Link',
  },

  nav: {
    onlineTools: 'Online-Werkzeuge',
    pricing: 'Preise',
    download: 'Herunterladen',
    language: 'Sprache',
    home: 'Startseite',
    about: 'Über uns',
    blog: 'Blog',
    docs: 'Dokumentation',
    openMenu: 'Menü öffnen',
    slogan: 'Einfache Bildtools',
    theme: {
      light: 'Hellmodus',
      dark: 'Dunkelmodus',
      auto: 'Automatisch',
    },
  },
  hero: {
    title: 'Willkommen bei MemeJPG',
    subtitle: 'Bewältigen Sie alle Ihre Bildbearbeitungsanforderungen',
    exploreTools: 'Tools Erkunden',
    newApp: 'Neu: Mac App Verfügbar',
  },
  tools: {
    collage: {
      name: 'Stapel-Bildcollage-Ersteller',
      description: 'Kombiniere viele Bilder zu einem social-media-fertigen Bild – komplett im Browser.',
    },
    documentPhotoResizer: {
      name: 'Passbild-Formatanpassung',
      description: 'Wandle Fotos in 1, 2,5 oder 3 Zoll sowie Pass- und Visumgrößen um. Stapel-Export als PNG oder JPG, lokal verarbeitet.',
    },
    socialAvatarMaker: {
      name: 'Social-Avatar-Anpassung',
      description: 'Schneide jedes Bild auf quadratische Profilgrößen für soziale Plattformen zu. Stapel-Export als PNG oder JPG, lokal verarbeitet.',
    },
    exifCleaner: {
      name: 'EXIF-Datenschutz-Reiniger',
      description: 'EXIF/GPS-Metadaten lokal entfernen.',
    },
    trimBorders: {
      name: 'Bildränder automatisch zuschneiden',
      description: 'Transparente oder einfarbige Ränder zuschneiden.',
    },
    imageDiff: {
      name: 'Bildvergleich-Heatmap',
      description: 'Pixelgenaue Differenz-Heatmap.',
    },
    imageSizeReport: {
      name: 'Bildgrößen-Bericht',
      description: 'Größen und Bytewerte mehrerer Bilder erfassen und lokal als CSV oder JSON exportieren.',
    },
    nineGridSlice: {
      name: 'Neun-Raster-Bildschneider',
      description: 'Ein Bild in 9 Kacheln schneiden und lokal als ZIP herunterladen.',
    },
    colorblindSim: {
      name: 'Farbsehsimulator',
      description: 'Protanopie, Deuteranopie, Tritanopie und Achromatopsie lokal simulieren.',
    },
    sorryCard: {
      name: 'Entschuldigungskarte',
      description: 'Erstellen Sie herzliche Entschuldigungskarten für jeden Anlass.',
    },
    greetingCard: {
      name: 'Grußkarten-Generator',
      description: 'Generieren Sie personalisierte Grußkarten mit benutzerdefinierten Nachrichten.',
    },
    birthdayCard: {
      name: 'Geburtstagskarten-Ersteller',
      description: 'Entwerfen Sie lustige Geburtstagskarten, um ihren besonderen Tag zu feiern.',
    },
    title: 'Unsere Bildbearbeitungstools',
    backgroundRemover: {
      name: 'Hintergrund-Entferner',
      description:
        'Entferne helle oder dunkle Hintergründe aus mehreren Bildern mit einem Helligkeits- und Kantenfilter im Browser. Geeignet für einfache Produktfotos und Grafiken; komplexe Szenen erfordern eventuell manuelle Nacharbeit.',
    },
    fontCompressor: {
      name: 'Schriftart-Kompressor',
      description:
        'Komprimieren Sie Schriftart-Dateigrößen für bessere Web-Performance. Reduzieren Sie Ladezeiten und optimieren Sie die Typografie Ihrer Website ohne Qualitätsverlust.',
    },
    imageRenamer: {
      name: 'Bild-Umbenenner',
      description:
        'Benennen Sie mehrere Bilder effizient in Stapeln mit anpassbaren Benennungsmustern um. Organisieren Sie Ihre Fotosammlungen mit Leichtigkeit.',
    },
    imageResizer: {
      name: 'Bildgrößen-Änderer',
      description:
        'Ändern Sie die Größe und schneiden Sie Bilder in Stapeln auf spezifische Dimensionen zu. Perfekt für soziale Medien, Web-Optimierung und die Beibehaltung konsistenter Bildgrößen.',
    },
    imageCompressor: {
      name: 'Bild-Kompressor',
      description:
        'Komprimieren Sie Bild-Dateigrößen in Stapeln ohne Beeinträchtigung der visuellen Qualität. Reduzieren Sie Speicherplatz und verbessern Sie Website-Ladegeschwindigkeiten.',
    },
    icoConverter: {
      name: 'ICO-Konverter',
      description:
        'Konvertieren Sie Bilder ins ICO-Format für Favicon-Erstellung. Generieren Sie hochwertige Icons für Websites und Anwendungen.',
    },
    imageBeautifier: {
      name: 'Bild-Verschönerer',
      description:
        'Helle ein Foto auf und glätte es mit einstellbaren Aufhellungs- und Weichzeichnungsreglern. Ein Bild auf einmal, Ausgabe bis 800×600, lokal im Browser verarbeitet.',
    },
    privateDomainTrafficGenerator: {
      name: 'Private Domain Traffic Bild-Generator',
      description:
        'Wandle kurzen Text in dekorative Text-Emoji-Bilder in drei festen Größen um, mit einstellbarer Dichte und zufälligen Farben. Bis zu 200 Zeichen.',
    },
    businessCardGenerator: {
      name: 'Visitenkarten-Generator',
      description:
        'Erstellen Sie professionelle Visitenkarten mit anpassbaren Vorlagen und Designs. Generieren Sie hochwertige Visitenkarten für Networking und geschäftliche Zwecke.',
    },
    qrCodeGenerator: {
      name: 'QR-Code-Generator',
      description:
        'Generieren Sie QR-Codes für verschiedene Zwecke, einschließlich URLs, Text, Kontaktinformationen und mehr. Erstellen Sie anpassbare QR-Codes für geschäftliche und private Zwecke.',
    },
    bookmarkGenerator: {
      name: 'Lesezeichen-Generator',
      description:
        'Erstellen Sie schöne Lesezeichen zum Lesen und Organisieren. Entwerfen Sie personalisierte Lesezeichen mit benutzerdefiniertem Text, Bildern und Layouts.',
    },
    invitationGenerator: {
      name: 'Einladungs-Generator',
      description:
        'Generieren Sie elegante Einladungen für Veranstaltungen, Partys und besondere Anlässe. Erstellen Sie professionelle Einladungen mit anpassbaren Vorlagen.',
    },
    giftCardGenerator: {
      name: 'Geschenkkarten-Generator',
      description:
        'Erstellen Sie ansprechende Geschenkkarten für Unternehmen und den privaten Gebrauch. Entwerfen Sie benutzerdefinierte Geschenkkarten mit verschiedenen Themen und Werten.',
    },
    serviceCardGenerator: {
      name: 'Servicekarten-Generator',
      description:
        'Generieren Sie professionelle Servicekarten für After-Sales-Support und Kundenservice. Erstellen Sie informative Servicekarten mit Kontaktdaten.',
    },
    membershipCardGenerator: {
      name: 'Mitgliedskarten-Generator',
      description:
        'Erstellen Sie Mitgliedskarten für Clubs, Organisationen und Unternehmen. Entwerfen Sie professionelle Mitgliedskarten mit Mitgliedsinformationen.',
    },
    colorTone: {
      name: 'Farbton-Editor',
      description: 'Passe die Farbwirkung von Fotos mit zehn Reglern und zehn Presets an, sieh dir Änderungen live an und exportiere Stapel als JPEG oder ZIP im Browser.',
    },
    redEnvelope: {
      name: 'Rotes Umschlag-Deckblatt-Generator',
      description: 'Entwerfen Sie benutzerdefinierte rote Umschlag-Deckblätter für besondere Anlässe. Erstellen Sie einzigartige und festliche digitale rote Umschläge.',
    },
    tryNow: 'Jetzt Ausprobieren',
    comingSoon: 'Demnächst',
    launchTool: 'Tool Starten',
    toolsPage: {
      title: 'Online-Tools',
      subtitle: 'Erkunden Sie unsere komplette Suite kostenloser Online-Bildtools.',
    },
  },
  features: {
    title: 'Warum MemeJPG wählen?',
    fast: {
      title: 'Schnell & Effizient',
      description:
        'Blitzschnelle Verarbeitung mit optimierten Algorithmen für schnelle Ergebnisse.',
    },
    privacy: {
      title: 'Datenschutz Zuerst',
      description:
        'Alle Verarbeitung findet in Ihrem Browser statt. Ihre Bilder verlassen niemals Ihr Gerät.',
    },
    free: {
      title: 'Kostenlos zu Verwenden',
      description:
        'Alle unsere Tools sind völlig kostenlos ohne versteckte Kosten oder Abonnements.',
    },
  },
  footer: {
    copyright: 'MemeJPG - Bewältigen Sie alle Ihre Bildbearbeitungsanforderungen.',
    friendlyLinks: 'Freundliche Links',
  },
  download: {
    requirements: 'Erfordert Ubuntu 24.04 oder neuer (webkit2gtk-4.1).',
    title: 'MemeJPG herunterladen',
    subtitle: 'Für Windows, macOS und Linux verfügbar',
    platforms: {
      windows: 'Windows',
      macos: 'macOS',
      linux: 'Linux',
    },
    chip: {
      silicon: 'Apple Silicon (M1/M2/M3)',
      intel: 'Intel-Chip',
      x64: 'x64',
      arm64: 'ARM64',
    },
    button: {
      dmg: '.dmg herunterladen',
      exe: '.exe herunterladen',
      msi: '.msi herunterladen',
      deb: '.deb herunterladen',
      rpm: '.rpm herunterladen',
      appimage: '.AppImage herunterladen',
    },
    format: {
      installer: 'Installationsprogramm',
      portable: 'Portabel',
      package: 'Paket',
    },
    designedFor: 'Plattform wählen',
    requires: 'Systemanforderungen',
    requiresWindows: 'Erfordert Windows 10 oder neuer.',
    requiresMac: 'Erfordert macOS 11.0 oder neuer.',
    requiresLinux: 'Kompatibel mit den meisten modernen Linux-Distributionen.',
    otherPlatforms: 'Andere Plattform gesucht?',
    comingSoon: 'Demnächst',
    history: 'Frühere Versionen',
    loading: 'Version wird geladen…',
    latest: 'Neueste',
    backToDownload: 'Zurück zum Download',
    versionHistory: 'Versionsverlauf',
    versionHistorySubtitle: 'Lade frühere Versionen von MemeJPG herunter.',
    unableToLoad: 'Versionen konnten nicht geladen werden',
    retry: 'Erneut versuchen',
    noVersionsFound: 'Keine Versionen gefunden',
    version: 'Version',
    releasedOn: 'Veröffentlicht am:',
    appleSilicon: 'Apple Silicon',
    universal: 'Universal',
    unknownDate: 'Datum unbekannt',
    allVersions: 'Alle Versionen',
    intel: 'Intel',
  },
  home: {
    heroTitle: 'Meistern Sie Ihre Bilder mit',
    heroTitleHighlight: 'MemeJPG-Werkzeuge',
    heroSubtitleFallback: 'Online-Bildtools für alle. Größe ändern, komprimieren, Hintergründe entfernen und mehr—sofort in Ihrem Browser.',
    freeOnlineTools: 'Kostenlose Online-Tools',
    downloadForMac: 'App herunterladen',
    ourTools: 'Unsere Tools',
    professionalTools: 'Professionelle Tools, völlig kostenlos.',
  },
  auth: {
    orContinueWith: 'Oder weiter mit',
    email: 'E-Mail',
    password: 'Passwort',
    confirmPassword: 'Passwort bestätigen',
    logout: 'Abmelden',
    login: {
      forgotPassword: 'Passwort vergessen?',
      title: 'Anmelden',
      subtitle: 'Willkommen zurück! Melden Sie sich an, um fortzufahren.',
      submit: 'Anmelden',
      noAccount: 'Kein Konto?',
      signUp: 'Registrieren',
    },
    register: {
      title: 'Registrieren',
      subtitle: 'Erstellen Sie Ihr Konto, um zu beginnen.',
      submit: 'Konto erstellen',
      hasAccount: 'Haben Sie bereits ein Konto?',
      signIn: 'Anmelden',
      success: 'Konto erfolgreich erstellt! Weiterleitung zur Anmeldung...',
    },
    profile: {
      title: 'Profil',
      subtitle: 'Verwalten Sie Ihre Kontoeinstellungen',
      notLoggedIn: 'Nicht angemeldet',
      pleaseLogin: 'Bitte melden Sie sich an, um Ihr Profil zu sehen.',
      verified: 'Verifiziert',
      unverified: 'Nicht verifiziert',
      accountDetails: 'Kontodetails',
      userId: 'Benutzer-ID',
      actions: 'Aktionen',
    },
    validation: {
      emailRequired: 'E-Mail ist erforderlich',
      emailInvalid: 'Bitte geben Sie eine gültige E-Mail-Adresse ein',
      passwordRequired: 'Passwort ist erforderlich',
      passwordMinLength: 'Passwort muss mindestens 6 Zeichen haben',
      confirmPasswordRequired: 'Bitte bestätigen Sie Ihr Passwort',
      passwordMismatch: 'Passwörter stimmen nicht überein',
      turnstileRequired: 'Bitte vervollständigen Sie die Sicherheitsüberprüfung',
    },
    forgotPassword: {
      title: 'Passwort Zurücksetzen',
      subtitle: 'Geben Sie Ihre E-Mail-Adresse ein, um einen Link zum Zurücksetzen des Passworts zu erhalten.',
      submit: 'Zurücksetzungs-Link Senden',
      success: 'Wenn ein Konto mit dieser E-Mail-Adresse existiert, erhalten Sie einen Link zum Zurücksetzen des Passworts.',
      error: 'Fehler beim Senden des Zurücksetzungs-Links. Bitte versuchen Sie es erneut.',
      backToLogin: 'Zurück zur Anmeldung',
    },
  },
  about: {
    title: 'Über MemeJPG',
    subtitle:
      'Ihr One-Stop-Ziel für alle Bildbearbeitungsanforderungen. Wir bieten leistungsstarke, kostenlose und datenschutzorientierte Tools, die vollständig in Ihrem Browser funktionieren.',
    mission: {
      title: 'Unsere Mission',
      description1:
        'Bei MemeJPG glauben wir, dass leistungsstarke Bildbearbeitungstools für jeden zugänglich sein sollten. Unsere Mission ist es, hochwertige, browserbasierte Bildverarbeitungstools bereitzustellen, die Ihre Privatsphäre respektieren und keine Downloads oder Abonnements erfordern.',
      description2:
        'Egal, ob Sie Memes erstellen, Bilder für das Web optimieren oder nur schnelle Bildbearbeitungen benötigen, wir haben Sie mit unserer Suite benutzerfreundlicher Tools abgedeckt.',
      tagline: 'Einfach. Schnell. Sicher.',
    },
    tools: {
      title: 'Unsere Tools',
      tryNow: 'Jetzt Ausprobieren',
      available: 'Verfügbar',
      comingSoon: 'Demnächst',
      features: 'Funktionen:',
    },
    values: {
      title: 'Warum Wir Anders Sind',
      privacy: {
        title: 'Datenschutz Zuerst',
        description:
          'Alle Bildverarbeitung erfolgt lokal in Ihrem Browser. Ihre Bilder verlassen niemals Ihr Gerät.',
      },
      free: {
        title: 'Immer Kostenlos',
        description:
          'Keine Abonnements, keine versteckten Gebühren, keine Grenzen. Alle unsere Tools sind völlig kostenlos zu verwenden.',
      },
      noInstall: {
        title: 'Keine Installation',
        description:
          'Browserbasierte Tools bedeuten keine Downloads, keine Installationen und keine Systemanforderungen.',
      },
    },
    contact: {
      title: 'Kontaktieren Sie Uns',
      description: 'Haben Sie Fragen, Vorschläge oder möchten Sie beitragen? Wir würden gerne von Ihnen hören!',
      github: 'GitHub',
      email: 'E-Mail An Uns',
      twitter: 'Twitter',
    },
    },

  ui: {
    product: 'Produkt',
    tools: 'Werkzeuge',
    pricing: 'Preise',
    resources: 'Ressourcen',
    blog: 'Blog',
    aboutUs: 'Über uns',
    privacy: 'Datenschutz',
    terms: 'Nutzungsbedingungen',
    current: 'Aktuell',
    oneTime: 'Einmalig',
    featureComparison: 'Funktionsvergleich',
    feature: 'Funktion',
    loading: 'Wird geladen',
    status: 'Status',
    amount: 'Betrag',
    currency: 'Währung',
    created: 'Erstellt',
    loadingOrders: 'Bestellungen werden geladen…',
    noPayments: 'Noch keine Zahlungen.',
    other: 'Sonstige',
  },

}

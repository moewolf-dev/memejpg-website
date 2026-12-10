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
        'Entfernen Sie automatisch Hintergründe von Bildern in Stapeln mit fortschrittlicher KI-Technologie. Perfekt für Produktfotos, Porträts und die Erstellung transparenter Bilder.',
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
        'Verbessern und verschönern Sie mehrere Bilder mit KI-Filtern. Verbessern Sie Fotoqualität, passen Sie Farben an und wenden Sie professionelle Effekte an.',
    },
    privateDomainTrafficGenerator: {
      name: 'Private Domain Traffic Bild-Generator',
      description:
        'Intelligente Text-Verschleierung zur Generierung erkennungsresistenter Bilder für Private Domain Traffic Konversion. Erstellen Sie ansprechende Visuals, die Inhaltsfilter umgehen.',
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
      name: 'Farbton-Generator',
      description: 'Extrahieren Sie schöne Farbpaletten aus Bildern oder generieren Sie neue Farbkombinationen für Ihre Designs.',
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
    toolsDetail: {
      backgroundRemover: {
        name: 'Hintergrund-Entferner',
        description: 'Entfernen Sie automatisch Hintergründe von mehreren Bildern in Stapeln mit fortschrittlicher KI-Technologie.',
        features: [
          'Stapelverarbeitung für mehrere Bilder',
          'KI-gestützte Hintergrundentfernung',
          'Hochwertige transparente PNG-Ausgabe',
          'Unterstützung für verschiedene Bildformate',
          'Keine manuelle Bearbeitung erforderlich',
        ],
      },
      fontCompressor: {
        name: 'Schriftart-Kompressor',
        description: 'Optimieren Sie Schriftart-Dateigrößen für schnellere Web-Ladezeiten bei gleichzeitiger Beibehaltung der Textqualität und Lesbarkeit.',
        features: [
          'Erhebliche Dateigrößenreduzierung',
          'Beibehaltung der Schriftqualität und Lesbarkeit',
          'Unterstützung für mehrere Schriftformate',
          'Web-Performance-Optimierung',
          'Stapel-Schriftverarbeitung',
        ],
      },
      imageRenamer: {
        name: 'Bild-Umbenenner',
        description: 'Benennen Sie mehrere Bilder gleichzeitig effizient mit anpassbaren Benennungsmustern und Regeln um.',
        features: [
          'Stapel-Umbenennung für mehrere Dateien',
          'Anpassbare Benennungsmuster',
          'Präfix- und Suffix-Optionen',
          'Sequenzielle Nummerierung',
          'Vorschau vor dem Anwenden von Änderungen',
        ],
      },
      imageResizer: {
        name: 'Bildgrößen-Änderer und Zuschneider',
        description: 'Ändern Sie die Größe und schneiden Sie mehrere Bilder auf spezifische Abmessungen zu, während Qualität und Seitenverhältnisse beibehalten werden.',
        features: [
          'Stapel-Größenänderung und Zuschneiden',
          'Benutzerdefinierte Abmessungseinstellungen',
          'Seitenverhältnis-Erhaltung',
          'Mehrere Ausgabeformate',
          'Qualitätsoptimierung',
        ],
      },
      imageCompressor: {
        name: 'Bild-Kompressor',
        description: 'Komprimieren Sie mehrere Bilder gleichzeitig, um Dateigrößen zu reduzieren, ohne die visuelle Qualität zu beeinträchtigen.',
        features: [
          'Stapel-Komprimierungsverarbeitung',
          'Verlustfreie und verlustbehaftete Optionen',
          'Erhebliche Größenreduzierung',
          'Qualitätserhaltung',
          'Unterstützung für mehrere Formate',
        ],
      },
      icoConverter: {
        name: 'ICO-Konverter',
        description: 'Konvertieren Sie Bilder in das ICO-Format zur Erstellung von Favicons und Windows-Symbolen mit mehreren Größenvarianten.',
        features: [
          'Generierung mehrerer ICO-Größen',
          'Unterstützung für Favicon-Erstellung',
          'Hochwertige Konvertierung',
          'Windows-Symbol-Kompatibilität',
          'Stapelverarbeitungsfähigkeit',
        ],
      },
      imageBeautifier: {
        name: 'Bild-Verschönerer',
        description: 'Verbessern und verschönern Sie mehrere Bilder mit fortschrittlichen KI-Filtern und Verbesserungsalgorithmen.',
        features: [
          'KI-gestützte Bildverbesserung',
          'Stapel-Verschönerungsverarbeitung',
          'Mehrere Filteroptionen',
          'Farbkorrektur und Optimierung',
          'Automatische Qualitätsverbesserung',
          'Helligkeits- und Kontrastanpassung',
        ],
      },
      privateDomainTrafficGenerator: {
        name: 'Private Domain Traffic Bild-Generator',
        description: 'Intelligente Text-Verschleierungstechnologie zur Generierung erkennungsresistenter Bilder für Private Domain Traffic-Konvertierung. Erstellen Sie ansprechende Visuals, die Inhaltsfilter umgehen.',
        features: [
          'Intelligente Text-Verschleierungsalgorithmen',
          'Erkennungsresistente Bildgenerierung',
          'Inhaltsfilter-Umgehungstechnologie',
          'Private Domain Traffic-Optimierung',
          'Konvertierungsorientiertes visuelles Design',
          'Anti-Erkennungs-Mustergenerierung',
        ],
      },
      businessCardGenerator: {
        name: 'Visitenkarten-Generator',
        description: 'Erstellen Sie professionelle Visitenkarten mit anpassbaren Vorlagen und Designs. Perfekt für Networking, Geschäftstreffen und professionelles Branding.',
        features: [
          'Professionelle Visitenkarten-Vorlagen',
          'Anpassbare Kontaktinformationsfelder',
          'Mehrere Design-Themen und Farben',
          'Hochwertige druckfertige Ausgabe',
          'QR-Code-Integration für digitale Karten',
          'Sofortige Vorschau und Download',
        ],
      },
      sorryCard: {
        name: 'Entschuldigungskarten-Generator',
        description: 'Erstellen Sie aufrichtige Entschuldigungskarten für persönliche und berufliche Situationen. Drücken Sie aufrichtige Reue mit wunderschön gestalteten Karten aus.',
        features: [
          'Aufrichtige Entschuldigungskarten-Vorlagen',
          'Anpassbare Entschuldigungsnachrichten',
          'Persönliche und berufliche Themen',
          'Emotionale Designelemente',
          'Mehrere Kartenformate verfügbar',
          'Einfache Personalisierungsoptionen',
        ],
      },
      greetingCard: {
        name: 'Grußkarten-Generator',
        description: 'Generieren Sie personalisierte Grußkarten für Feiertage, Feiern und besondere Anlässe. Erstellen Sie unvergessliche Karten mit benutzerdefinierten Nachrichten und Designs.',
        features: [
          'Feiertags- und saisonale Kartenvorlagen',
          'Anpassbare Grußnachrichten',
          'Festliche Designelemente',
          'Mehrere Anlasskategorien',
          'Foto-Integrationsfähigkeiten',
          'Druck- und digitale Freigabeoptionen',
        ],
      },
      birthdayCard: {
        name: 'Geburtstagskarten-Generator',
        description: 'Entwerfen Sie lustige und personalisierte Geburtstagskarten für Freunde, Familie und Kollegen. Erstellen Sie einzigartige Geburtstagswünsche mit benutzerdefinierten Designs.',
        features: [
          'Altersgerechte Geburtstagsthemen',
          'Anpassbare Geburtstagsnachrichten',
          'Lustige und bunte Designelemente',
          'Foto-Upload und Integration',
          'Mehrere Kartengrößen-Optionen',
          'Sofortiger Download und Freigabe',
        ],
      },
      qrCodeGenerator: {
        name: 'QR-Code-Generator',
        description: 'Generieren Sie QR-Codes für verschiedene Zwecke, einschließlich URLs, Text, Kontaktinformationen, WiFi-Anmeldedaten und mehr. Erstellen Sie scannbare Codes für moderne digitale Interaktionen.',
        features: [
          'Mehrere QR-Code-Datentypen',
          'URL-, Text- und Kontakt-QR-Codes',
          'WiFi- und Social-Media-QR-Codes',
          'Anpassbares Design und Farben',
          'Hochauflösende Ausgabeformate',
          'Stapel-QR-Code-Generierung',
        ],
      },
      bookmarkGenerator: {
        name: 'Lesezeichen-Generator',
        description: 'Erstellen Sie schöne Lesezeichen für Leseliebhaber und Studenten. Entwerfen Sie personalisierte Lesezeichen mit Zitaten, Bildern und benutzerdefinierten Layouts.',
        features: [
          'Bildungs- und literarische Themen',
          'Anpassbare Lesezeichen-Designs',
          'Zitat- und Bildintegration',
          'Mehrere Lesezeichen-Größen',
          'Druckfertige PDF-Ausgabe',
          'Laminierfreundliche Formate',
        ],
      },
      invitationGenerator: {
        name: 'Einladungs-Generator',
        description: 'Generieren Sie elegante Einladungen für Veranstaltungen, Partys, Hochzeiten und besondere Anlässe. Erstellen Sie professionelle Einladungen mit anpassbaren Vorlagen.',
        features: [
          'Veranstaltungsspezifische Einladungsvorlagen',
          'Hochzeits- und Party-Designs',
          'RSVP-Informationsintegration',
          'Datum- und Zeit-Anpassung',
          'Mehrere Einladungsformate',
          'Digitale und druckfertige Optionen',
        ],
      },
      giftCardGenerator: {
        name: 'Geschenkkarten-Generator',
        description: 'Erstellen Sie ansprechende Geschenkkarten für Unternehmen, besondere Anlässe und persönliche Geschenke. Entwerfen Sie benutzerdefinierte Geschenkkarten mit verschiedenen Themen und Werten.',
        features: [
          'Geschäftliche und persönliche Geschenkkarten',
          'Mehrere Wertoptionen',
          'Saisonale und thematische Designs',
          'Sicherheitsfunktionen und Codes',
          'Barcode- und QR-Code-Integration',
          'Professionelle Branding-Optionen',
        ],
      },
      serviceCardGenerator: {
        name: 'Servicekarten-Generator',
        description: 'Generieren Sie professionelle Servicekarten für After-Sales-Support, Kundenservice und Geschäftskommunikation. Erstellen Sie informative Karten mit Kontaktdaten.',
        features: [
          'Professionelle Servicekarten-Vorlagen',
          'Kontaktinformationsfelder',
          'Servicebeschreibungsbereiche',
          'Unternehmens-Branding-Integration',
          'Mehrere Kartenformate',
          'Kundensupport-Themen',
          'Ablaufdatum-Funktionen',
          'Professionelle Karten-Designs',
        ],
      },
      membershipCardGenerator: {
        name: 'Mitgliedskarten-Generator',
        description: 'Erstellen Sie Mitgliedskarten für Clubs, Organisationen, Fitnessstudios und Unternehmen. Entwerfen Sie professionelle Mitgliedskarten mit Mitgliedsinformationen und Vorteilen.',
        features: [
          'Club- und Organisationsvorlagen',
          'Mitgliedsinformationsfelder',
          'Mitgliedsvorteilslisten',
          'Barcode- und ID-Integration',
          'Ablaufdatum-Funktionen',
          'Professionelle Karten-Designs',
        ],
      },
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

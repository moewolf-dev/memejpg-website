/**
 * nl site dictionary.
 *
 * One file per language: editing a translation does not require scrolling past the
 * other seven trees. `tests/unit/i18n-site.spec.ts` enforces key parity across all
 * files; `npm run check` fails if a key is missing anywhere.
 */
export default {
  notFound: {
    title: '404 - Pagina niet gevonden',
    body: 'De pagina die je zoekt is misschien verwijderd, hernoemd of tijdelijk niet beschikbaar.',
    home: 'Naar de startpagina',
  },
  clientAuth: {
    redirecting: 'Doorsturen naar de app…',
    wait: 'Even geduld terwijl we je aanmelden bij de MemeJPG-app.',
    openAgain: 'MemeJPG opnieuw openen',
    directLink: 'Directe deep link',
  },

  nav: {
    onlineTools: 'Online hulpmiddelen',
    pricing: 'Prijzen',
    download: 'Downloaden',
    language: 'Taal',
    home: 'Home',
    about: 'Over',
    blog: 'Blog',
    docs: 'Documentatie',
    openMenu: 'Menu openen',
    slogan: 'Eenvoudige Afbeeldingstools',
    theme: {
      light: 'Lichte Modus',
      dark: 'Donkere Modus',
      auto: 'Automatisch',
    },
  },
  hero: {
    title: 'Welkom bij MemeJPG',
    subtitle: 'Behandel al je beeldbewerkingsbehoeften',
    exploreTools: 'Verken Tools',
    newApp: 'Nieuw: Mac App Beschikbaar',
  },
  tools: {
    collage: {
      name: 'Batch-collagemaker',
      description: 'Combineer veel afbeeldingen tot één socialmedia-klare afbeelding, volledig in je browser.',
    },
    documentPhotoResizer: {
      name: 'Pasfoto-formaatwijziging',
      description: "Zet foto's om naar 1 inch, 2,5 inch, 3 inch, paspoort- en visumformaten. Batch-export als PNG of JPG, lokaal verwerkt.",
    },
    socialAvatarMaker: {
      name: "Maker voor sociale profielfoto's",
      description: 'Snijd elke afbeelding bij tot vierkante profielfotoformaten voor sociale platforms. Batch-export als PNG of JPG, lokaal verwerkt.',
    },
    exifCleaner: {
      name: 'EXIF-privacyopschoner',
      description: 'Verwijder EXIF/GPS lokaal.',
    },
    trimBorders: {
      name: 'Bildranden automatisch bijsnijden',
      description: 'Snijd transparante of effen randen bij.',
    },
    imageDiff: {
      name: 'Verschilheatmap van afbeeldingen',
      description: 'Verschilheatmap per pixel.',
    },
    imageSizeReport: {
      name: 'Afbeeldingsgrootterapport',
      description: 'Lees afmetingen en bestandsgrootte van meerdere afbeeldingen en exporteer lokaal CSV of JSON.',
    },
    nineGridSlice: {
      name: 'Negenvlak-slicer',
      description: 'Snijd één afbeelding in 9 tegels en download lokaal een ZIP.',
    },
    colorblindSim: {
      name: 'Kleurenblindheidssimulator',
      description: 'Bekijk protanopie, deuteranopie, tritanopie en achromatopsie lokaal.',
    },
    sorryCard: {
      name: 'Verontschuldigingskaart',
      description: 'Maak oprechte verontschuldigingskaarten voor elke gelegenheid.',
    },
    greetingCard: {
      name: 'Wenskaart Generator',
      description: 'Genereer gepersonaliseerde wenskaarten met aangepaste berichten.',
    },
    birthdayCard: {
      name: 'Verjaardagskaart Maker',
      description: 'Ontwerp leuke verjaardagskaarten om hun speciale dag te vieren.',
    },
    title: 'Onze Beeldbewerkingstools',
    backgroundRemover: {
      name: 'Achtergrond Verwijderaar',
      description:
        "Verwijder lichte of donkere achtergronden uit meerdere afbeeldingen met een luminantie- en randfilter in je browser. Geschikt voor eenvoudige productfoto's en graphics; complexe scènes kunnen handmatige nabewerking nodig hebben.",
    },
    fontCompressor: {
      name: 'Lettertype Compressor',
      description:
        'Comprimeer lettertype bestandsgroottes voor betere webprestaties. Verminder laadtijden en optimaliseer de typografie van je website zonder kwaliteitsverlies.',
    },
    imageRenamer: {
      name: 'Afbeelding Herbenamer',
      description:
        'Hernoem meerdere afbeeldingen in batches efficiënt met aanpasbare naamgevingspatronen. Organiseer je fotocollecties met gemak.',
    },
    imageResizer: {
      name: 'Afbeelding Grootte Wijziger',
      description:
        'Wijzig grootte en snijd afbeeldingen in batches naar specifieke afmetingen. Perfect voor sociale media, weboptimalisatie en het behouden van consistente afbeeldingsgroottes.',
    },
    imageCompressor: {
      name: 'Afbeelding Compressor',
      description:
        'Comprimeer afbeelding bestandsgroottes in batches zonder kwaliteitsverlies. Verminder opslagruimte en verbeter website laadsnelheden.',
    },
    icoConverter: {
      name: 'ICO-converter',
      description:
        'Converteer afbeeldingen naar ICO-formaat voor favicon creatie. Genereer hoogwaardige pictogrammen voor websites en applicaties.',
    },
    imageBeautifier: {
      name: 'Afbeelding Verfraaijer',
      description:
        'Maak één foto lichter en gladder met instelbare witbalans- en vervagingseffecten. Eén afbeelding per keer, uitvoer tot 800×600, lokaal in je browser verwerkt.',
    },
    privateDomainTrafficGenerator: {
      name: 'Privé Domein Verkeer Afbeelding Generator',
      description:
        'Zet korte tekst om in decoratieve tekst-en-emoji-afbeeldingen in drie vaste formaten, met instelbare dichtheid en willekeurige kleuren. Maximaal 200 tekens.',
    },
    businessCardGenerator: {
      name: 'Visitekaartje Generator',
      description:
        'Maak professionele visitekaartjes met aanpasbare sjablonen en ontwerpen. Genereer hoogwaardige visitekaartjes voor netwerken en zakelijke doeleinden.',
    },
    qrCodeGenerator: {
      name: 'QR-codegenerator',
      description:
        'Genereer QR codes voor verschillende doeleinden, waaronder URL\'s, tekst, contactgegevens en meer. Maak aanpasbare QR codes voor zakelijk en persoonlijk gebruik.',
    },
    bookmarkGenerator: {
      name: 'Bladwijzer Generator',
      description:
        'Maak mooie bladwijzers voor lezen en organisatie. Ontwerp gepersonaliseerde bladwijzers met aangepaste tekst, afbeeldingen en lay-outs.',
    },
    invitationGenerator: {
      name: 'Uitnodiging Generator',
      description:
        'Genereer elegante uitnodigingen voor evenementen, feesten en speciale gelegenheden. Maak professionele uitnodigingen met aanpasbare sjablonen.',
    },
    giftCardGenerator: {
      name: 'Cadeaukaart Generator',
      description:
        'Maak aantrekkelijke cadeaukaarten voor bedrijven en persoonlijk gebruik. Ontwerp aangepaste cadeaukaarten met verschillende thema\'s en waarden.',
    },
    serviceCardGenerator: {
      name: 'Servicekaart Generator',
      description:
        'Genereer professionele servicekaarten voor after-sales ondersteuning en klantenservice. Maak informatieve servicekaarten met contactgegevens.',
    },
    membershipCardGenerator: {
      name: 'Lidmaatschapkaart Generator',
      description:
        'Maak lidmaatschapkaarten voor clubs, organisaties en bedrijven. Ontwerp professionele lidmaatschapkaarten met lidinformatie.',
    },
    colorTone: {
      name: 'Kleurentoon-editor',
      description: "Pas de kleurtoon van foto's aan met tien regelaars en tien presets, bekijk live en exporteer in batches als JPEG of ZIP in je browser.",
    },
    redEnvelope: {
      name: 'Rode Enveloppe Omslag Generator',
      description: 'Ontwerp aangepaste rode enveloppe omslagen voor speciale gelegenheden. Maak unieke en feestelijke digitale rode enveloppen.',
    },
    tryNow: 'Probeer Nu',
    comingSoon: 'Binnenkort',
    launchTool: 'Start Tool',
    toolsPage: {
      title: 'Online hulpmiddelen',
      subtitle: 'Verken onze complete suite van gratis online afbeeldingshulpprogramma\'s.',
    },
  },
  features: {
    title: 'Waarom MemeJPG kiezen?',
    fast: {
      title: 'Snel & Efficiënt',
      description:
        'Bliksemsnelle verwerking met geoptimaliseerde algoritmen voor snelle resultaten.',
    },
    privacy: {
      title: 'Privacy Eerst',
      description:
        'Alle verwerking gebeurt in je browser. Je afbeeldingen verlaten nooit je apparaat.',
    },
    free: {
      title: 'Gratis te Gebruiken',
      description: 'Al onze tools zijn volledig gratis zonder verborgen kosten of abonnementen.',
    },
  },
  footer: {
    copyright: 'MemeJPG - Behandel al je beeldbewerkingsbehoeften.',
    friendlyLinks: 'Vriendelijke Links',
  },
  download: {
    requirements: 'Vereist Ubuntu 24.04 of nieuwer (webkit2gtk-4.1).',
    title: 'MemeJPG downloaden',
    subtitle: 'Beschikbaar voor Windows, macOS en Linux',
    platforms: {
      windows: 'Windows',
      macos: 'macOS',
      linux: 'Linux',
    },
    chip: {
      silicon: 'Apple Silicon (M1/M2/M3)',
      intel: 'Intel-chip',
      x64: 'x64',
      arm64: 'ARM64',
    },
    button: {
      dmg: '.dmg downloaden',
      exe: '.exe downloaden',
      msi: '.msi downloaden',
      deb: '.deb downloaden',
      rpm: '.rpm downloaden',
      appimage: '.AppImage downloaden',
    },
    format: {
      installer: 'Installatieprogramma',
      portable: 'Draagbaar',
      package: 'Pakket',
    },
    designedFor: 'Kies je platform',
    requires: 'Systeemvereisten',
    requiresWindows: 'Vereist Windows 10 of nieuwer.',
    requiresMac: 'Vereist macOS 11.0 of nieuwer.',
    requiresLinux: 'Compatibel met de meeste moderne Linux-distributies.',
    otherPlatforms: 'Zoek je andere platforms?',
    comingSoon: 'Binnenkort',
    history: 'Eerdere versies',
    loading: 'Versie laden…',
    latest: 'Nieuwste',
    backToDownload: 'Terug naar downloaden',
    versionHistory: 'Versiegeschiedenis',
    versionHistorySubtitle: 'Download eerdere versies van MemeJPG.',
    unableToLoad: 'Kan versies niet laden',
    retry: 'Opnieuw proberen',
    noVersionsFound: 'Geen versies gevonden',
    version: 'Versie',
    releasedOn: 'Uitgebracht op:',
    appleSilicon: 'Apple Silicon',
    universal: 'Universeel',
    unknownDate: 'Onbekende datum',
    allVersions: 'Alle versies',
    intel: 'Intel',
  },
  home: {
    heroTitle: 'Beheer Je Afbeeldingen met',
    heroTitleHighlight: 'MemeJPG-hulpmiddelen',
    heroSubtitleFallback: 'Online afbeeldingshulpprogramma\'s voor iedereen. Wijzig grootte, comprimeer, verwijder achtergronden en meer—direct in je browser.',
    freeOnlineTools: 'Gratis Online Tools',
    downloadForMac: 'App downloaden',
    ourTools: 'Onze Tools',
    professionalTools: 'Professionele tools, volledig gratis.',
  },
  auth: {
    orContinueWith: 'Of ga verder met',
    email: 'E-mail',
    password: 'Wachtwoord',
    confirmPassword: 'Bevestig wachtwoord',
    logout: 'Uitloggen',
    login: {
      forgotPassword: 'Wachtwoord vergeten?',
      title: 'Inloggen',
      subtitle: 'Welkom terug! Log in om door te gaan.',
      submit: 'Inloggen',
      noAccount: 'Geen account?',
      signUp: 'Registreren',
    },
    register: {
      title: 'Registreren',
      subtitle: 'Maak je account aan om te beginnen.',
      submit: 'Account aanmaken',
      hasAccount: 'Heb je al een account?',
      signIn: 'Inloggen',
      success: 'Account succesvol aangemaakt! Doorsturen naar inloggen...',
    },
    profile: {
      title: 'Profiel',
      subtitle: 'Beheer je accountinstellingen',
      notLoggedIn: 'Niet ingelogd',
      pleaseLogin: 'Log in om je profiel te bekijken.',
      verified: 'Geverifieerd',
      unverified: 'Niet geverifieerd',
      accountDetails: 'Accountgegevens',
      userId: 'Gebruikers-ID',
      actions: 'Acties',
    },
    validation: {
      emailRequired: 'E-mail is verplicht',
      emailInvalid: 'Voer een geldig e-mailadres in',
      passwordRequired: 'Wachtwoord is verplicht',
      passwordMinLength: 'Wachtwoord moet minimaal 6 tekens bevatten',
      confirmPasswordRequired: 'Bevestig je wachtwoord',
      passwordMismatch: 'Wachtwoorden komen niet overeen',
      turnstileRequired: 'Voltooi de beveiligingsverificatie',
    },
    forgotPassword: {
      title: 'Wachtwoord Opnieuw Instellen',
      subtitle: 'Voer je e-mailadres in om een wachtwoord reset link te ontvangen.',
      submit: 'Verstuur Reset Link',
      success: 'Als er een account bestaat met dit e-mailadres, ontvang je een wachtwoord reset link.',
      error: 'Verzenden van reset link mislukt. Probeer het opnieuw.',
      backToLogin: 'Terug naar Inloggen',
    },
  },
  about: {
    title: 'Over MemeJPG',
    subtitle:
      'Je one-stop bestemming voor al je beeldbewerkingsbehoeften. We bieden krachtige, gratis en privacy-gerichte tools die volledig in je browser werken.',
    mission: {
      title: 'Onze Missie',
      description1:
        'Bij MemeJPG geloven we dat krachtige beeldbewerkingshulpprogramma\'s voor iedereen toegankelijk moeten zijn. Onze missie is om hoogwaardige, browsergebaseerde beeldverwerkingstools te bieden die je privacy respecteren en geen downloads of abonnementen vereisen.',
      description2:
        'Of je nu memes maakt, afbeeldingen optimaliseert voor het web, of gewoon snelle beeldbewerkingen nodig hebt, we hebben je gedekt met onze suite van gebruiksvriendelijke tools.',
      tagline: 'Eenvoudig. Snel. Veilig.',
    },
    tools: {
      title: 'Onze Tools',
      tryNow: 'Probeer Nu',
      available: 'Beschikbaar',
      comingSoon: 'Binnenkort',
      features: 'Functies:',
    },
    values: {
      title: 'Waarom We Anders Zijn',
      privacy: {
        title: 'Privacy Eerst',
        description:
          'Alle beeldverwerking gebeurt lokaal in je browser. Je afbeeldingen verlaten nooit je apparaat.',
      },
      free: {
        title: 'Altijd Gratis',
        description:
          'Geen abonnementen, geen verborgen kosten, geen limieten. Al onze tools zijn volledig gratis te gebruiken.',
      },
      noInstall: {
        title: 'Geen Installatie',
        description:
          'Browsergebaseerde tools betekenen geen downloads, geen installaties en geen systeemvereisten.',
      },
    },
    contact: {
      title: 'Neem Contact Op',
      description: 'Heb je vragen, suggesties of wil je bijdragen? We horen graag van je!',
      github: 'GitHub',
      email: 'E-mail Ons',
      twitter: 'Twitter',
    },
    },

  ui: {
    product: 'Product',
    tools: 'Hulpmiddelen',
    pricing: 'Prijzen',
    resources: 'Bronnen',
    blog: 'Blog',
    aboutUs: 'Over ons',
    privacy: 'Privacybeleid',
    terms: 'Servicevoorwaarden',
    current: 'Huidig',
    oneTime: 'Eenmalig',
    featureComparison: 'Functievergelijking',
    feature: 'Functie',
    loading: 'Laden',
    status: 'Status',
    amount: 'Bedrag',
    currency: 'Valuta',
    created: 'Aangemaakt',
    loadingOrders: 'Bestellingen laden…',
    noPayments: 'Nog geen betalingen.',
    other: 'Overig',
  },

}

/**
 * es site dictionary.
 *
 * One file per language: editing a translation does not require scrolling past the
 * other seven trees. `tests/unit/i18n-site.spec.ts` enforces key parity across all
 * files; `npm run check` fails if a key is missing anywhere.
 */
export default {
  notFound: {
    title: '404 - Página no encontrada',
    body: 'La página que buscas puede haber sido eliminada, renombrada o no estar disponible temporalmente.',
    home: 'Ir a la página de inicio',
  },
  clientAuth: {
    redirecting: 'Redirigiendo a la app…',
    wait: 'Espera mientras iniciamos sesión en la app MemeJPG.',
    openAgain: 'Abrir MemeJPG de nuevo',
    directLink: 'Enlace directo',
  },

  nav: {
    onlineTools: 'Herramientas en línea',
    pricing: 'Precios',
    download: 'Descargar',
    language: 'Idioma',
    home: 'Inicio',
    about: 'Acerca de',
    blog: 'Blog',
    docs: 'Guías',
    openMenu: 'Abrir menú',
    slogan: 'Herramientas de Imagen Simples',
    theme: {
      light: 'Modo Claro',
      dark: 'Modo Oscuro',
      auto: 'Automático',
    },
  },
  hero: {
    title: 'Bienvenido a MemeJPG',
    subtitle: 'Maneja todas tus necesidades de edición de imágenes',
    exploreTools: 'Explorar Herramientas',
    newApp: 'Nuevo: Aplicación Mac Disponible',
  },
  tools: {
    collage: {
      name: 'Creador de collages por lotes',
      description: 'Combina muchas imágenes en una sola lista para redes sociales, todo en tu navegador.',
    },
    documentPhotoResizer: {
      name: 'Ajustador de fotos para documentos',
      description: 'Convierte fotos a tamaños de 1, 2,5 y 3 pulgadas, pasaporte y visado. Exporta por lotes a PNG o JPG de forma local.',
    },
    socialAvatarMaker: {
      name: 'Creador de avatares para redes sociales',
      description: 'Recorta cualquier imagen a tamaños de perfil cuadrados para redes sociales. Exporta por lotes a PNG o JPG de forma local.',
    },
    exifCleaner: {
      name: 'Limpiador de privacidad EXIF',
      description: 'Elimina metadatos EXIF/GPS en local.',
    },
    trimBorders: {
      name: 'Recortar bordes de imagen',
      description: 'Recorta bordes transparentes o lisos.',
    },
    imageDiff: {
      name: 'Mapa de calor de diferencias',
      description: 'Mapa de calor de diferencias.',
    },
    imageSizeReport: {
      name: 'Informe de tamaño de imágenes',
      description: 'Obtén dimensiones y bytes de varias imágenes y exporta CSV o JSON en local.',
    },
    nineGridSlice: {
      name: 'Cortador en cuadrícula de 9',
      description: 'Divide una imagen en 9 fichas y descarga un ZIP local.',
    },
    colorblindSim: {
      name: 'Simulador de daltonismo',
      description: 'Simula protanopía, deuteranopía, tritanopía y acromatopsia en local.',
    },
    sorryCard: {
      name: 'Tarjeta de Disculpas',
      description: 'Crea tarjetas de disculpas sinceras para cualquier ocasión.',
    },
    greetingCard: {
      name: 'Generador de Tarjetas de Saludo',
      description: 'Genera tarjetas de saludo personalizadas con mensajes personalizados.',
    },
    birthdayCard: {
      name: 'Creador de Tarjetas de Cumpleaños',
      description: 'Diseña tarjetas de cumpleaños divertidas para celebrar su día especial.',
    },
    title: 'Nuestras Herramientas de Edición de Imágenes',
    backgroundRemover: {
      name: 'Removedor de Fondos',
      description:
        'Elimina fondos claros u oscuros de varias imágenes mediante un filtro de luminancia y bordes en tu navegador. Ideal para fotos de producto y gráficos sencillos; las escenas complejas pueden necesitar retoque manual.',
    },
    fontCompressor: {
      name: 'Compresor de Fuentes',
      description:
        'Comprime el tamaño de archivos de fuentes para mejor rendimiento web. Reduce tiempos de carga y optimiza la tipografía de tu sitio web sin perder calidad.',
    },
    imageRenamer: {
      name: 'Renombrador de Imágenes',
      description:
        'Renombra múltiples imágenes en lotes eficientemente con patrones de nomenclatura personalizables. Organiza tus colecciones de fotos con facilidad.',
    },
    imageResizer: {
      name: 'Redimensionador de Imágenes',
      description:
        'Redimensiona y recorta imágenes en lotes a dimensiones específicas. Perfecto para redes sociales, optimización web y mantener tamaños de imagen consistentes.',
    },
    imageCompressor: {
      name: 'Compresor de Imágenes',
      description:
        'Comprime el tamaño de archivos de imágenes en lotes sin perder calidad. Reduce espacio de almacenamiento y mejora velocidades de carga del sitio web.',
    },
    icoConverter: {
      name: 'Convertidor ICO',
      description:
        'Convierte imágenes a formato ICO para creación de favicons. Genera iconos de alta calidad para sitios web y aplicaciones.',
    },
    imageBeautifier: {
      name: 'Embellecedor de Imágenes',
      description:
        'Aclara y suaviza una foto con controles ajustables de blanqueo y desenfoque. Una imagen a la vez, salida de hasta 800×600, procesada en tu navegador.',
    },
    privateDomainTrafficGenerator: {
      name: 'Generador de Imágenes de Tráfico de Dominio Privado',
      description:
        'Convierte texto breve en imágenes decorativas de texto y emojis en tres tamaños fijos, con densidad ajustable y colores aleatorios. Hasta 200 caracteres.',
    },
    businessCardGenerator: {
      name: 'Generador de Tarjetas de Negocio',
      description:
        'Crea tarjetas de negocio profesionales con plantillas y diseños personalizables. Genera tarjetas de negocio de alta calidad para networking y propósitos comerciales.',
    },
    qrCodeGenerator: {
      name: 'Generador de Código QR',
      description:
        'Genera códigos QR para varios propósitos, incluyendo URLs, texto, información de contacto y más. Crea códigos QR personalizables para uso comercial y personal.',
    },
    bookmarkGenerator: {
      name: 'Generador de Marcadores',
      description:
        'Crea hermosos marcadores para lectura y organización. Diseña marcadores personalizados con texto, imágenes y diseños personalizados.',
    },
    invitationGenerator: {
      name: 'Generador de Invitaciones',
      description:
        'Genera invitaciones elegantes para eventos, fiestas y ocasiones especiales. Crea invitaciones profesionales con plantillas personalizables.',
    },
    giftCardGenerator: {
      name: 'Generador de Tarjetas de Regalo',
      description:
        'Crea tarjetas de regalo atractivas para negocios y uso personal. Diseña tarjetas de regalo personalizadas con varios temas y denominaciones.',
    },
    serviceCardGenerator: {
      name: 'Generador de Tarjetas de Servicio',
      description:
        'Genera tarjetas de servicio profesionales para soporte postventa y servicio al cliente. Crea tarjetas de servicio informativas con detalles de contacto.',
    },
    membershipCardGenerator: {
      name: 'Generador de Tarjetas de Membresía',
      description:
        'Crea tarjetas de membresía para clubes, organizaciones y negocios. Diseña tarjetas de membresía profesionales con información de miembros.',
    },
    colorTone: {
      name: 'Editor de tono de color',
      description: 'Ajusta el color de las fotos con diez controles y diez preajustes, previsualiza en directo y exporta por lotes en JPEG o ZIP desde tu navegador.',
    },
    redEnvelope: {
      name: 'Generador de Cubierta de Sobre Rojo',
      description: 'Diseña cubiertas de sobres rojos personalizados para ocasiones especiales. Crea sobres rojos digitales únicos y festivos.',
    },
    tryNow: 'Probar Ahora',
    comingSoon: 'Próximamente',
    launchTool: 'Lanzar Herramienta',
    toolsPage: {
      title: 'Herramientas en Línea',
      subtitle: 'Explora nuestra suite completa de utilidades de imágenes en línea gratuitas.',
    },
  },
  features: {
    title: '¿Por qué elegir MemeJPG?',
    fast: {
      title: 'Rápido y Eficiente',
      description: 'Procesamiento ultrarrápido con algoritmos optimizados para resultados rápidos.',
    },
    privacy: {
      title: 'Privacidad Primero',
      description:
        'Todo el procesamiento ocurre en tu navegador. Tus imágenes nunca salen de tu dispositivo.',
    },
    free: {
      title: 'Gratis para Usar',
      description:
        'Todas nuestras herramientas son completamente gratuitas sin costos ocultos o suscripciones.',
    },
  },
  footer: {
    copyright: 'MemeJPG - Maneja todas tus necesidades de edición de imágenes.',
    friendlyLinks: 'Enlaces Amigos',
  },
  download: {
    requirements: 'Requiere Ubuntu 24.04 o superior (webkit2gtk-4.1).',
    title: 'Descargar MemeJPG',
    subtitle: 'Disponible para Windows, macOS y Linux',
    platforms: {
      windows: 'Windows',
      macos: 'macOS',
      linux: 'Linux',
    },
    chip: {
      silicon: 'Apple Silicon (M1/M2/M3)',
      intel: 'Chip Intel',
      x64: 'x64',
      arm64: 'ARM64',
    },
    button: {
      dmg: 'Descargar .dmg',
      exe: 'Descargar .exe',
      msi: 'Descargar .msi',
      deb: 'Descargar .deb',
      rpm: 'Descargar .rpm',
      appimage: 'Descargar .AppImage',
    },
    format: {
      installer: 'Instalador',
      portable: 'Portátil',
      package: 'Paquete',
    },
    designedFor: 'Elige tu plataforma',
    requires: 'Requisitos del sistema',
    requiresWindows: 'Requiere Windows 10 o posterior.',
    requiresMac: 'Requiere macOS 11.0 o posterior.',
    requiresLinux: 'Compatible con la mayoría de las distribuciones modernas de Linux.',
    otherPlatforms: '¿Buscas otras plataformas?',
    comingSoon: 'Próximamente',
    history: 'Versiones anteriores',
    loading: 'Cargando versión…',
    latest: 'Más reciente',
    backToDownload: 'Volver a descargas',
    versionHistory: 'Historial de versiones',
    versionHistorySubtitle: 'Descarga versiones anteriores de MemeJPG.',
    unableToLoad: 'No se pudieron cargar las versiones',
    retry: 'Reintentar',
    noVersionsFound: 'No se encontraron versiones',
    version: 'Versión',
    releasedOn: 'Publicado el:',
    appleSilicon: 'Apple Silicon',
    universal: 'Universal',
    unknownDate: 'Fecha desconocida',
    allVersions: 'Todas las versiones',
    intel: 'Intel',
  },
  home: {
    heroTitle: 'Domina Tus Imágenes con',
    heroTitleHighlight: 'Herramientas MemeJPG',
    heroSubtitleFallback: 'Herramientas de imágenes en línea para todos. Redimensiona, comprime, elimina fondos y más—instantáneamente en tu navegador.',
    freeOnlineTools: 'Herramientas en Línea Gratuitas',
    downloadForMac: 'Descargar la app',
    ourTools: 'Nuestras Herramientas',
    professionalTools: 'Herramientas de nivel profesional, completamente gratuitas.',
  },
  auth: {
    orContinueWith: 'O continúa con',
    email: 'Correo electrónico',
    password: 'Contraseña',
    confirmPassword: 'Confirmar contraseña',
    logout: 'Cerrar sesión',
    login: {
      forgotPassword: '¿Olvidaste tu contraseña?',
      title: 'Iniciar sesión',
      subtitle: '¡Bienvenido de nuevo! Inicia sesión para continuar.',
      submit: 'Iniciar sesión',
      noAccount: '¿No tienes cuenta?',
      signUp: 'Registrarse',
    },
    register: {
      title: 'Registrarse',
      subtitle: 'Crea tu cuenta para comenzar.',
      submit: 'Crear cuenta',
      hasAccount: '¿Ya tienes cuenta?',
      signIn: 'Iniciar sesión',
      success: '¡Cuenta creada exitosamente! Redirigiendo al inicio de sesión...',
    },
    profile: {
      title: 'Perfil',
      subtitle: 'Administra la configuración de tu cuenta',
      notLoggedIn: 'No has iniciado sesión',
      pleaseLogin: 'Por favor, inicia sesión para ver tu perfil.',
      verified: 'Verificado',
      unverified: 'No verificado',
      accountDetails: 'Detalles de la cuenta',
      userId: 'ID de usuario',
      actions: 'Acciones',
    },
    validation: {
      emailRequired: 'El correo electrónico es obligatorio',
      emailInvalid: 'Ingresa un correo electrónico válido',
      passwordRequired: 'La contraseña es obligatoria',
      passwordMinLength: 'La contraseña debe tener al menos 6 caracteres',
      confirmPasswordRequired: 'Por favor confirma tu contraseña',
      passwordMismatch: 'Las contraseñas no coinciden',
      turnstileRequired: 'Por favor completa la verificación de seguridad',
    },
    forgotPassword: {
      title: 'Restablecer Contraseña',
      subtitle: 'Ingresa tu correo electrónico para recibir un enlace de restablecimiento de contraseña.',
      submit: 'Enviar Enlace de Restablecimiento',
      success: 'Si existe una cuenta con este correo electrónico, recibirás un enlace de restablecimiento de contraseña.',
      error: 'Error al enviar el enlace de restablecimiento. Por favor intenta de nuevo.',
      backToLogin: 'Volver a Iniciar Sesión',
    },
  },
  about: {
    title: 'Acerca de MemeJPG',
    subtitle:
      'Tu destino único para todas tus necesidades de edición de imágenes. Proporcionamos herramientas poderosas, gratuitas y centradas en la privacidad que funcionan completamente en tu navegador.',
    mission: {
      title: 'Nuestra Misión',
      description1:
        'En MemeJPG, creemos que las poderosas herramientas de edición de imágenes deberían ser accesibles para todos. Nuestra misión es proporcionar herramientas de procesamiento de imágenes de alta calidad basadas en navegador que respeten tu privacidad y no requieran descargas o suscripciones.',
      description2:
        'Ya sea que estés creando memes, optimizando imágenes para la web, o simplemente necesites ediciones rápidas de imágenes, te tenemos cubierto con nuestra suite de herramientas fáciles de usar.',
      tagline: 'Simple. Rápido. Seguro.',
    },
    tools: {
      title: 'Nuestras Herramientas',
      tryNow: 'Probar Ahora',
      available: 'Disponible',
      comingSoon: 'Próximamente',
      features: 'Características:',
    },
    values: {
      title: 'Por Qué Somos Diferentes',
      privacy: {
        title: 'Privacidad Primero',
        description:
          'Todo el procesamiento de imágenes ocurre localmente en tu navegador. Tus imágenes nunca salen de tu dispositivo.',
      },
      free: {
        title: 'Siempre Gratis',
        description:
          'Sin suscripciones, sin costos ocultos, sin límites. Todas nuestras herramientas son completamente gratuitas de usar.',
      },
      noInstall: {
        title: 'Sin Instalación',
        description:
          'Las herramientas basadas en navegador significan sin descargas, sin instalaciones y sin requisitos del sistema.',
      },
    },
    contact: {
      title: 'Contáctanos',
      description: '¿Tienes preguntas, sugerencias o quieres contribuir? ¡Nos encantaría saber de ti!',
      github: 'GitHub',
      email: 'Escríbenos',
      twitter: 'Twitter',
    },
    },

  ui: {
    product: 'Producto',
    tools: 'Herramientas',
    pricing: 'Precios',
    resources: 'Recursos',
    blog: 'Blog',
    aboutUs: 'Sobre nosotros',
    privacy: 'Política de privacidad',
    terms: 'Términos del servicio',
    current: 'Actual',
    oneTime: 'Pago único',
    featureComparison: 'Comparación de funciones',
    feature: 'Función',
    loading: 'Cargando',
    status: 'Estado',
    amount: 'Importe',
    currency: 'Moneda',
    created: 'Creado',
    loadingOrders: 'Cargando pedidos…',
    noPayments: 'Aún no hay pagos.',
    other: 'Otros',
  },

}

/** Textes UI : français, anglais, portugais, arabe, espagnol. */

export type AppLocale = "fr" | "en" | "pt" | "ar" | "es";

export type DictRow = Record<AppLocale, string>;

function L(fr: string, en: string, pt: string, ar: string, es: string): DictRow {
  return { fr, en, pt, ar, es };
}

export const DICT = {
  account: L("Compte", "Account", "Conta", "الحساب", "Cuenta"),
  alerts: L("Alertes", "Alerts", "Alertas", "تنبيهات", "Alertas"),
  search: L("Recherche", "Search", "Pesquisa", "بحث", "Búsqueda"),
  menuTitle: L("Menu", "Menu", "Menu", "القائمة", "Menú"),
  menuSubtitle: L(
    "Paramètres, langue et réseaux",
    "Settings, language and social",
    "Definições, idioma e redes",
    "الإعدادات واللغة والشبكات",
    "Ajustes, idioma y redes"
  ),
  language: L("Langue", "Language", "Idioma", "اللغة", "Idioma"),
  categories: L("Rubriques", "Sections", "Secções", "الأقسام", "Secciones"),
  followUs: L("Suivez-nous", "Follow us", "Siga-nos", "تابعنا", "Síguenos"),
  settings: L("Paramètres", "Settings", "Definições", "الإعدادات", "Ajustes"),
  accountHint: L(
    "Création de compte et newsletter bientôt disponibles sur le site.",
    "Account creation and newsletter will be available on the website soon.",
    "Criação de conta e newsletter em breve no site.",
    "إنشاء الحساب والنشرة ستكونان قريبًا على الموقع.",
    "Registro y boletín disponibles pronto en el sitio."
  ),
  alertsHint: L(
    "Les notifications push seront proposées dans une prochaine mise à jour.",
    "Push notifications will be offered in a future update.",
    "Notificações push numa futura atualização.",
    "ستُعرض الإشعارات في تحديث لاحق.",
    "Las notificaciones push llegarán en una futura actualización."
  ),
  liveTitle: L("En direct", "Live", "Ao vivo", "مباشر", "En vivo"),
  liveSubtitle: L(
    "Flux vidéo en direct",
    "Live video stream",
    "Transmissão de vídeo ao vivo",
    "بث فيديو مباشر",
    "Transmisión de vídeo en directo"
  ),
  continuousTitle: L("En continu", "Latest", "Últimas", "آخر الأخبار", "Últimas"),
  continuousSubtitle: L(
    "L'information en continu 24h/7",
    "News live 24/7",
    "Informacao continua 24/7",
    "معلومات مستمرة 24/7",
    "Informacion continua 24/7"
  ),
  sectionTitle: L("Sections", "Sections", "Secções", "الأقسام", "Secciones"),
  sectionSubtitle: L(
    "À la une de nos rubriques",
    "Highlights from our sections",
    "Destaques das nossas secções",
    "أبرز أقسامنا",
    "Lo más destacado de nuestras secciones"
  ),
  tabHome: L("À la une", "Home", "Início", "الرئيسية", "Inicio"),
  tabDirect: L("Direct TV", "Live TV", "TV ao vivo", "البث المباشر", "TV en vivo"),
  tabContinuous: L("En continu", "Latest", "Últimas", "مستمر", "Últimas"),
  tabFavorites: L("Favoris", "Favorites", "Favoritos", "المفضلة", "Favoritos"),
  tabMenu: L("Menu", "Menu", "Menu", "القائمة", "Menú"),
  tabLead: L("À la une", "Top stories", "Destaques", "أبرز الأخبار", "Titulares"),
  tabContinuousBar: L("En continu", "Latest", "Últimas", "مستمر", "Últimas"),
  catActu: L("ACTUALITÉS", "NEWS", "NOTÍCIAS", "أخبار", "NOTICIAS"),
  catBusiness: L(
    "BUSINESS & ÉCONOMIE",
    "BUSINESS & ECONOMY",
    "NEGÓCIOS & ECONOMIA",
    "الأعمال والاقتصاد",
    "NEGOCIOS Y ECONOMÍA"
  ),
  catPeople: L("PEOPLE & SHOWBIZ", "PEOPLE & SHOWBIZ", "PEOPLE & SHOWBIZ", "PEOPLE & SHOWBIZ", "PEOPLE & SHOWBIZ"),
  catLifestyle: L("LIFESTYLE", "LIFESTYLE", "ESTILO DE VIDA", "لايف ستايل", "ESTILO DE VIDA"),
  catVideos: L(
    "VIDÉOS / INTERVIEWS",
    "VIDEOS / INTERVIEWS",
    "VÍDEOS / ENTREVISTAS",
    "فيديو / مقابلات",
    "VÍDEOS / ENTREVISTAS"
  ),
  catArchives: L("DIVERS / ARCHIVES", "MISC / ARCHIVES", "DIVERSOS / ARQUIVO", "منوعات / أرشيف", "VARIOS / ARCHIVO"),
  catDefault: L("RUBRIQUE", "SECTION", "RUBRICA", "قسم", "SECCIÓN"),
  secPolitique: L("POLITIQUE", "POLITICS", "POLÍTICA", "سياسة", "POLÍTICA"),
  secSport: L("SPORT", "SPORT", "DESPORTO", "رياضة", "DEPORTE"),
  secSociete: L("SOCIÉTÉ", "SOCIETY", "SOCIEDADE", "مجتمع", "SOCIEDAD"),
  editorialDesk: L("Rédaction", "Editorial", "Redação", "التحرير", "Redacción"),
  loadingNews: L(
    "Chargement des actualités…",
    "Loading news…",
    "A carregar notícias…",
    "جاري تحميل الأخبار…",
    "Cargando noticias…"
  ),
  noArticles: L(
    "Aucun article trouvé pour le moment.",
    "No articles found yet.",
    "Ainda sem artigos.",
    "لا توجد مقالات بعد.",
    "Aún no hay artículos."
  ),
  favoritesTitle: L("Favoris", "Favorites", "Favoritos", "المفضلة", "Favoritos"),
  favoritesEmptyTitle: L(
    "Vous n'avez pas encore d'éléments sauvegardés.",
    "You do not have saved items yet.",
    "Voce ainda nao tem itens salvos.",
    "ليس لديك عناصر محفوظة بعد.",
    "Aun no tienes elementos guardados."
  ),
  favoritesEmptyText: L(
    "Touchez le signet dans n'importe quel article pour l'ajouter a cette section.",
    "Tap the bookmark in any article to add it here.",
    "Toque no marcador em qualquer artigo para adicionar aqui.",
    "المس إشارة المرجعية في أي مقال لإضافته هنا.",
    "Toca el marcador en cualquier articulo para anadirlo aqui."
  ),
  favoritesLoadError: L(
    "Impossible de charger certains favoris (article retiré ou site indisponible).",
    "Some favorites could not be loaded (removed article or site unavailable).",
    "Alguns favoritos não puderam ser carregados.",
    "تعذّر تحميل بعض المفضلات.",
    "No se pudieron cargar algunos favoritos."
  ),
  back: L("Retour", "Back", "Voltar", "رجوع", "Volver"),
  articleLoadError: L(
    "Impossible de charger l’article.",
    "Could not load the article.",
    "Não foi possível carregar o artigo.",
    "تعذّر تحميل المقال.",
    "No se pudo cargar el artículo."
  ),
  share: L("Partager", "Share", "Partilhar", "مشاركة", "Compartir"),
  shareNative: L("Partager…", "Share…", "Partilhar…", "مشاركة…", "Compartir…"),
  readAlso: L("LIRE AUSSI", "READ ALSO", "LER TAMBÉM", "اقرأ أيضًا", "LEER TAMBIÉN"),
  subscribe: L("S’abonner", "Subscribe", "Subscrever", "اشترك", "Suscribirse"),
  newsletterModalTitle: L(
    "Newsletter",
    "Newsletter",
    "Newsletter",
    "النشرة البريدية",
    "Boletín"
  ),
  newsletterIntro: L(
    "Indiquez votre e-mail pour recevoir nos alertes et titres.",
    "Enter your email to receive our headlines and alerts.",
    "Indique o seu e-mail para receber alertas e destaques.",
    "أدخل بريدك لتلقي عناويننا وتنبيهاتنا.",
    "Indica tu correo para recibir titulares y alertas."
  ),
  newsletterEmailPlaceholder: L(
    "vous@exemple.com",
    "you@example.com",
    "voce@exemplo.com",
    "you@example.com",
    "tu@ejemplo.com"
  ),
  newsletterNameOptional: L(
    "Prénom (facultatif)",
    "First name (optional)",
    "Nome (opcional)",
    "الاسم (اختياري)",
    "Nombre (opcional)"
  ),
  newsletterSubmit: L("S’inscrire", "Sign up", "Inscrever-me", "اشترك", "Inscribirme"),
  newsletterInvalidEmail: L(
    "E-mail invalide.",
    "Invalid email.",
    "E-mail inválido.",
    "بريد غير صالح.",
    "Correo no válido."
  ),
  newsletterThanksMailto: L(
    "Si votre messagerie s’est ouverte, envoyez le message pour finaliser l’inscription. Merci !",
    "If your mail app opened, send the message to complete your signup. Thank you!",
    "Se a sua app de correio abriu, envie a mensagem para concluir a inscrição. Obrigado!",
    "إذا فُتح تطبيق البريد، أرسل الرسالة لإتمام الاشتراك. شكرًا!",
    "Si se abrió tu correo, envía el mensaje para completar la inscripción. ¡Gracias!"
  ),
  newsletterThanksApi: L(
    "Merci, votre inscription est enregistrée.",
    "Thank you, you are subscribed.",
    "Obrigado, a sua inscrição foi registada.",
    "شكرًا، تم تسجيل اشتراكك.",
    "Gracias, tu inscripción está registrada."
  ),
  newsletterErrorSend: L(
    "Impossible d’ouvrir la messagerie ou d’envoyer. Réessayez plus tard.",
    "Could not open mail or send. Please try again later.",
    "Não foi possível abrir o correio ou enviar. Tente mais tarde.",
    "تعذّر فتح البريد أو الإرسال. حاول لاحقًا.",
    "No se pudo abrir el correo o enviar. Inténtalo más tarde."
  ),
  byAuthor: L("Par ", "By ", "Por ", "بواسطة ", "Por "),
  publishedOn: L("publié le ", "published on ", "publicado em ", "نُشر في ", "publicado el "),
  modifiedOn: L("Modifié le ", "Updated ", "Atualizado em ", "عُدّل في ", "Actualizado "),
  atTime: L(" à ", " at ", " às ", " الساعة ", " a las "),
  directWebOnly: L(
    "Le direct HLS n’est pas disponible sur le web. Utilise l’app iOS ou Android.",
    "Live HLS is not available on the web. Use the iOS or Android app.",
    "O HLS ao vivo não está disponível na web. Use a app iOS ou Android.",
    "البث المباشر غير متاح على الويب. استخدم التطبيق.",
    "El directo HLS no está en la web. Usa la app iOS o Android."
  ),
  openSite: L("Ouvrir le site", "Open website", "Abrir o site", "فتح الموقع", "Abrir el sitio"),
  directConnecting: L(
    "Connexion au flux…",
    "Connecting to stream…",
    "A ligar ao fluxo…",
    "جاري الاتصال بالبث…",
    "Conectando a la transmisión…"
  ),
  directError: L(
    "Lecture impossible. Vérifie ta connexion ou ouvre le site.",
    "Playback failed. Check your connection or open the website.",
    "Reprodução falhou. Verifique a ligação ou abra o site.",
    "فشل التشغيل. تحقق من الاتصال أو افتح الموقع.",
    "Error de reproducción. Comprueba la conexión o abre el sitio."
  ),
  liveBadge: L("LIVE", "LIVE", "LIVE", "مباشر", "EN VIVO"),
  watchLive: L(
    "Regarder le direct",
    "Watch live",
    "Ver em direto",
    "شاهد المباشر",
    "Ver en directo"
  ),
  services: L("Services", "Services", "Serviços", "خدمات", "Servicios"),
  authLoginTitle: L("Connexion", "Sign in", "Entrar", "تسجيل الدخول", "Iniciar sesión"),
  authRegisterTitle: L("Créer un compte", "Create account", "Criar conta", "إنشاء حساب", "Crear cuenta"),
  authEmail: L("E-mail", "Email", "E-mail", "البريد", "Correo"),
  authPassword: L("Mot de passe", "Password", "Palavra-passe", "كلمة المرور", "Contraseña"),
  authName: L("Nom affiché", "Display name", "Nome a mostrar", "الاسم المعروض", "Nombre visible"),
  authSubmitLogin: L("Se connecter", "Sign in", "Entrar", "دخول", "Entrar"),
  authSubmitRegister: L("S’inscrire", "Sign up", "Registar", "تسجيل", "Registrarse"),
  authNoAccount: L("Pas encore de compte ?", "No account yet?", "Ainda sem conta?", "لا حساب بعد؟", "¿Sin cuenta?"),
  authHasAccount: L("Déjà un compte ?", "Already have an account?", "Já tem conta?", "لديك حساب؟", "¿Ya tienes cuenta?"),
  authCreateLink: L("Créer un compte", "Create one", "Criar conta", "أنشئ حسابًا", "Crear cuenta"),
  authLoginLink: L("Se connecter", "Sign in", "Entrar", "تسجيل الدخول", "Entrar"),
  authForgotPassword: L(
    "Mot de passe oublié ?",
    "Forgot password?",
    "Esqueceu a palavra-passe?",
    "هل نسيت كلمة المرور؟",
    "¿Olvidaste la contraseña?"
  ),
  authForgotPasswordSent: L(
    "Si l’e-mail existe, un lien de réinitialisation a été envoyé.",
    "If the email exists, a reset link has been sent.",
    "Se o e-mail existir, foi enviado um link de recuperação.",
    "إذا كان البريد موجودًا، تم إرسال رابط إعادة التعيين.",
    "Si el correo existe, se envió un enlace de restablecimiento."
  ),
  authForgotPasswordUnavailable: L(
    "La réinitialisation n’est pas encore disponible.",
    "Password reset is not available yet.",
    "A recuperação de palavra-passe ainda não está disponível.",
    "إعادة تعيين كلمة المرور غير متاحة بعد.",
    "El restablecimiento de contraseña aún no está disponible."
  ),
  authRegisterUnavailable: L(
    "L’inscription n’est pas encore activée côté serveur.",
    "Sign up is not available on the server yet.",
    "O registo ainda não está disponível no servidor.",
    "التسجيل غير مفعّل بعد على الخادم.",
    "El registro aún no está disponible en el servidor."
  ),
  authLogout: L("Déconnexion", "Log out", "Terminar sessão", "تسجيل الخروج", "Cerrar sesión"),
  authWelcome: L("Bienvenue", "Welcome", "Bem-vindo", "مرحبًا", "Bienvenido"),
  authErrorMissing: L(
    "Remplis tous les champs.",
    "Please fill in all fields.",
    "Preencha todos os campos.",
    "املأ جميع الحقول.",
    "Completa todos los campos."
  ),
  authErrorInvalid: L(
    "E-mail ou mot de passe incorrect.",
    "Invalid email or password.",
    "E-mail ou palavra-passe inválidos.",
    "البريد أو كلمة المرور غير صحيحة.",
    "Correo o contraseña no válidos."
  ),
  authErrorExists: L(
    "Un compte existe déjà avec cet e-mail.",
    "An account already exists with this email.",
    "Já existe uma conta com este e-mail.",
    "يوجد حساب بهذا البريد.",
    "Ya existe una cuenta con este correo."
  ),
  authErrorShort: L(
    "Le mot de passe doit faire au moins 6 caractères.",
    "Password must be at least 6 characters.",
    "A palavra-passe deve ter pelo menos 6 caracteres.",
    "كلمة المرور 6 أحرف على الأقل.",
    "La contraseña debe tener al menos 6 caracteres."
  ),
  authErrorGeneric: L(
    "Une erreur est survenue.",
    "Something went wrong.",
    "Ocorreu um erro.",
    "حدث خطأ.",
    "Algo salió mal."
  ),
  themeTitle: L("Affichage", "Appearance", "Aspeto", "المظهر", "Apariencia"),
  themeLight: L("Jour", "Light", "Claro", "فاتح", "Claro"),
  themeDark: L("Nuit", "Dark", "Escuro", "داكن", "Oscuro"),
  themeSystem: L("Automatique", "System", "Sistema", "النظام", "Sistema"),
  menuSearchPlaceholder: L(
    "Rechercher un article…",
    "Search for an article…",
    "Pesquisar um artigo…",
    "البحث عن مقال…",
    "Buscar un artículo…"
  ),
  menuSectionPreferences: L("PRÉFÉRENCES", "PREFERENCES", "PREFERÊNCIAS", "التفضيلات", "PREFERENCIAS"),
  menuSectionRubrics: L("RUBRIQUES", "SECTIONS", "RUBRICAS", "الأقسام", "RUBRICAS"),
  menuSectionAbout: L("À PROPOS", "ABOUT", "SOBRE", "نبذة", "SOBRE"),
  menuSectionCache: L("GESTION DU CACHE", "CACHE", "CACHE", "الذاكرة المؤقتة", "CACHÉ"),
  menuSectionMedia: L("NOS MÉDIAS", "OUR MEDIA", "OS NOSSOS MEDIA", "وسائلنا", "NUESTROS MEDIOS"),
  menuSectionApp: L("APPLICATION", "APPLICATION", "APLICAÇÃO", "التطبيق", "APLICACIÓN"),
  menuTextSize: L("Taille du texte", "Text size", "Tamanho do texto", "حجم النص", "Tamaño del texto"),
  menuTextSizePreview: L(
    "Si tu veux les meilleurs affairages, active la notification.",
    "For the best Affairage coverage, turn on notifications.",
    "Para o melhor da Affairage, ative as notificações.",
    "لأفضل تغطية من Affairage، فعّل الإشعارات.",
    "Para lo mejor de Affairage, activa las notificaciones."
  ),
  menuNotifications: L("Notifications", "Notifications", "Notificações", "الإشعارات", "Notificaciones"),
  menuAboutWho: L("Qui sommes-nous ?", "Who we are", "Quem somos", "من نحن؟", "¿Quiénes somos?"),
  menuAboutCharter: L("Charte de déontologie", "Ethics charter", "Código deontológico", "ميثاق الأخلاقيات", "Código deontológico"),
  menuAboutContact: L("Contact", "Contact", "Contacto", "اتصال", "Contacto"),
  menuAboutLegal: L("Mentions légales", "Legal notice", "Aviso legal", "الإشعارات القانونية", "Aviso legal"),
  menuAboutPrivacy: L("Confidentialité", "Privacy", "Privacidade", "الخصوصية", "Privacidad"),
  menuAboutCookies: L("Gérer mes consentements", "Cookie preferences", "Gerir consentimentos", "إدارة الموافقات", "Gestionar consentimientos"),
  menuFollowUsSocial: L(
    "Suivez-nous sur les réseaux",
    "Follow us on social media",
    "Siga-nos nas redes",
    "تابعنا على الشبكات",
    "Síguenos en redes"
  ),
  menuCacheWhat: L(
    "Vider les caches",
    "Clear caches",
    "Esvaziar caches",
    "مسح الذاكرة المؤقتة",
    "Vaciar caché"
  ),
  menuCacheAlertTitle: L(
    "Gestion du cache",
    "Cache management",
    "Gestão de cache",
    "إدارة الذاكرة المؤقتة",
    "Gestión de caché"
  ),
  menuCacheAll: L("Tout effacer", "Clear all", "Apagar tudo", "مس الكل", "Borrar todo"),
  menuCacheImages: L("Effacer les images", "Clear images", "Apagar imagens", "مسح الصور", "Borrar imágenes"),
  menuCacheContent: L(
    "Effacer les données de contenu",
    "Clear content data",
    "Apagar dados de conteúdo",
    "مسح بيانات المحتوى",
    "Borrar datos de contenido"
  ),
  menuCacheCancel: L("Annuler", "Cancel", "Cancelar", "إلغاء", "Cancelar"),
  menuCacheSheetTitle: L("Effacer le cache", "Clear cache", "Limpar cache", "مسح الذاكرة المؤقتة", "Vaciar caché"),
  menuCacheSheetMessage: L(
    "Voulez-vous vraiment effacer le cache ?",
    "Do you really want to clear the cache?",
    "Deseja realmente limpar o cache?",
    "هل تريد حقًا مسح الذاكرة المؤقتة؟",
    "¿Seguro que quieres vaciar la caché?"
  ),
  menuCacheLabelDataContent: L("Data Content", "Data Content", "Data Content", "Data Content", "Data Content"),
  menuCacheLabelImages: L("Images", "Images", "Imagens", "الصور", "Imágenes"),
  menuCacheSizeUnknown: L("—", "—", "—", "—", "—"),
  menuCacheClearedTitle: L("Cache effacé", "Cache cleared", "Cache limpo", "تم مسح الذاكرة المؤقتة", "Caché borrada"),
  menuCacheClearedBody: L(
    "Les contenus seront rechargés au fur et à mesure.",
    "Content will reload as you browse.",
    "O conteúdo será recarregado à medida que navegar.",
    "سيتم إعادة تحميل المحتوى تدريجيًا.",
    "El contenido se volverá a cargar al navegar."
  ),
  menuAppVersion: L("Version", "Version", "Versão", "الإصدار", "Versión"),
  launchGreetingMorning: L("Bonjour", "Good morning", "Bom dia", "صباح الخير", "Buenos días"),
  launchGreetingEvening: L("Bonsoir", "Good evening", "Boa noite", "مساء الخير", "Buenas noches"),
} as const satisfies Record<string, DictRow>;

export type DictKey = keyof typeof DICT;

import type en from "./en";

const de: Record<keyof typeof en, string> = {
  // Navigation
  NAV_HOME: "Start",
  NAV_DASHBOARD: "Dashboard",
  NAV_TODOS: "Aufgaben",
  NAV_FILES: "Dateien",
  NAV_SETTINGS: "Einstellungen",
  NAV_GROUP_PLATFORM: "Plattform",
  NAV_GROUP_GENERAL: "Allgemein",

  // App shell
  APP_BRAND_NAME: "Acme Inc.",
  APP_BRAND_TAGLINE: "Starter-Kit",
  APP_SEARCH_PLACEHOLDER: "Suchen…",

  // User menu
  USER_MENU_SIGN_IN: "Anmelden",
  USER_MENU_MY_ACCOUNT: "Mein Konto",
  USER_MENU_SIGN_OUT: "Abmelden",
  USER_MENU_SETTINGS: "Einstellungen",
  USER_MENU_UPGRADE: "Auf Pro upgraden",

  // Theme
  THEME_APPEARANCE: "Darstellung",
  THEME_LIGHT: "Hell",
  THEME_DARK: "Dunkel",
  THEME_SYSTEM: "System",
  THEME_TOGGLE_LABEL: "Design umschalten",

  // Error pages
  ERROR_404_TITLE: "Seite nicht gefunden",
  ERROR_404_DESC: "Die gesuchte Seite existiert nicht oder wurde möglicherweise verschoben.",
  ERROR_404_BACK: "Zurück zum Dashboard",
  ERROR_TITLE: "Etwas ist schiefgelaufen",
  ERROR_DESC: "Ein unerwarteter Fehler ist aufgetreten. Bitte versuche es erneut.",
  ERROR_RETRY: "Erneut versuchen",
  ERROR_HOME: "Zur Startseite",

  // Error codes (mapped from oRPC error codes via @template-cloudflare/errors)
  ERROR_CODE_UNAUTHORIZED: "Bitte melde dich an, um fortzufahren.",
  ERROR_CODE_FORBIDDEN: "Du hast keinen Zugriff darauf.",
  ERROR_CODE_NOT_FOUND: "Wir konnten das Gesuchte nicht finden.",
  ERROR_CODE_CONFLICT: "Das steht im Konflikt mit vorhandenen Daten.",
  ERROR_CODE_INPUT_VALIDATION: "Bitte überprüfe die markierten Felder.",
  ERROR_CODE_TOO_MANY_REQUESTS: "Zu viele Versuche. Bitte versuche es gleich erneut.",
  ERROR_CODE_INTERNAL_SERVER_ERROR: "Auf unserer Seite ist etwas schiefgelaufen.",
  ERROR_CODE_UNKNOWN: "Etwas ist schiefgelaufen. Bitte versuche es erneut.",

  // Home
  HOME_API_STATUS: "API-Status",
  HOME_STATUS_CHECKING: "Wird geprüft...",
  HOME_STATUS_CONNECTED: "Verbunden",
  HOME_STATUS_DISCONNECTED: "Getrennt",
  HOME_HERO_BADGE: "Full-Stack-Starter",
  HOME_HERO_TITLE: "Das System zum Ausliefern von Produkten",
  HOME_HERO_SUBTITLE:
    "Ein typisiertes, edge-fähiges Boilerplate — Auth, Datenbank, Datei-Speicher und eine polierte UI, sofort einsatzbereit.",
  HOME_CTA_GET_STARTED: "Loslegen",
  HOME_CTA_DASHBOARD: "Dashboard öffnen",
  HOME_CTA_SIGN_IN: "Anmelden",
  HOME_FEATURE_AUTH: "Authentifizierung",
  HOME_FEATURE_AUTH_DESC: "E-Mail- & Social-Login mit sicheren Sitzungen.",
  HOME_FEATURE_STORAGE: "Datei-Speicher",
  HOME_FEATURE_STORAGE_DESC: "Dateien auf R2 hochladen, durchsuchen und teilen.",
  HOME_FEATURE_EDGE: "Edge-fähig",
  HOME_FEATURE_EDGE_DESC: "Läuft auf Cloudflare Workers, überall schnell.",

  // Auth brand panel + subtitles
  AUTH_SIGN_IN_SUBTITLE: "Melde dich an, um fortzufahren.",
  AUTH_SIGN_UP_SUBTITLE: "Erstelle ein Konto, um loszulegen.",
  AUTH_BRAND_QUOTE:
    "Dieser Starter hat uns Wochen gespart. Auth, Speicher und ein sauberes Dashboard waren vor dem ersten Sprint fertig.",
  AUTH_BRAND_QUOTE_AUTHOR: "Ein zufriedener Gründer",

  // Todos
  TODO_TITLE: "Aufgabenliste",
  TODO_DESCRIPTION: "Verwalten Sie Ihre Aufgaben effizient",
  TODO_ADD_PLACEHOLDER: "Neue Aufgabe hinzufügen...",
  TODO_ADD_BUTTON: "Hinzufügen",
  TODO_EMPTY: "Noch keine Aufgaben. Fügen Sie oben eine hinzu!",
  TODO_DELETE_LABEL: "Aufgabe löschen",

  // Dashboard
  DASHBOARD_TITLE: "Dashboard",
  DASHBOARD_WELCOME: "Willkommen {{name}}",
  DASHBOARD_API: "API: {{message}}",
  DASHBOARD_SUBTITLE: "Das passiert gerade in deinem Workspace.",
  DASHBOARD_RANGE_7D: "7 Tage",
  DASHBOARD_RANGE_30D: "30 Tage",
  DASHBOARD_RANGE_90D: "90 Tage",
  DASHBOARD_KPI_REVENUE: "Umsatz",
  DASHBOARD_KPI_USERS: "Aktive Nutzer",
  DASHBOARD_KPI_FILES: "Gespeicherte Dateien",
  DASHBOARD_KPI_TASKS: "Erledigte Aufgaben",
  DASHBOARD_VS_PREV: "ggü. Vorperiode",
  DASHBOARD_REVENUE_TITLE: "Umsatz",
  DASHBOARD_REVENUE_DESC: "Bruttovolumen im gewählten Zeitraum",
  DASHBOARD_TRAFFIC_TITLE: "Traffic nach Quelle",
  DASHBOARD_TRAFFIC_DESC: "Sitzungen nach Akquisekanal gruppiert",
  DASHBOARD_STORAGE_TITLE: "Speicher",
  DASHBOARD_STORAGE_DESC: "Nutzung nach Dateityp",
  DASHBOARD_STORAGE_USED: "{{used}} von {{total}} belegt",
  DASHBOARD_ACTIVITY_TITLE: "Letzte Aktivität",
  DASHBOARD_ACTIVITY_DESC: "Neueste Ereignisse in deinem Workspace",
  DASHBOARD_CHART_THIS: "Dieser Zeitraum",
  DASHBOARD_CHART_PREV: "Vorher",

  // Settings
  SETTINGS_SUBTITLE: "Verwalte dein Konto, deine Einstellungen und deinen Workspace.",
  SETTINGS_TAB_PROFILE: "Profil",
  SETTINGS_TAB_APPEARANCE: "Darstellung",
  SETTINGS_TAB_NOTIFICATIONS: "Benachrichtigungen",
  SETTINGS_PROFILE_TITLE: "Profil",
  SETTINGS_PROFILE_DESC: "Wie du im Workspace erscheinst.",
  SETTINGS_NAME: "Name",
  SETTINGS_EMAIL: "E-Mail",
  SETTINGS_EMAIL_HINT:
    "Deine E-Mail wird zum Anmelden verwendet und kann hier nicht geändert werden.",
  SETTINGS_BIO: "Über mich",
  SETTINGS_BIO_PLACEHOLDER: "Eine kurze Zeile über dich",
  SETTINGS_SAVE: "Änderungen speichern",
  SETTINGS_SAVED: "Profil aktualisiert",
  SETTINGS_AVATAR_CHANGE: "Avatar ändern",
  SETTINGS_APPEARANCE_TITLE: "Darstellung",
  SETTINGS_APPEARANCE_DESC: "Passe an, wie die App auf diesem Gerät aussieht.",
  SETTINGS_THEME_LABEL: "Design",
  SETTINGS_LANGUAGE_LABEL: "Sprache",
  SETTINGS_NOTIF_TITLE: "Benachrichtigungen",
  SETTINGS_NOTIF_DESC: "Wähle, worüber du benachrichtigt werden möchtest.",
  SETTINGS_NOTIF_PRODUCT: "Produkt-Updates",
  SETTINGS_NOTIF_PRODUCT_DESC: "Neuigkeiten zu Funktionen und Verbesserungen.",
  SETTINGS_NOTIF_SECURITY: "Sicherheitshinweise",
  SETTINGS_NOTIF_SECURITY_DESC: "Wichtige Hinweise zu deinem Konto.",
  SETTINGS_NOTIF_MARKETING: "Marketing-E-Mails",
  SETTINGS_NOTIF_MARKETING_DESC: "Tipps, Angebote und gelegentliche Newsletter.",
  SETTINGS_DANGER_TITLE: "Gefahrenzone",
  SETTINGS_DANGER_DESC: "Unwiderrufliche Aktionen für dein Konto.",
  SETTINGS_DELETE_ACCOUNT: "Konto löschen",
  SETTINGS_DELETE_CONFIRM_TITLE: "Konto wirklich löschen?",
  SETTINGS_DELETE_CONFIRM_DESC:
    "Dadurch werden dein Konto und alle zugehörigen Daten dauerhaft entfernt. Dies kann nicht rückgängig gemacht werden.",
  SETTINGS_CANCEL: "Abbrechen",
  SETTINGS_DELETED: "Konto zur Löschung vorgemerkt",

  // Auth
  AUTH_SIGN_IN_TITLE: "Willkommen zurück",
  AUTH_SIGN_UP_TITLE: "Konto erstellen",
  AUTH_FIELD_NAME: "Name",
  AUTH_FIELD_EMAIL: "E-Mail",
  AUTH_FIELD_PASSWORD: "Passwort",
  AUTH_SUBMITTING: "Wird gesendet...",
  AUTH_SIGN_IN_SUBMIT: "Anmelden",
  AUTH_SIGN_UP_SUBMIT: "Registrieren",
  AUTH_SWITCH_TO_SIGN_UP: "Noch kein Konto? Registrieren",
  AUTH_SWITCH_TO_SIGN_IN: "Bereits ein Konto? Anmelden",
  AUTH_SIGN_IN_SUCCESS: "Anmeldung erfolgreich",
  AUTH_SIGN_UP_SUCCESS: "Registrierung erfolgreich",
  AUTH_VALIDATION_NAME_MIN: "Name muss mindestens 2 Zeichen lang sein",
  AUTH_VALIDATION_EMAIL_INVALID: "Ungültige E-Mail-Adresse",
  AUTH_VALIDATION_PASSWORD_MIN: "Passwort muss mindestens 8 Zeichen lang sein",

  // Language switcher
  LANGUAGE_SWITCHER_LABEL: "Sprache",
  LANGUAGE_ENGLISH: "Englisch",
  LANGUAGE_GERMAN: "Deutsch",

  // Cookie consent
  COOKIE_CONSENT_TITLE: "Cookie-Einstellungen",
  COOKIE_CONSENT_DESCRIPTION:
    "Wir verwenden notwendige Cookies, damit unsere App funktioniert. Mit Ihrer Zustimmung verwenden wir auch optionale Cookies, um Ihr Erlebnis zu verbessern.",
  COOKIE_CONSENT_LEGAL_NOTE: "Lesen Sie unsere",
  COOKIE_CONSENT_COOKIE_POLICY: "Cookie-Richtlinie",
  COOKIE_CONSENT_AND: "und",
  COOKIE_CONSENT_PRIVACY_POLICY: "Datenschutzerklärung",
  COOKIE_CONSENT_PREF_ESSENTIAL: "Notwendig",
  COOKIE_CONSENT_PREF_ESSENTIAL_DESC: "Erforderlich, damit die App funktioniert. Immer aktiv.",
  COOKIE_CONSENT_PREF_ANALYTICS: "Analyse",
  COOKIE_CONSENT_PREF_ANALYTICS_DESC:
    "Hilft uns, die Nutzung zu messen, um das Produkt zu verbessern.",
  COOKIE_CONSENT_PREF_MARKETING: "Marketing",
  COOKIE_CONSENT_PREF_MARKETING_DESC:
    "Wird verwendet, um relevantere Inhalte und Angebote bereitzustellen.",
  COOKIE_CONSENT_PREF_REPLAY: "Session-Replay",
  COOKIE_CONSENT_PREF_REPLAY_DESC: "Zeichnet anonymisierte Sitzungen auf, um Fehler zu beheben.",
  COOKIE_CONSENT_REJECT_ALL: "Alle ablehnen",
  COOKIE_CONSENT_ACCEPT_ALL: "Alle akzeptieren",
  COOKIE_CONSENT_SAVE_PREFERENCES: "Einstellungen speichern",
  COOKIE_CONSENT_MANAGE_PREFERENCES: "Einstellungen verwalten",

  // Files
  FILES_PAGE_TITLE: "Dateien",
  FILES_PAGE_SUBTITLE:
    "Dateien hochladen, durchsuchen, versionieren und wiederherstellen — mit files-sdk v2.",
  FILES_TAB_BROWSE: "Durchsuchen",
  FILES_TAB_SEARCH: "Suche",
  FILES_TAB_TRASH: "Papierkorb",
  FILES_DETAILS_TITLE: "Dateidetails",
  FILES_COMPOSER_PLACEHOLDER: "Dateien hier ablegen oder eine Notiz dazu schreiben…",
  FILES_COMPOSER_HINT: "Ziehen & ablegen, einfügen oder",
  FILES_COMPOSER_ADD: "Dateien hinzufügen",
  FILES_COMPOSER_UPLOAD: "Hochladen",
  FILES_COMPOSER_UPLOADING: "Wird hochgeladen…",
  FILES_COMPOSER_CLEAR: "Leeren",
  FILES_COMPOSER_LIMIT: "Bis zu {{count}} Dateien · max. {{size}} pro Datei",
  FILES_REMOVE: "Entfernen",
  FILES_RETRY: "Erneut versuchen",
  FILES_TAB_LIBRARY: "Bibliothek",
  FILES_STORAGE_LABEL: "Speicher",
  FILES_STORAGE_USAGE: "{{used}} von {{quota}} belegt",
  FILES_STORAGE_COUNT: "{{count}} Dateien",
  FILES_EMPTY_TITLE: "Noch keine Dateien",
  FILES_EMPTY_DESC: "Lade oben mit dem Composer deine erste Datei hoch.",
  FILES_OPEN: "Öffnen",
  FILES_MODE_LABEL: "Upload über",
  FILES_MODE_PROXY: "Gateway",
  FILES_MODE_SIGNED: "Signierte URL",
  FILES_MODE_PROXY_DESC:
    "Die Bytes laufen durch das Worker-Gateway, das dann nach R2 schreibt. Funktioniert überall ohne Bucket-CORS, nutzt aber Worker-Bandbreite.",
  FILES_MODE_SIGNED_DESC:
    "Das Gateway erzeugt eine signierte URL und der Browser lädt direkt nach R2 hoch — entlastet den Worker und behält den Content-Type. Erfordert R2-Bucket-CORS für diesen Origin.",

  // SEO
  SEO_DEFAULT_TITLE: "Acme Inc. — Full-Stack-Cloudflare-Starter",
  SEO_DEFAULT_DESC:
    "Eine produktionsreife TanStack-Start-Vorlage auf Cloudflare Workers: Auth, Storage, i18n und mehr.",
  SEO_HOME_TITLE: "Acme Inc. — Entwickeln am Edge",
  SEO_HOME_DESC:
    "Full-Stack-React-Apps auf Cloudflare ausliefern — mit Auth, R2-Storage und i18n von Haus aus.",
  SEO_LOGIN_TITLE: "Anmelden — Acme Inc.",
  SEO_LOGIN_DESC: "Melde dich bei deinem Acme-Inc.-Konto an.",
};

export default de;

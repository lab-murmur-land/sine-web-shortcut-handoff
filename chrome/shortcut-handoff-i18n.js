(function (root) {
  "use strict";

  const SUPPORTED_LOCALES = ["en", "tr"];
  const LOCALE_PREFS = ["auto", "en", "tr"];

  const MESSAGES = {
    en: {
      pageTitle: "Web Shortcut Handoff",
      settingsTitle: "Settings",
      openSettings: "Open settings",
      backToShortcuts: "Back to shortcuts",
      countActive: "{count} active",
      countActiveSelected: "{count} active · {selected} selected",
      siteToggleAria: "Enable or pause shortcut handoff on this site",
      siteToggleTooltip: "Enable or pause shortcut handoff on this site",
      siteToggleTooltipWithShortcut: "Enable or pause shortcut handoff on this site ({shortcut})",
      siteToggleUnsupported: "Not available for this page type",

      bannerGlobalPaused: "Global handoff is off — no sites are receiving shortcuts.",
      bannerUnsupported: "Per-site shortcut handoff is not supported on this page.",
      bannerSitePaused: "Paused on this site — your shortcut selections are saved.",
      bannerSitePausedWithShortcut: "Paused on this site ({shortcut}).",
      bannerResume: "Enable",

      searchPlaceholder: "Search…",
      searchPlaceholderListening: "Press a key… (Esc: cancel)",
      searchAriaLabel: "Search shortcuts",
      listenTitle: "Press a key to search shortcuts",
      listenStopTitle: "Stop listening (Esc)",
      selectAllLabel: "All",
      selectAllTitle: "Select or clear all visible shortcuts",
      btnActive: "Active",
      btnActiveTitle: "Save selected shortcuts as Active",
      btnPassive: "Passive",
      btnPassiveTitle: "Save selected shortcuts as Passive",
      btnJson: "JSON",
      btnJsonCopied: "✓ JSON",
      btnJsonTitle: "Copy selected shortcuts and their status as JSON",
      statusActive: "Active",
      statusPassive: "Passive",
      loadingShortcuts: "Loading shortcuts…",
      emptySearch: "No shortcuts matched your search.",
      emptyList: "No shortcuts found.",
      groupSelectTitle: "Select or clear visible items in this subgroup",
      mainGroupSelectTitle: "Select or clear visible items in this group",
      groupStats: "{active}/{total} active",

      settingGlobalLabel: "Enable on all sites",
      settingGlobalHint: "When turned off, all sites are paused while keeping per-site settings.",
      settingGlobalAria: "Enable or pause shortcut handoff across all sites",
      settingShortcutLabel: "Site toggle shortcut",
      settingShortcutHint: "Toggles shortcut handoff on the active site only.",
      shortcutAssign: "Assign key",
      shortcutAssignTitle: "Click to assign a shortcut",
      shortcutChangeTitle: "Click to change shortcut",
      shortcutPressKey: "Press key…",
      shortcutPressKeyTitle: "Press Esc to cancel",
      shortcutClearTitle: "Remove shortcut",
      shortcutInvalidError: "Use at least one modifier (Ctrl/Alt/Meta) or an F1–F24 key.",
      settingLanguageLabel: "Language",
      settingLanguageHint: "Automatically follows browser language or sets a fixed locale.",
      settingLanguageAria: "Interface language",
      langAuto: "Auto",
      langTr: "Türkçe",
      langEn: "English",

      savedSitesTitle: "Saved sites",
      savedSitesCount: "{count} sites",
      savedSitesCountSingle: "{count} site",
      savedSitesEmpty: "No per-site configurations saved yet.",
      savedSiteCurrent: "Current",
      savedSiteMeta: "{count} active",
      savedSiteMetaPaused: "{count} active · Paused",
      savedSiteToggleTitle: "Enable or pause handoff for {site}",
      savedSiteToggleAria: "Enable {site}",
      savedSiteDeleteTitle: "Remove {site} configuration",

      frameTitle: "Web Shortcut Handoff",
      siteLoading: "Loading page",
      siteLocalFiles: "Local files (file://)",
      keyDefinedFallback: "Shortcut defined",
      tooltipGlobalPaused: "Global shortcut handoff is off",
      tooltipUnsupported: "{site} — Page type not supported",
      tooltipSitePaused: "{site} — Paused on this site{shortcutSuffix}",
      tooltipSiteActive: "{site} — {count} shortcuts active{shortcutSuffix}",
      tooltipSiteNoActive: "{site} — No active shortcuts{shortcutSuffix}",
      toastUnsupported: "{site} — Page not supported",
      toastSiteOn: "{site}: Enabled{globalSuffix}",
      toastSitePaused: "{site}: Paused{globalSuffix}",
      toastGlobalOffSuffix: " (Global off)",

      builtinPrevTab: "Switch to previous tab",
      builtinNextTab: "Switch to next tab",
      builtinMoveTabBackward: "Move tab backward",
      builtinMoveTabForward: "Move tab forward",
    },
    tr: {
      pageTitle: "Kısayol paylaşımı",
      settingsTitle: "Ayarlar",
      openSettings: "Ayarları aç",
      backToShortcuts: "Kısayol listesine dön",
      countActive: "{count} aktif",
      countActiveSelected: "{count} aktif · {selected} seçili",
      siteToggleAria: "Bu sitede kısayol paylaşımını aç veya kapat",
      siteToggleTooltip: "Bu sitede kısayol paylaşımını aç veya kapat",
      siteToggleTooltipWithShortcut: "Bu sitede kısayol paylaşımını aç veya kapat ({shortcut})",
      siteToggleUnsupported: "Bu sayfa türü için kullanılamaz",

      bannerGlobalPaused: "Genel paylaşım kapalı — hiçbir sitede uygulanmıyor.",
      bannerUnsupported: "Bu sayfa türü için kısayol paylaşımı desteklenmiyor.",
      bannerSitePaused: "Bu site duraklatıldı — kısayol seçimleri korunuyor.",
      bannerSitePausedWithShortcut: "Bu site duraklatıldı ({shortcut}).",
      bannerResume: "Aç",

      searchPlaceholder: "Ara…",
      searchPlaceholderListening: "Tuşa basın… (Esc: iptal)",
      searchAriaLabel: "Kısayollarda ara",
      listenTitle: "Tuşa basarak kısayol ara",
      listenStopTitle: "Dinlemeyi durdur (Esc)",
      selectAllLabel: "Tümü",
      selectAllTitle: "Görünen kısayolların tümünü seç veya kaldır",
      btnActive: "Aktif",
      btnActiveTitle: "Seçili kısayolları Aktif olarak kaydet",
      btnPassive: "Pasif",
      btnPassiveTitle: "Seçili kısayolları Pasif olarak kaydet",
      btnJson: "JSON",
      btnJsonCopied: "✓ JSON",
      btnJsonTitle: "Seçili kısayolları durumlarıyla birlikte JSON olarak kopyala",
      statusActive: "Aktif",
      statusPassive: "Pasif",
      loadingShortcuts: "Kısayollar yükleniyor…",
      emptySearch: "Aramanızla eşleşen kısayol bulunamadı.",
      emptyList: "Kısayol bulunamadı.",
      groupSelectTitle: "Bu alt gruptaki görünenleri seç / kaldır",
      mainGroupSelectTitle: "Bu ana gruptaki görünenlerin tümünü seç / kaldır",
      groupStats: "{active}/{total} aktif",

      settingGlobalLabel: "Tüm sitelerde açık",
      settingGlobalHint: "Kapatıldığında tüm siteler duraklatılır, site ayarları korunur.",
      settingGlobalAria: "Tüm sitelerde kısayol paylaşımını aç veya kapat",
      settingShortcutLabel: "Site aç/kapat kısayolu",
      settingShortcutHint: "Yalnızca aktif siteyi tek tuşla açıp kapatır.",
      shortcutAssign: "Kısayol ata",
      shortcutAssignTitle: "Kısayol atamak için tıklayın",
      shortcutChangeTitle: "Kısayolu değiştirmek için tıklayın",
      shortcutPressKey: "Tuşa basın…",
      shortcutPressKeyTitle: "İptal için Esc tuşuna basın",
      shortcutClearTitle: "Kısayolu kaldır",
      shortcutInvalidError: "En az bir değiştirici (Ctrl/Alt/Meta) veya F1–F24 tuşu kullanın.",
      settingLanguageLabel: "Dil",
      settingLanguageHint: "Otomatik tarayıcı dilini izler veya sabit dil seçer.",
      settingLanguageAria: "Arayüz dili",
      langAuto: "Otomatik",
      langTr: "Türkçe",
      langEn: "English",

      savedSitesTitle: "Kayıtlı siteler",
      savedSitesCount: "{count} site",
      savedSitesCountSingle: "{count} site",
      savedSitesEmpty: "Henüz site bazlı kayıt oluşturulmadı.",
      savedSiteCurrent: "Şu anki",
      savedSiteMeta: "{count} aktif",
      savedSiteMetaPaused: "{count} aktif · Duraklatıldı",
      savedSiteToggleTitle: "{site} için paylaşımı aç veya kapat",
      savedSiteToggleAria: "{site} açık",
      savedSiteDeleteTitle: "{site} kaydını sil",

      frameTitle: "Kısayol paylaşımı",
      siteLoading: "Sayfa yükleniyor",
      siteLocalFiles: "Yerel dosyalar (file://)",
      keyDefinedFallback: "Kısayolu tanımlı",
      tooltipGlobalPaused: "Tüm sitelerde genel paylaşım kapalı",
      tooltipUnsupported: "{site} — Bu sayfa türü desteklenmiyor",
      tooltipSitePaused: "{site} — Bu sitede duraklatıldı{shortcutSuffix}",
      tooltipSiteActive: "{site} — {count} kısayol aktif{shortcutSuffix}",
      tooltipSiteNoActive: "{site} — aktif kısayol yok{shortcutSuffix}",
      toastUnsupported: "{site} — Bu sayfa desteklenmiyor",
      toastSiteOn: "{site}: Açık{globalSuffix}",
      toastSitePaused: "{site}: Duraklatıldı{globalSuffix}",
      toastGlobalOffSuffix: " (Genel kapalı)",

      builtinPrevTab: "Önceki sekmeye geç",
      builtinNextTab: "Sonraki sekmeye geç",
      builtinMoveTabBackward: "Sekmeyi sola taşı",
      builtinMoveTabForward: "Sekmeyi sağa taşı",
    },
  };

  const MAIN_GROUP_LABELS = {
    en: {
      zen: "Zen Browser",
      browser: "Browser (Firefox)",
      devtools: "Developer Tools",
      extensions: "Extensions",
      other: "Other",
    },
    tr: {
      zen: "Zen Browser",
      browser: "Tarayıcı (Firefox)",
      devtools: "Geliştirici Araçları",
      extensions: "Eklentiler",
      other: "Diğer",
    },
  };

  const SUBGROUP_LABELS = {
    en: {
      compact_mode: "Compact Mode",
      workspaces: "Workspaces",
      split_view: "Split View",
      tabs_windows: "Tabs & Windows",
      navigation: "Navigation & Address Bar",
      page_view: "Page & View",
      search_edit: "Find & Editing",
      bookmarks_history: "Bookmarks & History",
      tools_downloads: "Tools & Downloads",
      other: "Other",
    },
    tr: {
      compact_mode: "Compact Mode",
      workspaces: "Workspaces",
      split_view: "Split View",
      tabs_windows: "Sekme ve Pencere",
      navigation: "Gezinme ve Adres Çubuğu",
      page_view: "Sayfa ve Görünüm",
      search_edit: "Arama ve Düzenleme",
      bookmarks_history: "Yer İmleri ve Geçmiş",
      tools_downloads: "Araçlar ve İndirmeler",
      other: "Diğer",
    },
  };

  function normalizeLocalePref(value) {
    if (typeof value !== "string") return "auto";
    const lower = value.trim().toLowerCase();
    return LOCALE_PREFS.includes(lower) ? lower : "auto";
  }

  function detectSystemLocale() {
    let raw = "";
    try {
      if (typeof Services !== "undefined" && Services?.locale?.appLocaleAsBCP47) {
        raw = Services.locale.appLocaleAsBCP47;
      }
    } catch (_) {}
    if (!raw) {
      try {
        if (typeof navigator !== "undefined" && navigator?.language) {
          raw = navigator.language;
        }
      } catch (_) {}
    }
    if (!raw) {
      try {
        raw = Intl.DateTimeFormat().resolvedOptions().locale || "";
      } catch (_) {}
    }
    const lower = String(raw || "").trim().toLowerCase();
    return lower === "tr" || lower.startsWith("tr-") || lower.startsWith("tr_") ? "tr" : "en";
  }

  function resolveLocale(pref, fallbackLocale) {
    const normalized = normalizeLocalePref(pref);
    if (normalized === "en" || normalized === "tr") {
      return normalized;
    }
    if (fallbackLocale === "en" || fallbackLocale === "tr") {
      return fallbackLocale;
    }
    return detectSystemLocale();
  }

  function t(locale, key, params) {
    const lang = locale === "tr" ? "tr" : "en";
    const dict = MESSAGES[lang] || MESSAGES.en;
    const template = Object.prototype.hasOwnProperty.call(dict, key)
      ? dict[key]
      : MESSAGES.en[key] ?? key;
    if (!params || typeof params !== "object") {
      return template;
    }
    return String(template).replace(/\{(\w+)\}/g, (_match, token) =>
      Object.prototype.hasOwnProperty.call(params, token) ? String(params[token]) : ""
    );
  }

  function getMainGroupLabel(locale, mainGroupId) {
    const lang = locale === "tr" ? "tr" : "en";
    const dict = MAIN_GROUP_LABELS[lang] || MAIN_GROUP_LABELS.en;
    return dict[mainGroupId] || MAIN_GROUP_LABELS.en[mainGroupId] || dict.other;
  }

  function getSubGroupLabel(locale, groupId, customLabel) {
    if (groupId === "custom" && customLabel) {
      return String(customLabel);
    }
    const lang = locale === "tr" ? "tr" : "en";
    const dict = SUBGROUP_LABELS[lang] || SUBGROUP_LABELS.en;
    return dict[groupId] || SUBGROUP_LABELS.en[groupId] || customLabel || dict.other;
  }

  const api = {
    SUPPORTED_LOCALES,
    LOCALE_PREFS,
    MESSAGES,
    MAIN_GROUP_LABELS,
    SUBGROUP_LABELS,
    normalizeLocalePref,
    detectSystemLocale,
    resolveLocale,
    t,
    getMainGroupLabel,
    getSubGroupLabel,
  };

  if (root && typeof root === "object") {
    root.WebShortcutHandoffI18n = api;
  }
  if (typeof module !== "undefined" && module && module.exports) {
    module.exports = api;
  }
})(typeof this === "object" && this !== null ? this : typeof globalThis !== "undefined" ? globalThis : {});

(() => {
  const BASE_URL = "chrome://sine/content/web-shortcut-handoff/chrome/";
  const UI_URL = BASE_URL + "shortcut-handoff.html";
  const CSS_URL = BASE_URL + "shortcut-handoff.css";
  const SHARED_URL = BASE_URL + "shortcut-handoff-shared.js";
  const I18N_URL = BASE_URL + "shortcut-handoff-i18n.js";

  const MARK = "data-codex-original-reserved";
  const BUTTON_ID = "zen-reserved-key-toggle";
  const PANEL_ID = BUTTON_ID + "-menu";
  const FRAME_ID = "web-shortcut-handoff-frame";
  const TOAST_ID = "web-shortcut-handoff-toast";
  const XHTML_NS = "http://www.w3.org/1999/xhtml";

  const doc = window.document;
  const nav = doc.getElementById("nav-bar");
  if (!nav) return;

  try {
    window.__webShortcutHandoffCleanup?.();
  } catch (_) {}

  // Clean up controls from previous versions before installing the button and panel.
  for (const id of [
    "zen-userchrome-load-probe",
    "zen-web-shortcuts-toggle",
    "zen-web-shortcuts-direct-toggle",
    BUTTON_ID,
    PANEL_ID,
    TOAST_ID,
  ]) {
    doc.getElementById(id)?.remove();
  }

  function loadSupportModules() {
    const scope = {};
    try {
      Services.scriptloader.loadSubScript(SHARED_URL, scope, "UTF-8");
      Services.scriptloader.loadSubScript(I18N_URL, scope, "UTF-8");
    } catch (error) {
      console.error("[Web Shortcut Handoff] Failed to load support modules:", error);
      return null;
    }
    const Shared = scope.WebShortcutHandoffShared || globalThis.WebShortcutHandoffShared;
    const I18n = scope.WebShortcutHandoffI18n || globalThis.WebShortcutHandoffI18n;
    if (!Shared || !I18n) {
      console.error("[Web Shortcut Handoff] Support modules did not initialize.");
      return null;
    }
    return { Shared, I18n };
  }

  const modules = loadSupportModules();
  if (!modules) return;
  const { Shared, I18n } = modules;

  function ensureChromeStylesheet() {
    if (!window.windowUtils) return;
    try {
      const uri = Services.io.newURI(CSS_URL);
      try {
        window.windowUtils.removeSheet(uri, window.windowUtils.USER_SHEET);
      } catch (_) {}
      window.windowUtils.loadSheet(uri, window.windowUtils.USER_SHEET);
    } catch (error) {
      console.warn("[Web Shortcut Handoff] Failed to load chrome stylesheet:", error);
    }
  }

  function windows() {
    const out = [];
    const e = Services.wm.getEnumerator("navigator:browser");
    while (e.hasMoreElements()) out.push(e.getNext());
    return out.length ? out : [window];
  }

  let isUpdatingPrefs = false;

  function withPrefWrite(fn) {
    isUpdatingPrefs = true;
    try {
      fn();
    } finally {
      isUpdatingPrefs = false;
    }
  }

  function isGlobalEnabled() {
    return Services.prefs.getBoolPref(Shared.MASTER_PREF, true);
  }

  function setGlobalEnabled(value) {
    withPrefWrite(() => {
      Services.prefs.setBoolPref(Shared.MASTER_PREF, Boolean(value));
    });
  }

  function readLocalePref() {
    try {
      return I18n.normalizeLocalePref(Services.prefs.getStringPref(Shared.LOCALE_PREF, "auto"));
    } catch (_) {
      return "auto";
    }
  }

  function saveLocalePref(pref) {
    const normalized = I18n.normalizeLocalePref(pref);
    withPrefWrite(() => {
      Services.prefs.setStringPref(Shared.LOCALE_PREF, normalized);
    });
    return normalized;
  }

  function getResolvedLocale() {
    return I18n.resolveLocale(readLocalePref());
  }

  function readToggleShortcut() {
    try {
      const raw = Services.prefs.getStringPref(Shared.TOGGLE_SHORTCUT_PREF, "").trim();
      return raw && Shared.isValidToggleShortcut(raw) ? raw : "";
    } catch (_) {
      return "";
    }
  }

  function saveToggleShortcut(combo) {
    const next = typeof combo === "string" ? combo.trim() : "";
    if (next && !Shared.isValidToggleShortcut(next)) return false;
    withPrefWrite(() => {
      Services.prefs.setStringPref(Shared.TOGGLE_SHORTCUT_PREF, next);
    });
    return true;
  }

  function readSitesMap() {
    try {
      const value = Services.prefs.getStringPref(Shared.SITES_PREF, "{}");
      return Shared.normalizeSitesMap(JSON.parse(value));
    } catch (_) {
      return {};
    }
  }

  function saveSitesMap(sitesMap) {
    const cleaned = Shared.normalizeSitesMap(sitesMap, { pruneEmpty: true });
    withPrefWrite(() => {
      Services.prefs.setStringPref(Shared.SITES_PREF, JSON.stringify(cleaned));
    });
  }

  function getSiteInfo(win, locale) {
    const lang = locale || getResolvedLocale();
    let uri = null;
    try {
      uri = win?.gBrowser?.selectedBrowser?.currentURI || null;
    } catch (_) {
      uri = null;
    }
    if (!uri) {
      return { key: null, label: I18n.t(lang, "siteLoading"), supported: false };
    }

    let scheme = "";
    try {
      scheme = String(uri.scheme || "").toLowerCase();
    } catch (_) {
      scheme = "";
    }

    if (scheme === "http" || scheme === "https") {
      let key = "";
      let label = "";
      try {
        key = String(uri.hostPort || uri.host || "").toLowerCase();
      } catch (_) {
        key = "";
      }
      try {
        label = String(uri.displayHostPort || uri.hostPort || uri.host || key || "").toLowerCase();
      } catch (_) {
        label = key;
      }
      return {
        key: key || null,
        label: label || `${scheme}://`,
        supported: Boolean(key),
      };
    }

    if (scheme === "file") {
      return {
        key: "file://",
        label: I18n.t(lang, "siteLocalFiles"),
        supported: true,
      };
    }

    if (scheme === "moz-extension") {
      let host = "";
      try {
        host = String(uri.host || "").toLowerCase();
      } catch (_) {
        host = "";
      }
      const extKey = host ? `moz-extension://${host}` : null;
      return {
        key: extKey,
        label: extKey || "moz-extension://",
        supported: Boolean(host),
      };
    }

    let spec = "";
    try {
      spec = String(uri.spec || "");
    } catch (_) {
      spec = "";
    }
    const label =
      scheme === "about"
        ? (spec || "about:").split(/[?#]/)[0]
        : `${scheme || "unknown"}://`;
    return {
      key: null,
      label,
      supported: false,
    };
  }

  const seenKeysets = new WeakSet();
  const originalHandleCtrlPageUpDown = new WeakMap();
  const activeBuiltinsByWindow = new WeakMap();

  function keysetsIn(win) {
    return [...win.document.querySelectorAll("keyset")];
  }

  function keysInKeyset(set) {
    if (!set) return [];
    return [...set.querySelectorAll("key[id]")].filter(
      (key) => key.hasAttribute("key") || key.hasAttribute("keycode")
    );
  }

  function patchableKeysInKeyset(set) {
    if (!set) return [];
    return [...set.querySelectorAll("key")].filter(
      (key) => key.hasAttribute("key") || key.hasAttribute("keycode")
    );
  }

  function keysIn(win) {
    const out = [];
    for (const set of keysetsIn(win)) {
      out.push(...keysInKeyset(set));
    }
    return out;
  }

  function refreshKeysetElement(set) {
    if (!set?.parentNode) return;
    const parent = set.parentNode;
    const next = set.nextSibling;
    set.remove();
    parent.insertBefore(set, next);
  }

  function applyToWindow(win, selection) {
    const activeBuiltins = new Set();
    for (const entry of Shared.BUILTIN_SHORTCUTS) {
      if (selection.has(entry.id)) {
        activeBuiltins.add(entry.id);
      }
    }
    activeBuiltinsByWindow.set(win, activeBuiltins);

    const changedKeysets = new Set();
    for (const set of keysetsIn(win)) {
      seenKeysets.add(set);
      for (const key of patchableKeysInKeyset(set)) {
        const builtinMatch = Shared.matchBuiltinShortcutKeyElement(key);
        const selected =
          (key.id && selection.has(key.id)) ||
          Boolean(builtinMatch && activeBuiltins.has(builtinMatch.id));
        if (selected) {
          if (!key.hasAttribute(MARK)) {
            key.setAttribute(
              MARK,
              key.hasAttribute("reserved") ? key.getAttribute("reserved") : "__absent__"
            );
          }
          if (key.getAttribute("reserved") !== "false") {
            key.setAttribute("reserved", "false");
            changedKeysets.add(set);
          }
        } else if (key.hasAttribute(MARK)) {
          const original = key.getAttribute(MARK);
          if (original === "__absent__") key.removeAttribute("reserved");
          else key.setAttribute("reserved", original);
          key.removeAttribute(MARK);
          changedKeysets.add(set);
        }
      }
    }
    for (const set of changedKeysets) {
      refreshKeysetElement(set);
    }

    const tabbox = win.gBrowser?.tabbox;
    if (tabbox) {
      const disablePageUpDown =
        activeBuiltins.has("wsh_builtin_prevTab") ||
        activeBuiltins.has("wsh_builtin_nextTab");
      if (disablePageUpDown) {
        if (!originalHandleCtrlPageUpDown.has(tabbox)) {
          originalHandleCtrlPageUpDown.set(tabbox, tabbox.handleCtrlPageUpDown);
        }
        if (tabbox.handleCtrlPageUpDown !== false) {
          tabbox.handleCtrlPageUpDown = false;
        }
      } else if (originalHandleCtrlPageUpDown.has(tabbox)) {
        tabbox.handleCtrlPageUpDown = originalHandleCtrlPageUpDown.get(tabbox);
        originalHandleCtrlPageUpDown.delete(tabbox);
      }
    }
  }

  function keyDescription(key, win, locale) {
    const parts = [];
    const modifiers = (key.getAttribute("modifiers") || "").split(/[\s,]+/).filter(Boolean);
    const names = {
      accel: "Ctrl",
      control: "Ctrl",
      ctrl: "Ctrl",
      alt: "Alt",
      shift: "Shift",
      meta: "Meta",
      os: "Meta",
    };
    for (const modifier of modifiers) {
      const name = names[modifier.toLowerCase()];
      if (name && !parts.includes(name)) parts.push(name);
    }

    let stroke = key.getAttribute("key") || "";
    if (stroke) {
      const referenced = win.document.getElementById(stroke);
      if (referenced) {
        stroke =
          referenced.getAttribute("key") ||
          referenced.getAttribute("keycode") ||
          referenced.getAttribute("label") ||
          stroke;
      }
    } else {
      stroke = key.getAttribute("keycode") || "";
    }
    stroke = stroke.replace(/^VK_/, "").replaceAll("_", " ");
    if (stroke) parts.push(stroke.length === 1 ? stroke.toUpperCase() : stroke);
    return parts.length ? parts.join("+") : I18n.t(locale, "keyDefinedFallback");
  }

  function buildMenuLookup(win) {
    const map = new Map();
    const menubar = win.document.getElementById("main-menubar");
    if (!menubar) return map;
    for (const item of menubar.querySelectorAll("menuitem[key]")) {
      const keyId = item.getAttribute("key");
      if (!keyId || map.has(keyId)) continue;
      const menu = item.closest("menu");
      if (menu?.id === "historyUndoMenu" || menu?.id === "historyUndoWindowMenu") {
        continue;
      }
      const menuLabelText = (menu?.getAttribute("label") || menu?.label || "").trim();
      const itemLabelText = (item.getAttribute("label") || item.label || "").trim();
      map.set(keyId, {
        menuLabel: menuLabelText,
        itemLabel: itemLabelText,
      });
    }
    return map;
  }

  function keyActionDescription(key) {
    return (
      key.getAttribute("data-l10n-id") ||
      key.getAttribute("label") ||
      key.getAttribute("command") ||
      key.id
    );
  }

  function collectShortcuts(selection, locale) {
    const activeSelection = selection instanceof Set ? selection : new Set();
    const lang = locale || getResolvedLocale();
    const byId = new Map();
    const menuLookup = new Map();

    for (const win of windows()) {
      for (const [keyId, info] of buildMenuLookup(win)) {
        if (!menuLookup.has(keyId)) menuLookup.set(keyId, info);
      }
      for (const key of keysIn(win)) {
        if (!byId.has(key.id)) byId.set(key.id, { key, win });
      }
    }

    const entries = [...byId.values()].map(({ key, win }) => {
      const keysetId = key.closest("keyset")?.id || "";
      const menuInfo = menuLookup.get(key.id);
      const description = menuInfo?.itemLabel || keyActionDescription(key);
      const shortcut = keyDescription(key, win, lang);
      const classified = Shared.classifyShortcut(key.id, keysetId, menuInfo?.menuLabel);
      const mainGroup = I18n.getMainGroupLabel(lang, classified.mainGroupId);
      const group = classified.groupId
        ? I18n.getSubGroupLabel(lang, classified.groupId, classified.customGroupLabel)
        : "";
      return {
        id: key.id,
        shortcut,
        description,
        label: `${shortcut} — ${description} (${key.id})`,
        mainGroupId: classified.mainGroupId,
        groupId: classified.groupId,
        customGroupLabel: classified.customGroupLabel,
        mainGroup,
        group,
        keyset: keysetId,
        active: activeSelection.has(key.id),
        checked: activeSelection.has(key.id),
      };
    });

    for (const builtin of Shared.BUILTIN_SHORTCUTS) {
      if (byId.has(builtin.id)) continue;
      const description = I18n.t(lang, builtin.descriptionKey);
      const classified = Shared.classifyShortcut(builtin.id, "builtin", "");
      const mainGroup = I18n.getMainGroupLabel(lang, classified.mainGroupId);
      const group = classified.groupId
        ? I18n.getSubGroupLabel(lang, classified.groupId, classified.customGroupLabel)
        : "";
      entries.push({
        id: builtin.id,
        shortcut: builtin.shortcut,
        description,
        label: `${builtin.shortcut} — ${description} (${builtin.id})`,
        mainGroupId: classified.mainGroupId,
        groupId: classified.groupId,
        customGroupLabel: classified.customGroupLabel,
        mainGroup,
        group,
        keyset: "builtin",
        active: activeSelection.has(builtin.id),
        checked: activeSelection.has(builtin.id),
      });
    }

    return entries.sort((a, b) => {
      const mainDiff =
        Shared.mainGroupSortIndex(a.mainGroupId) - Shared.mainGroupSortIndex(b.mainGroupId);
      if (mainDiff !== 0) return mainDiff;
      const subDiff = Shared.subGroupSortIndex(a.groupId) - Shared.subGroupSortIndex(b.groupId);
      if (subDiff !== 0) return subDiff;
      if (a.group !== b.group) return a.group.localeCompare(b.group);
      return a.label.localeCompare(b.label);
    });
  }

  function buildButtonTooltip(
    siteInfo,
    globalEnabled,
    siteConfig,
    activeSelection,
    toggleShortcut,
    locale
  ) {
    const lang = locale || getResolvedLocale();
    if (!globalEnabled) {
      return I18n.t(lang, "tooltipGlobalPaused");
    }
    if (!siteInfo.supported) {
      return I18n.t(lang, "tooltipUnsupported", { site: siteInfo.label });
    }
    const shortcutSuffix = toggleShortcut ? ` (${toggleShortcut})` : "";
    if (!siteConfig.enabled) {
      return I18n.t(lang, "tooltipSitePaused", {
        site: siteInfo.label,
        shortcutSuffix,
      });
    }
    if (activeSelection.size > 0) {
      return I18n.t(lang, "tooltipSiteActive", {
        site: siteInfo.label,
        count: activeSelection.size,
        shortcutSuffix,
      });
    }
    return I18n.t(lang, "tooltipSiteNoActive", {
      site: siteInfo.label,
      shortcutSuffix,
    });
  }

  function syncWindow(win, preloaded) {
    if (!win) return;
    const sitesMap = preloaded?.sitesMap ?? readSitesMap();
    const globalEnabled = preloaded?.globalEnabled ?? isGlobalEnabled();
    const toggleShortcut = preloaded?.toggleShortcut ?? readToggleShortcut();
    const locale = preloaded?.locale ?? getResolvedLocale();
    const siteInfo = getSiteInfo(win, locale);
    const siteConfig = siteInfo.supported
      ? Shared.getSiteConfig(sitesMap, siteInfo.key)
      : { enabled: false, shortcuts: new Set() };

    const siteActive = globalEnabled && siteInfo.supported && siteConfig.enabled;
    const activeSelection = siteActive ? siteConfig.shortcuts : new Set();

    applyToWindow(win, activeSelection);

    const winDoc = win.document;
    const winButton = winDoc?.getElementById(BUTTON_ID);
    if (winButton) {
      winButton.setAttribute("data-enabled", siteActive ? "true" : "false");
      winButton.setAttribute("data-global-paused", globalEnabled ? "false" : "true");
      winButton.setAttribute(
        "tooltiptext",
        buildButtonTooltip(
          siteInfo,
          globalEnabled,
          siteConfig,
          activeSelection,
          toggleShortcut,
          locale
        )
      );
    }

    const winFrame = winDoc?.getElementById(FRAME_ID);
    if (winFrame) {
      winFrame.setAttribute("title", I18n.t(locale, "frameTitle"));
    }
  }

  function syncAllWindows() {
    const preloaded = {
      sitesMap: readSitesMap(),
      globalEnabled: isGlobalEnabled(),
      toggleShortcut: readToggleShortcut(),
      locale: getResolvedLocale(),
    };
    for (const win of windows()) {
      syncWindow(win, preloaded);
    }
  }

  ensureChromeStylesheet();

  const initialLocale = getResolvedLocale();

  const button = doc.createXULElement("toolbarbutton");
  button.id = BUTTON_ID;
  button.setAttribute("label", "⌨");
  button.setAttribute("tooltiptext", I18n.t(initialLocale, "frameTitle"));
  button.setAttribute("data-enabled", "false");

  const panel = doc.createXULElement("panel");
  panel.id = PANEL_ID;
  panel.setAttribute("type", "arrow");
  panel.setAttribute("role", "group");
  panel.setAttribute("flip", "both");
  panel.setAttribute("consumeoutsideclicks", "true");

  const frame = doc.createElementNS(XHTML_NS, "iframe");
  frame.id = FRAME_ID;
  frame.setAttribute("title", I18n.t(initialLocale, "frameTitle"));
  panel.appendChild(frame);

  const attachedDocs = new WeakSet();
  let isListening = false;
  let toastHideTimer = 0;

  function showToast(text, state = "on") {
    let toast = doc.getElementById(TOAST_ID);
    if (!toast) {
      toast = doc.createElementNS(XHTML_NS, "div");
      toast.id = TOAST_ID;
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      const dot = doc.createElementNS(XHTML_NS, "span");
      dot.className = "wsh-toast-dot";
      const textSpan = doc.createElementNS(XHTML_NS, "span");
      textSpan.className = "wsh-toast-text";
      toast.append(dot, textSpan);
      const toastHost = doc.getElementById("mainPopupSet")?.parentNode || doc.documentElement;
      toastHost.appendChild(toast);
    }

    const textEl = toast.querySelector(".wsh-toast-text");
    if (textEl) {
      textEl.textContent = text;
    }
    toast.setAttribute("data-state", state);
    toast.removeAttribute("hidden");
    toast.setAttribute("data-visible", "true");

    window.clearTimeout(toastHideTimer);
    toastHideTimer = window.setTimeout(() => {
      toast.setAttribute("data-visible", "false");
    }, 1800);
  }

  function toggleCurrentSiteEnabled({ showToast: shouldShowToast = false } = {}) {
    const locale = getResolvedLocale();
    const siteInfo = getSiteInfo(window, locale);
    const globalEnabled = isGlobalEnabled();

    if (!siteInfo.supported || !siteInfo.key) {
      if (shouldShowToast) {
        showToast(I18n.t(locale, "toastUnsupported", { site: siteInfo.label }), "warn");
      }
      return null;
    }

    const sitesMap = readSitesMap();
    const siteConfig = Shared.getSiteConfig(sitesMap, siteInfo.key);
    const nextEnabled = !siteConfig.enabled;
    sitesMap[siteInfo.key] = {
      enabled: nextEnabled,
      shortcuts: [...siteConfig.shortcuts],
    };
    saveSitesMap(sitesMap);
    syncAllWindows();
    if (panel.state === "open" || panel.state === "showing") {
      postState();
    }
    if (shouldShowToast) {
      const globalSuffix = globalEnabled ? "" : I18n.t(locale, "toastGlobalOffSuffix");
      const toastKey = nextEnabled ? "toastSiteOn" : "toastSitePaused";
      const toastState = !globalEnabled ? "warn" : nextEnabled ? "on" : "off";
      showToast(
        I18n.t(locale, toastKey, { site: siteInfo.label, globalSuffix }),
        toastState
      );
    }
    return nextEnabled;
  }

  function handlePopupMessage(msg) {
    const { type } = msg;
    if (type === "ready") {
      postState();
    } else if (type === "set-global-enabled" || type === "set-master") {
      setGlobalEnabled(Boolean(msg.enabled));
      syncAllWindows();
      postState();
    } else if (type === "toggle-site-via-shortcut") {
      toggleCurrentSiteEnabled({ showToast: true });
    } else if (type === "set-locale") {
      saveLocalePref(msg.locale);
      syncAllWindows();
      postState();
    } else if (type === "set-site-enabled") {
      const currentSiteInfo = getSiteInfo(window);
      const targetSiteKey =
        typeof msg.siteKey === "string" && msg.siteKey
          ? msg.siteKey
          : currentSiteInfo.supported
            ? currentSiteInfo.key
            : null;
      if (!targetSiteKey) return;
      const sitesMap = readSitesMap();
      const currentConfig = Shared.getSiteConfig(sitesMap, targetSiteKey);
      sitesMap[targetSiteKey] = {
        enabled: Boolean(msg.enabled),
        shortcuts: [...currentConfig.shortcuts],
      };
      saveSitesMap(sitesMap);
      syncAllWindows();
      postState();
    } else if (type === "toggle-shortcut") {
      const id = msg.id;
      if (typeof id !== "string" || !id) return;
      const siteInfo = getSiteInfo(window);
      if (!siteInfo.supported || !siteInfo.key) return;
      const nextActive = typeof msg.active === "boolean" ? msg.active : Boolean(msg.checked);
      const sitesMap = readSitesMap();
      const siteConfig = Shared.getSiteConfig(sitesMap, siteInfo.key);
      if (nextActive) siteConfig.shortcuts.add(id);
      else siteConfig.shortcuts.delete(id);
      sitesMap[siteInfo.key] = {
        enabled: siteConfig.enabled,
        shortcuts: [...siteConfig.shortcuts],
      };
      saveSitesMap(sitesMap);
      syncAllWindows();
      postState();
    } else if (type === "set-shortcuts-bulk") {
      if (!Array.isArray(msg.ids)) return;
      const siteInfo = getSiteInfo(window);
      if (!siteInfo.supported || !siteInfo.key) return;
      const nextActive = typeof msg.active === "boolean" ? msg.active : Boolean(msg.checked);
      const sitesMap = readSitesMap();
      const siteConfig = Shared.getSiteConfig(sitesMap, siteInfo.key);
      for (const id of msg.ids) {
        if (typeof id === "string" && id) {
          if (nextActive) siteConfig.shortcuts.add(id);
          else siteConfig.shortcuts.delete(id);
        }
      }
      sitesMap[siteInfo.key] = {
        enabled: siteConfig.enabled,
        shortcuts: [...siteConfig.shortcuts],
      };
      saveSitesMap(sitesMap);
      syncAllWindows();
      postState();
    } else if (type === "delete-site") {
      if (typeof msg.siteKey !== "string" || !msg.siteKey) return;
      const sitesMap = readSitesMap();
      if (Object.prototype.hasOwnProperty.call(sitesMap, msg.siteKey)) {
        delete sitesMap[msg.siteKey];
        saveSitesMap(sitesMap);
        syncAllWindows();
      }
      postState();
    } else if (type === "set-toggle-shortcut") {
      const nextShortcut = typeof msg.shortcut === "string" ? msg.shortcut.trim() : "";
      if (!saveToggleShortcut(nextShortcut)) {
        return;
      }
      syncAllWindows();
      postState();
    } else if (type === "copy-text") {
      if (typeof msg.text !== "string") return;
      try {
        Cc["@mozilla.org/widget/clipboardhelper;1"]
          .getService(Ci.nsIClipboardHelper)
          .copyString(msg.text);
      } catch (error) {
        console.warn("[Web Shortcut Handoff] Failed to copy JSON to clipboard:", error);
      }
    } else if (type === "set-listening") {
      isListening = Boolean(msg.listening);
    } else if (type === "close") {
      panel.hidePopup();
    }
  }

  function attachFrameDocument() {
    let targetDoc;
    try {
      targetDoc = frame.contentDocument;
    } catch (_) {
      return;
    }
    if (!targetDoc || attachedDocs.has(targetDoc)) return;
    attachedDocs.add(targetDoc);
    targetDoc.addEventListener(Shared.POPUP_EVENT, (event) => {
      event.preventDefault();
      const msg = Shared.parseProtocolPayload(event.detail, Shared.POPUP_SOURCE);
      if (msg) handlePopupMessage(msg);
    });
  }

  function postToFrame(payload) {
    let targetDoc;
    let targetWin;
    try {
      targetDoc = frame.contentDocument;
      targetWin = frame.contentWindow;
    } catch (_) {
      return false;
    }
    if (!targetDoc || !targetWin || targetDoc.location?.href === "about:blank") {
      return false;
    }

    const serialized = JSON.stringify({ source: Shared.HOST_SOURCE, ...payload });
    try {
      const ev = new targetWin.CustomEvent(Shared.HOST_EVENT, {
        detail: serialized,
        cancelable: true,
      });
      targetDoc.dispatchEvent(ev);
      if (ev.defaultPrevented) {
        return true;
      }
    } catch (error) {
      console.warn("[Web Shortcut Handoff] CustomEvent dispatch to popup failed:", error);
    }

    try {
      targetWin.postMessage(serialized, "*");
      return true;
    } catch (error) {
      console.warn("[Web Shortcut Handoff] Failed to post message to popup:", error);
      return false;
    }
  }

  function postState() {
    const localePref = readLocalePref();
    const locale = I18n.resolveLocale(localePref);
    const globalEnabled = isGlobalEnabled();
    const sitesMap = readSitesMap();
    const siteInfo = getSiteInfo(window, locale);
    const siteConfig = siteInfo.supported
      ? Shared.getSiteConfig(sitesMap, siteInfo.key)
      : { enabled: false, shortcuts: new Set() };

    postToFrame({
      type: "state",
      localePref,
      locale,
      globalEnabled,
      enabled: globalEnabled && siteInfo.supported && siteConfig.enabled,
      siteKey: siteInfo.key,
      siteLabel: siteInfo.label,
      siteSupported: siteInfo.supported,
      siteEnabled: siteConfig.enabled,
      toggleShortcut: readToggleShortcut(),
      savedSites: Shared.buildSavedSitesList(sitesMap, siteInfo.key),
      shortcuts: collectShortcuts(siteConfig.shortcuts, locale),
    });
  }

  frame.addEventListener("load", () => {
    attachFrameDocument();
    postState();
    if (panel.state === "open" || panel.state === "showing") {
      try {
        frame.contentWindow?.focus();
      } catch (_) {}
      postToFrame({ type: "focus-search" });
    }
  });

  frame.setAttribute("src", UI_URL);

  const popupHost = doc.getElementById("mainPopupSet") || doc.documentElement;
  popupHost.appendChild(panel);

  const overflow = doc.getElementById("nav-bar-overflow-button");
  if (overflow?.parentNode === nav) nav.insertBefore(button, overflow);
  else nav.appendChild(button);

  let wasOpenOnMouseDown = false;
  button.addEventListener("mousedown", () => {
    wasOpenOnMouseDown = panel.state === "open" || panel.state === "showing";
    if (wasOpenOnMouseDown) {
      window.addEventListener(
        "mouseup",
        () => {
          window.setTimeout(() => {
            wasOpenOnMouseDown = false;
          }, 0);
        },
        { once: true, capture: true }
      );
    }
  });

  button.addEventListener("command", () => {
    if (wasOpenOnMouseDown) {
      wasOpenOnMouseDown = false;
      return;
    }
    if (panel.state === "open" || panel.state === "showing") {
      panel.hidePopup();
      return;
    }
    panel.openPopup(button, "bottomcenter topright", 0, 0, false, false);
  });

  panel.addEventListener("popupshowing", () => {
    attachFrameDocument();
    postState();
  });

  panel.addEventListener("popupshown", () => {
    button.setAttribute("open", "true");
    attachFrameDocument();
    postState();
    try {
      frame.contentWindow?.focus();
    } catch (_) {}
    postToFrame({ type: "focus-search" });
  });

  panel.addEventListener("popuphidden", () => {
    button.removeAttribute("open");
    wasOpenOnMouseDown = false;
    isListening = false;
    postToFrame({ type: "cancel-listening" });
  });

  function onHostKeydown(event) {
    if (event.isComposing) {
      return;
    }

    if (isListening && panel.state === "open") {
      event.preventDefault();
      event.stopPropagation();

      if (
        event.key === "Escape" &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        !event.metaKey
      ) {
        isListening = false;
        postToFrame({ type: "cancel-listening" });
        return;
      }

      const combo = Shared.formatKeyboardEvent(event);
      if (!combo) {
        return;
      }
      isListening = false;
      postToFrame({ type: "captured-shortcut", shortcut: combo });
      return;
    }

    if (!isListening) {
      const toggleShortcut = readToggleShortcut();
      if (!toggleShortcut) {
        return;
      }
      const combo = Shared.formatKeyboardEvent(event);
      if (combo && combo === toggleShortcut) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (!event.repeat) {
          toggleCurrentSiteEnabled({ showToast: true });
        }
      }
    }
  }

  window.addEventListener("keydown", onHostKeydown, true);

  function onMessage(event) {
    if (event.origin && event.origin !== "null" && !event.origin.startsWith("chrome://")) {
      return;
    }
    const msg = Shared.parseProtocolPayload(event.data, Shared.POPUP_SOURCE);
    if (!msg) return;
    attachFrameDocument();
    handlePopupMessage(msg);
  }

  window.addEventListener("message", onMessage);

  function handleWindowContextChange() {
    syncWindow(window);
    if (panel.state === "open" || panel.state === "showing") {
      postState();
    }
  }

  let attachedTabContainer = null;
  let attachedTabPanels = null;
  let builtinSystemMethod = "";
  let progressListenerRegistered = false;

  function onTabPanelsFocus() {
    handleWindowContextChange();
  }

  function onBuiltinTabShortcutBubble(event) {
    const matched = Shared.matchBuiltinShortcutEvent(event);
    if (!matched) return;
    const activeBuiltins = activeBuiltinsByWindow.get(window);
    if (!activeBuiltins || activeBuiltins.size === 0) return;

    if (activeBuiltins.has(matched.id)) {
      event.stopPropagation();
      return;
    }

    if (
      matched.advanceDir &&
      event.type === "keypress" &&
      !event.defaultPrevented &&
      (activeBuiltins.has("wsh_builtin_prevTab") || activeBuiltins.has("wsh_builtin_nextTab"))
    ) {
      try {
        window.gBrowser?.tabContainer?.advanceSelectedTab(matched.advanceDir, true);
        event.preventDefault();
        event.stopPropagation();
      } catch (_) {}
    }
  }

  const progressListener = {
    onLocationChange(aWebProgress) {
      if (aWebProgress && !aWebProgress.isTopLevel) {
        return;
      }
      handleWindowContextChange();
    },
    onStateChange() {},
    onProgressChange() {},
    onStatusChange() {},
    onSecurityChange() {},
    onContentBlockingEvent() {},
  };
  try {
    if (typeof ChromeUtils?.generateQI === "function") {
      progressListener.QueryInterface = ChromeUtils.generateQI([
        "nsIWebProgressListener",
        "nsISupportsWeakReference",
      ]);
    }
  } catch (_) {}

  function attachBrowserListeners() {
    const browser = window.gBrowser;
    if (!browser) return false;

    if (!attachedTabContainer && browser.tabContainer) {
      attachedTabContainer = browser.tabContainer;
      attachedTabContainer.addEventListener("TabSelect", handleWindowContextChange);
    }
    if (!attachedTabPanels && browser.tabpanels) {
      attachedTabPanels = browser.tabpanels;
      attachedTabPanels.addEventListener("focus", onTabPanelsFocus, true);
      try {
        if (typeof Services?.els?.addSystemEventListener === "function") {
          Services.els.addSystemEventListener(
            attachedTabPanels,
            "keydown",
            onBuiltinTabShortcutBubble,
            false
          );
          Services.els.addSystemEventListener(
            attachedTabPanels,
            "keypress",
            onBuiltinTabShortcutBubble,
            false
          );
          builtinSystemMethod = "els";
        } else {
          attachedTabPanels.addEventListener("keydown", onBuiltinTabShortcutBubble, {
            capture: false,
            mozSystemGroup: true,
          });
          attachedTabPanels.addEventListener("keypress", onBuiltinTabShortcutBubble, {
            capture: false,
            mozSystemGroup: true,
          });
          builtinSystemMethod = "dom";
        }
      } catch (error) {
        console.warn("[Web Shortcut Handoff] Failed to attach system tabpanels listener:", error);
      }
    }
    if (!progressListenerRegistered && typeof browser.addProgressListener === "function") {
      try {
        browser.addProgressListener(progressListener);
        progressListenerRegistered = true;
      } catch (error) {
        console.warn("[Web Shortcut Handoff] Failed to register progress listener:", error);
      }
    }
    return Boolean(attachedTabContainer || attachedTabPanels || progressListenerRegistered);
  }

  function onWindowLoad() {
    attachBrowserListeners();
    syncWindow(window);
  }

  if (!attachBrowserListeners()) {
    window.addEventListener("load", onWindowLoad, { once: true });
  }

  const prefObserver = {
    observe() {
      if (isUpdatingPrefs) return;
      syncWindow(window);
      if (panel.state === "open" || panel.state === "showing") {
        postState();
      }
    },
  };
  let prefObserverRegistered = false;
  try {
    Services.prefs.addObserver(Shared.PREF_BRANCH, prefObserver);
    prefObserverRegistered = true;
  } catch (error) {
    console.warn("[Web Shortcut Handoff] Failed to register pref observer:", error);
  }

  const keysetObserver = new window.MutationObserver((mutations) => {
    let foundNewKeyset = false;
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.localName === "keyset" && !seenKeysets.has(node)) {
          foundNewKeyset = true;
        }
      }
    }
    if (foundNewKeyset) {
      syncWindow(window);
    }
  });
  for (const target of [doc, doc.documentElement, doc.body]) {
    if (target) {
      keysetObserver.observe(target, { childList: true });
    }
  }

  function cleanup() {
    isListening = false;
    window.clearTimeout(toastHideTimer);
    window.removeEventListener("load", onWindowLoad);
    keysetObserver.disconnect();
    if (attachedTabContainer) {
      attachedTabContainer.removeEventListener("TabSelect", handleWindowContextChange);
      attachedTabContainer = null;
    }
    if (attachedTabPanels) {
      attachedTabPanels.removeEventListener("focus", onTabPanelsFocus, true);
      if (builtinSystemMethod === "els") {
        try {
          Services.els.removeSystemEventListener(
            attachedTabPanels,
            "keydown",
            onBuiltinTabShortcutBubble,
            false
          );
          Services.els.removeSystemEventListener(
            attachedTabPanels,
            "keypress",
            onBuiltinTabShortcutBubble,
            false
          );
        } catch (_) {}
      } else if (builtinSystemMethod === "dom") {
        attachedTabPanels.removeEventListener("keydown", onBuiltinTabShortcutBubble, {
          capture: false,
          mozSystemGroup: true,
        });
        attachedTabPanels.removeEventListener("keypress", onBuiltinTabShortcutBubble, {
          capture: false,
          mozSystemGroup: true,
        });
      }
      builtinSystemMethod = "";
      attachedTabPanels = null;
    }
    const tabbox = window.gBrowser?.tabbox;
    if (tabbox && originalHandleCtrlPageUpDown.has(tabbox)) {
      try {
        tabbox.handleCtrlPageUpDown = originalHandleCtrlPageUpDown.get(tabbox);
      } catch (_) {}
      originalHandleCtrlPageUpDown.delete(tabbox);
    }
    if (progressListenerRegistered) {
      try {
        window.gBrowser?.removeProgressListener?.(progressListener);
      } catch (_) {}
      progressListenerRegistered = false;
    }
    if (prefObserverRegistered) {
      try {
        Services.prefs.removeObserver(Shared.PREF_BRANCH, prefObserver);
      } catch (_) {}
      prefObserverRegistered = false;
    }
    window.removeEventListener("keydown", onHostKeydown, true);
    window.removeEventListener("message", onMessage);
    doc.getElementById(TOAST_ID)?.remove();
    panel.remove();
    button.remove();
    if (window.__webShortcutHandoffCleanup === cleanup) {
      delete window.__webShortcutHandoffCleanup;
    }
  }

  window.__webShortcutHandoffCleanup = cleanup;
  if (typeof window.addUnloadListener === "function") {
    window.addUnloadListener(cleanup);
  }

  syncAllWindows();
})();

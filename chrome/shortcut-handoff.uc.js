(() => {
  const PREF = "userChrome.reservedKeys.webCapture.shortcuts";
  const LEGACY_PREF = "userChrome.reservedKeys.webCapture";
  const MASTER_PREF = "userChrome.reservedKeys.webCapture.enabled";
  const MARK = "data-codex-original-reserved";
  const BUTTON_ID = "zen-reserved-key-toggle";
  const PANEL_ID = BUTTON_ID + "-menu";
  const FRAME_ID = "web-shortcut-handoff-frame";
  const XHTML_NS = "http://www.w3.org/1999/xhtml";
  const HOST_SOURCE = "web-shortcut-handoff-host";
  const POPUP_SOURCE = "web-shortcut-handoff-popup";
  const HOST_EVENT = "WebShortcutHandoffHost";
  const POPUP_EVENT = "WebShortcutHandoffPopup";
  const UI_URL = "chrome://sine/content/web-shortcut-handoff/chrome/shortcut-handoff.html";
  const CSS_URL = "chrome://sine/content/web-shortcut-handoff/chrome/shortcut-handoff.css";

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
  ]) {
    doc.getElementById(id)?.remove();
  }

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

  function readSelection() {
    try {
      const value = Services.prefs.getStringPref(PREF, "[]");
      const parsed = JSON.parse(value);
      return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveSelection(selection) {
    Services.prefs.setStringPref(PREF, JSON.stringify([...selection]));
  }

  function isEnabled() {
    return Services.prefs.getBoolPref(MASTER_PREF, true);
  }

  const seenKeysets = new WeakSet();

  function keysetsIn(win) {
    return [...win.document.querySelectorAll("keyset")];
  }

  function keysInKeyset(set) {
    if (!set) return [];
    return [...set.querySelectorAll("key[id]")].filter(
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
    const changedKeysets = new Set();
    for (const set of keysetsIn(win)) {
      seenKeysets.add(set);
      for (const key of keysInKeyset(set)) {
        const selected = selection.has(key.id);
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
  }

  function keyDescription(key, win) {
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
    return parts.length ? parts.join("+") : "Kısayolu tanımlı";
  }

  const MAIN_GROUP_ORDER = [
    "Zen Browser",
    "Tarayıcı (Firefox)",
    "Geliştirici Araçları",
    "Eklentiler",
    "Diğer",
  ];

  const SUBGROUP_ORDER = [
    "Compact Mode",
    "Workspaces",
    "Split View",
    "Sekme ve Pencere",
    "Gezinme ve Adres Çubuğu",
    "Sayfa ve Görünüm",
    "Arama ve Düzenleme",
    "Yer İmleri ve Geçmiş",
    "Araçlar ve İndirmeler",
    "Diğer",
  ];

  const DEVTOOLS_IDS = new Set([
    "key_viewSource",
    "key_browserToolbox",
    "key_toggleToolbox",
    "key_toggleToolboxF12",
    "key_browserConsole",
    "key_webconsole",
    "key_inspector",
    "key_netmonitor",
    "key_responsiveDesignMode",
    "key_dom",
    "key_jsdebugger",
    "key_accessibility",
    "key_performance",
    "key_styleeditor",
    "key_storage",
  ]);

  const GROUP_RULES = [
    [
      "Zen Browser",
      "Compact Mode",
      new Set(["zen-compact-mode-toggle", "zen-compact-mode-show-sidebar"]),
    ],
    [
      "Zen Browser",
      "Workspaces",
      new Set(["zen-close-all-unpinned-tabs"]),
    ],
    [
      "Zen Browser",
      "Split View",
      new Set(["zen-new-empty-split-view"]),
    ],
    [
      "Tarayıcı (Firefox)",
      "Sekme ve Pencere",
      new Set([
        "key_selectTab1",
        "key_selectTab2",
        "key_selectTab3",
        "key_selectTab4",
        "key_selectTab5",
        "key_selectTab6",
        "key_selectTab7",
        "key_selectTab8",
        "key_selectLastTab",
        "key_newNavigatorTab",
        "key_close",
        "key_restoreLastClosedTabOrWindowOrSession",
        "key_showAllTabs",
        "key_searchTabs",
        "key_toggleMute",
        "key_newNavigator",
        "key_closeWindow",
        "key_privatebrowsing",
        "key_quitApplication",
      ]),
    ],
    [
      "Tarayıcı (Firefox)",
      "Gezinme ve Adres Çubuğu",
      new Set([
        "focusURLBar",
        "focusURLBar2",
        "goHome",
        "goBackKb",
        "goBackKb2",
        "goForwardKb",
        "goForwardKb2",
        "key_reload",
        "key_reload2",
        "key_reload_skip_cache",
        "key_reload_skip_cache2",
        "key_search",
        "key_search2",
      ]),
    ],
    [
      "Tarayıcı (Firefox)",
      "Sayfa ve Görünüm",
      new Set([
        "key_fullZoomEnlarge",
        "key_fullZoomReduce",
        "key_fullZoomReset",
        "key_enterFullScreen",
        "key_exitFullScreen",
        "key_toggleReaderMode",
        "key_togglePictureInPicture",
        "toggleSidebarKb",
        "viewGenaiChatSidebarKb",
        "key_savePage",
        "printKb",
        "key_screenshot",
        "key_viewInfo",
      ]),
    ],
    [
      "Tarayıcı (Firefox)",
      "Arama ve Düzenleme",
      new Set([
        "key_find",
        "key_findAgain",
        "key_findAgain2",
        "key_findPrevious",
        "key_findPrevious2",
        "key_selectAll",
        "key_copy",
        "key_cut",
        "key_paste",
        "key_undo",
        "key_redo",
        "key_delete",
        "key_switchTextDirection",
      ]),
    ],
    [
      "Tarayıcı (Firefox)",
      "Yer İmleri ve Geçmiş",
      new Set([
        "viewBookmarksSidebarKb",
        "viewBookmarksToolbarKb",
        "addBookmarkAsKb",
        "manBookmarkKb",
        "key_gotoHistory",
        "showAllHistoryKb",
      ]),
    ],
    [
      "Tarayıcı (Firefox)",
      "Araçlar ve İndirmeler",
      new Set([
        "key_openAddons",
        "key_openDownloads",
        "key_sanitize",
        "key_aboutProcesses",
      ]),
    ],
  ];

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

  function classifyShortcut(key, keysetId, menuInfo) {
    const id = key.id || "";
    const lowerKeyset = String(keysetId || "").toLowerCase();

    if (id.startsWith("ext-key-id-") || lowerKeyset.includes("ext")) {
      return { mainGroup: "Eklentiler", group: "" };
    }
    if (DEVTOOLS_IDS.has(id) || lowerKeyset.includes("devtools")) {
      return { mainGroup: "Geliştirici Araçları", group: "" };
    }
    for (const [mainGroup, group, idSet] of GROUP_RULES) {
      if (idSet.has(id)) {
        return { mainGroup, group };
      }
    }
    if (id.startsWith("zen-workspace-")) {
      return { mainGroup: "Zen Browser", group: "Workspaces" };
    }
    if (id.startsWith("zen-split-view-")) {
      return { mainGroup: "Zen Browser", group: "Split View" };
    }
    if (id.startsWith("zen-") || lowerKeyset === "zenkeyset") {
      return { mainGroup: "Zen Browser", group: "Diğer" };
    }
    if (menuInfo?.menuLabel) {
      return { mainGroup: "Tarayıcı (Firefox)", group: menuInfo.menuLabel };
    }
    return { mainGroup: "Diğer", group: "" };
  }

  function mainGroupSortIndex(name) {
    const idx = MAIN_GROUP_ORDER.indexOf(name);
    return idx !== -1 ? idx : MAIN_GROUP_ORDER.length;
  }

  function subGroupSortIndex(name) {
    if (!name) return -1;
    const idx = SUBGROUP_ORDER.indexOf(name);
    if (idx !== -1) return idx;
    return SUBGROUP_ORDER.length - 1;
  }

  function keyActionDescription(key) {
    return (
      key.getAttribute("data-l10n-id") ||
      key.getAttribute("label") ||
      key.getAttribute("command") ||
      key.id
    );
  }

  function menuLabel(key, win, description) {
    return keyDescription(key, win) + " — " + (description || keyActionDescription(key)) + " (" + key.id + ")";
  }

  function collectShortcuts() {
    const selection = readSelection();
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

    return [...byId.values()]
      .map(({ key, win }) => {
        const keysetId = key.closest("keyset")?.id || "";
        const menuInfo = menuLookup.get(key.id);
        const description = menuInfo?.itemLabel || keyActionDescription(key);
        const { mainGroup, group } = classifyShortcut(key, keysetId, menuInfo);
        return {
          id: key.id,
          shortcut: keyDescription(key, win),
          description,
          label: menuLabel(key, win, description),
          mainGroup,
          group,
          keyset: keysetId,
          active: selection.has(key.id),
          checked: selection.has(key.id),
        };
      })
      .sort((a, b) => {
        const mainDiff = mainGroupSortIndex(a.mainGroup) - mainGroupSortIndex(b.mainGroup);
        if (mainDiff !== 0) return mainDiff;
        const subDiff = subGroupSortIndex(a.group) - subGroupSortIndex(b.group);
        if (subDiff !== 0) return subDiff;
        if (a.group !== b.group) return a.group.localeCompare(b.group);
        return a.label.localeCompare(b.label);
      });
  }

  function syncAllWindows() {
    const selection = readSelection();
    const enabled = isEnabled();
    const activeSelection = enabled ? selection : new Set();
    const buttonEnabled = enabled && selection.size > 0;
    for (const win of windows()) {
      applyToWindow(win, activeSelection);
      const winButton = win.document.getElementById(BUTTON_ID);
      if (winButton) {
        winButton.setAttribute("tooltiptext", "Web sayfasına bırakılacak kısayolları seç");
        winButton.setAttribute("data-enabled", buttonEnabled ? "true" : "false");
      }
    }
  }

  ensureChromeStylesheet();

  const button = doc.createXULElement("toolbarbutton");
  button.id = BUTTON_ID;
  button.setAttribute("label", "⌨");
  button.setAttribute("tooltiptext", "Web sayfasına bırakılacak kısayolları seç");
  button.setAttribute("data-enabled", "false");

  const panel = doc.createXULElement("panel");
  panel.id = PANEL_ID;
  panel.setAttribute("type", "arrow");
  panel.setAttribute("role", "group");
  panel.setAttribute("flip", "both");
  panel.setAttribute("consumeoutsideclicks", "true");

  const frame = doc.createElementNS(XHTML_NS, "iframe");
  frame.id = FRAME_ID;
  frame.setAttribute("title", "Kısayol paylaşımı");
  panel.appendChild(frame);

  const attachedDocs = new WeakSet();
  let isListening = false;

  function formatKeyboardEvent(event) {
    const pureModifiers = new Set(["Control", "Alt", "Shift", "Meta", "AltGraph", "OS"]);
    if (pureModifiers.has(event.key)) {
      return null;
    }

    const parts = [];
    if (event.ctrlKey) parts.push("Ctrl");
    if (event.altKey) parts.push("Alt");
    if (event.shiftKey) parts.push("Shift");
    if (event.metaKey) parts.push("Meta");

    const specialKeys = {
      ArrowLeft: "LEFT",
      ArrowRight: "RIGHT",
      ArrowUp: "UP",
      ArrowDown: "DOWN",
      Delete: "DELETE",
      Backspace: "BACK",
      Tab: "TAB",
      Escape: "ESCAPE",
      Home: "HOME",
      End: "END",
      PageUp: "PAGE UP",
      PageDown: "PAGE DOWN",
      Insert: "INSERT",
      Enter: "RETURN",
      " ": "SPACE",
    };

    let keyPart = specialKeys[event.key] || "";
    if (!keyPart) {
      if (/^F\d{1,2}$/i.test(event.key)) {
        keyPart = event.key.toUpperCase();
      } else if (event.key.length === 1) {
        keyPart = event.key.toUpperCase();
      } else if (!event.shiftKey && /^Digit[0-9]$/.test(event.code)) {
        keyPart = event.code.slice(5);
      } else if (/^Key[A-Z]$/.test(event.code)) {
        keyPart = event.code.slice(3);
      } else {
        keyPart = event.key.toUpperCase();
      }
    }

    if (keyPart) parts.push(keyPart);
    return parts.length ? parts.join("+") : null;
  }

  function parsePopupPayload(raw) {
    let parsed = raw;
    if (typeof raw === "string") {
      try {
        parsed = JSON.parse(raw);
      } catch (_) {
        return null;
      }
    }
    if (!parsed || typeof parsed !== "object" || parsed.source !== POPUP_SOURCE) {
      return null;
    }
    return parsed;
  }

  function handlePopupMessage(msg) {
    const { type } = msg;
    if (type === "ready") {
      postState();
    } else if (type === "set-master") {
      Services.prefs.setBoolPref(MASTER_PREF, Boolean(msg.enabled));
      syncAllWindows();
      postState();
    } else if (type === "toggle-shortcut") {
      const id = msg.id;
      if (typeof id !== "string" || !id) return;
      const nextActive = typeof msg.active === "boolean" ? msg.active : Boolean(msg.checked);
      const next = readSelection();
      if (nextActive) next.add(id);
      else next.delete(id);
      saveSelection(next);
      syncAllWindows();
      postState();
    } else if (type === "set-shortcuts-bulk") {
      if (!Array.isArray(msg.ids)) return;
      const nextActive = typeof msg.active === "boolean" ? msg.active : Boolean(msg.checked);
      const next = readSelection();
      for (const id of msg.ids) {
        if (typeof id === "string" && id) {
          if (nextActive) next.add(id);
          else next.delete(id);
        }
      }
      saveSelection(next);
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
    targetDoc.addEventListener(POPUP_EVENT, (event) => {
      event.preventDefault();
      const msg = parsePopupPayload(event.detail);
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

    const serialized = JSON.stringify({ source: HOST_SOURCE, ...payload });
    try {
      const ev = new targetWin.CustomEvent(HOST_EVENT, {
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
    postToFrame({
      type: "state",
      enabled: isEnabled(),
      shortcuts: collectShortcuts(),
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
  });

  function onHostKeydown(event) {
    if (!isListening || panel.state !== "open") {
      return;
    }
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

    const combo = formatKeyboardEvent(event);
    if (!combo) {
      return;
    }
    isListening = false;
    postToFrame({ type: "captured-shortcut", shortcut: combo });
  }

  window.addEventListener("keydown", onHostKeydown, true);

  function onMessage(event) {
    if (event.origin && event.origin !== "null" && !event.origin.startsWith("chrome://")) {
      return;
    }
    const msg = parsePopupPayload(event.data);
    if (!msg) return;
    attachFrameDocument();
    handlePopupMessage(msg);
  }

  window.addEventListener("message", onMessage);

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
      applyToWindow(window, isEnabled() ? readSelection() : new Set());
    }
  });
  for (const target of [doc, doc.documentElement, doc.body]) {
    if (target) {
      keysetObserver.observe(target, { childList: true });
    }
  }

  function cleanup() {
    isListening = false;
    keysetObserver.disconnect();
    window.removeEventListener("keydown", onHostKeydown, true);
    window.removeEventListener("message", onMessage);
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

  // Migrate the prior all-or-nothing toggle to the original five shortcuts.
  if (!Services.prefs.prefHasUserValue(PREF) && Services.prefs.getBoolPref(LEGACY_PREF, false)) {
    const legacySelection = [
      "key_close",
      "key_newNavigatorTab",
      "key_newNavigator",
      "printKb",
      "key_privatebrowsing",
    ];
    saveSelection(new Set(legacySelection));
    Services.prefs.setBoolPref(MASTER_PREF, true);
  }

  syncAllWindows();
})();

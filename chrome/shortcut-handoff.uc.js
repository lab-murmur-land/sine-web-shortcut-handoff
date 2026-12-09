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

  function keyset(win) {
    return win.document.getElementById("mainKeyset");
  }

  function keysIn(win) {
    const set = keyset(win);
    if (!set) return [];
    return [...set.querySelectorAll("key[id]")].filter(
      (key) => key.hasAttribute("key") || key.hasAttribute("keycode")
    );
  }

  function refreshKeyset(win) {
    const set = keyset(win);
    if (!set?.parentNode) return;
    const parent = set.parentNode;
    const next = set.nextSibling;
    set.remove();
    parent.insertBefore(set, next);
  }

  function applyToWindow(win, selection) {
    let changed = false;
    for (const key of keysIn(win)) {
      const selected = selection.has(key.id);
      if (selected) {
        if (!key.hasAttribute(MARK)) {
          key.setAttribute(
            MARK,
            key.hasAttribute("reserved") ? key.getAttribute("reserved") : "__absent__"
          );
        }
        key.setAttribute("reserved", "false");
        changed = true;
      } else if (key.hasAttribute(MARK)) {
        const original = key.getAttribute(MARK);
        if (original === "__absent__") key.removeAttribute("reserved");
        else key.setAttribute("reserved", original);
        key.removeAttribute(MARK);
        changed = true;
      }
    }
    if (changed) refreshKeyset(win);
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

  function keyActionDescription(key) {
    return (
      key.getAttribute("data-l10n-id") ||
      key.getAttribute("label") ||
      key.getAttribute("command") ||
      key.id
    );
  }

  function menuLabel(key, win) {
    return keyDescription(key, win) + " — " + keyActionDescription(key) + " (" + key.id + ")";
  }

  function collectShortcuts() {
    const selection = readSelection();
    const byId = new Map();
    for (const win of windows()) {
      for (const key of keysIn(win)) {
        if (!byId.has(key.id)) byId.set(key.id, { key, win });
      }
    }

    return [...byId.values()]
      .map(({ key, win }) => ({
        id: key.id,
        shortcut: keyDescription(key, win),
        description: keyActionDescription(key),
        label: menuLabel(key, win),
        checked: selection.has(key.id),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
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
      const next = readSelection();
      if (msg.checked) next.add(id);
      else next.delete(id);
      saveSelection(next);
      syncAllWindows();
      postState();
    } else if (type === "set-shortcuts-bulk") {
      if (!Array.isArray(msg.ids)) return;
      const next = readSelection();
      for (const id of msg.ids) {
        if (typeof id === "string" && id) {
          if (msg.checked) next.add(id);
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
  });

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

  function cleanup() {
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

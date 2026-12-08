(() => {
  const PREF = "userChrome.reservedKeys.webCapture.shortcuts";
  const LEGACY_PREF = "userChrome.reservedKeys.webCapture";
  const MARK = "data-codex-original-reserved";
  const BUTTON_ID = "zen-reserved-key-toggle";
  const MENU_ID = `${BUTTON_ID}-menu`;
  const doc = window.document;
  const nav = doc.getElementById("nav-bar");
  if (!nav) return;

  // Clean up controls from previous versions before installing the menu button.
  for (const id of ["zen-userchrome-load-probe", "zen-web-shortcuts-toggle", "zen-web-shortcuts-direct-toggle", BUTTON_ID]) {
    doc.getElementById(id)?.remove();
  }

  function windows() {
    const out = [];
    const e = Services.wm.getEnumerator("navigator:browser");
    while (e.hasMoreElements()) out.push(e.getNext());
    return out;
  }

  function readSelection() {
    try {
      const value = Services.prefs.getStringPref(PREF, "[]");
      const parsed = JSON.parse(value);
      return new Set(Array.isArray(parsed) ? parsed.filter(id => typeof id === "string") : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveSelection(selection) {
    Services.prefs.setStringPref(PREF, JSON.stringify([...selection]));
  }

  function keyset(win) {
    return win.document.getElementById("mainKeyset");
  }

  function keysIn(win) {
    const set = keyset(win);
    if (!set) return [];
    return [...set.querySelectorAll("key[id]")].filter(key => key.hasAttribute("key") || key.hasAttribute("keycode"));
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
          key.setAttribute(MARK, key.hasAttribute("reserved") ? key.getAttribute("reserved") : "__absent__");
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
    const names = { accel: "Ctrl", control: "Ctrl", ctrl: "Ctrl", alt: "Alt", shift: "Shift", meta: "Meta", os: "Meta" };
    for (const modifier of modifiers) {
      const name = names[modifier.toLowerCase()];
      if (name && !parts.includes(name)) parts.push(name);
    }

    let stroke = key.getAttribute("key") || "";
    if (stroke) {
      const referenced = win.document.getElementById(stroke);
      if (referenced) stroke = referenced.getAttribute("key") || referenced.getAttribute("keycode") || referenced.getAttribute("label") || stroke;
    } else {
      stroke = key.getAttribute("keycode") || "";
    }
    stroke = stroke.replace(/^VK_/, "").replaceAll("_", " ");
    if (stroke) parts.push(stroke.length === 1 ? stroke.toUpperCase() : stroke);
    return parts.length ? parts.join("+") : "Kısayolu tanımlı";
  }

  function menuLabel(key, win) {
    const description = key.getAttribute("data-l10n-id") || key.getAttribute("label") || key.getAttribute("command") || key.id;
    return `${keyDescription(key, win)} — ${description} (${key.id})`;
  }

  function populateMenu() {
    const selection = readSelection();
    while (popup.firstChild) popup.firstChild.remove();
    const byId = new Map();
    for (const win of windows()) {
      for (const key of keysIn(win)) {
        if (!byId.has(key.id)) byId.set(key.id, { key, win });
      }
    }

    const entries = [...byId.values()].sort((a, b) => menuLabel(a.key, a.win).localeCompare(menuLabel(b.key, b.win)));
    if (!entries.length) {
      const empty = doc.createXULElement("menuitem");
      empty.setAttribute("label", "Kısayol bulunamadı");
      empty.setAttribute("disabled", "true");
      popup.appendChild(empty);
      return;
    }

    for (const { key, win } of entries) {
      const item = doc.createXULElement("menuitem");
      item.setAttribute("type", "checkbox");
      item.setAttribute("label", menuLabel(key, win));
      item.setAttribute("checked", selection.has(key.id) ? "true" : "false");
      item.addEventListener("command", () => {
        const next = readSelection();
        if (item.getAttribute("checked") === "true") next.add(key.id);
        else next.delete(key.id);
        saveSelection(next);
        for (const openWin of windows()) applyToWindow(openWin, next);
        updateButton(next.size > 0);
      });
      popup.appendChild(item);
    }
  }

  function updateButton(hasSelection) {
    button.style.setProperty("background-color", hasSelection ? "#16833b" : "#555", "important");
    button.setAttribute("tooltiptext", "Web sayfasına bırakılacak kısayolları seç");
  }

  const button = doc.createXULElement("toolbarbutton");
  button.id = BUTTON_ID;
  button.setAttribute("label", "⌨");
  button.setAttribute("type", "menu");
  button.setAttribute("tooltiptext", "Web sayfasına bırakılacak kısayolları seç");
  for (const [name, value] of [["-moz-appearance", "none"], ["color", "white"], ["border", "1px solid #800"], ["border-radius", "4px"], ["width", "32px"], ["min-width", "32px"], ["height", "32px"], ["padding", "0"]]) {
    button.style.setProperty(name, value, "important");
  }
  const popup = doc.createXULElement("menupopup");
  popup.id = MENU_ID;
  popup.addEventListener("popupshowing", populateMenu);
  button.appendChild(popup);
  const overflow = doc.getElementById("nav-bar-overflow-button");
  if (overflow?.parentNode === nav) nav.insertBefore(button, overflow);
  else nav.appendChild(button);

  // Migrate the prior all-or-nothing toggle to the original five shortcuts.
  if (!Services.prefs.prefHasUserValue(PREF) && Services.prefs.getBoolPref(LEGACY_PREF, false)) {
    const legacySelection = ["key_close", "key_newNavigatorTab", "key_newNavigator", "printKb", "key_privatebrowsing"];
    saveSelection(new Set(legacySelection));
  }

  const selection = readSelection();
  for (const win of windows()) applyToWindow(win, selection);
  updateButton(selection.size > 0);
})();

(() => {
  const PREF = "userChrome.reservedKeys.webCapture.shortcuts";
  const LEGACY_PREF = "userChrome.reservedKeys.webCapture";
  const MASTER_PREF = "userChrome.reservedKeys.webCapture.enabled";
  const MARK = "data-codex-original-reserved";
  const BUTTON_ID = "zen-reserved-key-toggle";
  const MENU_ID = BUTTON_ID + "-menu";
  const XHTML_NS = "http://www.w3.org/1999/xhtml";
  const UI_URL = "chrome://sine/content/web-shortcut-handoff/chrome/shortcut-handoff.html";
  const CSS_URL = "chrome://sine/content/web-shortcut-handoff/chrome/shortcut-handoff.css";
  const doc = window.document;
  const nav = doc.getElementById("nav-bar");
  if (!nav) return;

  // Clean up controls from previous versions before installing the panel button.
  for (const id of ["zen-userchrome-load-probe", "zen-web-shortcuts-toggle", "zen-web-shortcuts-direct-toggle", BUTTON_ID, MENU_ID]) {
    doc.getElementById(id)?.remove();
  }

  let button, popup, panelRoot, masterToggle, search, listBox, emptyNotice;
  let suppressNextCommand = false;

  function htmlEl(tag) {
    return doc.createElementNS(XHTML_NS, tag);
  }

  function ensureStylesheet() {
    if (!window.windowUtils) return;
    try {
      const uri = Services.io.newURI(CSS_URL);
      try {
        window.windowUtils.removeSheet(uri, window.windowUtils.USER_SHEET);
      } catch (_) {}
      window.windowUtils.loadSheet(uri, window.windowUtils.USER_SHEET);
    } catch (error) {
      console.warn("[Web Shortcut Handoff] Could not load stylesheet:", error);
    }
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

  function isEnabled() {
    return Services.prefs.getBoolPref(MASTER_PREF, true);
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

  function actionDescription(key) {
    return key.getAttribute("data-l10n-id") || key.getAttribute("label") || key.getAttribute("command") || key.id;
  }

  function menuLabel(key, win) {
    return keyDescription(key, win) + " — " + actionDescription(key) + " (" + key.id + ")";
  }

  function populateMenu() {
    const selection = readSelection();
    const enabled = isEnabled();
    listBox.textContent = "";
    masterToggle.checked = enabled;
    panelRoot.dataset.masterEnabled = enabled ? "true" : "false";

    const byId = new Map();
    for (const win of windows()) {
      for (const key of keysIn(win)) {
        if (!byId.has(key.id)) byId.set(key.id, { key, win });
      }
    }

    const entries = [...byId.values()].sort((a, b) => menuLabel(a.key, a.win).localeCompare(menuLabel(b.key, b.win)));
    if (!entries.length) {
      const empty = htmlEl("div");
      empty.className = "shortcut-empty";
      empty.textContent = "Kısayol bulunamadı";
      listBox.appendChild(empty);
      emptyNotice = null;
      return;
    }

    for (const { key, win } of entries) {
      const selected = selection.has(key.id);
      const row = htmlEl("label");
      row.className = selected ? "shortcut-item is-checked" : "shortcut-item";
      row.dataset.search = menuLabel(key, win).toLocaleLowerCase();

      const checkbox = htmlEl("input");
      checkbox.type = "checkbox";
      checkbox.className = "shortcut-item-checkbox";
      checkbox.checked = selected;

      const keyBadge = htmlEl("span");
      keyBadge.className = "shortcut-item-key";
      keyBadge.textContent = keyDescription(key, win);

      const meta = htmlEl("span");
      meta.className = "shortcut-item-meta";

      const desc = htmlEl("span");
      desc.className = "shortcut-item-desc";
      desc.textContent = actionDescription(key);

      const idSpan = htmlEl("span");
      idSpan.className = "shortcut-item-id";
      idSpan.textContent = key.id;

      meta.append(desc, idSpan);
      row.append(checkbox, keyBadge, meta);

      checkbox.addEventListener("change", () => {
        const next = readSelection();
        if (checkbox.checked) next.add(key.id);
        else next.delete(key.id);
        row.classList.toggle("is-checked", checkbox.checked);
        saveSelection(next);
        const masterOn = isEnabled();
        for (const openWin of windows()) applyToWindow(openWin, masterOn ? next : new Set());
        updateButton(masterOn && next.size > 0);
      });

      listBox.appendChild(row);
    }

    emptyNotice = htmlEl("div");
    emptyNotice.className = "shortcut-empty";
    emptyNotice.textContent = "Eşleşen kısayol yok";
    emptyNotice.hidden = true;
    listBox.appendChild(emptyNotice);

    filterItems();
  }

  function filterItems() {
    const query = String(search.value || "").trim().toLocaleLowerCase();
    let visibleCount = 0;
    for (const item of listBox.querySelectorAll(".shortcut-item")) {
      const matches = item.dataset.search.includes(query);
      item.hidden = !matches;
      if (matches) visibleCount++;
    }
    if (emptyNotice) {
      emptyNotice.hidden = visibleCount > 0;
    }
  }

  function updateButton(hasSelection) {
    button.setAttribute("tooltiptext", "Web sayfasına bırakılacak kısayolları seç");
    button.setAttribute("data-enabled", hasSelection ? "true" : "false");
  }

  async function initializeUi() {
    ensureStylesheet();

    const response = await fetch(UI_URL);
    if (!response.ok) throw new Error("Could not load UI template: " + response.status);
    const parsed = new DOMParser().parseFromString(await response.text(), "text/html");
    const template = parsed.getElementById("web-shortcut-handoff-template");
    if (!template?.content) throw new Error("UI template is missing or invalid.");

    button = doc.createXULElement("toolbarbutton");
    button.id = BUTTON_ID;
    button.setAttribute("label", "⌨");
    button.setAttribute("tooltiptext", "Web sayfasına bırakılacak kısayolları seç");
    button.setAttribute("data-enabled", "false");

    popup = doc.createXULElement("panel");
    popup.id = MENU_ID;
    popup.setAttribute("type", "arrow");
    popup.setAttribute("role", "group");

    const fragment = doc.importNode(template.content, true);
    panelRoot = fragment.querySelector(".web-shortcut-handoff-panel");
    masterToggle = fragment.querySelector("#web-shortcut-handoff-master");
    search = fragment.querySelector("#web-shortcut-handoff-search");
    listBox = fragment.querySelector("#web-shortcut-handoff-list");
    if (!panelRoot || !masterToggle || !search || !listBox) {
      throw new Error("UI template is missing required controls.");
    }
    popup.appendChild(fragment);

    const popupHost = doc.getElementById("mainPopupSet") || doc.documentElement;
    popupHost.appendChild(popup);

    button.addEventListener("mousedown", event => {
      if (event.button !== 0) return;
      if (popup.state === "open" || popup.state === "showing") {
        suppressNextCommand = true;
        window.addEventListener(
          "mouseup",
          () => {
            window.setTimeout(() => {
              suppressNextCommand = false;
            }, 0);
          },
          { once: true, capture: true }
        );
      }
    });

    button.addEventListener("command", () => {
      if (suppressNextCommand) {
        suppressNextCommand = false;
        return;
      }
      if (popup.state === "open" || popup.state === "showing") {
        popup.hidePopup();
      } else {
        popup.openPopup(button, "after_end", 0, 4, false, false);
      }
    });

    popup.addEventListener("popupshowing", () => {
      button.setAttribute("open", "true");
      populateMenu();
    });
    popup.addEventListener("popupshown", () => {
      search.focus();
    });
    popup.addEventListener("popuphidden", () => {
      button.removeAttribute("open");
    });

    search.addEventListener("input", filterItems);
    masterToggle.addEventListener("change", () => {
      const enabled = masterToggle.checked;
      panelRoot.dataset.masterEnabled = enabled ? "true" : "false";
      Services.prefs.setBoolPref(MASTER_PREF, enabled);
      const selection = readSelection();
      for (const win of windows()) applyToWindow(win, enabled ? selection : new Set());
      updateButton(enabled && selection.size > 0);
    });

    const overflow = doc.getElementById("nav-bar-overflow-button");
    if (overflow?.parentNode === nav) nav.insertBefore(button, overflow);
    else nav.appendChild(button);

    window.addUnloadListener?.(() => {
      button?.remove();
      popup?.remove();
      try {
        window.windowUtils?.removeSheet(Services.io.newURI(CSS_URL), window.windowUtils.USER_SHEET);
      } catch (_) {}
    });

    // Migrate the prior all-or-nothing toggle to the original five shortcuts.
    if (!Services.prefs.prefHasUserValue(PREF) && Services.prefs.getBoolPref(LEGACY_PREF, false)) {
      const legacySelection = ["key_close", "key_newNavigatorTab", "key_newNavigator", "printKb", "key_privatebrowsing"];
      saveSelection(new Set(legacySelection));
      Services.prefs.setBoolPref(MASTER_PREF, true);
    }

    const selection = readSelection();
    const enabled = isEnabled();
    for (const win of windows()) applyToWindow(win, enabled ? selection : new Set());
    updateButton(enabled && selection.size > 0);
  }

  initializeUi().catch(error => console.error("[Web Shortcut Handoff]", error));
})();

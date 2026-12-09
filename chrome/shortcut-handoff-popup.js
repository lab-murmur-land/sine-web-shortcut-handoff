(() => {
  const POPUP_SOURCE = "web-shortcut-handoff-popup";
  const HOST_SOURCE = "web-shortcut-handoff-host";
  const HOST_EVENT = "WebShortcutHandoffHost";
  const POPUP_EVENT = "WebShortcutHandoffPopup";

  const masterToggle = document.getElementById("web-shortcut-handoff-master");
  const countBadge = document.getElementById("web-shortcut-handoff-count");
  const pausedBanner = document.getElementById("web-shortcut-handoff-paused");
  const searchInput = document.getElementById("web-shortcut-handoff-search");
  const listenBtn = document.getElementById("web-shortcut-handoff-listen");
  const selectAllToggle = document.getElementById("web-shortcut-handoff-select-all");
  const setActiveBtn = document.getElementById("web-shortcut-handoff-set-active");
  const setPassiveBtn = document.getElementById("web-shortcut-handoff-set-passive");
  const copyJsonBtn = document.getElementById("web-shortcut-handoff-copy-json");
  const listEl = document.getElementById("web-shortcut-handoff-list");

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

  function classifyShortcut(entry) {
    const id = entry.id || "";
    const lowerKeyset = String(entry.keyset || "").toLowerCase();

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
    return { mainGroup: "Diğer", group: "" };
  }

  function partitionSubgroups(entries) {
    const directItems = [];
    const buckets = new Map();
    for (const entry of entries) {
      if (!entry.group) {
        directItems.push(entry);
        continue;
      }
      if (!buckets.has(entry.group)) buckets.set(entry.group, []);
      buckets.get(entry.group).push(entry);
    }

    const subgroups = [];
    for (const name of SUBGROUP_ORDER) {
      if (name === "Diğer") continue;
      const items = buckets.get(name);
      if (items?.length) {
        subgroups.push({ name, items });
        buckets.delete(name);
      }
    }

    const otherItems = buckets.get("Diğer");
    buckets.delete("Diğer");

    const dynamicNames = [...buckets.keys()].sort((a, b) => a.localeCompare(b));
    for (const name of dynamicNames) {
      subgroups.push({ name, items: buckets.get(name) });
    }
    if (otherItems?.length) {
      subgroups.push({ name: "Diğer", items: otherItems });
    }
    return { subgroups, directItems };
  }

  function partitionHierarchy(entries) {
    const mainBuckets = new Map();
    for (const entry of entries) {
      const classified = entry.mainGroup
        ? { mainGroup: entry.mainGroup, group: entry.group ?? "" }
        : classifyShortcut(entry);
      const mainName = classified.mainGroup || "Diğer";
      if (!mainBuckets.has(mainName)) mainBuckets.set(mainName, []);
      mainBuckets.get(mainName).push({ ...entry, mainGroup: mainName, group: classified.group });
    }

    const ordered = [];
    const pushMain = (name, items) => {
      if (!items?.length) return;
      const { subgroups, directItems } = partitionSubgroups(items);
      ordered.push({ name, items, subgroups, directItems });
    };

    for (const name of MAIN_GROUP_ORDER) {
      if (name === "Diğer") continue;
      if (mainBuckets.has(name)) {
        pushMain(name, mainBuckets.get(name));
        mainBuckets.delete(name);
      }
    }

    const fallbackOther = mainBuckets.get("Diğer");
    mainBuckets.delete("Diğer");

    for (const name of [...mainBuckets.keys()].sort((a, b) => a.localeCompare(b))) {
      pushMain(name, mainBuckets.get(name));
    }
    if (fallbackOther?.length) {
      pushMain("Diğer", fallbackOther);
    }
    return ordered;
  }

  const state = {
    enabled: true,
    shortcuts: [],
  };
  const selectedIds = new Set();
  const collapsedMainGroups = new Set();
  const collapsedSubGroups = new Set();
  let hasReceivedState = false;
  let copyResetTimer = 0;
  let isListening = false;
  const defaultSearchPlaceholder = searchInput.placeholder;

  const isDirectStandalone =
    window.location.protocol !== "chrome:" &&
    (window.parent === window || new URLSearchParams(window.location.search).has("demo"));

  function showLoadingState() {
    const loading = document.createElement("div");
    loading.className = "empty-state";
    loading.textContent = "Kısayollar yükleniyor…";
    listEl.replaceChildren(loading);
  }

  function send(payload) {
    const serialized = JSON.stringify({ source: POPUP_SOURCE, ...payload });
    const ev = new CustomEvent(POPUP_EVENT, {
      detail: serialized,
      cancelable: true,
    });
    document.dispatchEvent(ev);
    if (!ev.defaultPrevented) {
      try {
        window.parent.postMessage(serialized, "*");
      } catch (_) {}
    }
  }

  function parseHostPayload(raw) {
    let parsed = raw;
    if (typeof raw === "string") {
      try {
        parsed = JSON.parse(raw);
      } catch (_) {
        return null;
      }
    }
    if (!parsed || typeof parsed !== "object" || parsed.source !== HOST_SOURCE) {
      return null;
    }
    return parsed;
  }

  function handleHostMessage(msg) {
    const { type } = msg;
    if (type === "state") {
      hasReceivedState = true;
      state.enabled = Boolean(msg.enabled);
      const rawShortcuts = Array.isArray(msg.shortcuts) ? msg.shortcuts : [];
      state.shortcuts = rawShortcuts.map((entry) => {
        const classified = entry.mainGroup
          ? { mainGroup: entry.mainGroup, group: entry.group ?? "" }
          : classifyShortcut(entry);
        return {
          ...entry,
          mainGroup: classified.mainGroup,
          group: classified.group,
          active: Boolean(entry.active ?? entry.checked),
        };
      });
      const validIds = new Set(state.shortcuts.map((entry) => entry.id));
      for (const id of [...selectedIds]) {
        if (!validIds.has(id)) {
          selectedIds.delete(id);
        }
      }
      updateSummary();
      renderList();
    } else if (type === "focus-search") {
      searchInput.focus();
      searchInput.select();
    } else if (type === "captured-shortcut") {
      if (typeof msg.shortcut === "string" && msg.shortcut) {
        applyCapturedShortcut(msg.shortcut);
      }
    } else if (type === "cancel-listening") {
      setListening(false, { notifyHost: false });
    }
  }

  function getFilteredShortcuts() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    if (!query) {
      return state.shortcuts;
    }
    return state.shortcuts.filter((entry) => {
      const statusText = entry.active ? "aktif" : "pasif";
      const haystack = `${entry.shortcut} ${entry.description} ${entry.id} ${entry.label || ""} ${entry.mainGroup || ""} ${entry.group || ""} ${entry.keyset || ""} ${statusText}`.toLocaleLowerCase();
      return haystack.includes(query);
    });
  }

  function updateSelectAllState() {
    const visible = getFilteredShortcuts();
    if (!visible.length) {
      selectAllToggle.checked = false;
      selectAllToggle.indeterminate = false;
      selectAllToggle.disabled = true;
      return;
    }
    const checkedCount = visible.filter((entry) => selectedIds.has(entry.id)).length;
    selectAllToggle.disabled = false;
    selectAllToggle.checked = checkedCount === visible.length;
    selectAllToggle.indeterminate = checkedCount > 0 && checkedCount < visible.length;
  }

  function updateSummary() {
    const activeCount = state.shortcuts.filter((entry) => entry.active).length;
    const selectedCount = state.shortcuts.filter((entry) => selectedIds.has(entry.id)).length;
    countBadge.textContent =
      selectedCount > 0 ? `${activeCount} aktif · ${selectedCount} seçili` : `${activeCount} aktif`;
    masterToggle.checked = state.enabled;
    pausedBanner.hidden = state.enabled;
    listEl.classList.toggle("is-paused", !state.enabled);
    setActiveBtn.disabled = selectedCount === 0;
    setPassiveBtn.disabled = selectedCount === 0;
    copyJsonBtn.disabled = selectedCount === 0;
    updateSelectAllState();
  }

  function syncGroupCheckbox(container, checkboxSelector) {
    const checkbox = container?.querySelector(checkboxSelector);
    if (!container || !checkbox) return;
    const rowCheckboxes = [...container.querySelectorAll(".shortcut-checkbox")];
    const checkedCount = rowCheckboxes.filter((cb) => cb.checked).length;
    checkbox.checked = checkedCount === rowCheckboxes.length && rowCheckboxes.length > 0;
    checkbox.indeterminate = checkedCount > 0 && checkedCount < rowCheckboxes.length;
  }

  function createShortcutRow(entry) {
    const isSelected = selectedIds.has(entry.id);
    const row = document.createElement("label");
    row.className = isSelected ? "shortcut-row is-selected" : "shortcut-row";
    row.setAttribute("role", "listitem");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "shortcut-checkbox";
    checkbox.checked = isSelected;
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selectedIds.add(entry.id);
      else selectedIds.delete(entry.id);
      row.classList.toggle("is-selected", checkbox.checked);
      updateSummary();
      syncGroupCheckbox(row.closest(".shortcut-group"), ":scope > .group-header > .group-checkbox");
      syncGroupCheckbox(row.closest(".main-group"), ":scope > .main-group-header > .main-group-checkbox");
    });

    const meta = document.createElement("span");
    meta.className = "shortcut-meta";

    const main = document.createElement("span");
    main.className = "shortcut-main";

    const keys = document.createElement("kbd");
    keys.className = "shortcut-keys";
    keys.textContent = entry.shortcut;

    const desc = document.createElement("span");
    desc.className = "shortcut-desc";
    desc.textContent = entry.description;

    const idLine = document.createElement("div");
    idLine.className = "shortcut-id";
    idLine.textContent = entry.id;

    const statusBadge = document.createElement("span");
    statusBadge.className = entry.active
      ? "shortcut-status is-active"
      : "shortcut-status is-passive";
    statusBadge.textContent = entry.active ? "Aktif" : "Pasif";

    main.append(keys, desc);
    meta.append(main, idLine);
    row.append(checkbox, meta, statusBadge);
    return row;
  }

  function createSubGroupSection(mainName, subGroup, isSearching) {
    const { name, items } = subGroup;
    const collapseKey = `${mainName}::${name}`;
    const isCollapsed = !isSearching && collapsedSubGroups.has(collapseKey);
    const subActiveCount = items.filter((entry) => entry.active).length;
    const subSelectedCount = items.filter((entry) => selectedIds.has(entry.id)).length;

    const section = document.createElement("section");
    section.className = isCollapsed ? "shortcut-group is-collapsed" : "shortcut-group";

    const header = document.createElement("div");
    header.className = "group-header";

    const groupCheckbox = document.createElement("input");
    groupCheckbox.type = "checkbox";
    groupCheckbox.className = "group-checkbox";
    groupCheckbox.title = "Bu alt gruptaki görünenleri seç / kaldır";
    groupCheckbox.checked = subSelectedCount === items.length && items.length > 0;
    groupCheckbox.indeterminate = subSelectedCount > 0 && subSelectedCount < items.length;
    groupCheckbox.addEventListener("change", () => {
      const targetChecked = groupCheckbox.checked;
      for (const entry of items) {
        if (targetChecked) selectedIds.add(entry.id);
        else selectedIds.delete(entry.id);
      }
      updateSummary();
      renderList();
    });

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "group-toggle";
    toggleBtn.setAttribute("aria-expanded", String(!isCollapsed));
    toggleBtn.addEventListener("click", () => {
      if (isSearching) return;
      if (collapsedSubGroups.has(collapseKey)) collapsedSubGroups.delete(collapseKey);
      else collapsedSubGroups.add(collapseKey);
      renderList();
    });

    const chevron = document.createElement("span");
    chevron.className = "group-chevron";
    chevron.textContent = isCollapsed ? "▸" : "▾";

    const titleSpan = document.createElement("span");
    titleSpan.className = "group-title";
    titleSpan.textContent = name;

    toggleBtn.append(chevron, titleSpan);

    const stats = document.createElement("span");
    stats.className = subActiveCount > 0 ? "group-stats has-active" : "group-stats";
    stats.textContent = `${subActiveCount}/${items.length} aktif`;

    header.append(groupCheckbox, toggleBtn, stats);

    const itemsWrap = document.createElement("div");
    itemsWrap.className = "group-items";
    itemsWrap.setAttribute("role", "list");
    itemsWrap.hidden = isCollapsed;

    for (const entry of items) {
      itemsWrap.appendChild(createShortcutRow(entry));
    }

    section.append(header, itemsWrap);
    return section;
  }

  function renderList() {
    const previousScroll = listEl.scrollTop;
    const filtered = getFilteredShortcuts();
    const isSearching = Boolean(searchInput.value.trim());

    const fragment = document.createDocumentFragment();
    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = state.shortcuts.length
        ? "Aramanızla eşleşen kısayol bulunamadı."
        : "Kısayol bulunamadı.";
      fragment.appendChild(empty);
      listEl.replaceChildren(fragment);
      return;
    }

    const mainGroups = partitionHierarchy(filtered);
    for (const main of mainGroups) {
      const isMainCollapsed = !isSearching && collapsedMainGroups.has(main.name);
      const mainActiveCount = main.items.filter((entry) => entry.active).length;
      const mainSelectedCount = main.items.filter((entry) => selectedIds.has(entry.id)).length;

      const mainSection = document.createElement("section");
      mainSection.className = isMainCollapsed ? "main-group is-collapsed" : "main-group";

      const mainHeader = document.createElement("div");
      mainHeader.className = "main-group-header";

      const mainCheckbox = document.createElement("input");
      mainCheckbox.type = "checkbox";
      mainCheckbox.className = "main-group-checkbox";
      mainCheckbox.title = "Bu ana gruptaki görünenlerin tümünü seç / kaldır";
      mainCheckbox.checked = mainSelectedCount === main.items.length && main.items.length > 0;
      mainCheckbox.indeterminate = mainSelectedCount > 0 && mainSelectedCount < main.items.length;
      mainCheckbox.addEventListener("change", () => {
        const targetChecked = mainCheckbox.checked;
        for (const entry of main.items) {
          if (targetChecked) selectedIds.add(entry.id);
          else selectedIds.delete(entry.id);
        }
        updateSummary();
        renderList();
      });

      const mainToggle = document.createElement("button");
      mainToggle.type = "button";
      mainToggle.className = "main-group-toggle";
      mainToggle.setAttribute("aria-expanded", String(!isMainCollapsed));
      mainToggle.addEventListener("click", () => {
        if (isSearching) return;
        if (collapsedMainGroups.has(main.name)) collapsedMainGroups.delete(main.name);
        else collapsedMainGroups.add(main.name);
        renderList();
      });

      const mainChevron = document.createElement("span");
      mainChevron.className = "main-group-chevron";
      mainChevron.textContent = isMainCollapsed ? "▸" : "▾";

      const mainTitle = document.createElement("span");
      mainTitle.className = "main-group-title";
      mainTitle.textContent = main.name;

      mainToggle.append(mainChevron, mainTitle);

      const mainStats = document.createElement("span");
      mainStats.className = mainActiveCount > 0 ? "group-stats has-active" : "group-stats";
      mainStats.textContent = `${mainActiveCount}/${main.items.length} aktif`;

      mainHeader.append(mainCheckbox, mainToggle, mainStats);

      const mainBody = document.createElement("div");
      mainBody.className = "main-group-body";
      mainBody.hidden = isMainCollapsed;

      for (const subGroup of main.subgroups) {
        mainBody.appendChild(createSubGroupSection(main.name, subGroup, isSearching));
      }

      if (main.directItems.length > 0) {
        const directWrap = document.createElement("div");
        directWrap.className = "main-group-items";
        directWrap.setAttribute("role", "list");
        for (const entry of main.directItems) {
          directWrap.appendChild(createShortcutRow(entry));
        }
        mainBody.appendChild(directWrap);
      }

      mainSection.append(mainHeader, mainBody);
      fragment.appendChild(mainSection);
    }

    listEl.replaceChildren(fragment);
    listEl.scrollTop = previousScroll;
  }

  masterToggle.addEventListener("change", () => {
    state.enabled = masterToggle.checked;
    updateSummary();
    send({ type: "set-master", enabled: state.enabled });
  });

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

  function setListening(next, { notifyHost = true } = {}) {
    isListening = Boolean(next);
    listenBtn.classList.toggle("is-listening", isListening);
    searchInput.classList.toggle("is-listening", isListening);
    listenBtn.setAttribute("aria-pressed", String(isListening));
    searchInput.placeholder = isListening ? "Tuşa basın… (Esc: iptal)" : defaultSearchPlaceholder;
    listenBtn.title = isListening
      ? "Dinlemeyi durdur (Esc)"
      : "Tuşa basarak kısayol ara";
    if (notifyHost) {
      send({ type: "set-listening", listening: isListening });
    }
  }

  function applyCapturedShortcut(combo) {
    setListening(false, { notifyHost: true });
    searchInput.value = combo;
    renderList();
    updateSelectAllState();
    searchInput.focus();
  }

  listenBtn.addEventListener("click", () => {
    setListening(!isListening);
    if (isListening) {
      searchInput.focus();
    }
  });

  searchInput.addEventListener("input", () => {
    if (isListening) {
      setListening(false);
    }
    renderList();
    updateSelectAllState();
  });

  selectAllToggle.addEventListener("change", () => {
    const targetChecked = selectAllToggle.checked;
    const visible = getFilteredShortcuts();
    if (!visible.length) {
      return;
    }
    for (const entry of visible) {
      if (targetChecked) selectedIds.add(entry.id);
      else selectedIds.delete(entry.id);
    }
    updateSummary();
    renderList();
  });

  function applyActiveToSelected(nextActive) {
    const selectedEntries = state.shortcuts.filter((entry) => selectedIds.has(entry.id));
    if (!selectedEntries.length) {
      return;
    }
    const ids = [];
    for (const entry of selectedEntries) {
      entry.active = nextActive;
      ids.push(entry.id);
    }
    updateSummary();
    renderList();
    send({ type: "set-shortcuts-bulk", ids, active: nextActive, checked: nextActive });
  }

  setActiveBtn.addEventListener("click", () => applyActiveToSelected(true));
  setPassiveBtn.addEventListener("click", () => applyActiveToSelected(false));

  copyJsonBtn.addEventListener("click", () => {
    const selected = state.shortcuts
      .filter((entry) => selectedIds.has(entry.id))
      .map(({ id, shortcut, description, mainGroup, group, active }) => ({
        id,
        shortcut,
        description,
        mainGroup,
        group: group || mainGroup,
        active: Boolean(active),
        status: active ? "aktif" : "pasif",
      }));
    if (!selected.length) {
      return;
    }
    const text = JSON.stringify(selected, null, 2);
    if (isDirectStandalone) {
      try {
        navigator.clipboard?.writeText(text)?.catch(() => {});
      } catch (_) {}
    }
    send({ type: "copy-text", text });

    window.clearTimeout(copyResetTimer);
    copyJsonBtn.textContent = "✓ JSON";
    copyJsonBtn.classList.add("is-copied");
    copyResetTimer = window.setTimeout(() => {
      copyJsonBtn.textContent = "JSON";
      copyJsonBtn.classList.remove("is-copied");
    }, 1500);
  });

  window.addEventListener(
    "keydown",
    (event) => {
      if (!isListening) {
        return;
      }
      if (
        event.key === "Escape" &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        !event.metaKey
      ) {
        event.preventDefault();
        event.stopPropagation();
        setListening(false);
        return;
      }
      const combo = formatKeyboardEvent(event);
      event.preventDefault();
      event.stopPropagation();
      if (!combo) {
        return;
      }
      applyCapturedShortcut(combo);
    },
    true
  );

  window.addEventListener("keydown", (event) => {
    if (isListening || event.key !== "Escape") {
      return;
    }
    if (searchInput.value) {
      event.preventDefault();
      searchInput.value = "";
      renderList();
      updateSelectAllState();
      return;
    }
    event.preventDefault();
    send({ type: "close" });
  });

  document.addEventListener(HOST_EVENT, (event) => {
    const msg = parseHostPayload(event.detail);
    if (!msg) return;
    event.preventDefault();
    handleHostMessage(msg);
  });

  window.addEventListener("message", (event) => {
    const msg = parseHostPayload(event.data);
    if (msg) handleHostMessage(msg);
  });

  function loadStandaloneDemo() {
    const defaultSelected = new Set([
      "key_close",
      "key_newNavigatorTab",
      "key_newNavigator",
      "printKb",
      "key_privatebrowsing",
    ]);
    const finish = (items) => {
      const list = Array.isArray(items) ? items : [];
      const hasBooleanActive = list.some((item) => typeof item.active === "boolean");
      hasReceivedState = true;
      state.enabled = true;
      state.shortcuts = list.map((item) => {
        const classified = item.mainGroup
          ? { mainGroup: item.mainGroup, group: item.group ?? "" }
          : classifyShortcut(item);
        return {
          id: item.id,
          shortcut: item.shortcut,
          description: item.description,
          label: `${item.shortcut} — ${item.description} (${item.id})`,
          mainGroup: classified.mainGroup,
          group: classified.group,
          active: hasBooleanActive ? Boolean(item.active) : defaultSelected.has(item.id),
        };
      });
      updateSummary();
      renderList();
    };

    if (Array.isArray(globalThis.__WEB_SHORTCUT_HANDOFF_DEMO__)) {
      finish(globalThis.__WEB_SHORTCUT_HANDOFF_DEMO__);
      return;
    }

    const script = document.createElement("script");
    script.src = "../dev/demo-shortcuts.js";
    script.addEventListener("load", () => finish(globalThis.__WEB_SHORTCUT_HANDOFF_DEMO__));
    script.addEventListener("error", () => finish([]));
    document.head.appendChild(script);
  }

  showLoadingState();
  if (isDirectStandalone) {
    loadStandaloneDemo();
  } else {
    send({ type: "ready" });
    for (const delay of [100, 300, 800]) {
      window.setTimeout(() => {
        if (!hasReceivedState) {
          send({ type: "ready" });
        }
      }, delay);
    }
  }
})();

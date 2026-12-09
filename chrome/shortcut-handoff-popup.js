(() => {
  const Shared = globalThis.WebShortcutHandoffShared;
  const I18n = globalThis.WebShortcutHandoffI18n;
  if (!Shared || !I18n) {
    console.error("[Web Shortcut Handoff] Missing shared or i18n module in popup.");
    return;
  }

  const headerShortcutsEl = document.getElementById("web-shortcut-handoff-header-shortcuts");
  const headerSettingsEl = document.getElementById("web-shortcut-handoff-header-settings");
  const countBadge = document.getElementById("web-shortcut-handoff-count");
  const settingsBtn = document.getElementById("web-shortcut-handoff-settings-btn");
  const settingsIconGear = settingsBtn.querySelector(".icon-gear");
  const settingsIconBack = settingsBtn.querySelector(".icon-back");
  const mainView = document.getElementById("web-shortcut-handoff-main-view");
  const siteDotEl = document.getElementById("web-shortcut-handoff-site-dot");
  const siteLabelEl = document.getElementById("web-shortcut-handoff-site-label");
  const siteToggleLabel = document.getElementById("web-shortcut-handoff-site-toggle-label");
  const siteToggle = document.getElementById("web-shortcut-handoff-site-toggle");
  const statusBanner = document.getElementById("web-shortcut-handoff-status-banner");
  const statusTextEl = document.getElementById("web-shortcut-handoff-status-text");
  const statusActionBtn = document.getElementById("web-shortcut-handoff-status-action");
  const searchInput = document.getElementById("web-shortcut-handoff-search");
  const listenBtn = document.getElementById("web-shortcut-handoff-listen");
  const selectAllToggle = document.getElementById("web-shortcut-handoff-select-all");
  const setActiveBtn = document.getElementById("web-shortcut-handoff-set-active");
  const setPassiveBtn = document.getElementById("web-shortcut-handoff-set-passive");
  const copyJsonBtn = document.getElementById("web-shortcut-handoff-copy-json");
  const listEl = document.getElementById("web-shortcut-handoff-list");

  const settingsView = document.getElementById("web-shortcut-handoff-settings-view");
  const masterToggle = document.getElementById("web-shortcut-handoff-master");
  const recordToggleBtn = document.getElementById("web-shortcut-handoff-record-toggle");
  const clearToggleBtn = document.getElementById("web-shortcut-handoff-clear-toggle");
  const toggleErrorEl = document.getElementById("web-shortcut-handoff-toggle-error");
  const sitesCountBadge = document.getElementById("web-shortcut-handoff-sites-count");
  const sitesListEl = document.getElementById("web-shortcut-handoff-sites-list");
  const langButtons = [
    document.getElementById("web-shortcut-handoff-lang-auto"),
    document.getElementById("web-shortcut-handoff-lang-tr"),
    document.getElementById("web-shortcut-handoff-lang-en"),
  ];

  const initialLocalePref = "auto";
  const initialLocale = I18n.resolveLocale(initialLocalePref);

  const state = {
    localePref: initialLocalePref,
    locale: initialLocale,
    globalEnabled: true,
    siteKey: null,
    siteLabel: "—",
    siteSupported: true,
    siteEnabled: true,
    toggleShortcut: "",
    savedSites: [],
    shortcuts: [],
  };

  const selectedIds = new Set();
  const collapsedMainGroups = new Set();
  const collapsedSubGroups = new Set();
  let hasReceivedState = false;
  let copyResetTimer = 0;
  let listenMode = null;
  let activeView = "shortcuts";
  let lastSiteKey = null;
  let statusActionHandler = null;
  let hasToggleError = false;

  const isDirectStandalone =
    window.location.protocol !== "chrome:" &&
    (window.parent === window || new URLSearchParams(window.location.search).has("demo"));

  function t(key, params) {
    return I18n.t(state.locale, key, params);
  }

  function resolveLabels() {
    return {
      mainGroup: (mainId) => I18n.getMainGroupLabel(state.locale, mainId),
      subGroup: (groupId, customLabel) =>
        I18n.getSubGroupLabel(state.locale, groupId, customLabel),
    };
  }

  function showLoadingState() {
    const loading = document.createElement("div");
    loading.className = "empty-state";
    loading.textContent = t("loadingShortcuts");
    listEl.replaceChildren(loading);
  }

  function send(payload) {
    const serialized = JSON.stringify({ source: Shared.POPUP_SOURCE, ...payload });
    const ev = new CustomEvent(Shared.POPUP_EVENT, {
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

  function applyStaticTranslations() {
    document.documentElement.lang = state.locale;

    for (const el of document.querySelectorAll("[data-i18n]")) {
      const key = el.getAttribute("data-i18n");
      if (!key) continue;
      if (el === copyJsonBtn && copyJsonBtn.classList.contains("is-copied")) {
        el.textContent = t("btnJsonCopied");
      } else {
        el.textContent = t(key);
      }
    }
    for (const el of document.querySelectorAll("[data-i18n-title]")) {
      const key = el.getAttribute("data-i18n-title");
      if (key) el.setAttribute("title", t(key));
    }
    for (const el of document.querySelectorAll("[data-i18n-placeholder]")) {
      if (el === searchInput && listenMode === "search") continue;
      const key = el.getAttribute("data-i18n-placeholder");
      if (key) el.setAttribute("placeholder", t(key));
    }
    for (const el of document.querySelectorAll("[data-i18n-aria-label]")) {
      const key = el.getAttribute("data-i18n-aria-label");
      if (key) el.setAttribute("aria-label", t(key));
    }

    settingsBtn.title = t(activeView === "settings" ? "backToShortcuts" : "openSettings");

    if (listenMode === "search") {
      searchInput.placeholder = t("searchPlaceholderListening");
      listenBtn.title = t("listenStopTitle");
    } else {
      searchInput.placeholder = t("searchPlaceholder");
      listenBtn.title = t("listenTitle");
    }

    if (hasToggleError) {
      toggleErrorEl.textContent = t("shortcutInvalidError");
    }

    for (const btn of langButtons) {
      const pref = btn.getAttribute("data-locale-pref");
      const active = pref === state.localePref;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    }
  }

  function applyTranslations() {
    applyStaticTranslations();
    updateSummary();
    if (hasReceivedState) {
      renderList();
    } else {
      showLoadingState();
    }
    renderSettings();
  }

  function handleHostMessage(msg) {
    const { type } = msg;
    if (type === "state") {
      hasReceivedState = true;
      const nextSiteKey =
        typeof msg.siteKey === "string" && msg.siteKey ? msg.siteKey : null;
      if (nextSiteKey !== lastSiteKey) {
        selectedIds.clear();
        lastSiteKey = nextSiteKey;
      }

      if (typeof msg.localePref === "string") {
        state.localePref = I18n.normalizeLocalePref(msg.localePref);
      }
      state.locale =
        msg.locale === "en" || msg.locale === "tr"
          ? msg.locale
          : I18n.resolveLocale(state.localePref);

      state.globalEnabled =
        typeof msg.globalEnabled === "boolean"
          ? msg.globalEnabled
          : Boolean(msg.enabled ?? true);
      state.siteKey = nextSiteKey;
      state.siteLabel =
        typeof msg.siteLabel === "string" && msg.siteLabel
          ? msg.siteLabel
          : nextSiteKey || "—";
      state.siteSupported =
        typeof msg.siteSupported === "boolean"
          ? msg.siteSupported
          : Boolean(nextSiteKey);
      state.siteEnabled =
        typeof msg.siteEnabled === "boolean" ? msg.siteEnabled : true;
      state.toggleShortcut =
        typeof msg.toggleShortcut === "string" ? msg.toggleShortcut : "";
      state.savedSites = Array.isArray(msg.savedSites) ? msg.savedSites : [];

      const rawShortcuts = Array.isArray(msg.shortcuts) ? msg.shortcuts : [];
      state.shortcuts = rawShortcuts.map((entry) => {
        const classified = entry.mainGroupId
          ? {
              mainGroupId: entry.mainGroupId,
              groupId: entry.groupId || "",
              customGroupLabel: entry.customGroupLabel || "",
            }
          : Shared.classifyShortcut(entry.id, entry.keyset, entry.customGroupLabel);
        return {
          ...entry,
          mainGroupId: classified.mainGroupId,
          groupId: classified.groupId,
          customGroupLabel: classified.customGroupLabel,
          active: Boolean(entry.active ?? entry.checked),
        };
      });
      const validIds = new Set(state.shortcuts.map((entry) => entry.id));
      for (const id of [...selectedIds]) {
        if (!validIds.has(id)) {
          selectedIds.delete(id);
        }
      }
      applyTranslations();
    } else if (type === "focus-search") {
      if (activeView === "shortcuts" && state.siteSupported) {
        searchInput.focus();
        searchInput.select();
      }
    } else if (type === "captured-shortcut") {
      if (typeof msg.shortcut === "string" && msg.shortcut) {
        applyCapturedShortcut(msg.shortcut);
      }
    } else if (type === "cancel-listening") {
      setListenMode(null, { notifyHost: false });
    }
  }

  function getFilteredShortcuts() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    if (!query) {
      return state.shortcuts;
    }
    return state.shortcuts.filter((entry) => {
      const statusText = t(entry.active ? "statusActive" : "statusPassive");
      const mainLabel = I18n.getMainGroupLabel(state.locale, entry.mainGroupId);
      const subLabel = entry.groupId
        ? I18n.getSubGroupLabel(state.locale, entry.groupId, entry.customGroupLabel)
        : "";
      const haystack = `${entry.shortcut} ${entry.description} ${entry.id} ${entry.label || ""} ${mainLabel} ${subLabel} ${entry.keyset || ""} ${statusText}`.toLocaleLowerCase();
      return haystack.includes(query);
    });
  }

  function updateSelectAllState() {
    const visible = getFilteredShortcuts();
    if (!state.siteSupported || !visible.length) {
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
      selectedCount > 0
        ? t("countActiveSelected", { count: activeCount, selected: selectedCount })
        : t("countActive", { count: activeCount });

    siteLabelEl.textContent = state.siteLabel || "—";
    siteLabelEl.title = state.siteLabel || "";
    siteDotEl.className =
      "site-dot " +
      (!state.siteSupported
        ? "is-unsupported"
        : state.globalEnabled && state.siteEnabled
          ? "is-active"
          : "is-paused");
    siteToggle.checked = state.siteSupported && state.siteEnabled;
    siteToggle.disabled = !state.siteSupported;
    siteToggleLabel.classList.toggle("is-disabled", !state.siteSupported);
    siteToggleLabel.title = !state.siteSupported
      ? t("siteToggleUnsupported")
      : state.toggleShortcut
        ? t("siteToggleTooltipWithShortcut", { shortcut: state.toggleShortcut })
        : t("siteToggleTooltip");

    if (!state.globalEnabled) {
      statusBanner.hidden = false;
      statusBanner.dataset.tone = "warn";
      statusTextEl.textContent = t("bannerGlobalPaused");
      statusActionBtn.hidden = false;
      statusActionBtn.textContent = t("bannerResume");
      statusActionHandler = () => {
        state.globalEnabled = true;
        updateSummary();
        renderSettings();
        send({ type: "set-global-enabled", enabled: true });
      };
    } else if (!state.siteSupported) {
      statusBanner.hidden = false;
      statusBanner.dataset.tone = "muted";
      statusTextEl.textContent = t("bannerUnsupported");
      statusActionBtn.hidden = true;
      statusActionHandler = null;
    } else if (!state.siteEnabled) {
      statusBanner.hidden = false;
      statusBanner.dataset.tone = "warn";
      statusTextEl.textContent = state.toggleShortcut
        ? t("bannerSitePausedWithShortcut", { shortcut: state.toggleShortcut })
        : t("bannerSitePaused");
      statusActionBtn.hidden = false;
      statusActionBtn.textContent = t("bannerResume");
      statusActionHandler = () => {
        if (!state.siteKey) return;
        state.siteEnabled = true;
        if (isDirectStandalone) {
          const existing = state.savedSites.find((s) => s.siteKey === state.siteKey);
          if (existing) existing.enabled = true;
        }
        updateSummary();
        renderSettings();
        send({ type: "set-site-enabled", siteKey: state.siteKey, enabled: true });
      };
    } else {
      statusBanner.hidden = true;
      statusActionBtn.hidden = true;
      statusActionHandler = null;
    }

    const isPaused = !state.globalEnabled || !state.siteSupported || !state.siteEnabled;
    listEl.classList.toggle("is-paused", isPaused);

    searchInput.disabled = !state.siteSupported;
    listenBtn.disabled = !state.siteSupported;
    setActiveBtn.disabled = !state.siteSupported || selectedCount === 0;
    setPassiveBtn.disabled = !state.siteSupported || selectedCount === 0;
    copyJsonBtn.disabled = !state.siteSupported || selectedCount === 0;

    masterToggle.checked = state.globalEnabled;
    updateSelectAllState();
  }

  function createDeleteIcon() {
    const svgNs = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNs, "svg");
    svg.setAttribute("width", "13");
    svg.setAttribute("height", "13");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    const poly = document.createElementNS(svgNs, "polyline");
    poly.setAttribute("points", "3 6 5 6 21 6");
    const path = document.createElementNS(svgNs, "path");
    path.setAttribute(
      "d",
      "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
    );
    svg.append(poly, path);
    return svg;
  }

  function updateShortcutRecorderUI() {
    const isToggleListening = listenMode === "toggle-shortcut";
    recordToggleBtn.classList.toggle("is-listening", isToggleListening);
    recordToggleBtn.classList.toggle("is-unset", !isToggleListening && !state.toggleShortcut);
    recordToggleBtn.setAttribute("aria-pressed", String(isToggleListening));
    if (isToggleListening) {
      recordToggleBtn.textContent = t("shortcutPressKey");
      recordToggleBtn.title = t("shortcutPressKeyTitle");
    } else if (state.toggleShortcut) {
      recordToggleBtn.textContent = state.toggleShortcut;
      recordToggleBtn.title = t("shortcutChangeTitle");
    } else {
      recordToggleBtn.textContent = t("shortcutAssign");
      recordToggleBtn.title = t("shortcutAssignTitle");
    }
    clearToggleBtn.hidden = !state.toggleShortcut;
  }

  function renderSettings() {
    masterToggle.checked = state.globalEnabled;
    updateShortcutRecorderUI();

    const sites = Array.isArray(state.savedSites) ? state.savedSites : [];
    sitesCountBadge.textContent = t(
      sites.length === 1 ? "savedSitesCountSingle" : "savedSitesCount",
      { count: sites.length }
    );

    const fragment = document.createDocumentFragment();
    if (!sites.length) {
      const empty = document.createElement("div");
      empty.className = "settings-empty";
      empty.textContent = t("savedSitesEmpty");
      fragment.appendChild(empty);
      sitesListEl.replaceChildren(fragment);
      return;
    }

    for (const site of sites) {
      const row = document.createElement("div");
      row.className = "saved-site-row";
      row.setAttribute("role", "listitem");

      const main = document.createElement("div");
      main.className = "saved-site-main";

      const dot = document.createElement("span");
      dot.className = "site-dot " + (site.enabled ? "is-active" : "is-paused");
      dot.setAttribute("aria-hidden", "true");

      const textCol = document.createElement("div");
      textCol.className = "saved-site-text";

      const titleRow = document.createElement("div");
      titleRow.className = "saved-site-title-row";

      const hostSpan = document.createElement("span");
      hostSpan.className = "saved-site-host";
      hostSpan.textContent = site.siteKey;
      hostSpan.title = site.siteKey;
      titleRow.appendChild(hostSpan);

      if (site.isCurrent) {
        const currentBadge = document.createElement("span");
        currentBadge.className = "saved-site-current-badge";
        currentBadge.textContent = t("savedSiteCurrent");
        titleRow.appendChild(currentBadge);
      }

      const meta = document.createElement("div");
      meta.className = "saved-site-meta";
      meta.textContent = t(site.enabled ? "savedSiteMeta" : "savedSiteMetaPaused", {
        count: site.activeCount,
      });

      textCol.append(titleRow, meta);
      main.append(dot, textCol);

      const actions = document.createElement("div");
      actions.className = "saved-site-actions";

      const switchLabel = document.createElement("label");
      switchLabel.className = "toggle-switch toggle-switch-sm";
      switchLabel.title = t("savedSiteToggleTitle", { site: site.siteKey });
      const toggleInput = document.createElement("input");
      toggleInput.type = "checkbox";
      toggleInput.checked = Boolean(site.enabled);
      toggleInput.setAttribute("aria-label", t("savedSiteToggleAria", { site: site.siteKey }));
      toggleInput.addEventListener("change", () => {
        const nextEnabled = toggleInput.checked;
        site.enabled = nextEnabled;
        if (site.isCurrent) {
          state.siteEnabled = nextEnabled;
          updateSummary();
        }
        renderSettings();
        send({
          type: "set-site-enabled",
          siteKey: site.siteKey,
          enabled: nextEnabled,
        });
      });
      const track = document.createElement("span");
      track.className = "toggle-track";
      const thumb = document.createElement("span");
      thumb.className = "toggle-thumb";
      track.appendChild(thumb);
      switchLabel.append(toggleInput, track);

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "site-delete-btn";
      deleteBtn.title = t("savedSiteDeleteTitle", { site: site.siteKey });
      deleteBtn.setAttribute("aria-label", t("savedSiteDeleteTitle", { site: site.siteKey }));
      deleteBtn.appendChild(createDeleteIcon());
      deleteBtn.addEventListener("click", () => {
        if (isDirectStandalone) {
          state.savedSites = state.savedSites.filter((entry) => entry.siteKey !== site.siteKey);
          if (site.isCurrent) {
            state.siteEnabled = true;
            for (const item of state.shortcuts) item.active = false;
            updateSummary();
            renderList();
          }
          renderSettings();
        }
        send({ type: "delete-site", siteKey: site.siteKey });
      });

      actions.append(switchLabel, deleteBtn);
      row.append(main, actions);
      fragment.appendChild(row);
    }

    sitesListEl.replaceChildren(fragment);
  }

  function setActiveView(view) {
    activeView = view === "settings" ? "settings" : "shortcuts";
    if (listenMode !== null) {
      setListenMode(null, { notifyHost: true });
    }
    const isSettings = activeView === "settings";
    headerShortcutsEl.hidden = isSettings;
    headerSettingsEl.hidden = !isSettings;
    siteToggleLabel.hidden = isSettings;
    mainView.hidden = isSettings;
    settingsView.hidden = !isSettings;

    settingsBtn.classList.toggle("is-active", isSettings);
    settingsBtn.setAttribute("aria-pressed", String(isSettings));
    settingsBtn.title = t(isSettings ? "backToShortcuts" : "openSettings");
    if (settingsIconGear) settingsIconGear.hidden = isSettings;
    if (settingsIconBack) settingsIconBack.hidden = !isSettings;

    if (isSettings) {
      hasToggleError = false;
      toggleErrorEl.hidden = true;
      renderSettings();
    } else if (state.siteSupported) {
      searchInput.focus();
    }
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
    checkbox.disabled = !state.siteSupported;
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selectedIds.add(entry.id);
      else selectedIds.delete(entry.id);
      row.classList.toggle("is-selected", checkbox.checked);
      updateSummary();
      syncGroupCheckbox(row.closest(".shortcut-group"), ":scope > .group-header > .group-checkbox");
      syncGroupCheckbox(
        row.closest(".main-group"),
        ":scope > .main-group-header > .main-group-checkbox"
      );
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
    statusBadge.textContent = t(entry.active ? "statusActive" : "statusPassive");

    main.append(keys, desc);
    meta.append(main, idLine);
    row.append(checkbox, meta, statusBadge);
    return row;
  }

  function createSubGroupSection(mainId, subGroup, isSearching) {
    const { id, name, items } = subGroup;
    const collapseKey = `${mainId}::${id}`;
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
    groupCheckbox.title = t("groupSelectTitle");
    groupCheckbox.checked = subSelectedCount === items.length && items.length > 0;
    groupCheckbox.indeterminate = subSelectedCount > 0 && subSelectedCount < items.length;
    groupCheckbox.disabled = !state.siteSupported;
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
    stats.textContent = t("groupStats", { active: subActiveCount, total: items.length });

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
      empty.textContent = state.shortcuts.length ? t("emptySearch") : t("emptyList");
      fragment.appendChild(empty);
      listEl.replaceChildren(fragment);
      return;
    }

    const mainGroups = Shared.partitionHierarchy(filtered, resolveLabels());
    for (const main of mainGroups) {
      const isMainCollapsed = !isSearching && collapsedMainGroups.has(main.id);
      const mainActiveCount = main.items.filter((entry) => entry.active).length;
      const mainSelectedCount = main.items.filter((entry) => selectedIds.has(entry.id)).length;

      const mainSection = document.createElement("section");
      mainSection.className = isMainCollapsed ? "main-group is-collapsed" : "main-group";

      const mainHeader = document.createElement("div");
      mainHeader.className = "main-group-header";

      const mainCheckbox = document.createElement("input");
      mainCheckbox.type = "checkbox";
      mainCheckbox.className = "main-group-checkbox";
      mainCheckbox.title = t("mainGroupSelectTitle");
      mainCheckbox.checked = mainSelectedCount === main.items.length && main.items.length > 0;
      mainCheckbox.indeterminate = mainSelectedCount > 0 && mainSelectedCount < main.items.length;
      mainCheckbox.disabled = !state.siteSupported;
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
        if (collapsedMainGroups.has(main.id)) collapsedMainGroups.delete(main.id);
        else collapsedMainGroups.add(main.id);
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
      mainStats.textContent = t("groupStats", { active: mainActiveCount, total: main.items.length });

      mainHeader.append(mainCheckbox, mainToggle, mainStats);

      const mainBody = document.createElement("div");
      mainBody.className = "main-group-body";
      mainBody.hidden = isMainCollapsed;

      for (const subGroup of main.subgroups) {
        mainBody.appendChild(createSubGroupSection(main.id, subGroup, isSearching));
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

  settingsBtn.addEventListener("click", () => {
    setActiveView(activeView === "settings" ? "shortcuts" : "settings");
  });

  siteToggle.addEventListener("change", () => {
    if (!state.siteSupported || !state.siteKey) return;
    const nextEnabled = siteToggle.checked;
    state.siteEnabled = nextEnabled;
    if (isDirectStandalone) {
      const existing = state.savedSites.find((s) => s.siteKey === state.siteKey);
      if (existing) existing.enabled = nextEnabled;
      else if (!nextEnabled) {
        state.savedSites.unshift({
          siteKey: state.siteKey,
          enabled: false,
          activeCount: state.shortcuts.filter((s) => s.active).length,
          isCurrent: true,
        });
      }
    }
    updateSummary();
    renderSettings();
    send({ type: "set-site-enabled", siteKey: state.siteKey, enabled: nextEnabled });
  });

  statusActionBtn.addEventListener("click", () => {
    statusActionHandler?.();
  });

  masterToggle.addEventListener("change", () => {
    state.globalEnabled = masterToggle.checked;
    updateSummary();
    renderSettings();
    send({ type: "set-global-enabled", enabled: state.globalEnabled });
  });

  recordToggleBtn.addEventListener("click", () => {
    hasToggleError = false;
    toggleErrorEl.hidden = true;
    setListenMode(listenMode === "toggle-shortcut" ? null : "toggle-shortcut");
  });

  clearToggleBtn.addEventListener("click", () => {
    hasToggleError = false;
    toggleErrorEl.hidden = true;
    if (listenMode === "toggle-shortcut") {
      setListenMode(null);
    }
    state.toggleShortcut = "";
    renderSettings();
    updateSummary();
    send({ type: "set-toggle-shortcut", shortcut: "" });
  });

  for (const btn of langButtons) {
    btn.addEventListener("click", () => {
      const nextPref = I18n.normalizeLocalePref(btn.getAttribute("data-locale-pref"));
      state.localePref = nextPref;
      state.locale = I18n.resolveLocale(nextPref);
      applyTranslations();
      send({ type: "set-locale", locale: nextPref });
    });
  }

  function setListenMode(mode, { notifyHost = true } = {}) {
    listenMode = mode === "search" || mode === "toggle-shortcut" ? mode : null;
    const isSearchListening = listenMode === "search";

    listenBtn.classList.toggle("is-listening", isSearchListening);
    searchInput.classList.toggle("is-listening", isSearchListening);
    listenBtn.setAttribute("aria-pressed", String(isSearchListening));
    searchInput.placeholder = isSearchListening
      ? t("searchPlaceholderListening")
      : t("searchPlaceholder");
    listenBtn.title = isSearchListening ? t("listenStopTitle") : t("listenTitle");

    updateShortcutRecorderUI();

    if (notifyHost) {
      send({ type: "set-listening", listening: Boolean(listenMode) });
    }
  }

  function applyCapturedShortcut(combo) {
    if (listenMode === "toggle-shortcut") {
      if (!Shared.isValidToggleShortcut(combo)) {
        hasToggleError = true;
        toggleErrorEl.textContent = t("shortcutInvalidError");
        toggleErrorEl.hidden = false;
        setListenMode("toggle-shortcut", { notifyHost: true });
        return;
      }
      hasToggleError = false;
      toggleErrorEl.hidden = true;
      state.toggleShortcut = combo;
      setListenMode(null, { notifyHost: true });
      renderSettings();
      updateSummary();
      send({ type: "set-toggle-shortcut", shortcut: combo });
      return;
    }

    setListenMode(null, { notifyHost: true });
    searchInput.value = combo;
    renderList();
    updateSelectAllState();
    searchInput.focus();
  }

  function handleToggleSiteViaShortcut() {
    if (isDirectStandalone) {
      if (!state.siteSupported || !state.siteKey) return;
      state.siteEnabled = !state.siteEnabled;
      const existing = state.savedSites.find((s) => s.siteKey === state.siteKey);
      if (existing) {
        existing.enabled = state.siteEnabled;
        if (existing.enabled && existing.activeCount === 0) {
          state.savedSites = state.savedSites.filter((s) => s.siteKey !== state.siteKey);
        }
      } else if (!state.siteEnabled) {
        state.savedSites.unshift({
          siteKey: state.siteKey,
          enabled: false,
          activeCount: state.shortcuts.filter((s) => s.active).length,
          isCurrent: true,
        });
      }
      updateSummary();
      renderSettings();
      return;
    }
    send({ type: "toggle-site-via-shortcut" });
  }

  listenBtn.addEventListener("click", () => {
    setListenMode(listenMode === "search" ? null : "search");
    if (listenMode === "search") {
      searchInput.focus();
    }
  });

  searchInput.addEventListener("input", () => {
    if (listenMode === "search") {
      setListenMode(null);
    }
    renderList();
    updateSelectAllState();
  });

  selectAllToggle.addEventListener("change", () => {
    if (!state.siteSupported) return;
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
    if (!state.siteSupported) return;
    const selectedEntries = state.shortcuts.filter((entry) => selectedIds.has(entry.id));
    if (!selectedEntries.length) {
      return;
    }
    const ids = [];
    for (const entry of selectedEntries) {
      entry.active = nextActive;
      ids.push(entry.id);
    }
    if (isDirectStandalone && state.siteKey) {
      const activeCount = state.shortcuts.filter((entry) => entry.active).length;
      const existing = state.savedSites.find((s) => s.siteKey === state.siteKey);
      if (existing) {
        existing.activeCount = activeCount;
      } else if (activeCount > 0 || !state.siteEnabled) {
        state.savedSites.unshift({
          siteKey: state.siteKey,
          enabled: state.siteEnabled,
          activeCount,
          isCurrent: true,
        });
      }
      if (existing && existing.enabled && activeCount === 0) {
        state.savedSites = state.savedSites.filter((s) => s.siteKey !== state.siteKey);
      }
    }
    updateSummary();
    renderList();
    renderSettings();
    send({ type: "set-shortcuts-bulk", ids, active: nextActive, checked: nextActive });
  }

  setActiveBtn.addEventListener("click", () => applyActiveToSelected(true));
  setPassiveBtn.addEventListener("click", () => applyActiveToSelected(false));

  copyJsonBtn.addEventListener("click", () => {
    const selected = state.shortcuts
      .filter((entry) => selectedIds.has(entry.id))
      .map(({ id, shortcut, description, mainGroupId, groupId, customGroupLabel, active }) => ({
        id,
        shortcut,
        description,
        mainGroup: I18n.getMainGroupLabel(state.locale, mainGroupId),
        group: groupId
          ? I18n.getSubGroupLabel(state.locale, groupId, customGroupLabel)
          : I18n.getMainGroupLabel(state.locale, mainGroupId),
        active: Boolean(active),
        status: t(active ? "statusActive" : "statusPassive").toLowerCase(),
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
    copyJsonBtn.textContent = t("btnJsonCopied");
    copyJsonBtn.classList.add("is-copied");
    copyResetTimer = window.setTimeout(() => {
      copyJsonBtn.textContent = t("btnJson");
      copyJsonBtn.classList.remove("is-copied");
    }, 1500);
  });

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.isComposing) {
        return;
      }
      if (listenMode !== null) {
        if (
          event.key === "Escape" &&
          !event.ctrlKey &&
          !event.altKey &&
          !event.shiftKey &&
          !event.metaKey
        ) {
          event.preventDefault();
          event.stopPropagation();
          setListenMode(null);
          return;
        }
        const combo = Shared.formatKeyboardEvent(event);
        event.preventDefault();
        event.stopPropagation();
        if (!combo) {
          return;
        }
        applyCapturedShortcut(combo);
        return;
      }

      if (state.toggleShortcut) {
        const combo = Shared.formatKeyboardEvent(event);
        if (combo && combo === state.toggleShortcut) {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) {
            handleToggleSiteViaShortcut();
          }
        }
      }
    },
    true
  );

  window.addEventListener("keydown", (event) => {
    if (listenMode !== null || event.key !== "Escape") {
      return;
    }
    if (activeView === "settings") {
      event.preventDefault();
      setActiveView("shortcuts");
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

  document.addEventListener(Shared.HOST_EVENT, (event) => {
    const msg = Shared.parseProtocolPayload(event.detail, Shared.HOST_SOURCE);
    if (!msg) return;
    event.preventDefault();
    handleHostMessage(msg);
  });

  window.addEventListener("message", (event) => {
    const msg = Shared.parseProtocolPayload(event.data, Shared.HOST_SOURCE);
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
      state.localePref = "auto";
      state.locale = I18n.resolveLocale("auto");
      state.globalEnabled = true;
      state.siteKey = "github.com";
      state.siteLabel = "github.com";
      state.siteSupported = true;
      state.siteEnabled = true;
      state.toggleShortcut = "Ctrl+Alt+K";
      state.shortcuts = list.map((item) => {
        const classified = item.mainGroupId
          ? {
              mainGroupId: item.mainGroupId,
              groupId: item.groupId || "",
              customGroupLabel: item.customGroupLabel || "",
            }
          : Shared.classifyShortcut(item.id, item.keyset, item.customGroupLabel);
        return {
          id: item.id,
          shortcut: item.shortcut,
          description: item.description,
          label: `${item.shortcut} — ${item.description} (${item.id})`,
          mainGroupId: classified.mainGroupId,
          groupId: classified.groupId,
          customGroupLabel: classified.customGroupLabel,
          active: hasBooleanActive ? Boolean(item.active) : defaultSelected.has(item.id),
        };
      });
      for (const builtin of Shared.BUILTIN_SHORTCUTS) {
        const description = I18n.t(state.locale, builtin.descriptionKey);
        const classified = Shared.classifyShortcut(builtin.id, "builtin", "");
        state.shortcuts.push({
          id: builtin.id,
          shortcut: builtin.shortcut,
          description,
          label: `${builtin.shortcut} — ${description} (${builtin.id})`,
          mainGroupId: classified.mainGroupId,
          groupId: classified.groupId,
          customGroupLabel: classified.customGroupLabel,
          keyset: "builtin",
          active: defaultSelected.has(builtin.id),
        });
      }
      const activeCount = state.shortcuts.filter((item) => item.active).length;
      state.savedSites = [
        { siteKey: "github.com", enabled: true, activeCount, isCurrent: true },
        { siteKey: "figma.com", enabled: true, activeCount: 3, isCurrent: false },
        { siteKey: "localhost:3000", enabled: false, activeCount: 2, isCurrent: false },
      ];
      applyTranslations();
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

  applyTranslations();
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

(() => {
  const POPUP_SOURCE = "web-shortcut-handoff-popup";
  const HOST_SOURCE = "web-shortcut-handoff-host";
  const HOST_EVENT = "WebShortcutHandoffHost";
  const POPUP_EVENT = "WebShortcutHandoffPopup";

  const masterToggle = document.getElementById("web-shortcut-handoff-master");
  const countBadge = document.getElementById("web-shortcut-handoff-count");
  const pausedBanner = document.getElementById("web-shortcut-handoff-paused");
  const searchInput = document.getElementById("web-shortcut-handoff-search");
  const selectAllToggle = document.getElementById("web-shortcut-handoff-select-all");
  const copyJsonBtn = document.getElementById("web-shortcut-handoff-copy-json");
  const listEl = document.getElementById("web-shortcut-handoff-list");

  const state = {
    enabled: true,
    shortcuts: [],
  };
  let hasReceivedState = false;
  let copyResetTimer = 0;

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
      state.shortcuts = Array.isArray(msg.shortcuts) ? msg.shortcuts : [];
      updateSummary();
      renderList();
    } else if (type === "focus-search") {
      searchInput.focus();
      searchInput.select();
    }
  }

  function getFilteredShortcuts() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    if (!query) {
      return state.shortcuts;
    }
    return state.shortcuts.filter((entry) => {
      const haystack = `${entry.shortcut} ${entry.description} ${entry.id} ${entry.label || ""}`.toLocaleLowerCase();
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
    const checkedCount = visible.filter((entry) => entry.checked).length;
    selectAllToggle.disabled = false;
    selectAllToggle.checked = checkedCount === visible.length;
    selectAllToggle.indeterminate = checkedCount > 0 && checkedCount < visible.length;
  }

  function updateSummary() {
    const selectedCount = state.shortcuts.filter((entry) => entry.checked).length;
    countBadge.textContent = `${selectedCount} seçili`;
    masterToggle.checked = state.enabled;
    pausedBanner.hidden = state.enabled;
    listEl.classList.toggle("is-paused", !state.enabled);
    copyJsonBtn.disabled = selectedCount === 0;
    updateSelectAllState();
  }

  function renderList() {
    const previousScroll = listEl.scrollTop;
    const filtered = getFilteredShortcuts();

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

    for (const entry of filtered) {
      const row = document.createElement("label");
      row.className = "shortcut-row";
      row.setAttribute("role", "listitem");
      if (entry.checked) {
        row.classList.add("is-checked");
      }

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "shortcut-checkbox";
      checkbox.checked = Boolean(entry.checked);
      checkbox.addEventListener("change", () => {
        entry.checked = checkbox.checked;
        row.classList.toggle("is-checked", entry.checked);
        updateSummary();
        send({ type: "toggle-shortcut", id: entry.id, checked: entry.checked });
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

      main.append(keys, desc);
      meta.append(main, idLine);
      row.append(checkbox, meta);
      fragment.appendChild(row);
    }

    listEl.replaceChildren(fragment);
    listEl.scrollTop = previousScroll;
  }

  masterToggle.addEventListener("change", () => {
    state.enabled = masterToggle.checked;
    updateSummary();
    send({ type: "set-master", enabled: state.enabled });
  });

  searchInput.addEventListener("input", () => {
    renderList();
    updateSelectAllState();
  });

  selectAllToggle.addEventListener("change", () => {
    const targetChecked = selectAllToggle.checked;
    const visible = getFilteredShortcuts();
    const ids = visible.map((entry) => entry.id);
    if (!ids.length) {
      return;
    }
    for (const entry of visible) {
      entry.checked = targetChecked;
    }
    updateSummary();
    renderList();
    send({ type: "set-shortcuts-bulk", ids, checked: targetChecked });
  });

  copyJsonBtn.addEventListener("click", () => {
    const selected = state.shortcuts
      .filter((entry) => entry.checked)
      .map(({ id, shortcut, description }) => ({ id, shortcut, description }));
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
    copyJsonBtn.textContent = "Kopyalandı";
    copyJsonBtn.classList.add("is-copied");
    copyResetTimer = window.setTimeout(() => {
      copyJsonBtn.textContent = "JSON";
      copyJsonBtn.classList.remove("is-copied");
    }, 1500);
  });

  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") {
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
      hasReceivedState = true;
      state.enabled = true;
      state.shortcuts = list.map((item) => ({
        id: item.id,
        shortcut: item.shortcut,
        description: item.description,
        label: `${item.shortcut} — ${item.description} (${item.id})`,
        checked: defaultSelected.has(item.id),
      }));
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

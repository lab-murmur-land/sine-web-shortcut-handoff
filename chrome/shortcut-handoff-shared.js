(function (root) {
  "use strict";

  const HOST_SOURCE = "web-shortcut-handoff-host";
  const POPUP_SOURCE = "web-shortcut-handoff-popup";
  const HOST_EVENT = "WebShortcutHandoffHost";
  const POPUP_EVENT = "WebShortcutHandoffPopup";

  const PREF_BRANCH = "userChrome.reservedKeys.webCapture.";
  const SITES_PREF = PREF_BRANCH + "sites";
  const MASTER_PREF = PREF_BRANCH + "enabled";
  const TOGGLE_SHORTCUT_PREF = PREF_BRANCH + "toggleShortcut";
  const LOCALE_PREF = PREF_BRANCH + "locale";

  const MAIN_GROUP_ORDER = ["zen", "browser", "devtools", "extensions", "other"];

  const SUBGROUP_ORDER = [
    "compact_mode",
    "workspaces",
    "split_view",
    "tabs_windows",
    "navigation",
    "page_view",
    "search_edit",
    "bookmarks_history",
    "tools_downloads",
    "other",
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
    ["zen", "compact_mode", new Set(["zen-compact-mode-toggle", "zen-compact-mode-show-sidebar"])],
    ["zen", "workspaces", new Set(["zen-close-all-unpinned-tabs"])],
    ["zen", "split_view", new Set(["zen-new-empty-split-view"])],
    [
      "browser",
      "tabs_windows",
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
        "wsh_builtin_prevTab",
        "wsh_builtin_nextTab",
        "wsh_builtin_moveTabBackward",
        "wsh_builtin_moveTabForward",
      ]),
    ],
    [
      "browser",
      "navigation",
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
      "browser",
      "page_view",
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
      "browser",
      "search_edit",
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
      "browser",
      "bookmarks_history",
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
      "browser",
      "tools_downloads",
      new Set(["key_openAddons", "key_openDownloads", "key_sanitize", "key_aboutProcesses"]),
    ],
  ];

  const PURE_MODIFIERS = new Set(["Control", "Alt", "Shift", "Meta", "AltGraph", "OS"]);
  const SPECIAL_KEY_NAMES = {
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
  const MODIFIER_PREFIXES = ["Ctrl+", "Alt+", "Shift+", "Meta+"];

  const BUILTIN_SHORTCUTS = [
    {
      id: "wsh_builtin_prevTab",
      shortcut: "Ctrl+PAGE UP",
      descriptionKey: "builtinPrevTab",
      key: "PageUp",
      keycode: "VK_PAGE_UP",
      keyCodeNum: 33,
      ctrl: true,
      shift: false,
      advanceDir: -1,
    },
    {
      id: "wsh_builtin_nextTab",
      shortcut: "Ctrl+PAGE DOWN",
      descriptionKey: "builtinNextTab",
      key: "PageDown",
      keycode: "VK_PAGE_DOWN",
      keyCodeNum: 34,
      ctrl: true,
      shift: false,
      advanceDir: 1,
    },
    {
      id: "wsh_builtin_moveTabBackward",
      shortcut: "Ctrl+Shift+PAGE UP",
      descriptionKey: "builtinMoveTabBackward",
      key: "PageUp",
      keycode: "VK_PAGE_UP",
      keyCodeNum: 33,
      ctrl: true,
      shift: true,
      advanceDir: 0,
    },
    {
      id: "wsh_builtin_moveTabForward",
      shortcut: "Ctrl+Shift+PAGE DOWN",
      descriptionKey: "builtinMoveTabForward",
      key: "PageDown",
      keycode: "VK_PAGE_DOWN",
      keyCodeNum: 34,
      ctrl: true,
      shift: true,
      advanceDir: 0,
    },
  ];

  function matchBuiltinShortcutEvent(event) {
    if (!event || !event.ctrlKey || event.altKey || event.metaKey) {
      return null;
    }
    let keyName = "";
    if (event.key === "PageUp" || event.code === "PageUp" || event.keyCode === 33) {
      keyName = "PageUp";
    } else if (event.key === "PageDown" || event.code === "PageDown" || event.keyCode === 34) {
      keyName = "PageDown";
    } else {
      return null;
    }
    const shift = Boolean(event.shiftKey);
    return BUILTIN_SHORTCUTS.find((entry) => entry.key === keyName && entry.shift === shift) || null;
  }

  function matchBuiltinShortcutKeyElement(keyEl) {
    if (!keyEl || typeof keyEl.getAttribute !== "function") {
      return null;
    }
    const keycode = String(keyEl.getAttribute("keycode") || "").trim().toUpperCase();
    if (keycode !== "VK_PAGE_UP" && keycode !== "VK_PAGE_DOWN") {
      return null;
    }
    const modifiers = new Set(
      String(keyEl.getAttribute("modifiers") || "")
        .toLowerCase()
        .split(/[\s,]+/)
        .filter(Boolean)
    );
    const hasCtrl = modifiers.has("accel") || modifiers.has("control") || modifiers.has("ctrl");
    const hasAlt = modifiers.has("alt");
    const hasMeta = modifiers.has("meta") || modifiers.has("os");
    if (!hasCtrl || hasAlt || hasMeta) {
      return null;
    }
    const hasShift = modifiers.has("shift");
    return (
      BUILTIN_SHORTCUTS.find((entry) => entry.keycode === keycode && entry.shift === hasShift) ||
      null
    );
  }

  /**
   * Parse and validate a host/popup bridge message against its expected source.
   */
  function parseProtocolPayload(raw, expectedSource) {
    let parsed = raw;
    if (typeof raw === "string") {
      try {
        parsed = JSON.parse(raw);
      } catch (_) {
        return null;
      }
    }
    if (!parsed || typeof parsed !== "object" || parsed.source !== expectedSource) {
      return null;
    }
    return parsed;
  }

  /**
   * Format a DOM KeyboardEvent into a canonical shortcut string (e.g. "Ctrl+Alt+K").
   */
  function formatKeyboardEvent(event) {
    if (!event || PURE_MODIFIERS.has(event.key)) {
      return null;
    }

    const parts = [];
    if (event.ctrlKey) parts.push("Ctrl");
    if (event.altKey) parts.push("Alt");
    if (event.shiftKey) parts.push("Shift");
    if (event.metaKey) parts.push("Meta");

    let keyPart = SPECIAL_KEY_NAMES[event.key] || "";
    if (!keyPart) {
      const keyStr = typeof event.key === "string" ? event.key : "";
      const codeStr = typeof event.code === "string" ? event.code : "";
      if (/^F\d{1,2}$/i.test(keyStr)) {
        keyPart = keyStr.toUpperCase();
      } else if (keyStr.length === 1) {
        keyPart = keyStr.toUpperCase();
      } else if (!event.shiftKey && /^Digit[0-9]$/.test(codeStr)) {
        keyPart = codeStr.slice(5);
      } else if (/^Key[A-Z]$/.test(codeStr)) {
        keyPart = codeStr.slice(3);
      } else {
        keyPart = keyStr.toUpperCase();
      }
    }

    if (keyPart) parts.push(keyPart);
    return parts.length ? parts.join("+") : null;
  }

  /**
   * Parse a canonical shortcut string into modifier set + key token (handles "Ctrl++" safely).
   */
  function parseShortcutCombo(combo) {
    if (typeof combo !== "string") return null;
    const trimmed = combo.trim();
    if (!trimmed) return null;

    const modifiers = new Set();
    let rest = trimmed;
    let matched = true;
    while (matched) {
      matched = false;
      for (const prefix of MODIFIER_PREFIXES) {
        if (rest.startsWith(prefix)) {
          const mod = prefix.slice(0, -1);
          if (modifiers.has(mod)) return null;
          modifiers.add(mod);
          rest = rest.slice(prefix.length);
          matched = true;
          break;
        }
      }
    }
    if (!rest) return null;
    return { modifiers, key: rest };
  }

  /**
   * Return true if the shortcut has at least one primary modifier (Ctrl/Alt/Meta) or is F1-F24.
   */
  function isValidToggleShortcut(combo) {
    const parsed = parseShortcutCombo(combo);
    if (!parsed) return false;
    const hasPrimaryModifier =
      parsed.modifiers.has("Ctrl") ||
      parsed.modifiers.has("Alt") ||
      parsed.modifiers.has("Meta");
    const isFunctionKey = /^F([1-9]|1[0-9]|2[0-4])$/.test(parsed.key);
    return hasPrimaryModifier || isFunctionKey;
  }

  /**
   * Classify a shortcut ID/keyset/menu label into canonical group IDs.
   */
  function classifyShortcut(id, keysetId, menuLabel) {
    const safeId = typeof id === "string" ? id : "";
    const lowerKeyset = String(keysetId || "").toLowerCase();

    if (safeId.startsWith("ext-key-id-") || lowerKeyset.includes("ext")) {
      return { mainGroupId: "extensions", groupId: "", customGroupLabel: "" };
    }
    if (DEVTOOLS_IDS.has(safeId) || lowerKeyset.includes("devtools")) {
      return { mainGroupId: "devtools", groupId: "", customGroupLabel: "" };
    }
    for (const [mainGroupId, groupId, idSet] of GROUP_RULES) {
      if (idSet.has(safeId)) {
        return { mainGroupId, groupId, customGroupLabel: "" };
      }
    }
    if (safeId.startsWith("zen-workspace-")) {
      return { mainGroupId: "zen", groupId: "workspaces", customGroupLabel: "" };
    }
    if (safeId.startsWith("zen-split-view-")) {
      return { mainGroupId: "zen", groupId: "split_view", customGroupLabel: "" };
    }
    if (safeId.startsWith("zen-") || lowerKeyset === "zenkeyset") {
      return { mainGroupId: "zen", groupId: "other", customGroupLabel: "" };
    }
    if (menuLabel) {
      return { mainGroupId: "browser", groupId: "custom", customGroupLabel: String(menuLabel) };
    }
    return { mainGroupId: "other", groupId: "", customGroupLabel: "" };
  }

  function mainGroupSortIndex(mainGroupId) {
    const idx = MAIN_GROUP_ORDER.indexOf(mainGroupId);
    return idx !== -1 ? idx : MAIN_GROUP_ORDER.length;
  }

  function subGroupSortIndex(groupId) {
    if (!groupId) return -1;
    const idx = SUBGROUP_ORDER.indexOf(groupId);
    return idx !== -1 ? idx : SUBGROUP_ORDER.length - 1;
  }

  function partitionSubgroups(entries, resolveLabels) {
    const directItems = [];
    const buckets = new Map();
    const customBuckets = new Map();

    for (const entry of entries) {
      if (!entry.groupId) {
        directItems.push(entry);
        continue;
      }
      if (entry.groupId === "custom" && entry.customGroupLabel) {
        if (!customBuckets.has(entry.customGroupLabel)) {
          customBuckets.set(entry.customGroupLabel, []);
        }
        customBuckets.get(entry.customGroupLabel).push(entry);
        continue;
      }
      if (!buckets.has(entry.groupId)) buckets.set(entry.groupId, []);
      buckets.get(entry.groupId).push(entry);
    }

    const subgroups = [];
    const labelForSub = (groupId, customLabel) =>
      typeof resolveLabels?.subGroup === "function"
        ? resolveLabels.subGroup(groupId, customLabel)
        : customLabel || groupId;

    for (const groupId of SUBGROUP_ORDER) {
      if (groupId === "other") continue;
      const items = buckets.get(groupId);
      if (items?.length) {
        subgroups.push({ id: groupId, name: labelForSub(groupId, ""), items });
        buckets.delete(groupId);
      }
    }

    const customNames = [...customBuckets.keys()].sort((a, b) => a.localeCompare(b));
    for (const customName of customNames) {
      subgroups.push({
        id: `custom:${customName}`,
        name: labelForSub("custom", customName),
        items: customBuckets.get(customName),
      });
    }

    const otherItems = buckets.get("other");
    if (otherItems?.length) {
      subgroups.push({ id: "other", name: labelForSub("other", ""), items: otherItems });
    }
    return { subgroups, directItems };
  }

  /**
   * Partition shortcut entries into ordered main groups and subgroups with resolved display labels.
   */
  function partitionHierarchy(entries, resolveLabels) {
    const mainBuckets = new Map();
    for (const entry of entries) {
      const classified = entry.mainGroupId
        ? {
            mainGroupId: entry.mainGroupId,
            groupId: entry.groupId || "",
            customGroupLabel: entry.customGroupLabel || "",
          }
        : classifyShortcut(entry.id, entry.keyset, entry.customGroupLabel);
      const mainId = classified.mainGroupId || "other";
      if (!mainBuckets.has(mainId)) mainBuckets.set(mainId, []);
      mainBuckets.get(mainId).push({
        ...entry,
        mainGroupId: mainId,
        groupId: classified.groupId,
        customGroupLabel: classified.customGroupLabel,
      });
    }

    const labelForMain = (mainId) =>
      typeof resolveLabels?.mainGroup === "function" ? resolveLabels.mainGroup(mainId) : mainId;

    const ordered = [];
    const pushMain = (mainId, items) => {
      if (!items?.length) return;
      const { subgroups, directItems } = partitionSubgroups(items, resolveLabels);
      ordered.push({ id: mainId, name: labelForMain(mainId), items, subgroups, directItems });
    };

    for (const mainId of MAIN_GROUP_ORDER) {
      if (mainId === "other") continue;
      if (mainBuckets.has(mainId)) {
        pushMain(mainId, mainBuckets.get(mainId));
        mainBuckets.delete(mainId);
      }
    }

    const fallbackOther = mainBuckets.get("other");
    mainBuckets.delete("other");
    for (const mainId of [...mainBuckets.keys()].sort((a, b) => a.localeCompare(b))) {
      pushMain(mainId, mainBuckets.get(mainId));
    }
    if (fallbackOther?.length) {
      pushMain("other", fallbackOther);
    }
    return ordered;
  }

  function normalizeSiteEntry(rawEntry) {
    const enabled = rawEntry?.enabled !== false;
    const rawShortcuts = Array.isArray(rawEntry?.shortcuts) ? rawEntry.shortcuts : [];
    const shortcuts = [...new Set(rawShortcuts.filter((id) => typeof id === "string" && id))];
    return { enabled, shortcuts };
  }

  function normalizeSitesMap(rawMap, { pruneEmpty = false } = {}) {
    const out = {};
    if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) {
      return out;
    }
    for (const [siteKey, rawEntry] of Object.entries(rawMap)) {
      if (typeof siteKey !== "string" || !siteKey) continue;
      if (!rawEntry || typeof rawEntry !== "object" || Array.isArray(rawEntry)) continue;
      const normalized = normalizeSiteEntry(rawEntry);
      if (pruneEmpty && normalized.enabled !== false && normalized.shortcuts.length === 0) {
        continue;
      }
      out[siteKey] = normalized;
    }
    return out;
  }

  function getSiteConfig(sitesMap, siteKey) {
    if (!siteKey || !sitesMap || !Object.prototype.hasOwnProperty.call(sitesMap, siteKey)) {
      return { enabled: true, shortcuts: new Set() };
    }
    const entry = sitesMap[siteKey];
    return {
      enabled: entry.enabled !== false,
      shortcuts: new Set(entry.shortcuts),
    };
  }

  function buildSavedSitesList(sitesMap, currentSiteKey) {
    return Object.entries(sitesMap || {})
      .map(([siteKey, entry]) => ({
        siteKey,
        enabled: entry.enabled !== false,
        activeCount: Array.isArray(entry.shortcuts) ? entry.shortcuts.length : 0,
        isCurrent: Boolean(currentSiteKey && siteKey === currentSiteKey),
      }))
      .sort((a, b) => {
        if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
        return a.siteKey.localeCompare(b.siteKey);
      });
  }

  const api = {
    HOST_SOURCE,
    POPUP_SOURCE,
    HOST_EVENT,
    POPUP_EVENT,
    PREF_BRANCH,
    SITES_PREF,
    MASTER_PREF,
    TOGGLE_SHORTCUT_PREF,
    LOCALE_PREF,
    MAIN_GROUP_ORDER,
    SUBGROUP_ORDER,
    DEVTOOLS_IDS,
    GROUP_RULES,
    BUILTIN_SHORTCUTS,
    matchBuiltinShortcutEvent,
    matchBuiltinShortcutKeyElement,
    parseProtocolPayload,
    formatKeyboardEvent,
    parseShortcutCombo,
    isValidToggleShortcut,
    classifyShortcut,
    mainGroupSortIndex,
    subGroupSortIndex,
    partitionHierarchy,
    normalizeSiteEntry,
    normalizeSitesMap,
    getSiteConfig,
    buildSavedSitesList,
  };

  if (root && typeof root === "object") {
    root.WebShortcutHandoffShared = api;
  }
  if (typeof module !== "undefined" && module && module.exports) {
    module.exports = api;
  }
})(typeof this === "object" && this !== null ? this : typeof globalThis !== "undefined" ? globalThis : {});

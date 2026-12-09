<div align="center">

# Web Shortcut Handoff

**Choose per-site which Zen Browser keyboard shortcuts are handed directly to web pages.**

**English** · [Türkçe](README.tr.md)

[![Version](https://img.shields.io/badge/version-0.6.0-16833b?style=flat-square)](theme.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-2563eb?style=flat-square)](theme.json)
[![Zen Browser](https://img.shields.io/badge/Zen_Browser-Sine_Mod-111827?style=flat-square)](https://github.com/CosmoCreeper/Sine)

</div>

---

## Overview

Web Shortcut Handoff (`sine-web-shortcut-handoff`) is a [Sine](https://github.com/CosmoCreeper/Sine) mod for **Zen Browser** that lets you selectively release browser-reserved keyboard shortcuts (such as `Ctrl+W`, `Ctrl+T`, `Ctrl+N`, `Ctrl+P`, `Ctrl+Shift+P`, or any discovered Zen/Firefox/DevTools/extension binding) to the active web page on a **per-site basis**.

Instead of a global all-or-nothing override, each site keeps its own independent shortcut allowlist and pause state, automatically applied as you switch tabs, navigate, or change Split View pane focus.

---

## Features

- **Per-site configuration** — Separate shortcut selections and enabled/paused state for `http(s)://host:port`, `file://`, and `moz-extension://<id>` pages.
- **Dynamic keyset discovery** — Automatically discovers `<key>` bindings across Zen, Firefox, Developer Tools, and installed extensions (plus built-in tab shortcuts `Ctrl+PageUp`/`PageDown` and `Ctrl+Shift+PageUp`/`PageDown` that do not appear in `<keyset>` / `about:keyboard`), organized into a collapsible two-level hierarchy.
- **Instant key-capture search & bulk editing** — Search by key name, action label, or key ID, press the `⌨` capture button to find a shortcut by pressing its key combo, and mark selections **Active** / **Passive** or export them as **JSON**.
- **Per-site toggle shortcut** — Assign a custom keyboard shortcut (requiring `Ctrl`/`Alt`/`Meta` or `F1`–`F24`) in Settings to toggle handoff on the active site with a subtle corner toast notification.
- **Independent global switch** — Pause or resume shortcut handoff across all sites from Settings without erasing per-site configurations.
- **Bilingual UI (EN / TR)** — Automatically follows the browser locale (`tr*` → Turkish, otherwise English), with an **Auto / Türkçe / English** selector in Settings.

---

## Installation

### Via Sine Mods

1. Install the [Sine](https://github.com/CosmoCreeper/Sine) mod loader in Zen Browser.
2. Enable **Allow JavaScript from unofficial sources** in Sine Mods settings.
3. Install this repository (`lab-murmur-land/sine-web-shortcut-handoff`) from Sine Mods.
4. Restart Zen Browser.

### Local Development Install / Update

Run `./install-local.sh` from the repository root to install or update a local Sine copy across Zen profiles:

```bash
./install-local.sh
```

To target a specific profile directory instead of the default Zen Flatpak path (`~/.var/app/app.zen_browser.zen/.zen`):

```bash
ZEN_PROFILE_ROOT=/path/to/profile ./install-local.sh
```

The installer verifies non-symlinked targets, stages assets beside their destinations for atomic replacement, syncs `mods.json`, and sets `"no-updates": true` so Sine's remote updater does not overwrite local edits. Restart Zen (or open a new Zen window) after updating.

---

## Usage

### Toolbar Button States

The `⌨` button in the navigation bar reflects the state of the active tab:

| Color | Meaning |
| --- | --- |
| **Green** | Shortcut handoff is active for the current site. |
| **Gray** | Handoff is paused for the current site, or the active page is an unsupported internal page (`about:`, `chrome:`, etc.). |
| **Amber** | Global handoff is turned off in Settings (no sites receive handed-off shortcuts). |

### Configuring Shortcuts for a Site

1. Navigate to a supported site (`http:`, `https:`, `file://`, or `moz-extension:`).
2. Click the `⌨` toolbar button to open the popup.
3. Use the search field or click `⌨` next to it and press a key combination to filter shortcuts.
4. Check one or more shortcuts (or group checkboxes) and click **Active** to hand them to the web page, or **Passive** to restore Zen's default handling.
5. Use the header toggle switch to pause or resume handoff for the current site without losing its saved shortcuts.

### Settings (`⚙`)

Click the gear icon in the top-right corner of the popup to configure:

- **Enable on all sites** — Independent global switch that temporarily pauses handoff everywhere while preserving all per-site configurations.
- **Site toggle shortcut** — Click **Assign key** and press a combination (`Ctrl`, `Alt`, `Meta`, or `F1`–`F24`) to toggle the active site on or off from any tab. Pressing it on an unsupported page shows a warning toast without changing preferences; pressing it while the global switch is off updates the site state and reminds you `(Global off)` in the toast.
- **Language** — Choose **Auto**, **Türkçe**, or **English** (translates the popup, group headers, toolbar tooltips, and toast notifications).
- **Saved sites** — View all sites with stored configurations, toggle individual sites on/off, or remove saved entries.

---

## Preferences (`about:config`)

| Preference | Type | Default | Description |
| --- | --- | --- | --- |
| `userChrome.reservedKeys.webCapture.sites` | String (JSON) | `"{}"` | Per-site map of `{ [siteKey]: { enabled, shortcuts } }`. |
| `userChrome.reservedKeys.webCapture.enabled` | Boolean | `true` | Global switch controlling whether any site receives handed-off shortcuts. |
| `userChrome.reservedKeys.webCapture.toggleShortcut` | String | `""` | Canonical shortcut string for toggling the active site (e.g. `"Ctrl+Alt+K"`). |
| `userChrome.reservedKeys.webCapture.locale` | String | `"auto"` | Interface locale preference (`"auto"`, `"en"`, or `"tr"`). |

---

## Project Structure

| Path | Role |
| --- | --- |
| [`theme.json`](theme.json) | Sine mod manifest, entry scripts, and stylesheet metadata. |
| [`install-local.sh`](install-local.sh) | Atomic local Sine installer and `mods.json` synchronizer. |
| [`chrome/shortcut-handoff.uc.js`](chrome/shortcut-handoff.uc.js) | Browser chrome script: toolbar button, popup panel, tab/location listeners, keyset `reserved="false"` patching, and toast notifications. |
| [`chrome/shortcut-handoff-shared.js`](chrome/shortcut-handoff-shared.js) | Shared pure helpers: protocol constants, key formatting/validation, shortcut classification, hierarchy partitioning, and site-map normalization. |
| [`chrome/shortcut-handoff-i18n.js`](chrome/shortcut-handoff-i18n.js) | EN/TR localization catalogs, system locale detection, and string interpolation helpers. |
| [`chrome/shortcut-handoff.html`](chrome/shortcut-handoff.html) | Standalone HTML document rendered inside the popup iframe. |
| [`chrome/shortcut-handoff-popup.js`](chrome/shortcut-handoff-popup.js) | Popup UI state management, rendering, search/key-capture, Settings view, and host messaging bridge. |
| [`chrome/shortcut-handoff-popup.css`](chrome/shortcut-handoff-popup.css) | Popup light/dark theme styling and component styles. |
| [`chrome/shortcut-handoff.css`](chrome/shortcut-handoff.css) | Browser chrome toolbar button, panel container, and toast notification styles. |
| [`dev/preview.html`](dev/preview.html) | Browser-free standalone UI preview harness with simulated multi-site state and `localStorage` persistence. |
| [`dev/demo-shortcuts.js`](dev/demo-shortcuts.js) | Sample Zen/Firefox shortcut dataset used by `dev/preview.html`. |
| [`dev/shortcut-capture-test.html`](dev/shortcut-capture-test.html) | Minimal page for testing whether `Ctrl+W`, `Ctrl+T`, `Ctrl+N`, `Ctrl+P`, and `Ctrl+Shift+P` reach the web page. |

---

## Development & Preview

- Open [`dev/preview.html`](dev/preview.html) directly in any browser to inspect and test the popup UI, site switching, key capture, Settings view, and EN/TR language switching without restarting Zen.
- Open [`dev/shortcut-capture-test.html`](dev/shortcut-capture-test.html) in Zen Browser to verify that selected shortcuts reach page-level `keydown` listeners with `defaultPrevented`.
- Run syntax checks on all JavaScript files (requires Node 14+):

```bash
node --check chrome/shortcut-handoff-shared.js chrome/shortcut-handoff-i18n.js chrome/shortcut-handoff.uc.js chrome/shortcut-handoff-popup.js
```

---

## Limitations & Notes

- Browser internal pages (`about:*`, `chrome:*`, etc.) cannot be configured per site and are marked as unsupported.
- Shortcuts are discovered from the active window's XUL `<keyset>` elements and patched by toggling `reserved="false"`. Future Zen Browser or Firefox updates may change internal key IDs or event handling.
- Released under the **MIT License**.

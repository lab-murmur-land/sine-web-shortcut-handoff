# sine-web-shortcut-handoff

A Sine mod for Zen Browser that lets you choose which browser keyboard shortcuts are handed to web pages.

## Install

Install Sine, allow JavaScript from unofficial sources in Sine Mods, then install this repository from Sine Mods and restart Zen.

## Configure shortcuts

Click the ⌨ toolbar button to see the keyboard shortcuts defined by Zen. Search by shortcut or action, then check a shortcut to let the active web page receive it. Choices are saved per shortcut and applied across browser windows. Use **Genel olarak açık** to pause or resume all selected shortcuts at once; turning it off keeps your per-shortcut choices for later. Uncheck an individual shortcut to restore Zen's original behavior for it.

The list is discovered from Zen's current keyset, so it can include shortcuts beyond the common Ctrl+W, Ctrl+T, Ctrl+N, Ctrl+P and Ctrl+Shift+P bindings.

## Project files

- chrome/shortcut-handoff.html is the standalone popup document loaded inside the panel iframe.
- chrome/shortcut-handoff-popup.js renders the searchable shortcut checkboxes and communicates with the host window.
- chrome/shortcut-handoff-popup.css styles the iframe popup UI.
- chrome/shortcut-handoff.css styles the toolbar button, panel, and iframe container in browser chrome.
- chrome/shortcut-handoff.uc.js creates the toolbar button and panel, bridges state to the iframe, and applies selected shortcuts at startup.

The local installer copies these files into the installed Sine mod directory and syncs `mods.json`. Restart Zen after updates to load the new assets.

## Update a local Sine install

After installing the mod once through Sine, run `./install-local.sh` from this repository. The script updates matching Sine installs below `ZEN_PROFILE_ROOT` (the default is the Zen Flatpak .zen directory), syncs mod metadata (`scripts`, `style`, `version`) in `mods.json` while keeping runtime flags intact, rejects symlinked mod targets, stages files beside their destinations, and replaces each file atomically. Point `ZEN_PROFILE_ROOT` at a single profile directory to limit the update scope. Restart Zen after each update.

This mod is experimental and targets Zen's internal browser UI. Browser updates may change key IDs or event handling.

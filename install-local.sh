#!/usr/bin/env bash
set -euo pipefail
umask 077

repo_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
profile_root="${ZEN_PROFILE_ROOT:-${HOME:?HOME must be set}/.var/app/app.zen_browser.zen/.zen}"
mod_id="web-shortcut-handoff"
assets=(
  "theme.json"
  "chrome/shortcut-handoff.uc.js"
  "chrome/shortcut-handoff-shared.js"
  "chrome/shortcut-handoff-i18n.js"
  "chrome/shortcut-handoff.html"
  "chrome/shortcut-handoff.css"
  "chrome/shortcut-handoff-popup.js"
  "chrome/shortcut-handoff-popup.css"
)

if [[ ! -d "$profile_root" ]]; then
  printf 'Zen profile directory not found: %s\n' "$profile_root" >&2
  exit 1
fi
profile_root="$(realpath -e -- "$profile_root")"
if [[ "$profile_root" == "/" ]]; then
  printf 'Refusing to search from the filesystem root.\n' >&2
  exit 1
fi

for asset in "${assets[@]}"; do
  source="$repo_dir/$asset"
  if [[ ! -f "$source" || -L "$source" ]]; then
    printf 'Missing or symlinked source file: %s\n' "$source" >&2
    exit 1
  fi
done

if ! command -v python3 >/dev/null 2>&1; then
  printf 'python3 is required to synchronize Sine mods.json.\n' >&2
  exit 1
fi

mapfile -d '' -t mods_jsons < <(
  find -P "$profile_root" -path '*/chrome/sine-mods/mods.json' -type f -print0
)
if [[ ${#mods_jsons[@]} -eq 0 ]]; then
  printf 'Sine was not found below %s. Install the Sine mod loader first.\n' "$profile_root" >&2
  exit 1
fi

declare -a mod_dirs=()
declare -a chrome_dirs=()
declare -a stage_paths=()
declare -a target_paths=()
cleanup() {
  for path in "${stage_paths[@]}"; do
    if [[ -e "$path" ]]; then rm -f -- "$path"; fi
  done
}
trap cleanup EXIT

for mods_json in "${mods_jsons[@]}"; do
  if [[ ! -f "$mods_json" || -L "$mods_json" ]]; then
    printf 'Refusing missing or symlinked Sine mods.json: %s\n' "$mods_json" >&2
    exit 1
  fi
  canonical_mods_json="$(realpath -e -- "$mods_json")"
  case "$canonical_mods_json" in
    "$profile_root"/*) ;;
    *) printf 'Refusing mods.json path outside profile root: %s\n' "$canonical_mods_json" >&2; exit 1 ;;
  esac
  mod_dir="$(dirname -- "$mods_json")/$mod_id"
  if [[ -L "$mod_dir" || ( -e "$mod_dir" && ! -d "$mod_dir" ) ]]; then
    printf 'Refusing invalid mod directory: %s\n' "$mod_dir" >&2
    exit 1
  fi
  chrome_dir="$mod_dir/chrome"
  if [[ -L "$chrome_dir" || ( -e "$chrome_dir" && ! -d "$chrome_dir" ) ]]; then
    printf 'Refusing invalid chrome directory: %s\n' "$chrome_dir" >&2
    exit 1
  fi
  for asset in "${assets[@]}"; do
    target="$mod_dir/$asset"
    if [[ -L "$target" || ( -e "$target" && ! -f "$target" ) ]]; then
      printf 'Refusing unsafe destination: %s\n' "$target" >&2
      exit 1
    fi
  done
  mod_dirs+=("$mod_dir")
  chrome_dirs+=("$chrome_dir")
done

printf 'Installing or updating %d Sine installation(s):\n' "${#mods_jsons[@]}"
for mod_dir in "${mod_dirs[@]}"; do printf '  %s\n' "$mod_dir"; done

for i in "${!mods_jsons[@]}"; do
  mod_dir="${mod_dirs[$i]}"
  chrome_dir="${chrome_dirs[$i]}"
  mods_json="${mods_jsons[$i]}"
  if [[ ! -d "$mod_dir" ]]; then mkdir -m 700 -- "$mod_dir"; fi
  if [[ ! -d "$chrome_dir" ]]; then mkdir -m 700 -- "$chrome_dir"; fi
  for asset in "${assets[@]}"; do
    target="$mod_dir/$asset"
    target_dir="$(dirname -- "$target")"
    staged="$(mktemp --tmpdir="$target_dir" ".${mod_id}.update.XXXXXX")"
    stage_paths+=("$staged")
    target_paths+=("$target")
    install -m 0644 -- "$repo_dir/$asset" "$staged"
  done

  mods_dir="$(dirname -- "$mods_json")"
  staged_mods="$(mktemp --tmpdir="$mods_dir" ".${mod_id}.mods.XXXXXX")"
  stage_paths+=("$staged_mods")
  target_paths+=("$mods_json")
  python3 - "$repo_dir/theme.json" "$mods_json" "$staged_mods" "$mod_id" <<'PY'
import json
import sys

theme_path, mods_path, out_path, mod_id = sys.argv[1:5]
with open(theme_path, "r", encoding="utf-8") as fh:
    theme = json.load(fh)
with open(mods_path, "r", encoding="utf-8") as fh:
    mods = json.load(fh)

if not isinstance(theme, dict) or theme.get("id") != mod_id:
    raise SystemExit(f"Expected theme.json id {mod_id}")
if not isinstance(mods, dict):
    raise SystemExit(f"Expected an object in {mods_path}")

entry = mods.get(mod_id)
if entry is None:
    # Sine uses the id inside each value when building its installed-mod list.
    entry = dict(theme)
    entry["enabled"] = True
elif not isinstance(entry, dict):
    raise SystemExit(f"Expected {mod_id} entry in {mods_path} to be an object")
else:
    entry = dict(entry)
    runtime_keys = {"enabled", "origin", "preferences", "no-updates", "stars"}
    for key, value in theme.items():
        if key not in runtime_keys:
            entry[key] = value
    # Repair entries written by earlier versions of this installer too.
    entry["id"] = mod_id

# This is a local development copy. Sine's remote updater would replace it
# with the repository archive and can remove files while local edits are made.
entry["no-updates"] = True

mods[mod_id] = entry
with open(out_path, "w", encoding="utf-8") as fh:
    json.dump(mods, fh, ensure_ascii=False, separators=(",", ":"))
PY
  chmod 0644 -- "$staged_mods"
done

for i in "${!stage_paths[@]}"; do
  mv -fT -- "${stage_paths[$i]}" "${target_paths[$i]}"
done

printf 'Installed or updated %d Sine installation(s). Restart Zen to load the files.\n' "${#mods_jsons[@]}"

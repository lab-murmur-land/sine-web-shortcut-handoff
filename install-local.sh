#!/usr/bin/env bash
set -euo pipefail
umask 077

repo_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
profile_root="${ZEN_PROFILE_ROOT:-${HOME:?HOME must be set}/.var/app/app.zen_browser.zen/.zen}"
mod_id="web-shortcut-handoff"
assets=("theme.json" "chrome/shortcut-handoff.uc.js" "chrome/shortcut-handoff.html" "chrome/shortcut-handoff.css")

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

mapfile -d '' -t installed_themes < <(
  find -P "$profile_root" -path "*/chrome/sine-mods/$mod_id/theme.json" -print0
)
if [[ ${#installed_themes[@]} -eq 0 ]]; then
  printf 'Sine has not installed %s below %s. Install it once through Sine first.\n' "$mod_id" "$profile_root" >&2
  exit 1
fi

declare -a mod_dirs=()
declare -a chrome_dirs=()
declare -a mods_jsons=()
declare -a stage_paths=()
declare -a target_paths=()
cleanup() {
  for path in "${stage_paths[@]}"; do
    if [[ -e "$path" ]]; then rm -f -- "$path"; fi
  done
}
trap cleanup EXIT

for installed_theme in "${installed_themes[@]}"; do
  if [[ ! -f "$installed_theme" || -L "$installed_theme" ]]; then
    printf 'Refusing invalid Sine metadata: %s\n' "$installed_theme" >&2
    exit 1
  fi
  mod_dir="$(dirname -- "$installed_theme")"
  if [[ ! -d "$mod_dir" || -L "$mod_dir" ]]; then
    printf 'Refusing invalid mod directory: %s\n' "$mod_dir" >&2
    exit 1
  fi
  canonical_mod_dir="$(realpath -e -- "$mod_dir")"
  case "$canonical_mod_dir" in
    "$profile_root"/*) ;;
    *) printf 'Refusing mod path outside profile root: %s\n' "$canonical_mod_dir" >&2; exit 1 ;;
  esac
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
  mods_json="$(dirname -- "$mod_dir")/mods.json"
  if [[ -L "$mods_json" || ( -e "$mods_json" && ! -f "$mods_json" ) ]]; then
    printf 'Refusing unsafe mods.json destination: %s\n' "$mods_json" >&2
    exit 1
  fi
  mod_dirs+=("$mod_dir")
  chrome_dirs+=("$chrome_dir")
  mods_jsons+=("$mods_json")
done

printf 'Updating %d Sine installation(s):\n' "${#installed_themes[@]}"
for mod_dir in "${mod_dirs[@]}"; do printf '  %s\n' "$mod_dir"; done

for i in "${!installed_themes[@]}"; do
  mod_dir="${mod_dirs[$i]}"
  chrome_dir="${chrome_dirs[$i]}"
  mods_json="${mods_jsons[$i]}"
  if [[ ! -d "$chrome_dir" ]]; then mkdir -m 700 -- "$chrome_dir"; fi
  for asset in "${assets[@]}"; do
    target="$mod_dir/$asset"
    target_dir="$(dirname -- "$target")"
    staged="$(mktemp --tmpdir="$target_dir" ".${mod_id}.update.XXXXXX")"
    stage_paths+=("$staged")
    target_paths+=("$target")
    install -m 0644 -- "$repo_dir/$asset" "$staged"
  done
  if [[ -f "$mods_json" ]]; then
    mods_dir="$(dirname -- "$mods_json")"
    staged_mods="$(mktemp --tmpdir="$mods_dir" ".${mod_id}.mods.XXXXXX")"
    stage_paths+=("$staged_mods")
    target_paths+=("$mods_json")
    python3 - "$repo_dir/theme.json" "$mods_json" "$staged_mods" "$mod_id" <<'PY'
import json
import sys

theme_path, mods_path, out_path, mod_id = sys.argv[1:5]
with open(theme_path, "r", encoding="utf-8") as f:
    theme = json.load(f)
with open(mods_path, "r", encoding="utf-8") as f:
    mods = json.load(f)

if not isinstance(mods, dict) or not isinstance(mods.get(mod_id), dict):
    raise SystemExit(f"Missing or invalid {mod_id!r} entry in {mods_path}")

entry = mods[mod_id]
for key in (
    "name",
    "description",
    "author",
    "version",
    "createdAt",
    "updatedAt",
    "readme",
    "license",
    "fork",
    "scripts",
    "style",
):
    if key in theme:
        entry[key] = theme[key]

with open(out_path, "w", encoding="utf-8") as f:
    json.dump(mods, f, ensure_ascii=False, separators=(",", ":"))
PY
    chmod 0644 -- "$staged_mods"
  fi
done

for i in "${!stage_paths[@]}"; do
  mv -fT -- "${stage_paths[$i]}" "${target_paths[$i]}"
done

printf 'Updated %d Sine installation(s). Restart Zen to load the files.\n' "${#installed_themes[@]}"

---
name: agy-customize
description: Use when the user wants to design, customize, install, update, or troubleshoot an Antigravity IDE or Manager visual theme from a wallpaper image, color palette, aesthetic mood, or preset.
---

# agy-customize

Applies custom glassmorphic themes (wallpapers, palettes, SVG ornaments, pre-baked glass, split-browser cutouts, and live IDE sync) to Antigravity without patching app binaries, powered by prebuilt cross-platform native binaries (`bin/agy-customize-*`).

## Repository Layout

- `themes/themes.json` — Theme presets (colors, wallpaper path, SVG ornaments, glass defaults). The first entry (`Furina Halloween`) acts as the default and fallback theme.
- `themes/<Theme Name>/` — Per-theme `wallpaper.webp`, `corner.svg`, `ornament.svg`, `pin.svg`, `watermark.svg`, `divider.svg`, `logo.svg`, and optional avatars.
- `engine/core.js` — Standalone DOM + CSS injection engine (Zero Live Blur, composer/bubble/modal styles, split-browser cutout, inline Settings Studio, quota telemetry ring).
- `engine/ide.css` & `engine/ide-sync.js` — Live-synced CSS template and IDE client served via `/ide/events`, `/ide/theme.json`, and `/ide/template.css` for Antigravity IDE (`custom-ui-style`).
- `bin/` — Prebuilt native CLI binaries for macOS ARM64, Linux (`x86_64` / `aarch64`), and Windows (`x86_64`).
- `scripts/install-unix.sh`, `scripts/install-win.ps1` — OS auto-start setup (`launchd`, `systemd --user`, Windows Startup) and `build`/`verify`/`uninstall` wrappers.
- `references/theme-schema.md`, `references/svg-creative-details.md` — `themes.json` schema, contrast rules, and `512x512` SVG geometry spec.

## Workflow

1. **Inspect aesthetic & source image:** Clarify missing mood only if ambiguous; crop/clean unwanted corner watermarks before staging.
2. **Design cohesive tokens:** Read `references/theme-schema.md`. Extract dominant/accent colors for `primary`, `secondary`, `overlayRgb`, `bg`, `frameBg`, `sidebarBg`, `aiCardBg`, `headerBg`, `inputCardBg`, and `modalBg`. For bright/pastel wallpapers, set `"isLight": true` with dark ink (`uiTextColor`, `pillTextColor`).
3. **Craft 6 bespoke SVGs (`512x512`):** Read `references/svg-creative-details.md` and stage `corner.svg`, `ornament.svg`, `pin.svg`, `watermark.svg`, `divider.svg`, and `logo.svg` under `themes/<Theme Name>/` alongside `wallpaper.webp`.
4. **Update `themes/themes.json`:** Wire the preset without hardcoding OS user paths (`C:\Users\...`, `/Users/...`, `/home/...`). Keep the fallback/default theme first (`Furina Halloween`).
5. **Build & run:**
   - **macOS / Linux:** `bash scripts/install-unix.sh build` then `bash scripts/install-unix.sh`
   - **Windows:** `powershell -ExecutionPolicy Bypass -File scripts\install-win.ps1 -Action build` then `powershell -ExecutionPolicy Bypass -File scripts\install-win.ps1`
6. **Verify live via CDP:** Run `bash scripts/install-unix.sh verify` (or `-Action verify` on Windows) and confirm `themeActive: true`, `hasLiveBlurRule: false`, valid `.agy-shell` background, and readable composer pills.

## Non-Negotiable Architecture Rules

- **Zero Live Blur:** Never add CSS `backdrop-filter: blur(...)` to `.agy-shell`, `.agy-chat-frame`, `.agy-overlay`, or scrollable panes.
- **Data-Only Theme Authoring:** Add themes in `themes/themes.json` + `themes/<Theme Name>/`; touch `engine/core.js` only for shared UI or upstream selector fixes.
- **Split Browser Cutout:** Keep `data-has-browser-hole` + `evenodd` `clip-path` intact so embedded Chromium views stay sharp.
- **No Personal Data Leakage:** Never commit absolute user paths, external symlinks, or personal `theme_config.json` state.

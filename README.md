# agy-customize

Turn any wallpaper, aesthetic mood, or color palette into a live, 60fps custom theme across **Antigravity Manager & IDE** — powered by a lightweight native **closed-core** binary (`agy-customize`) and an open **MIT-licensed** theme & UI engine (`themes/`, `engine/`, `SKILL.md`), with **zero Rust, Node.js, or Python dependencies required to run**.

> Created & maintained by **Hoseki** ([`H0S3K1/agy-customize`](https://github.com/H0S3K1/agy-customize)).
>
> **Community Fork ([`Erizz0611/AgyCustomize`](https://github.com/Erizz0611/AgyCustomize)):** Non-commercial fork with `engine/core.js` performance optimizations (fixes freezes/lag when opening long or code-heavy chats while keeping visuals identical), **Columbina Lunar** 4K default theme, and a Claude-style **Settings → Usage** dashboard. Prebuilt binaries in `bin/` and `LICENSE` remain completely unmodified.
>
> **Auto-Install via AI Agent:** Copy or send [`PROMPT_FOR_AGENT.txt`](PROMPT_FOR_AGENT.txt) directly to Antigravity on another machine to install everything automatically.

## Performance Optimizations in This Fork

- **HiDPI SVG Pre-Rasterization (Zero Visual Loss):** Pre-rasterizes the 6 complex `512x512` SVG ornaments once per theme onto offscreen HiDPI canvases (`devicePixelRatio`-scaled WebP/PNG `blob:` URLs via `:root` CSS variables) so scrolling and streaming cards blit cached GPU textures instead of re-rasterizing vector SVGs on CPU.
- **Zero `:has(...)` in Hot Chat Paths:** Replaced heavy CSS `:has(...)` selectors on `[data-main-content-body="true"]`, `[data-side-panel-body="true"]`, `[data-testid="agent-input-box"]`, and universal `:has(> table)` inside `[data-testid="agent-response"]` with lightweight attribute flags (`data-agy-feat-page`, `data-agy-has-hole`, `data-agy-has-btn`, `data-agy-tbl-wrap`).
- **Fast Syntax-Highlight & Containment:** Scoped prose text-color rules away from `<pre><code><span>` tokens and added `contain: layout style` to code blocks and tables (without clipping overflowing ornaments).
- **Zero-Scan Chat DOM Observer & Idle Telemetry:** Skipped non-chat page queries on `/c/*` routes, guarded table scans with O(1) `getElementsByTagName('table').length`, throttled `MutationObserver` ticks (~90ms), and deferred chat-switch `generatorMetadata` parsing via `requestIdleCallback`.
- **Scoped `will-change: scroll-position`:** Applied only to the sidebar scroller instead of every `.overflow-y-auto` container.

## Features

- **Cross-Platform Prebuilt Binaries (`bin/`):** Native binaries included out of the box for **macOS (Apple Silicon)**, **Linux (`x86_64` & `aarch64`)**, and **Windows (`x86_64`)** (~2–5 MB RAM).
- **Zero Live Blur Architecture:** Uses pre-baked offscreen canvas glass (`syncPrebakedGlass`) and gradient scrims instead of CSS `backdrop-filter: blur()`, keeping Electron scrolling and sidebar animations smooth.
- **Open Theme & UI Customization (MIT):** Freely CRUD presets in `themes/themes.json`, craft `512x512` SVG ornaments, and customize Manager/IDE UI styles in `engine/core.js`, `engine/ide.css`, and `engine/ide-sync.js`.
- **Native Settings Integration:** Adds **Custom Theme** directly inside Antigravity's Settings modal alongside `Appearance`, with theme/bubble mix-and-match, custom wallpapers, circular User/Agent avatars, app logos, Manager fonts, dimming/blur sliders, and JSON import/export.
- **Live Antigravity IDE Sync (`engine/ide-sync.js` + `engine/ide.css`):** Streams active theme changes, dimming, wallpapers, avatars, logos, and 5-SVG ornaments in real time over SSE (`/ide/events`) into Antigravity IDE (`custom-ui-style`).
- **Gemini Quota & Telemetry Widget:** Compact status rings (`5h`, `1w`, `ctx`, `hit`) in the composer footer with hover breakdown tooltip.

## Default & Included Presets

1. **`Columbina Lunar`** *(Default & Fallback)* — Moonlit Damselette 4K WebP theme in lunar indigo, rose-magenta, and celestial cyan feather glass with 6 bespoke `512x512` SVG ornaments (`corner.svg`, `ornament.svg`, `pin.svg`, `watermark.svg`, `divider.svg`, `logo.svg`).
2. **`Furina Halloween`** — Moonlit Witch & Jack-o'-Lantern cobalt-and-amber glass theme with bespoke 6-SVG ornaments and high-res wallpaper.

## Usage Dashboard (Settings → Usage)

- Adds a native **Usage** tab inside Antigravity Settings with live **5-hour / Weekly quota progress bars**, a **5 Hours / 7 Days (1w)** toggle, **Claude-style stacked Tokens bar** (`Input`, `Output`, `Cache read`), **Estimated Cost**, and per-model breakdown tracked locally across chats.

## Supported Platforms (`bin/`)

| Platform | Binary |
| :--- | :--- |
| macOS (Apple Silicon / ARM64) | `bin/agy-customize-darwin-arm64` |
| Linux (`x86_64`, static musl) | `bin/agy-customize-linux-x86_64` |
| Linux (`aarch64` / ARM64) | `bin/agy-customize-linux-aarch64` |
| Windows (`x86_64`) | `bin/agy-customize-win-x86_64.exe` |

## Prerequisites

- **Antigravity** running with CDP debugging port active (`DevToolsActivePort`).
  - **Windows tip:** Right-click your Antigravity shortcut (Desktop / Start Menu / Taskbar) → **Properties** → append `--remote-debugging-port=9222` to **Target**, then restart Antigravity.

## Quick Start

### macOS / Linux (Bash)

```bash
git clone https://github.com/Erizz0611/AgyCustomize.git
cd AgyCustomize
bash scripts/install-unix.sh build
bash scripts/install-unix.sh
```

- Automatically picks the matching binary in `bin/` (and clears macOS quarantine xattr if present).
- On **macOS**, installs `~/Library/LaunchAgents/io.hoseki.agy-customize.plist`.
- On **Linux**, installs a `systemd --user` unit (`agy-customize.service`, or falls back to `nohup`).
- Helper commands:
  - `bash scripts/install-unix.sh verify` — verify live CDP injection & zero live blur
  - `bash scripts/install-unix.sh --foreground` — run interactively in terminal
  - `bash scripts/install-unix.sh stop` / `status` / `uninstall`

### Windows (PowerShell)

```powershell
git clone https://github.com/Erizz0611/AgyCustomize.git
cd AgyCustomize
powershell -ExecutionPolicy Bypass -File scripts\install-win.ps1 -Action build
powershell -ExecutionPolicy Bypass -File scripts\install-win.ps1
```

- Uses `bin\agy-customize-win-x86_64.exe` and creates a Startup shortcut (`AgyCustomize.lnk`).
- Helper commands:
  - `powershell -ExecutionPolicy Bypass -File scripts\install-win.ps1 -Action verify`
  - `powershell -ExecutionPolicy Bypass -File scripts\install-win.ps1 -Action uninstall`

## Adding or Editing Themes (CRUD)

After editing `themes/themes.json`, `themes/<Theme Name>/`, or `engine/core.js`, recompile `dist/theme_payload.js` (the running daemon hot-reloads automatically):

- **macOS / Linux:** `bash scripts/install-unix.sh build`
- **Windows:** `powershell -ExecutionPolicy Bypass -File scripts\install-win.ps1 -Action build`

## Optional: Antigravity IDE Live Sync

To mirror your active Manager theme into Antigravity IDE panels (`custom-ui-style` extension):

1. Add `engine/ide-sync.js` to `"custom-ui-style.external.imports"` in your Antigravity IDE `settings.json` (use forward slashes in `file:///`):
   ```json
   "custom-ui-style.external.imports": [
     "file:///path/to/agy-customize/engine/ide-sync.js"
   ]
   ```
2. Set transparent workbench surfaces under `"workbench.colorCustomizations"` (`editor.background`, `sideBar.background`, `terminal.background`, etc. as `"#00000000"`) and reload custom UI style.
3. Toggle **Sync IDE** inside Antigravity Settings → **Custom Theme** anytime.

## Use as an AI Agent Skill (`SKILL.md`)

Clone or symlink this repository into:

- **Global skill directory:** `~/.gemini/config/skills/agy-customize/`
- **Workspace skill directory:** `.agents/skills/agy-customize/`

Prompt your agent with an image and aesthetic mood (e.g., *"Use `agy-customize` to design a custom theme from this wallpaper"*). The agent follows `SKILL.md`, `references/theme-schema.md`, and `references/svg-creative-details.md`, builds `dist/theme_payload.js`, and verifies via `verify`.

## Repository Structure

```text
agy-customize/
├── SKILL.md
├── README.md
├── LICENSE                     # Dual License (Proprietary Binaries + MIT Themes/UI)
├── bin/
│   ├── agy-customize-darwin-arm64
│   ├── agy-customize-linux-x86_64
│   ├── agy-customize-linux-aarch64
│   └── agy-customize-win-x86_64.exe
├── references/
│   ├── theme-schema.md         # themes.json schema & DOM notes
│   └── svg-creative-details.md # 512x512 SVG ornament authoring spec
├── themes/
│   ├── themes.json             # Furina Halloween (default/fallback) & Midnight Obsidian
│   └── Furina Halloween/       # wallpaper.webp + 6 bespoke 512x512 SVG ornaments
├── engine/
│   ├── core.js                 # Core DOM/CSS theme, telemetry & Studio UI engine
│   ├── ide.css                 # Live-synced CSS template for Antigravity IDE
│   └── ide-sync.js             # IDE client connecting to SSE /ide/events
├── scripts/
│   ├── install-win.ps1         # Windows Startup launcher & CLI wrapper
│   └── install-unix.sh         # macOS/Linux auto-start & CLI wrapper
└── dist/                       # Gitignored compiled runtime output
```

## License

Dual License — see [LICENSE](LICENSE):
- **Prebuilt binaries (`bin/*`):** Proprietary / Closed-Core © 2026 Hoseki (`H0S3K1`) (free for personal use; no decompiling, resale, or modified binary redistribution).
- **Themes, UI Engine (`engine/`), Scripts & Docs:** MIT © 2026 Hoseki (`H0S3K1`) (with attribution to prior MIT-licensed work by Antigravity Custom Theme Contributors).

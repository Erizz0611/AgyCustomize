# `themes/themes.json` Schema & Antigravity DOM Reference

`themes/themes.json` is a JSON object keyed by display preset name (e.g. `"Furina Halloween"`, `"Midnight Obsidian"`). The first entry (`"Furina Halloween"`) becomes the default and fallback theme when no `theme_config.json` selection is stored or when a stored preset is missing.

## Preset Fields

| Key | Type | Required | Purpose |
| :--- | :--- | :--- | :--- |
| `concept` | string | Yes | Short subtitle shown in the theme selector modal |
| `primary` | hex/css color | Yes | Primary accent color (composer focus border, active highlights, accents) |
| `secondary` | hex/css color | Yes | Secondary accent color (paired gradient highlight) |
| `glow` | rgba string | Yes | Primary ambient glow behind active composer / bubbles |
| `secondaryGlow` | rgba string | Yes | Secondary ambient glow |
| `bg` | css background | Yes | User chat bubble gradient/background |
| `frameBg` | css background | Yes | Border/frame gradient around user message / composer frame |
| `textColor` | hex string | Optional | Foreground text inside user bubble (defaults to `#f8fafc`) |
| `borderColor` | rgba string | Yes | Subtle border color for composer & interactive cards |
| `innerBorder` | css border | Yes | Inner border shorthand for cards/frames |
| `clearBackdrop` | boolean | Optional | Removes heavy default opaque panels so wallpaper / pureBg breathes (defaults to `true`) |
| `overlayRgb` | `"R, G, B"` | Yes | Base RGB triplet for wallpaper tint/scrim and unified glass overlay |
| `bgPosition` | css background-position | Optional | Focal point alignment (`"center center"`, `"center 20%"`, etc.) |
| `pureBg` | css background | Optional | Pure-CSS multi-layer gradient used when `wallpaper` is `""` |
| `wallpaper` | string | Optional | Relative asset path inside `themes/<Theme Name>/` (auto-discovers `wallpaper.webp`/`.png` if omitted; set `""` for CSS-only) |
| `sidebarBg` | rgba string | Yes | Left navigation rail tint |
| `sidebarHoverBg` | rgba string | Yes | Hover highlight on sidebar conversation rows |
| `sidebarEnhanceText` | boolean | Optional | Adds crisp text-shadow contrast boost on bright/detailed wallpapers (defaults to `true`) |
| `aiCardBg` | rgba string | Yes | Scrim over AI response cards & markdown panels |
| `aiCardBorder` | rgba string | Yes | Border tint for AI response cards |
| `headerBg` | rgba string | Yes | Top bar tint matching the L-shaped unified glass frame |
| `headerBlur` | string | Optional | Pre-bake blur hint for top header glass |
| `headerBorder` | rgba string | Yes | Bottom hairline border of the top bar |
| `unifiedGlass` | boolean | Optional | Enables seamless unified L-glass spanning sidebar + top header (defaults to `false`) |
| `btnBg` | rgba string | Yes | Composer pill/button dark surface (`rgba(15, 30, 58, 0.56)` etc.) |
| `inputGlassBg` | rgba string | Yes | Composer glass backdrop |
| `inputCardBg` | css background | Optional | Composer container gradient (defaults to `bg`) |
| `modalBg` | rgba string | Yes | Settings modal surface (`rgba(..., 0.96)` keeps text razor sharp) |
| `modalHeaderBg` | rgba string | Yes | Settings modal header gradient/color |
| `cardBg` | rgba string | Yes | Theme card background inside settings modal |
| `cardSelectedBg` | rgba string | Yes | Active theme card background inside settings modal |
| `isOrnament` | boolean | Optional | Decorative SVG flourish flag (auto-derived from `sticker`/`cornerSvg` if omitted) |
| `cornerSvg` | string | Optional | Asset path (auto-discovers `corner.svg` if omitted) or `data:image/svg+xml,...` for diagonal card corners |
| `sticker` | string | Optional | Asset path (auto-discovers `ornament.svg` if omitted) or `data:image/svg+xml,...` straddling top-right of cards & composer |
| `pinSvg` | string | Optional | Asset path (auto-discovers `pin.svg` if omitted) for top-center edge medallion/clasp |
| `watermarkSvg` | string | Optional | Asset path (auto-discovers `watermark.svg` if omitted) for low-opacity interior motif on AI & hover cards |
| `dividerSvg` | string | Optional | Asset path (auto-discovers `divider.svg` if omitted) for decorative bottom strip on AI, request & hover cards |
| `logoSvg` | string | Optional | Asset path (auto-discovers `logo.svg` if omitted) or `.webp`/`.png` replacing the home-greeting & sidebar app logo |
| `stickerW`, `stickerH` | number | Optional | Rendered px width & height for `sticker` (defaults to `44`) |
| `stickerTop`, `stickerRight` | number | Optional | Offset px above/right of the box (defaults to `-18`, `-12`) |
| `userAvatar` | string | Optional | Circular avatar (`assets/...` or `data:`) rendered next to `[data-testid="user-message"]` |
| `agentAvatar` | string | Optional | Circular avatar (`assets/...` or `data:`) rendered top-left of `[data-testid="agent-response"]` |
| `isLight` | boolean | Optional | Enables Light Mode Glass typography (`#0f172a` ink, frosted light pills, dark window controls) |
| `uiTextColor`, `uiMutedColor` | css color | Optional | Override header/sidebar/body primary and muted ink (defaults adapt to `isLight`) |
| `pillBg`, `pillHoverBg`, `pillTextColor`, `pillBorder` | css color | Optional | Custom styling for composer strip pills (`No Project`, `Local Checkout`, branch trigger) |

## Asset Resolution & Lazy Loading (`agy-customize build` + `agy-customize daemon`)

When compiling `dist/theme_payload.js`:
- Values under `wallpaper`, `sticker`, `cornerSvg`, `pinSvg`, `watermarkSvg`, `dividerSvg`, `logoSvg`, `userAvatar`, and `agentAvatar` that point to local paths resolve first inside `themes/<Theme Name>/` (e.g. `"wallpaper.webp"`, `"corner.svg"`) and fall back to `themes/`.
- `.svg` files are minified and inlined as `data:image/svg+xml,...` so cards and borders paint with zero flash.
- Raster images (`.webp`, `.png`) — including leaf symlinks under `themes/<Theme Name>/` — are NOT Base64-inlined into `dist/theme_payload.js`; instead they emit compact `@asset/<Theme Name>/<file>?v=<mtime>` markers and load lazily via the daemon's local HTTP asset server (`127.0.0.1`) ONLY for the active theme/avatar, while Studio preset cards request lightweight `320px` `&thumb=1` WebP/PNG previews cached in `dist/.thumbs/`.
- Leave `wallpaper` as `""` and supply `pureBg` for zero-image gradient presets.

## Antigravity UI Targets Handled by `engine/core.js`

- **Root Shell:** `.agy-shell` receives wallpaper/pureBg framing with `data-agy-hole-active="1"` + `clip-path: polygon(evenodd, ...)` whenever Antigravity opens the split embedded browser (`body[data-has-browser-hole="true"]`).
- **Pre-baked Glass / Translucent Sidebar:** Offscreen canvas generates blurred strips when `unifiedGlass: true`; when `unifiedGlass: false`, translucent `sidebarBg` and `headerBg` render directly on `.bg-sidebar` and titlebar for zero-reflow 120fps sidebar hide/show animations.
- **Composer Top Strip Pills:** `[data-testid="project-selector-trigger"]`, `[aria-label="Select Environment"]`, `[data-testid="branch-pill-trigger"]` are given translucent dark badges for contrast over bright wallpapers.
- **Settings Integration & Persistence:** Injects `Custom Theme` (`#agy-settings-custom-theme-btn`) directly inside `.settings-modal-container` and renders Studio inline (`#agy-custom-theme-inline-pane`), including `customLogo` upload/toggle and `appFont` (`default`, `times`, `quicksand`, `gothic` for Manager UI only); choices persist across restarts via CDP binding `agySaveThemeConfig` -> `theme_config.json`.

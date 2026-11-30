# Creative SVG Details Spec (`512x512`)

Workflow and design standard for crafting high-impact, multi-layered vector ornaments (`viewBox="0 0 512 512"`) used across Antigravity custom themes.

## 1. Canvas & Vector Quality Rules

- **Mandatory ViewBox:** Every decorative SVG detail (`corner.svg`, `ornament.svg`, `pin.svg`, `watermark.svg`, `divider.svg`, `logo.svg`) MUST use `viewBox="0 0 512 512"` with `xmlns="http://www.w3.org/2000/svg"` and `fill="none"` on `<svg>`.
- **Bold Proportions (No Tiny Wireframes):** Primary silhouettes and strokes must scale cleanly down to UI size without vanishing:
  - Main outer strokes: `stroke-width="10.4"` to `"16.8"` (with inner accents `"6.4"` to `"8.8"`).
  - Filled focal jewels/petals/stars: `56–144` user units across inside the `512x512` grid so details read crisp at `22px–48px`.
- **Edge-Hugging Safe Geometry:** Because cards layer details over `padding-box`, keep interior corners open around inner text (`[96..416]`) except in `watermark.svg`, which uses baked low opacity (`0.08–0.13`).
- **Rich Visual Depth (Self-Contained):**
  - Use `<defs>` `<linearGradient>` / `<radialGradient>` matching the theme's `primary`, `secondary`, and highlight tint (`#ffffff` / pastel speculars).
  - Never use `<foreignObject>`, external `<image>` URLs, `<script>`, or animated SMIL tags inside injected `background-image` SVGs.
  - Keep CSS-facing opacities inside SVG attributes (`opacity="0.11"` on watermark root `<g>`) so a single `data:image/svg+xml` layer composites cleanly without extra DOM wrappers.

---

## 2. The 6 Detail Types, Geometry Zones & Placement Map

| File & JSON Key | Visual Role | Geometry Zone inside `512x512` | Render Size & UI Placement |
| :--- | :--- | :--- | :--- |
| **`corner.svg`** (`cornerSvg`) | Rich corner filigree, ribbon knot, botanical curl, or astrolabe L-bracket | Hugs top-left L-band: outer rim `(12..456, 12..456)`, focal rosette/gem anchored around `(64..152, 64..152)`, fine trailing tendrils out to `x=456` / `y=456` | **28–32px** at **Top-Left** & rotated `180°` at **Bottom-Right** |
| **`ornament.svg`** (`sticker`) | Large floating emblem, bow, blossom cluster, lantern star, or crest | Centered hero silhouette spanning `(40..472, 40..472)`, balanced horizontal anchor wings across `y=240..288` so it perches cleanly on corners | **42–44px** anchored on **Top-Right corner** (`top: -18px`, `right: -12px`) |
| **`pin.svg`** (`pinSvg`) | Clasp / gem pin / hanging seal anchored on the card edge | Compact vertical span centered around `y=256` (`x: 48..464, y: 104..408`) so half sits outside the border | **22px** centered on **Top border edge** (`top: -11px; left: 50%`) |
| **`watermark.svg`** (`watermarkSvg`) | Atmospheric background emblem inside cards | Expansive composition filling `(40..472, 40..472)` inside a `<g opacity="0.11">` wrapper (layered linework + subtle translucent fills) | **76–96px** at **Bottom-Right interior** (`right 10..12px bottom 10..12px`) |
| **`divider.svg`** (`dividerSvg`) | Decorative horizontal footer/edge accent band | Drawn symmetrically centered at **`y=256`** (`x: 16..496, y: 180..332`) so `bottom: -44px` centers it right ON the bottom border edge | **84–88px × 84–88px** centered on **Bottom border edge** (`bottom: -44px; left: 50%`) |
| **`logo.svg`** (`logoSvg`) | Hero app & home-greeting emblem replacing the default Antigravity mark | Self-contained full-opacity centerpiece silhouette `(48..464, 48..464)` with crisp outlines & gradients readable at both `112px` and `24px` | **112px** (`64px` compact) on **Home Greeting** & **18–24px** in **Sidebar / Ripple** |

---

## 3. Smart Tiered Surface Distribution

| UI Surface | Corner (TL + BR) | Ornament (Top-Right Straddle) | Pin (Top-Center) | Divider (Bottom-Center) | Watermark (Bottom-Right Interior) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **AI Response Card** (`[data-testid="agent-response"]`) | Yes (`30px`) | Yes (`46px`) | Yes (`22px`) | Yes (`96px`) | Yes (`96px`) |
| **Floating Conversation Hover Card** (`[data-hover-card-popup]`) | Yes (`28px`) | Yes (`42px`) | Yes (`20px`) | Yes (`88px`) | Yes (`82px`) |
| **User Request Box** (`.agy-user-bubble-frame` / `.agy-user-bubble`) | Yes (`28px`) | — | Yes (`22px`) | Yes (`88px`) | — |
| **Input Composer** (`.surface-composer` / `.surface-composer-card`) | Yes (`28px`) | Yes (`46px`) | Yes (`22px`) | — | — |

---

## 4. Theme Motif Authoring Checklist

When adding or upgrading a theme under `themes/<Theme Name>/`:
1. Derive 3 cohesive vector colors from the wallpaper:
   - `primary`: key accent fill/stroke (`#fbbf24`, `#38bdf8`, `#93c5fd`, `#a78bfa`, etc.)
   - `secondary`: paired harmony color (`#fb7185`, `#fde047`, `#a5b4fc`, `#e0e7ff`)
   - `highlight`: crisp specular ink (`#ffffff` or `#fef9c3` / `#e0f2fe`)
2. Pick a signature motif grounded in the artwork (never reuse generic chevrons across contrasting themes):
   - Floral/Seasonal motifs -> petals, ribbons, holly/leaves, snowflakes, ocean shells/hibiscus
   - Cosmic/Tech motifs -> astrolabe rings, compass needles, faceted prism diamonds, orbital trails
3. Stage all 6 SVG files inside `themes/<Theme Name>/` (`corner.svg`, `ornament.svg`, `pin.svg`, `watermark.svg`, `divider.svg`, `logo.svg`) and wire their keys in `themes/themes.json` (`cornerSvg`, `sticker`, `pinSvg`, `watermarkSvg`, `dividerSvg`, `logoSvg`).
4. Rebuild via `bash scripts/install-unix.sh build` (or `-Action build` on Windows) and inspect live card contrast & overlap via `verify`.

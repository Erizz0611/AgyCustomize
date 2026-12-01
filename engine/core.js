(() => {
  const THEMES = /*__THEMES_PLACEHOLDER__*/{};
  const THEME_KEYS = Object.keys(THEMES);
  const DEFAULT_THEME_KEY = THEME_KEYS[0] || 'Columbina Lunar';
  const CHECK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
  const STALE_IDS = ['agy-wp-preload', 'agy-google-fonts', 'agy-google-fonts-preview', 'agy-custom-theme-sidebar-btn', 'agy-settings-custom-theme-item', 'agy-custom-theme-settings-btn', 'agy-settings-usage-item', 'agy-settings-usage-btn', 'agy-usage-inline-pane', 'agy-custom-theme-modal-backdrop', 'agy-quota-tooltip'];

  const FONT_PRESETS = {
    default: { label: 'App Default', css: '' },
    times: {
      label: 'Times New Roman',
      css: '"Times New Roman", Times, Georgia, serif',
    },
    quicksand: {
      label: 'Quicksand',
      css: '"Quicksand", sans-serif',
      gf: 'Quicksand:wght@400;500;600;700',
    },
    gothic: {
      label: 'Gothic / Blackletter',
      css: '"Grenze Gotisch", "Cloister Black", "Old English Text MT", serif',
      gf: 'Grenze+Gotisch:wght@400;500;600;700',
    },
  };

  const CONFIG_SPEC = {
    themeName: ['agy_theme_v3', DEFAULT_THEME_KEY, 'str'],
    bubbleName: ['agy_bubble_v3', '', 'str'],
    dimming: ['agy_dimming_v3', 38, 'int'],
    wpEnabled: ['agy_wp_enabled_v3', true, 'bool'],
    ideSyncEnabled: ['agy_ide_sync_v3', true, 'bool'],
    appFont: ['agy_app_font_v3', 'default', 'str'],
    customWp: ['agy_custom_wp_v3', '', 'str'],
    customLogo: ['agy_custom_logo_v3', '', 'str'],
    userAvatar: ['agy_user_avatar_v3', '', 'str'],
    agentAvatar: ['agy_agent_avatar_v3', '', 'str'],
    glassBlur: ['agy_glass_blur_v3', 3, 'int'],
    avatarSize: ['agy_avatar_size_v3', 32, 'int'],
    avatarRadius: ['agy_avatar_radius_v3', 50, 'int'],
  };
  const CORE_SAVE_KEYS = ['themeName', 'bubbleName', 'dimming', 'wpEnabled', 'ideSyncEnabled', 'appFont'];

  const flipCache = new Map();
  const numOr = (v, d) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  };
  const toBgLayer = (val, fallback) => {
    const s = val || fallback;
    return s.includes('gradient(') || s.includes('url(') ? s : `linear-gradient(${s}, ${s})`;
  };
  const removeByIds = (ids) => ids.forEach((id) => document.getElementById(id)?.remove());

  function resolveAssetUrl(raw, thumb = false, flip = false) {
    if (!raw || typeof raw !== 'string') return '';
    const isCustom = raw.startsWith('@custom/');
    if (!isCustom && !raw.startsWith('@asset/')) return raw;
    const base = window.__AGY_ASSET_BASE__ || '';
    if (!base) return '';
    const rest = raw.slice(isCustom ? 8 : 7);
    const qIdx = rest.indexOf('?');
    const relPath = qIdx === -1 ? rest : rest.slice(0, qIdx);
    const ver = qIdx === -1 ? '' : `&${rest.slice(qIdx + 1)}`;
    return isCustom
      ? `${base}/custom?name=${encodeURIComponent(relPath)}${ver}`
      : `${base}/asset?path=${encodeURIComponent(relPath)}${thumb ? '&thumb=1' : ''}${flip ? '&flip=180' : ''}${ver}`;
  }

  function flipSvg180(raw) {
    if (!raw || typeof raw !== 'string') return '';
    if (raw.startsWith('@asset/')) return resolveAssetUrl(raw, false, true);
    if (!raw.startsWith('data:image/svg+xml,')) return resolveAssetUrl(raw);
    const hit = flipCache.get(raw);
    if (hit) return hit;
    try {
      const s = decodeURIComponent(raw.slice(19));
      const oe = s.indexOf('>'), cs = s.lastIndexOf('</svg>');
      if (oe === -1 || cs <= oe) return raw;
      const vb = s.slice(0, oe).match(/viewBox=["'][\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)["']/i);
      const out = `data:image/svg+xml,${encodeURIComponent(`${s.slice(0, oe + 1)}<g transform="rotate(180 ${vb ? +vb[1] / 2 : 64} ${vb ? +vb[2] / 2 : 64})">${s.slice(oe + 1, cs)}</g></svg>`)}`;
      flipCache.set(raw, out);
      return out;
    } catch { return raw; }
  }

  const effMedia = (overrideVal, themeVal) => (overrideVal === 'none' ? '' : resolveAssetUrl(overrideVal || themeVal || ''));
  const effAvatar = (st, theme, kind) => effMedia(st[`${kind}Avatar`], theme[`${kind}Avatar`]);
  const effLogo = (st, theme) => effMedia(st.customLogo, theme.logoSvg);

  const toCssBgImg = (val) => (!val ? 'none' : (val.startsWith('var(') ? val : `url("${val}")`));

  const SVG_VAR_KEYS = ['b-corner', 'b-corner-br', 'b-pin', 'b-div', 'in-corner', 'in-corner-br', 'in-pin', 'sticker', 'wm', 'ai-div'];
  function bindSvgVar(varName, rawUrl, cssPx) {
    const root = document.documentElement;
    const cssVar = `--agy-svg-${varName}`;
    if (!root || !rawUrl) {
      root?.style.removeProperty(cssVar);
      if (root) delete root.dataset[`agySvgKey_${varName}`];
      return '';
    }
    if (!rawUrl.startsWith('data:image/svg+xml,')) {
      root.style.setProperty(cssVar, `url("${rawUrl}")`);
      return `var(${cssVar})`;
    }
    const dpr = Math.min(3, Math.max(2, Math.ceil(window.devicePixelRatio || 2)));
    const px = Math.min(256, Math.max(32, Math.round(cssPx * dpr)));
    const key = `${px}|${rawUrl.length}|${rawUrl.slice(0, 48)}|${rawUrl.slice(-32)}`;
    const cache = (window.__AGY_SVG_RASTER_CACHE__ ||= {});
    root.dataset[`agySvgKey_${varName}`] = key;
    if (cache[key]) {
      root.style.setProperty(cssVar, `url("${cache[key]}")`);
      return `var(${cssVar})`;
    }
    root.style.setProperty(cssVar, `url("${rawUrl}")`);
    const pending = (window.__AGY_SVG_RASTER_PENDING__ ||= {});
    if (!pending[key]) {
      pending[key] = true;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = px;
          canvas.height = px;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, px, px);
          const applyBlob = (blob) => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            cache[key] = url;
            for (const k of SVG_VAR_KEYS) {
              if (document.documentElement?.dataset[`agySvgKey_${k}`] === key) {
                document.documentElement.style.setProperty(`--agy-svg-${k}`, `url("${url}")`);
              }
            }
          };
          canvas.toBlob((blob) => {
            if (blob) applyBlob(blob);
            else canvas.toBlob(applyBlob, 'image/png');
          }, 'image/webp', 0.94);
        } catch {}
        finally { delete pending[key]; }
      };
      img.onerror = () => { delete pending[key]; };
      img.src = rawUrl;
    }
    return `var(${cssVar})`;
  }

  function layeredBgProps({ cornerTl, cornerBr, pin, divider, watermark, cornerSize, pinSize, divSize, wmSize, wmPos, innerLayer, frameLayer }) {
    const imgs = [], pos = [], sizes = [], reps = [], origins = [], clips = [];
    const push = (img, p, s, o = 'padding-box') => {
      imgs.push(img); pos.push(p); sizes.push(s); reps.push('no-repeat'); origins.push(o); clips.push(o);
    };
    if (pin) push(toCssBgImg(pin), `center top -${Math.round(pinSize / 2)}px`, `${pinSize}px ${pinSize}px`, 'border-box');
    if (divider) push(toCssBgImg(divider), `center bottom -${Math.round(divSize / 2)}px`, `${divSize}px ${divSize}px`, 'border-box');
    if (cornerTl) push(toCssBgImg(cornerTl), 'left 4px top 4px', `${cornerSize}px ${cornerSize}px`);
    if (cornerBr) push(toCssBgImg(cornerBr), 'right 4px bottom 4px', `${cornerSize}px ${cornerSize}px`);
    if (watermark) push(toCssBgImg(watermark), wmPos, `${wmSize}px ${wmSize}px`);
    push(innerLayer, '0 0', '100% 100%', 'padding-box');
    if (frameLayer) push(frameLayer, '0 0', '100% 100%', 'border-box');
    return `
      background-color: transparent !important;
      background-image: ${imgs.join(', ')} !important;
      background-position: ${pos.join(', ')} !important;
      background-size: ${sizes.join(', ')} !important;
      background-repeat: ${reps.join(', ')} !important;
      ${frameLayer ? `background-origin: ${origins.join(', ')} !important; background-clip: ${clips.join(', ')} !important;` : ''}
    `;
  }

  const pseudoOrnCss = (sel, boxCss, imgUrl, z) => imgUrl
    ? `${sel} { content: ""; position: absolute; ${boxCss}; background-image: ${toCssBgImg(imgUrl)}; background-size: contain; background-position: center; background-repeat: no-repeat; pointer-events: none; z-index: ${z}; }`
    : `${sel} { display: none !important; }`;
  const edgePseudoCss = (sel, edge, px, sz, imgUrl, z) =>
    pseudoOrnCss(sel, `${edge}: ${px}px; left: 50%; transform: translateX(-50%); width: ${sz}px; height: ${sz}px`, imgUrl, z);
  const ornamentPseudoCss = (sel, top, _right, w, h, imgUrl, z) =>
    pseudoOrnCss(sel, `top: ${top}px; left: 90%; transform: translateX(-50%); width: ${w}px; height: ${h}px`, imgUrl, z);

  function getUsagePalette(themeOverride) {
    const th = themeOverride || THEMES[getState().themeName] || THEMES[DEFAULT_THEME_KEY] || {};
    const p = th.usagePalette || {};
    const primary = th.primary || '#a78bfa';
    const secondary = th.secondary || '#38bdf8';
    return {
      quotaRing: p.quotaRing || secondary,
      quotaBar: p.quotaBar || `linear-gradient(90deg, ${secondary} 0%, ${primary} 100%)`,
      quotaDot: p.quotaDot || secondary,
      quotaWarn: p.quotaWarn || primary,
      quotaLow: p.quotaLow || '#fb7185',
      tokInput: p.tokInput || secondary,
      tokOutput: p.tokOutput || primary,
      tokCacheWrite: p.tokCacheWrite || '#a5b4fc',
      tokCacheRead: p.tokCacheRead || (th.isLight ? '#6366f1' : '#c4b5fd'),
      costColor: p.costColor || primary,
      hitColor: p.hitColor || secondary,
    };
  }

  function getState() {
    const init = window.__AGY_INITIAL_CONFIG__ || {};
    const st = {};
    for (const [key, [lsKey, def, kind]] of Object.entries(CONFIG_SPEC)) {
      const lsVal = localStorage.getItem(lsKey);
      const initVal = init[key];
      if (typeof initVal === 'string' && initVal.startsWith('@custom/') && typeof lsVal === 'string' && lsVal.startsWith('data:')) {
        try { localStorage.setItem(lsKey, initVal); } catch {}
        st[key] = initVal;
        continue;
      }
      const hasLs = lsVal !== null && (kind !== 'str' || lsVal !== '' || key === 'userAvatar' || key === 'agentAvatar' || key === 'customLogo');
      const raw = hasLs ? lsVal : initVal;
      if (kind === 'bool') {
        st[key] = lsVal !== null ? lsVal !== 'false' : (init[key] !== undefined ? Boolean(init[key]) : def);
      } else if (kind === 'int') {
        const parsed = raw !== undefined && raw !== null && raw !== '' ? parseInt(raw, 10) : def;
        st[key] = Number.isFinite(parsed) ? parsed : def;
      } else {
        st[key] = raw ?? def;
      }
    }
    st.themeName = THEMES[st.themeName] ? st.themeName : DEFAULT_THEME_KEY;
    st.bubbleName = THEMES[st.bubbleName] ? st.bubbleName : st.themeName;
    st.appFont = FONT_PRESETS[st.appFont] ? st.appFont : 'default';
    return st;
  }

  function ensureGoogleFontLink(id, families) {
    const headEl = document.head || document.documentElement;
    if (!families || !families.length) {
      document.getElementById(id)?.remove();
      return;
    }
    const href = `https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&')}&display=swap`;
    let linkEl = document.getElementById(id);
    if (!linkEl) {
      linkEl = document.createElement('link');
      linkEl.id = id;
      linkEl.rel = 'stylesheet';
      headEl.appendChild(linkEl);
    }
    if (linkEl.href !== href) linkEl.href = href;
  }

  function resizeImageFile(file, { maxDim, cropSquare, mime, quality }, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      if (!raw || file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '')) {
        callback(raw);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const natW = img.naturalWidth || maxDim;
          const natH = img.naturalHeight || maxDim;
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) { callback(raw); return; }
          if (cropSquare) {
            const side = Math.min(natW, natH);
            canvas.width = canvas.height = maxDim;
            ctx.drawImage(
              img,
              Math.max(0, Math.floor((natW - side) / 2)),
              Math.max(0, Math.floor((natH - side) / 2)),
              side, side, 0, 0, maxDim, maxDim
            );
          } else {
            const scale = Math.min(1, maxDim / Math.max(natW, natH));
            canvas.width = Math.max(1, Math.round(natW * scale));
            canvas.height = Math.max(1, Math.round(natH * scale));
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          }
          const out = canvas.toDataURL(mime, quality);
          callback(out && out.startsWith(`data:${mime}`) ? out : canvas.toDataURL('image/png'));
        } catch {
          callback(raw);
        }
      };
      img.onerror = () => callback(raw);
      img.src = raw;
    };
    reader.readAsDataURL(file);
  }

  const compressAvatarFile = (file, cb) => resizeImageFile(file, { maxDim: 112, cropSquare: true, mime: 'image/webp', quality: 0.82 }, cb);
  const compressLogoFile = (file, cb) => resizeImageFile(file, { maxDim: 256, cropSquare: false, mime: 'image/webp', quality: 0.92 }, cb);

  function syncPrebakedGlass(wpUrl, overlayRgb, overlayAlpha, tintBg, blurStr) {
    const shell = document.querySelector('.agy-shell');
    if (!wpUrl) {
      shell?.style.removeProperty('--agy-l-glass-bg');
      return;
    }
    const key = `${wpUrl.slice(0, 64)}|${wpUrl.length}|${overlayRgb}|${overlayAlpha.toFixed(3)}|${tintBg}|${blurStr}`;
    const cache = (window.__AGY_BLUR_CACHE__ ||= {});
    if (cache[key]) {
      shell?.style.setProperty('--agy-l-glass-bg', `url("${cache[key]}")`);
      return;
    }
    const img = new Image();
    if (wpUrl.startsWith('http')) img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = 400;
        const h = Math.max(120, Math.round((img.naturalHeight || 1440) * (w / (img.naturalWidth || 2560))));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const pxMatch = String(blurStr ?? '3px').match(/(\d+(?:\.\d+)?)/);
        const scaledBlur = Math.max(0, Math.min(16, Math.round((pxMatch ? parseFloat(pxMatch[1]) : 3) * 0.75)));
        ctx.filter = scaledBlur > 0 ? `blur(${scaledBlur}px)` : 'none';
        ctx.drawImage(img, -12, -12, w + 24, h + 24);
        ctx.filter = 'none';
        ctx.fillStyle = `rgba(${overlayRgb}, ${overlayAlpha})`;
        ctx.fillRect(0, 0, w, h);
        if (tintBg) {
          ctx.fillStyle = tintBg;
          ctx.fillRect(0, 0, w, h);
        }
        cache[key] = canvas.toDataURL('image/webp', 0.85);
        document.querySelector('.agy-shell')?.style.setProperty('--agy-l-glass-bg', `url("${cache[key]}")`);
      } catch {}
    };
    img.src = wpUrl;
  }

  function applyTheme(overrides = {}) {
    const st = { ...getState(), ...overrides };
    try {
      for (const [key, [lsKey]] of Object.entries(CONFIG_SPEC)) {
        if (CORE_SAVE_KEYS.includes(key) || overrides[key] !== undefined) {
          localStorage.setItem(lsKey, String(st[key]));
        }
      }
    } catch {}

    try { window.agySaveThemeConfig?.(JSON.stringify(st)); } catch {}

    const mainTheme = THEMES[st.themeName] || THEMES[DEFAULT_THEME_KEY];
    const bubbleTheme = THEMES[st.bubbleName] || mainTheme;
    const wpUrl = resolveAssetUrl(st.customWp) || resolveAssetUrl(mainTheme.wallpaper || '');

    const headEl = document.head || document.documentElement;
    let styleEl = document.getElementById('antigravity-custom-theme-active');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'antigravity-custom-theme-active';
      headEl.appendChild(styleEl);
    }
    let preloadEl = document.getElementById('agy-wp-preload');
    if (st.wpEnabled && wpUrl.startsWith('http')) {
      if (!preloadEl) {
        preloadEl = document.createElement('link');
        preloadEl.id = 'agy-wp-preload';
        preloadEl.rel = 'preload';
        preloadEl.as = 'image';
        preloadEl.crossOrigin = 'anonymous';
        headEl.appendChild(preloadEl);
      }
      if (preloadEl.href !== wpUrl) preloadEl.href = wpUrl;
    } else {
      preloadEl?.remove();
    }
    const fontSpec = FONT_PRESETS[st.appFont] || FONT_PRESETS.default;
    ensureGoogleFontLink('agy-google-fonts', fontSpec.gf ? [fontSpec.gf] : []);

    const clearBackdrop = mainTheme.clearBackdrop !== false;
    const overlayAlpha = clearBackdrop
      ? Math.min(0.92, Math.max(0.0, ((st.dimming - 10) / 82) * 0.85))
      : Math.min(0.92, Math.max(0.12, (st.dimming / 100) * 0.78));
    const overlayRgb = mainTheme.overlayRgb || '10, 7, 6';
    const bgPosition = mainTheme.bgPosition || 'center center';
    const secondaryGlowStop = mainTheme.secondaryGlow
      ? `, radial-gradient(circle at 22% 72%, ${mainTheme.secondaryGlow} 0%, transparent 55%)`
      : '';

    const bgLayers = wpUrl
      ? (clearBackdrop
        ? `linear-gradient(180deg, rgba(${overlayRgb}, ${overlayAlpha}) 0%, rgba(${overlayRgb}, ${overlayAlpha}) 100%), url("${wpUrl}")`
        : `radial-gradient(circle at 75% 40%, ${mainTheme.glow} 0%, transparent 65%)${secondaryGlowStop}, linear-gradient(180deg, rgba(${overlayRgb}, ${overlayAlpha * 0.85}) 0%, rgba(${overlayRgb}, ${overlayAlpha}) 100%), url("${wpUrl}")`)
      : (mainTheme.pureBg || `radial-gradient(circle at 75% 30%, ${mainTheme.glow} 0%, transparent 60%), linear-gradient(160deg, rgba(${overlayRgb}, 0.96) 0%, #070910 100%)`);

    const NO_BG = 'background: transparent !important; background-color: transparent !important;';
    const CLEAR_BG = `${NO_BG} background-image: none !important;`;
    const wpCss = st.wpEnabled ? `
      .agy-shell {
        background-image: ${bgLayers} !important;
        background-size: cover !important;
        background-position: ${bgPosition} !important;
        background-repeat: no-repeat !important;
        image-rendering: auto !important;
      }
      .agy-shell .bg-sidebar .overflow-y-auto { will-change: scroll-position; }
      .agy-sheet, .agy-inset-shell, .browser-hole-opaque,
      [data-main-content-body="true"], [data-side-panel-body="true"],
      [class*="agy-inset-shell"], [class*="--shell-canvas"],
      .agy-shell div.absolute.bottom-0.pointer-events-none,
      .agy-shell [class*="z-50"] .pointer-events-none.right-full,
      .agy-shell .bg-background:not(.settings-modal-container):not(.settings-modal-container *):not(#agy-custom-theme-modal-backdrop *) {
        ${CLEAR_BG}
      }
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"]::after {
        content: ""; position: absolute; inset: 0; z-index: 0; pointer-events: none;
        background-image: ${bgLayers}; background-size: cover; background-position: ${bgPosition}; background-repeat: no-repeat;
        clip-path: var(--agy-hole-clip, none); will-change: transform;
      }
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] > :not([data-has-browser-hole="true"]):not([data-browser-hole]:not([data-browser-hole="false"])):not(.settings-modal-container),
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] .browser-hole-opaque:not([data-has-browser-hole="true"]),
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] [data-pane-id]:not([data-has-browser-hole="true"]),
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] [data-tiling-pane]:not([data-has-browser-hole="true"]),
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] [data-main-content-header]:not([data-has-browser-hole="true"]),
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] [data-side-panel-strip]:not([data-has-browser-hole="true"]) {
        ${CLEAR_BG}
      }
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] :is([data-main-content-body], [data-side-panel-body]):not([data-has-browser-hole="true"]) {
        box-shadow: none !important;
      }
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] [data-split-sash] {
        background: rgba(56, 189, 248, 0.14) !important; background-image: none !important;
      }
    ` : `.agy-shell { background: #111113 !important; }`;

    const defaultCornerSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'%3E%3Cpath d='M8 96 L8 24 Q8 8 24 8 L96 8' stroke='%23fbbf24' stroke-width='4' fill='none' opacity='0.75'/%3E%3Ccircle cx='24' cy='24' r='6' fill='%23fbbf24' opacity='0.85'/%3E%3C/svg%3E";
    const cornerFiligreeRaw = bubbleTheme.cornerSvg || defaultCornerSvg;
    const cornerFiligreeUrl = bindSvgVar('b-corner', resolveAssetUrl(cornerFiligreeRaw), 32);
    const bubbleCornerBrUrl = bindSvgVar('b-corner-br', flipSvg180(cornerFiligreeRaw), 32);
    const bubblePinUrl = bindSvgVar('b-pin', resolveAssetUrl(bubbleTheme.pinSvg || mainTheme.pinSvg), 24);
    const bubbleDividerUrl = bindSvgVar('b-div', resolveAssetUrl(bubbleTheme.dividerSvg || mainTheme.dividerSvg), 96);
    const inputCornerRaw = mainTheme.cornerSvg || defaultCornerSvg;
    const inputCornerUrl = bindSvgVar('in-corner', resolveAssetUrl(inputCornerRaw), 32);
    const inputCornerBrUrl = bindSvgVar('in-corner-br', flipSvg180(inputCornerRaw), 32);
    const inputPinUrl = bindSvgVar('in-pin', resolveAssetUrl(mainTheme.pinSvg), 24);
    const stickerW = Math.max(36, Number(mainTheme.stickerW) || 44);
    const stickerH = Math.max(36, Number(mainTheme.stickerH) || 44);
    const stickerUrl = bindSvgVar('sticker', resolveAssetUrl(mainTheme.sticker), Math.max(stickerW, stickerH));
    const stickerTop = numOr(mainTheme.stickerTop, -18);
    const stickerRight = numOr(mainTheme.stickerRight, -12);

    const isLight = Boolean(mainTheme.isLight);
    const softLine = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.08)';
    const uiInk = mainTheme.uiTextColor || (isLight ? '#0f172a' : 'rgba(248, 250, 252, 0.96)');
    const uiMutedInk = mainTheme.uiMutedColor || (isLight ? '#334155' : 'rgba(241, 245, 249, 0.92)');
    const uiShadow = isLight ? 'none' : '0 1px 4px rgba(0, 0, 0, 0.92), 0 0 8px rgba(0, 0, 0, 0.68)';
    const inputCardBg = mainTheme.inputCardBg || mainTheme.bg || 'rgba(10, 15, 28, 0.88)';
    const sidebarBg = mainTheme.sidebarBg || 'rgba(14, 10, 8, 0.68)';
    const sidebarHoverBg = mainTheme.sidebarHoverBg || 'rgba(255, 255, 255, 0.08)';
    const btnBg = mainTheme.btnBg || 'rgba(48, 30, 22, 0.62)';
    const modalBg = mainTheme.modalBg || 'rgba(14, 12, 12, 0.96)';
    const cardBorder = mainTheme.aiCardBorder || 'rgba(180, 220, 255, 0.16)';
    const sbEdge = mainTheme.aiCardBorder || 'rgba(180, 220, 255, 0.14)';
    const innerBubbleBorder = bubbleTheme.innerBorder || '1px solid rgba(255, 255, 255, 0.06)';
    const pillBg = mainTheme.pillBg || (isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(6, 11, 24, 0.78)');
    const pillHoverBg = mainTheme.pillHoverBg || (isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(10, 18, 38, 0.92)');
    const pillText = mainTheme.pillTextColor || (isLight ? '#0f172a' : '#f8fafc');
    const pillBorder = mainTheme.pillBorder || (isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.16)');
    const preCodeBg = `rgba(${overlayRgb}, ${isLight ? 0.72 : 0.56})`;
    const sbMuted = isLight ? uiMutedInk : 'rgba(226, 232, 240, 0.88)';

    const effectiveUserAvatar = effAvatar(st, mainTheme, 'user');
    const effectiveAgentAvatar = effAvatar(st, mainTheme, 'agent');
    const avSize = Math.min(52, Math.max(22, Number(st.avatarSize) || 32));
    const avAgentSize = Math.max(22, avSize - 2);
    const avRadius = Math.min(50, Math.max(0, numOr(st.avatarRadius, 50)));

    const avatarCss = `
      ${effectiveUserAvatar ? `
      .agy-shell [data-testid="user-message"] { position: relative !important; padding-right: ${avSize + 10}px !important; }
      .agy-shell [data-testid="user-message"]::after {
        content: ""; position: absolute; right: 0; bottom: 6px; width: ${avSize}px; height: ${avSize}px;
        border-radius: ${avRadius}%; background-image: url("${effectiveUserAvatar}"); background-size: cover; background-position: center;
        border: 1.5px solid ${mainTheme.primary}; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.4), 0 0 8px ${mainTheme.glow}; pointer-events: none;
      }` : ''}
      ${effectiveAgentAvatar ? `
      .agy-shell [data-testid="agent-response"] { position: relative !important; padding-left: ${avAgentSize + 28}px !important; min-height: ${avAgentSize + 24}px !important; }
      .agy-shell [data-testid="agent-response"]::before {
        content: ""; position: absolute; top: 14px; left: 14px; width: ${avAgentSize}px; height: ${avAgentSize}px;
        border-radius: ${avRadius}%; background-image: url("${effectiveAgentAvatar}"); background-size: cover; background-position: center;
        border: 1.5px solid ${mainTheme.secondary || mainTheme.primary}; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.4), 0 0 8px ${mainTheme.secondaryGlow || mainTheme.glow};
        pointer-events: none; z-index: 2;
      }` : ''}
    `;

    const effectiveLogo = effLogo(st, mainTheme);
    const logoBgProps = effectiveLogo
      ? `background-image: url("${effectiveLogo}") !important; background-size: contain !important; background-position: center !important; background-repeat: no-repeat !important;`
      : '';
    const logoShadow = isLight ? 'rgba(15, 23, 42, 0.22)' : 'rgba(0, 0, 0, 0.48)';
    const logoBoxSel = '.agy-shell :is([data-testid="app-icon-new-conversation-button"], [data-testid="sidebar-header-logo"], .ripple-container) > svg';
    const greetingTitleCss = `
      .agy-shell [data-testid="home-greeting"] .home-greeting-title {
        color: ${isLight ? '#0f172a' : '#ffffff'} !important;
        opacity: 1 !important;
        font-weight: 500 !important;
        text-shadow: ${isLight
          ? '0 1px 10px rgba(255, 255, 255, 0.9), 0 0 18px rgba(255, 255, 255, 0.7)'
          : `0 2px 14px rgba(0, 0, 0, 0.88), 0 0 18px ${mainTheme.glow}, 0 0 8px rgba(255, 255, 255, 0.42)`} !important;
      }
    `;
    const fontCss = fontSpec.css ? `
      :root, body, .agy-shell, .settings-modal-container, .agy-overlay, .surface-glass, [role="tooltip"] {
        --default-font-family: ${fontSpec.css};
        --font-sans: ${fontSpec.css};
        --sdk-font-family: ${fontSpec.css};
        font-family: ${fontSpec.css} !important;
      }
      :is(.agy-shell, .settings-modal-container, .agy-overlay, .surface-glass, [role="tooltip"]) :is(div, span, p, a, li, ol, ul, td, th, label, input, textarea, select, button, h1, h2, h3, h4, h5, h6, strong, em, blockquote, summary):not(code):not(pre):not(pre *):not(kbd):not(samp):not([class*="font-mono"]):not(.codicon):not([class*="material-symbols"]):not([class*="material-icons"]) {
        font-family: ${fontSpec.css} !important;
      }
    ` : '';
    const logoCss = `${greetingTitleCss}${effectiveLogo ? `
      .agy-shell [data-testid="home-greeting"] .home-greeting-mark {
        opacity: 0.96 !important;
        -webkit-mask-image: none !important;
        mask-image: none !important;
        ${logoBgProps}
        filter: drop-shadow(0 6px 20px ${logoShadow}) drop-shadow(0 0 14px ${mainTheme.glow}) !important;
      }
      .agy-shell [data-testid="home-greeting"] img.home-greeting-mark {
        content: url("${effectiveLogo}") !important;
        object-fit: contain !important;
      }
      .agy-shell [data-testid="home-greeting"] svg.home-greeting-mark > * {
        opacity: 0 !important;
        visibility: hidden !important;
      }
      @media (max-height: 720px) and (min-height: 561px) {
        .agy-shell [data-testid="home-greeting"] .home-greeting-mark {
          width: 64px !important;
          height: 64px !important;
        }
      }
      ${logoBoxSel} { ${logoBgProps} }
      ${logoBoxSel} > * { opacity: 0 !important; visibility: hidden !important; }
    ` : ''}`;

    const sidebarEnhanceCss = (mainTheme.sidebarEnhanceText !== false || isLight) ? `
      .agy-shell .bg-sidebar :is(a, span, button) {
        color: ${isLight ? uiInk : 'inherit'};
        text-shadow: ${isLight ? 'none' : '0 1px 3px rgba(0, 0, 0, 0.88)'};
      }
      .agy-shell .bg-sidebar :is(.text-muted-foreground, .text-secondary-foreground) { color: ${uiMutedInk} !important; }
    ` : '';

    const aiInnerLayer = toBgLayer(mainTheme.bg || mainTheme.aiCardBg, 'rgba(10, 15, 28, 0.86)');
    const aiFrameLayer = toBgLayer(mainTheme.frameBg || mainTheme.borderColor, isLight ? 'rgba(15, 23, 42, 0.22)' : 'rgba(180, 220, 255, 0.36)');
    const aiWatermarkUrl = bindSvgVar('wm', resolveAssetUrl(mainTheme.watermarkSvg), 96);
    const aiDividerUrl = bindSvgVar('ai-div', resolveAssetUrl(mainTheme.dividerSvg), 96);

    const aiCardShadow = isLight
      ? `0 4px 16px rgba(15, 23, 42, 0.12), 0 0 10px ${mainTheme.glow}`
      : `0 4px 18px rgba(0, 0, 0, 0.45), 0 0 12px ${mainTheme.glow}`;
    const arSel = '.agy-shell [data-testid="agent-response"]';
    const arTbl = `${arSel} :is(.md-table-scroll, [data-agy-tbl-wrap="1"])`;
    const arBrightnessCss = isLight ? `
      .agy-shell [data-main-content-body="true"], ${arSel} :is(p, li, span, code, h1, h2, h3, h4, strong, td, th) { color: ${uiInk}; }
    ` : `
      ${arSel}, ${arSel} :is(p, li, ol, ul, blockquote, td, th, dd, dt, summary) { color: #f4f7ff !important; }
      ${arSel} :is(h1, h2, h3, h4, h5, strong, b) { color: #ffffff !important; }
      ${arSel} :is(p, li, blockquote, td, th, dd, dt, summary) > :is(span, em):not([class*="token"]):not([class*="text-muted"]):not([class*="text-secondary"]):not([class*="text-green"]):not([class*="text-red"]):not([class*="text-amber"]):not([class*="text-yellow"]):not([class*="text-blue"]):not([class*="text-cyan"]):not([class*="text-emerald"]):not([class*="text-rose"]):not([style*="color"]) {
        color: #f4f7ff !important;
      }
      ${arSel} :is(.text-muted-foreground, .text-secondary-foreground, [class*="text-muted"]) { color: rgba(226, 232, 240, 0.88) !important; }
      ${arSel} code:not(pre code) { color: #e0f2fe !important; background: rgba(148, 163, 184, 0.16) !important; }
      ${arSel} a:not(.bg-primary) { color: ${mainTheme.secondary || mainTheme.primary || '#93c5fd'} !important; }
    `;

    const aiCardCss = (mainTheme.aiCardBg || mainTheme.bg) ? `
      ${arSel} {
        position: relative !important;
        ${layeredBgProps({
          cornerTl: inputCornerUrl, cornerBr: inputCornerBrUrl, pin: inputPinUrl, divider: aiDividerUrl, watermark: aiWatermarkUrl,
          cornerSize: 28, pinSize: 22, divSize: 88, wmSize: 92, wmPos: 'right 12px bottom 12px', innerLayer: aiInnerLayer, frameLayer: aiFrameLayer
        })}
        color: ${isLight ? uiInk : '#f4f7ff'} !important;
        backdrop-filter: none !important;
        border: 1.5px solid transparent !important;
        border-radius: 14px !important;
        margin-top: ${stickerUrl ? '22px' : '8px'} !important;
        padding: 18px 20px 22px 20px !important;
        box-shadow: ${aiCardShadow} !important;
        box-sizing: border-box !important;
        min-width: 0 !important;
        max-width: 100% !important;
        overflow: visible !important;
        content-visibility: auto;
        contain-intrinsic-size: auto 180px;
        overflow-clip-margin: 72px;
      }
      ${ornamentPseudoCss(`${arSel}::after`, stickerTop, stickerRight, stickerW, stickerH, stickerUrl, 25)}
      ${arSel} :is(.md-table-bleed, .md-table-host) {
        width: 100% !important; min-width: 0 !important; max-width: 100% !important;
        margin-inline: 0 !important; left: auto !important; right: auto !important; transform: none !important; box-sizing: border-box !important;
      }
      ${arTbl} {
        display: block !important; width: 100% !important; min-width: 0 !important; max-width: 100% !important;
        overflow-x: auto !important; overflow-y: hidden !important; padding-inline: 0 !important; padding-bottom: 2px !important;
        box-sizing: border-box !important; scrollbar-width: auto !important; scrollbar-color: auto !important;
      }
      ${arSel} pre, ${arTbl} { contain: layout style; }
      ${arSel} .md-table-frame { width: fit-content !important; min-width: 100% !important; max-width: none !important; margin: 0 !important; transform: none !important; box-sizing: border-box !important; }
      ${arTbl}::-webkit-scrollbar { height: 8px !important; display: block !important; }
      ${arTbl}::-webkit-scrollbar-track { background: ${isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.06)'} !important; border-radius: 9999px !important; }
      ${arTbl}::-webkit-scrollbar-thumb { background: ${isLight ? 'rgba(15, 23, 42, 0.34)' : 'rgba(148, 163, 184, 0.48)'} !important; border-radius: 9999px !important; }
      ${arTbl}::-webkit-scrollbar-thumb:hover { background: ${isLight ? 'rgba(15, 23, 42, 0.54)' : 'rgba(148, 163, 184, 0.72)'} !important; }
      ${arSel} table { width: 100% !important; min-width: 100% !important; max-width: none !important; margin: 0 !important; table-layout: auto !important; box-sizing: border-box !important; }
      ${arSel} :is(th, td) { max-width: none !important; white-space: normal !important; word-break: normal !important; overflow-wrap: break-word !important; padding: 8px 12px !important; }
      ${arSel} :is(td, th) .inline-pill-wrap { min-width: 0 !important; }
      ${arBrightnessCss}
      .agy-shell [data-main-content-body="true"] :is(h1, h2) { text-shadow: ${isLight ? 'none' : '0 2px 10px rgba(0, 0, 0, 0.85)'}; }
    ` : '';

    const useUnifiedGlass = Boolean(st.wpEnabled && wpUrl && mainTheme.unifiedGlass);
    if (useUnifiedGlass) {
      syncShellMetrics();
      const effectiveBlur = Number.isFinite(st.glassBlur) ? `${st.glassBlur}px` : (mainTheme.headerBlur || '3px');
      syncPrebakedGlass(wpUrl, overlayRgb, overlayAlpha, mainTheme.headerBg || '', effectiveBlur);
    } else {
      syncPrebakedGlass(null);
    }

    const sidePanelBorder = mainTheme.aiCardBorder || (isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)');
    const sidePanelTarget = 'body:not([data-has-browser-hole="true"]) .agy-shell [data-side-panel-body="true"]:not([data-has-browser-hole="true"]):not([data-agy-has-hole="1"])';
    const sidePanelCss = st.wpEnabled ? `
      ${useUnifiedGlass ? `
      .agy-shell[data-agy-side-glass="1"]::before {
        clip-path: polygon(
          evenodd, 0 0, 100% 0, 100% var(--agy-hdr-h, 75px), var(--agy-sidebar-w, 256px) var(--agy-hdr-h, 75px),
          var(--agy-sidebar-w, 256px) 100%, 0 100%, 0 0,
          var(--agy-side-l, 100%) var(--agy-side-t, 75px), var(--agy-side-r, 100%) var(--agy-side-t, 75px),
          var(--agy-side-r, 100%) var(--agy-side-b, 100%), var(--agy-side-l, 100%) var(--agy-side-b, 100%),
          var(--agy-side-l, 100%) var(--agy-side-t, 75px)
        ) !important;
      }` : ''}
      ${sidePanelTarget} {
        background: ${mainTheme.aiCardBg || `rgba(${overlayRgb}, 0.72)`} !important;
        ${isLight ? `color: ${uiInk} !important;` : ''}
        backdrop-filter: none !important;
        border-left: 1px solid ${sidePanelBorder} !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04) !important;
      }
      ${sidePanelTarget} pre { background: ${preCodeBg} !important; border: 1px solid ${sidePanelBorder} !important; border-radius: 10px !important; }
      .agy-shell [data-side-panel-body="true"] :is(h1, h2, h3, h4) {
        ${isLight ? `color: ${uiInk} !important;` : ''}
        text-shadow: ${isLight ? 'none' : '0 1px 6px rgba(0, 0, 0, 0.85)'};
      }
    ` : '';

    const headerCss = mainTheme.headerBg ? `
      ${useUnifiedGlass ? `
      .agy-shell { position: relative !important; }
      .agy-shell > div:first-of-type { position: relative !important; z-index: 3 !important; }
      .agy-shell > div:not(:first-of-type) { position: relative !important; z-index: 2 !important; }
      .agy-shell::before {
        content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none;
        background-color: ${mainTheme.headerBg}; background-image: var(--agy-l-glass-bg, none);
        background-size: cover; background-position: ${bgPosition}; background-repeat: no-repeat;
        backdrop-filter: none !important; will-change: transform;
        clip-path: polygon(0 0, 100% 0, 100% var(--agy-hdr-h, 75px), var(--agy-sidebar-w, 256px) var(--agy-hdr-h, 75px), var(--agy-sidebar-w, 256px) 100%, 0 100%);
      }
      .agy-shell [class*="@container/titlebar"] { background: transparent !important; backdrop-filter: none !important; border-bottom: 1px solid ${mainTheme.headerBorder || 'rgba(56, 189, 248, 0.10)'} !important; }
      ` : `
      .agy-shell [class*="@container/titlebar"] { background: ${mainTheme.headerBg} !important; backdrop-filter: none !important; border-bottom: 1px solid ${mainTheme.headerBorder || 'rgba(56, 189, 248, 0.15)'} !important; }
      `}
      .agy-shell [class*="@container/titlebar"] :is([data-testid="breadcrumb-segment"], [data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] span) {
        color: ${uiInk} !important; text-shadow: ${uiShadow};
      }
      .agy-shell [class*="@container/titlebar"] [data-testid="pane-titlebar-toolbar"] button.border {
        background: ${isLight ? 'rgba(255, 255, 255, 0.56)' : 'rgba(6, 11, 24, 0.36)'} !important; border-color: ${pillBorder} !important;
      }
    ` : '';

    const bubbleLayeredBg = layeredBgProps({
      cornerBr: bubbleCornerBrUrl, cornerSize: 24,
      innerLayer: toBgLayer(bubbleTheme.bg, 'rgba(15, 23, 42, 0.88)')
    });
    const composerLayeredBg = layeredBgProps({
      cornerTl: inputCornerUrl, cornerBr: inputCornerBrUrl, cornerSize: 24,
      innerLayer: toBgLayer(inputCardBg, 'rgba(10, 15, 28, 0.88)')
    });
    const hoverCardLayeredBg = layeredBgProps({
      cornerTl: inputCornerUrl, cornerBr: inputCornerBrUrl, watermark: aiWatermarkUrl, cornerSize: 24,
      wmSize: 78, wmPos: 'right 8px bottom 8px', innerLayer: toBgLayer(modalBg, 'rgba(10, 15, 28, 0.96)'), frameLayer: aiFrameLayer
    });
    const questionModalLayeredBg = layeredBgProps({
      cornerTl: inputCornerUrl, cornerBr: inputCornerBrUrl, watermark: aiWatermarkUrl, cornerSize: 24,
      wmSize: 76, wmPos: 'right 10px bottom 10px', innerLayer: toBgLayer(inputCardBg, 'rgba(10, 15, 28, 0.90)'), frameLayer: aiFrameLayer
    });

    const pillSel = '.surface-composer :is([data-testid="project-selector-trigger"], [data-testid="branch-pill-trigger"], [aria-label="Select Environment"]), .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] :is(button, [role="button"])';
    const pillPadSel = '.surface-composer :is([data-testid="branch-pill-trigger"], [aria-label="Select Environment"]), .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] :is(button, [role="button"]):not([data-testid="project-selector-trigger"])';
    const pillHoverSel = '.surface-composer :is([data-testid="project-selector-trigger"], [data-testid="branch-pill-trigger"], [aria-label="Select Environment"]):hover, .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] :is(button, [role="button"]):hover';
    const dockPrefix = '.agy-shell [data-testid="agent-input-box"] :is(.hidden-if-empty > div, > div:not(.surface-composer):not(.hidden-if-empty))';
    const qTakeoverFrame = '.agy-shell :is([data-testid="interaction-takeover-card"], .agy-takeover-frame, [data-testid="battle-winner-survey"])';
    const qModalSel = '.agy-shell [data-testid="agent-input-box"] .hidden-if-empty > div:has([data-testid="ask-question-header-text"], [data-testid="ask-question-option"])';
    const qRootSel = '.agy-shell :is(.agy-takeover-card, [data-testid="battle-winner-survey"], [data-testid="agent-input-box"] .hidden-if-empty > div):has([data-testid="ask-question-header-text"], [data-testid="ask-question-option"])';
    const qOptSel = `${qRootSel} :is([data-testid="ask-question-option"], label:has([data-testid="ask-question-writein"]))`;
    const qBadgeSel = ':is([data-testid="ask-question-shortcut-badge"], [data-testid="ask-question-writein-shortcut-badge"])';

    const featPageSel = '.agy-shell [data-main-content-body="true"][data-agy-feat-page="1"]';
    const fieldSel = `${featPageSel} .agy-field`;
    const secBtnSel = `${featPageSel} :is(.agy-button-secondary, .agy-button-outline, .agy-button-muted)`;
    const featTextBtnSel = `${featPageSel} .agy-button-custom:not(.border):not(.agy-button-icon):not(.agy-button-icon-sm):not(.agy-button-icon-lg):not(:has(svg:only-child))`;
    const mcNonCardNot = ':not(.agy-card *):not([data-testid="sidecar-row"] *):not(.agy-field *):not(.agy-button *):not(.agy-pill *):not(.bg-primary):not(.bg-primary *)';
    const pageSurfaceCss = `
      ${fieldSel} {
        background: ${mainTheme.inputGlassBg || 'rgba(10, 15, 28, 0.78)'} !important;
        border: 1px solid ${cardBorder} !important;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
      }
      ${fieldSel}:focus-within { border-color: ${mainTheme.borderColor} !important; box-shadow: 0 2px 12px rgba(0, 0, 0, 0.34), 0 0 0 1px ${mainTheme.glow} !important; }
      ${fieldSel} :is(input, textarea) { color: ${uiInk} !important; caret-color: ${mainTheme.primary} !important; }
      ${fieldSel} :is(input, textarea)::placeholder { color: ${uiMutedInk} !important; opacity: 0.78 !important; }
      ${fieldSel} :is(svg, [class*="text-muted"], button) { color: ${uiMutedInk} !important; opacity: 0.92 !important; }

      ${featPageSel} nav.agy-pill {
        background: ${mainTheme.inputGlassBg || 'rgba(10, 15, 28, 0.76)'} !important;
        border: 1px solid ${cardBorder} !important; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.28) !important;
      }
      ${featPageSel} nav.agy-pill .agy-pill { color: ${uiMutedInk} !important; transition: background-color 0.14s ease, color 0.14s ease !important; }
      ${featPageSel} nav.agy-pill .agy-pill:is([aria-current="page"], .bg-secondary) {
        background: ${mainTheme.cardSelectedBg || pillHoverBg} !important; color: ${isLight ? uiInk : '#ffffff'} !important;
        box-shadow: inset 0 0 0 1px ${mainTheme.borderColor} !important;
      }
      ${featPageSel} nav.agy-pill .agy-pill:not([aria-current="page"]):hover { background: ${sidebarHoverBg} !important; color: ${uiInk} !important; }

      ${secBtnSel} {
        background: ${btnBg} !important; color: ${uiInk} !important;
        border: 1px solid ${cardBorder} !important; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.28) !important;
      }
      ${secBtnSel}:hover { background: ${mainTheme.cardSelectedBg || pillHoverBg} !important; border-color: ${mainTheme.borderColor} !important; color: ${isLight ? uiInk : '#ffffff'} !important; }
      ${featTextBtnSel} {
        background: ${mainTheme.inputGlassBg || pillBg} !important; color: ${uiInk} !important;
        border: 1px solid ${cardBorder} !important; border-radius: 9999px !important; padding: 3px 11px !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.26) !important; text-shadow: none !important;
      }
      ${featTextBtnSel}:hover { background: ${pillHoverBg} !important; border-color: ${mainTheme.borderColor} !important; }

      ${featPageSel} [data-testid="sidecar-list"] h2 {
        color: ${isLight ? uiInk : '#f1f5f9'} !important; font-weight: 500 !important;
        text-shadow: ${isLight ? 'none' : '0 1px 6px rgba(0, 0, 0, 0.92), 0 0 10px rgba(0, 0, 0, 0.7)'} !important;
      }
      ${featPageSel} [data-testid="sidecar-row"],
      ${featPageSel} div:has(> [data-testid="automation-model-value"]):not(:has([data-testid="sidecar-list"])) {
        background: ${mainTheme.cardBg || `rgba(${overlayRgb}, 0.78)`} !important;
        border: 1px solid ${cardBorder} !important; border-radius: 12px !important;
        box-shadow: 0 3px 12px rgba(0, 0, 0, 0.3), 0 0 8px ${mainTheme.glow} !important; transition: background-color 0.14s ease, border-color 0.14s ease !important;
      }
      ${featPageSel} [data-testid="sidecar-row"] { margin-bottom: 6px !important; }
      ${featPageSel} [data-testid="sidecar-row"]:hover { background: ${mainTheme.cardSelectedBg || mainTheme.modalHeaderBg || pillHoverBg} !important; border-color: ${mainTheme.borderColor} !important; }
      ${featPageSel} :is([data-testid="sidecar-row"], .agy-card, div:has(> [data-testid="automation-model-value"])) :is(.text-foreground, h1, h2, h3) { color: ${isLight ? uiInk : '#f8fafc'} !important; }
      ${featPageSel} :is([data-testid="sidecar-row"], .agy-card, div:has(> [data-testid="automation-model-value"])) :is(.text-muted-foreground, .text-secondary-foreground) {
        color: ${isLight ? uiMutedInk : 'rgba(226, 232, 240, 0.86)'} !important;
      }

      ${featPageSel} .sticky.top-0.z-20:has([data-testid="customizations-search"]) {
        background: linear-gradient(180deg, rgba(${overlayRgb}, 0.76) 0%, rgba(${overlayRgb}, 0.48) 78%, rgba(${overlayRgb}, 0) 100%) !important;
      }
      ${featPageSel} :is(h1, h2, h3, .text-foreground)${mcNonCardNot} {
        color: ${isLight ? uiInk : '#ffffff'} !important;
        text-shadow: ${isLight ? 'none' : '0 1px 6px rgba(0, 0, 0, 0.92), 0 0 12px rgba(0, 0, 0, 0.68)'};
      }
      ${featPageSel} :is(p, span, .text-muted-foreground, .text-secondary-foreground)${mcNonCardNot} {
        color: ${isLight ? uiMutedInk : 'rgba(241, 245, 249, 0.94)'} !important;
        text-shadow: ${isLight ? 'none' : '0 1px 5px rgba(0, 0, 0, 0.92), 0 0 10px rgba(0, 0, 0, 0.72)'};
      }
    `;

    const uPal = getUsagePalette(mainTheme);
    styleEl.textContent = `
      ${wpCss}
      .agy-shell :is(aside, [data-sidebar="true"], .bg-sidebar) {
        background: ${useUnifiedGlass ? 'transparent' : sidebarBg} !important;
        backdrop-filter: none !important;
      }
      .agy-shell :is(.bg-sidebar .bg-sidebar, [data-sidebar="true"] .bg-sidebar, .bg-sidebar [class*="group/headerbtn"], .bg-sidebar [class*="group/section-header"]) {
        background: transparent !important; backdrop-filter: none !important;
      }
      .agy-shell .bg-sidebar .agy-scrolled > .w-full.relative > .bg-sidebar[style*="position: sticky"] {
        opacity: 0 !important; pointer-events: none !important; transition: opacity 0.14s ease !important;
      }
      .agy-shell .bg-sidebar :is([class*="group/headerbtn"], a):hover { background: ${sidebarHoverBg} !important; }
      .agy-shell .bg-sidebar .agy-sidebar-row.bg-sidebar-secondary {
        background: ${mainTheme.cardSelectedBg || 'rgba(38, 32, 68, 0.72)'} !important;
        box-shadow: inset 0 0 0 1px ${cardBorder} !important;
      }
      ${sidebarEnhanceCss}
      ${aiCardCss}
      ${sidePanelCss}
      ${avatarCss}
      ${logoCss}
      ${fontCss}
      ${headerCss}
      ${pageSurfaceCss}

      .agy-button-custom.border.border-border {
        background: ${btnBg} !important; border-color: ${mainTheme.borderColor} !important; box-shadow: 0 2px 12px rgba(0, 0, 0, 0.3) !important;
      }
      .group\\/user-input-step {
        padding-top: ${bubblePinUrl ? '14px' : '6px'} !important;
        padding-bottom: ${bubbleDividerUrl ? '12px' : '0px'} !important;
        content-visibility: auto;
        contain-intrinsic-size: auto 84px;
        overflow-clip-margin: 72px;
      }
      .agy-user-bubble-frame {
        background: ${bubbleTheme.frameBg} !important; border-radius: 14px !important;
        box-shadow: 0 4px 18px rgba(0, 0, 0, 0.45), 0 0 12px ${bubbleTheme.glow} !important;
        position: relative !important; overflow: visible !important; padding: 1.2px !important;
      }
      .agy-user-bubble-frame::after {
        content: ""; position: absolute; top: 3px; left: 3px; width: 24px; height: 24px;
        background-image: ${toCssBgImg(cornerFiligreeUrl)}; background-size: contain; background-repeat: no-repeat; pointer-events: none; opacity: 0.92;
      }
      ${edgePseudoCss('.agy-user-bubble-frame::before', 'top', -11, 22, bubblePinUrl, 26)}
      .agy-user-bubble {
        position: relative !important; ${bubbleLayeredBg} border-radius: 13px !important; padding: 11px 18px 12px 18px !important;
        color: ${bubbleTheme.textColor || '#f8fafc'} !important; border: ${innerBubbleBorder} !important; overflow: visible !important; font-weight: 450 !important;
      }
      .agy-user-bubble * { color: ${bubbleTheme.textColor || '#f8fafc'} !important; }
      ${edgePseudoCss('.agy-user-bubble::after', 'bottom', -44, 88, bubbleDividerUrl, 26)}

      .surface-composer {
        background: ${mainTheme.frameBg} !important; border-radius: 16px !important; padding: 1.5px !important;
        box-shadow: 0 6px 24px rgba(0, 0, 0, 0.5), 0 0 14px ${mainTheme.glow} !important;
        position: relative !important; margin-top: ${stickerUrl ? '20px' : '12px'} !important; overflow: visible !important;
      }
      ${ornamentPseudoCss('.surface-composer::before', stickerTop, stickerRight, stickerW, stickerH, stickerUrl, 30)}
      ${edgePseudoCss('.surface-composer::after', 'top', -11, 22, inputPinUrl, 29)}
      .surface-composer-card {
        ${composerLayeredBg} backdrop-filter: none !important; border-radius: 14.5px !important;
        border: ${mainTheme.innerBorder || '1px solid rgba(255, 255, 255, 0.07)'} !important;
      }

      ${pillSel} {
        background: ${pillBg} !important; color: ${pillText} !important; border: 1px solid ${pillBorder} !important;
        border-radius: 9999px !important; font-weight: 500 !important; box-shadow: 0 1px 6px rgba(0, 0, 0, 0.25) !important;
        margin: 1px 2px !important; transition: background-color 0.15s ease, border-color 0.15s ease !important;
      }
      ${pillPadSel} { padding-left: 8px !important; padding-right: 7px !important; gap: 4px !important; }
      ${pillHoverSel} { background: ${pillHoverBg} !important; border-color: ${mainTheme.borderColor} !important; color: ${pillText} !important; }
      :is(${pillSel}) * { color: ${pillText} !important; }
      .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] .ml-auto > * {
        background: ${pillBg} !important; color: ${pillText} !important; border-radius: 9999px !important; padding: 2px 8px !important;
      }

      @media (max-width: 640px) {
        .agy-user-bubble-frame::before, .surface-composer::before, ${qTakeoverFrame}::before { transform: translateX(-50%) scale(0.78); transform-origin: bottom center; }
      }

      .agy-shell [data-testid="agent-input-box"] .hidden-if-empty > div,
      .agy-shell [data-testid="agent-input-box"] > div:not(.surface-composer):not(.hidden-if-empty)[data-agy-has-btn="1"],
      .agy-shell [data-testid="agent-input-box"] .bg-card:not(.surface-composer *),
      .agy-shell .agy-card:not([data-testid="agent-response"] *):not(.settings-modal-container *) {
        background: ${inputCardBg} !important; border: 1px solid ${mainTheme.borderColor} !important; border-radius: 14px !important;
        box-shadow: 0 4px 18px rgba(0, 0, 0, 0.36), 0 0 10px ${mainTheme.glow} !important; backdrop-filter: none !important;
      }
      ${dockPrefix} :is(.bg-background, .bg-card, .bg-muted) { ${NO_BG} }
      ${dockPrefix} :is([class*="border-border"], [class*="divide-border"] > *) { border-color: ${cardBorder} !important; }
      ${dockPrefix} .bg-secondary { background: ${mainTheme.glow} !important; color: ${uiInk} !important; border: 1px solid ${mainTheme.borderColor} !important; }
      ${dockPrefix} :is(button, [role="button"], [role="option"]):hover { background: ${sidebarHoverBg} !important; }
      ${dockPrefix} :is([aria-selected="true"], [data-selected="true"]) { background: ${mainTheme.cardSelectedBg || mainTheme.glow} !important; }

      ${qTakeoverFrame} {
        background: ${mainTheme.frameBg} !important; border-radius: 16px !important; padding: 1.5px !important;
        box-shadow: 0 6px 24px rgba(0, 0, 0, 0.5), 0 0 14px ${mainTheme.glow} !important;
        position: relative !important; margin-top: ${stickerUrl ? '20px' : '12px'} !important; overflow: visible !important;
      }
      ${ornamentPseudoCss(`${qTakeoverFrame}::before`, stickerTop, stickerRight, stickerW, stickerH, stickerUrl, 30)}
      ${edgePseudoCss(`${qTakeoverFrame}::after`, 'top', -11, 22, inputPinUrl, 29)}
      ${qTakeoverFrame} > :is(.agy-takeover-card, .bg-card) {
        ${layeredBgProps({
          cornerTl: inputCornerUrl, cornerBr: inputCornerBrUrl, watermark: aiWatermarkUrl, cornerSize: 24,
          wmSize: 72, wmPos: 'right 10px bottom 10px', innerLayer: toBgLayer(inputCardBg, 'rgba(10, 15, 28, 0.90)')
        })}
        backdrop-filter: none !important; border-radius: 14.5px !important; padding: 10px 14px !important;
        border: ${mainTheme.innerBorder || '1px solid rgba(255, 255, 255, 0.07)'} !important;
      }
      ${qModalSel} {
        position: relative !important; ${questionModalLayeredBg} border: 1.5px solid transparent !important; border-radius: 16px !important;
        padding: 12px 16px !important; margin-top: ${stickerUrl ? '16px' : '4px'} !important;
        box-shadow: 0 8px 28px rgba(0, 0, 0, 0.5), 0 0 16px ${mainTheme.glow} !important; overflow: visible !important;
      }
      ${edgePseudoCss(`${qModalSel}::before`, 'top', -11, 22, inputPinUrl, 25)}
      ${ornamentPseudoCss(`${qModalSel}::after`, -18, -12, 42, 42, stickerUrl, 25)}
      ${qRootSel} > div { position: relative; z-index: 2; }
      ${qRootSel} [data-testid="ask-question-header-text"] { color: ${isLight ? uiInk : '#ffffff'} !important; font-weight: 600 !important; }
      ${qRootSel} [data-testid="ask-question-header-icon"], ${qRootSel} [data-testid="ask-question-progress"] { color: ${mainTheme.primary} !important; font-weight: 600 !important; }
      ${qRootSel} :is([data-testid="ask-question-collapse-button"], [data-testid="ask-question-dismiss-button"], button[aria-label="Previous question"], button[aria-label="Next question"]) {
        color: ${uiMutedInk} !important; border-radius: 8px !important;
      }
      ${qOptSel} {
        border-radius: 10px !important; padding: 6px 10px 6px 8px !important; border: 1px solid transparent !important;
        transition: background-color 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease !important;
      }
      ${qOptSel}:hover { background: ${sidebarHoverBg} !important; border-color: ${cardBorder} !important; }
      ${qOptSel}:has(input:checked) {
        background: ${mainTheme.cardSelectedBg || mainTheme.glow} !important; border-color: ${mainTheme.borderColor} !important;
        box-shadow: inset 0 0 0 1px ${cardBorder}, 0 2px 10px ${mainTheme.glow} !important;
      }
      ${qOptSel} [data-testid="ask-question-option-text"], ${qOptSel} .flex-1.min-w-0 > span { color: ${isLight ? uiInk : '#e2e8f0'} !important; }
      ${qOptSel}:has(input:checked) [data-testid="ask-question-option-text"], ${qOptSel}:has(input:checked) .flex-1.min-w-0 > span { color: ${isLight ? uiInk : '#ffffff'} !important; font-weight: 500 !important; }
      ${qOptSel} [data-testid="ask-question-writein"] { color: ${isLight ? uiInk : '#f8fafc'} !important; caret-color: ${mainTheme.primary} !important; }
      ${qOptSel} [data-testid="ask-question-writein"]::placeholder { color: ${uiMutedInk} !important; opacity: 0.72 !important; }
      ${qRootSel} ${qBadgeSel} {
        width: 20px !important; height: 20px !important; border-radius: 6px !important;
        background: ${pillBg} !important; border: 1px solid ${pillBorder} !important; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25) !important;
      }
      ${qRootSel} ${qBadgeSel} span { color: ${mainTheme.primary} !important; font-weight: 600 !important; font-size: 11.5px !important; }
      ${qOptSel}:has(input:checked) ${qBadgeSel} { background: ${mainTheme.primary} !important; border-color: ${mainTheme.primary} !important; }
      ${qOptSel}:has(input:checked) ${qBadgeSel} span { color: ${isLight ? '#ffffff' : '#090d16'} !important; }
      ${qRootSel} [data-testid="interaction-skip-button"] {
        background: ${btnBg} !important; color: ${uiInk} !important; border: 1px solid ${cardBorder} !important; border-radius: 8px !important;
      }
      ${qRootSel} [data-testid="interaction-continue-button"] {
        background: ${mainTheme.primary} !important; color: ${isLight ? '#ffffff' : '#090d16'} !important; font-weight: 600 !important; border-radius: 8px !important;
      }

      .settings-modal-backdrop { background: rgba(5, 8, 18, 0.58) !important; }
      .settings-modal-container {
        background: ${modalBg} !important; border: 1px solid ${mainTheme.borderColor} !important;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.86), 0 0 28px ${mainTheme.glow} !important; backdrop-filter: none !important;
      }
      .settings-modal-container .bg-background { background: transparent !important; }
      .settings-modal-container .bg-sidebar { background: ${mainTheme.modalHeaderBg || 'rgba(15, 23, 42, 0.78)'} !important; border-right: 1px solid ${sbEdge} !important; }
      .settings-modal-container .border-sidebar-border { border-color: ${sbEdge} !important; }
      .settings-modal-container:not([data-agy-custom-tab="1"]):not([data-agy-usage-tab="1"]) .bg-sidebar-secondary,
      .settings-modal-container #agy-settings-custom-theme-btn[data-agy-active="1"],
      .settings-modal-container #agy-settings-usage-btn[data-agy-active="1"] { background: ${mainTheme.cardSelectedBg || 'rgba(38, 32, 68, 0.76)'} !important; box-shadow: inset 0 0 0 1px ${mainTheme.borderColor} !important; }
      .settings-modal-container[data-agy-custom-tab="1"] .bg-sidebar-secondary,
      .settings-modal-container[data-agy-usage-tab="1"] .bg-sidebar-secondary { background: transparent !important; box-shadow: none !important; }
      .settings-modal-container[data-agy-custom-tab="1"] div.grow.w-full > :not(#agy-custom-theme-inline-pane) { display: none !important; }
      .settings-modal-container[data-agy-custom-tab="1"] #agy-custom-theme-inline-pane { display: block !important; }
      .settings-modal-container[data-agy-usage-tab="1"] div.grow.w-full > :not(#agy-usage-inline-pane) { display: none !important; }
      .settings-modal-container[data-agy-usage-tab="1"] #agy-usage-inline-pane { display: block !important; }
      #agy-usage-inline-pane .agy-us-card { background: ${mainTheme.cardBg || 'rgba(15, 23, 42, 0.72)'}; border: 1px solid ${cardBorder}; border-radius: 14px; padding: 14px 16px; }
      #agy-usage-inline-pane .agy-us-seg-wrap { display: inline-flex; gap: 4px; padding: 3px; border-radius: 10px; background: ${mainTheme.inputGlassBg || 'rgba(10, 15, 28, 0.65)'}; border: 1px solid ${cardBorder}; flex-shrink: 0; }
      #agy-usage-inline-pane .agy-us-seg-btn { padding: 4px 10px; border-radius: 7px; font-size: 11.5px; font-weight: 500; border: none; cursor: pointer; background: transparent; color: ${uiMutedInk}; white-space: nowrap; flex-shrink: 0; transition: background-color 0.14s ease, color 0.14s ease; }
      #agy-usage-inline-pane .agy-us-seg-btn[data-active="1"] { background: ${mainTheme.cardSelectedBg || mainTheme.primary}; color: ${isLight ? uiInk : '#ffffff'}; box-shadow: inset 0 0 0 1px ${mainTheme.borderColor}; }
      #agy-usage-inline-pane .agy-us-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
      #agy-usage-inline-pane .agy-us-stat-val { font-size: 22px; font-weight: 700; line-height: 1.15; font-variant-numeric: tabular-nums; color: ${isLight ? uiInk : '#ffffff'}; }
      #agy-usage-inline-pane .agy-us-stat-lbl { font-size: 11.5px; color: ${uiMutedInk}; opacity: 0.78; margin-top: 3px; }
      #agy-usage-inline-pane .agy-us-bar { display: flex; align-items: stretch; gap: 2.5px; height: 10px; border-radius: 9999px; overflow: hidden; background: ${softLine}; margin: 8px 0 10px 0; }
      #agy-usage-inline-pane .agy-us-bar-seg { height: 100%; border-radius: 9999px; min-width: 4px; }
      #agy-usage-inline-pane .agy-us-qtrack { height: 7px; border-radius: 9999px; overflow: hidden; background: ${softLine}; margin-top: 6px; }
      #agy-usage-inline-pane .agy-us-qfill { height: 100%; border-radius: 9999px; transition: width 0.25s ease; }
      #agy-usage-inline-pane .agy-us-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; font-size: 12px; }
      #agy-usage-inline-pane .agy-us-leg-item { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
      #agy-usage-inline-pane .agy-us-sq { width: 9px; height: 9px; border-radius: 2.5px; flex-shrink: 0; }
      #agy-usage-inline-pane .agy-us-tbl-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; border-top: 1px solid ${softLine}; font-size: 12px; }
      #agy-usage-inline-pane .agy-us-rank-head,
      #agy-usage-inline-pane .agy-us-rank-row { display: grid; grid-template-columns: minmax(0, 1.8fr) minmax(0, 1.1fr) 74px 52px; gap: 10px; align-items: center; }
      #agy-usage-inline-pane .agy-us-rank-head { font-size: 11px; color: ${uiMutedInk}; opacity: 0.72; padding-bottom: 6px; }
      #agy-usage-inline-pane .agy-us-rank-row { padding: 8px 0; border-top: 1px solid ${softLine}; font-size: 12px; }
      #agy-usage-inline-pane .agy-us-rank-num { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; color: ${isLight ? uiInk : '#ffffff'}; }
      #agy-usage-inline-pane .agy-us-rank-share { text-align: right; font-variant-numeric: tabular-nums; color: ${uiMutedInk}; opacity: 0.9; }
      #agy-usage-inline-pane .agy-us-rank-sub { color: ${uiMutedInk}; opacity: 0.78; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; }
      #agy-usage-inline-pane .agy-us-thread-link { color: ${isLight ? uiInk : '#f8fafc'}; text-decoration: underline; text-decoration-color: ${cardBorder}; text-underline-offset: 3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; background: none; border: none; padding: 0; text-align: left; font: inherit; }
      #agy-usage-inline-pane .agy-us-thread-link:hover { color: ${mainTheme.primary}; text-decoration-color: ${mainTheme.primary}; }
      .settings-modal-container .bg-sidebar button:hover:not([data-agy-active="1"]) { background: ${sidebarHoverBg} !important; }
      .settings-modal-container :is(.agy-card, .bg-card, .bg-popover) { background: ${mainTheme.cardBg || 'rgba(15, 23, 42, 0.72)'} !important; border-color: ${mainTheme.aiCardBorder || 'rgba(180, 220, 255, 0.18)'} !important; }
      .settings-modal-container :is([class*="border-border"], [class*="divide-border"] > *) { border-color: ${cardBorder} !important; }
      .settings-modal-container .agy-button.bg-secondary { background: ${mainTheme.btnBg || 'rgba(15, 23, 42, 0.68)'} !important; border: 1px solid ${mainTheme.aiCardBorder || 'rgba(180, 220, 255, 0.18)'} !important; }
      .settings-modal-container :is(input:not([type="range"]):not([type="checkbox"]), textarea, select) { background: ${mainTheme.inputGlassBg || 'rgba(10, 15, 28, 0.72)'} !important; border-color: ${mainTheme.aiCardBorder || 'rgba(180, 220, 255, 0.22)'} !important; }

      .agy-overlay, .surface-glass, .agy-shell .bg-popover, [role="tooltip"], .react-tooltip {
        background: ${modalBg} !important; border: 1px solid ${mainTheme.borderColor} !important; color: ${uiInk} !important;
        box-shadow: 0 14px 40px rgba(0, 0, 0, 0.72), 0 0 18px ${mainTheme.glow} !important; backdrop-filter: none !important;
      }
      [role="tooltip"] :is(.text-secondary-foreground, .text-muted-foreground, .text-foreground) { color: ${uiInk} !important; }
      [data-hover-card-popup].agy-overlay, [data-hover-card-popup].surface-glass, [data-hover-card-popup] {
        position: relative !important; ${hoverCardLayeredBg} border: 1.5px solid transparent !important; border-radius: 16px !important;
        box-shadow: ${isLight ? `0 12px 32px rgba(15, 23, 42, 0.18), 0 0 14px ${mainTheme.glow}` : `0 14px 40px rgba(0, 0, 0, 0.76), 0 0 18px ${mainTheme.glow}`} !important;
        overflow: visible !important; margin-top: ${stickerUrl ? '10px' : '0px'} !important;
      }
      ${edgePseudoCss('[data-hover-card-popup]::before', 'top', -11, 22, inputPinUrl, 25)}
      ${ornamentPseudoCss('[data-hover-card-popup]::after', -18, -12, 42, 42, stickerUrl, 25)}
      [data-hover-card-popup] > div { padding: 15px 18px !important; position: relative; z-index: 2; }
      ${edgePseudoCss('[data-hover-card-popup] > div::after', 'bottom', -42, 84, aiDividerUrl, 25)}
      [data-hover-card-popup] .text-foreground { color: ${isLight ? uiInk : '#ffffff'} !important; font-weight: 500 !important; }
      [data-hover-card-popup] .text-muted-foreground { color: ${sbMuted} !important; }
      .agy-overlay :is(.bg-card, .bg-popover, .bg-background):not(.agy-overlay):not(.surface-glass) { ${NO_BG} }
      .agy-overlay :is([class*="border-border"], [class*="divide-border"] > *), .surface-glass :is([class*="border-border"], [class*="divide-border"] > *) { border-color: ${cardBorder} !important; }
      .agy-overlay :is(.bg-secondary, .bg-muted):not(.agy-overlay):not(.surface-glass), .surface-glass :is(.bg-secondary, .bg-muted):not(.agy-overlay):not(.surface-glass) {
        background: rgba(147, 197, 253, 0.14) !important; border-color: ${cardBorder} !important;
      }
      .agy-overlay :is(.agy-overlay-item, [role="menuitem"], [role="option"], button, a):hover,
      .agy-overlay :is(.agy-overlay-item, [role="menuitem"], [role="option"])[data-highlighted],
      .agy-overlay [role="option"][aria-selected="true"],
      .surface-glass :is(.agy-overlay-item, [role="menuitem"], [role="option"], button):hover { background: ${sidebarHoverBg} !important; }

      .agy-shell ::-webkit-scrollbar-thumb, .settings-modal-container ::-webkit-scrollbar-thumb, .agy-overlay ::-webkit-scrollbar-thumb {
        background: ${isLight ? 'rgba(15, 23, 42, 0.28)' : 'rgba(180, 220, 255, 0.24)'} !important; border-radius: 9999px !important;
      }
      .agy-shell ::-webkit-scrollbar-thumb:hover, .settings-modal-container ::-webkit-scrollbar-thumb:hover { background: ${mainTheme.borderColor} !important; }

      .agy-shell .agy-gemini-quota {
        display: inline-flex !important; align-items: center !important; gap: 8px !important;
        height: 28px !important; margin-left: 4px !important; padding: 0 6px !important;
        border-radius: 9999px !important; flex-shrink: 0 !important;
        background: transparent !important; border: none !important;
        color: ${uiMutedInk} !important; font-size: 11px !important; line-height: 1 !important;
        cursor: pointer !important; user-select: none !important; outline: none !important;
        transition: background-color 0.15s ease, opacity 0.15s ease !important;
      }
      .agy-shell .agy-gemini-quota:hover {
        background: ${isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.08)'} !important;
      }
      .agy-shell .agy-gemini-quota.is-loading .agy-gq-ring-wrap { opacity: 0.65; }
      .agy-shell .agy-gemini-quota .agy-gq-item {
        display: inline-flex !important; align-items: center !important; gap: 4px !important; white-space: nowrap !important;
      }
      .agy-shell .agy-gemini-quota .agy-gq-ring-wrap {
        position: relative !important; width: 23px !important; height: 23px !important;
        flex-shrink: 0 !important; display: inline-flex !important; align-items: center !important; justify-content: center !important;
        transition: opacity 0.2s ease !important;
      }
      .agy-shell .agy-gemini-quota .agy-gq-ring {
        width: 100% !important; height: 100% !important; display: block !important; overflow: visible !important;
      }
      .agy-shell .agy-gemini-quota .agy-gq-track {
        fill: ${isLight ? 'rgba(255, 255, 255, 0.45)' : 'rgba(0, 0, 0, 0.24)'} !important; stroke-width: 2.2 !important;
        stroke: ${isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.18)'} !important;
        transition: stroke 0.2s ease !important;
      }
      .agy-shell .agy-gemini-quota .agy-gq-arc {
        fill: none !important; stroke-width: 2.4 !important; stroke-linecap: round !important;
        stroke: ${uPal.quotaRing} !important;
        transition: stroke-dashoffset 0.35s ease, stroke 0.2s ease, opacity 0.2s ease !important;
      }
      .agy-shell .agy-gemini-quota .agy-gq-item[data-empty="1"] .agy-gq-arc { opacity: 0 !important; }
      .agy-shell .agy-gemini-quota .agy-gq-item[data-low="1"] .agy-gq-track { stroke: rgba(239, 68, 68, 0.32) !important; }
      .agy-shell .agy-gemini-quota .agy-gq-item[data-low="1"] .agy-gq-arc {
        stroke: ${uPal.quotaLow} !important;
        filter: drop-shadow(0 0 3px ${uPal.quotaLow});
      }
      .agy-shell .agy-gemini-quota .agy-gq-pct {
        position: absolute !important; inset: 0 !important;
        display: flex !important; align-items: center !important; justify-content: center !important;
        font-size: 9px !important; font-weight: 700 !important; line-height: 1 !important;
        letter-spacing: -0.03em !important; font-variant-numeric: tabular-nums !important;
        color: ${uiInk} !important; pointer-events: none !important;
      }
      .agy-shell .agy-gemini-quota .agy-gq-item[data-three="1"] .agy-gq-pct { font-size: 7.5px !important; }
      .agy-shell .agy-gemini-quota .agy-gq-item[data-low="1"] .agy-gq-pct {
        color: ${isLight ? '#dc2626' : '#f87171'} !important;
      }
      .agy-shell .agy-gemini-quota .agy-gq-lbl {
        font-size: 10.5px !important; font-weight: 500 !important; opacity: 0.78 !important;
        color: ${uiMutedInk} !important;
      }
      @container (max-width: 380px) {
        .agy-shell .agy-gemini-quota .agy-gq-lbl { display: none !important; }
        .agy-shell .agy-gemini-quota { gap: 5px !important; padding: 0 3px !important; }
      }
      #agy-quota-tooltip {
        position: fixed; z-index: 99999; pointer-events: none;
        min-width: 225px; max-width: 480px; padding: 10px 12px; border-radius: 12px;
        background: ${modalBg}; border: 1px solid ${mainTheme.borderColor}; color: ${uiInk};
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.56), 0 0 14px ${mainTheme.glow};
        font-size: 11.5px; line-height: 1.45;
        opacity: 0; transform: translateY(4px); transition: opacity 0.13s ease, transform 0.13s ease;
      }
      #agy-quota-tooltip.is-visible { opacity: 1; transform: translateY(0); }
      #agy-quota-tooltip .agy-qt-head {
        position: relative; display: flex; align-items: center; justify-content: center; gap: 8px;
        font-weight: 600; font-size: 12px; margin-bottom: 8px; color: ${uiInk};
      }
      #agy-quota-tooltip .agy-qt-status {
        position: absolute; right: 0; font-size: 10.5px; font-weight: 400; opacity: 0.72;
      }
      #agy-quota-tooltip .agy-qt-cols {
        display: grid; grid-template-columns: minmax(195px, 1fr) minmax(175px, 1fr); gap: 12px; align-items: start;
      }
      #agy-quota-tooltip .agy-qt-col-r { border-left: 1px solid ${softLine}; padding-left: 12px; }
      #agy-quota-tooltip .agy-qt-subhead { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: ${uiMutedInk}; opacity: 0.8; margin-bottom: 4px; }
      #agy-quota-tooltip .agy-qt-bd-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 2px 0; font-size: 11px; }
      #agy-quota-tooltip .agy-qt-bd-val { font-weight: 600; font-variant-numeric: tabular-nums; color: ${uiInk}; }
      #agy-quota-tooltip .agy-qt-bd-pct { font-size: 10px; color: ${uiMutedInk}; opacity: 0.78; margin-left: 4px; }
      #agy-quota-tooltip .agy-qt-row { display: flex; flex-direction: column; gap: 1px; padding: 4px 0; border-top: 1px solid ${softLine}; }
      #agy-quota-tooltip .agy-qt-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
      #agy-quota-tooltip .agy-qt-name { display: inline-flex; align-items: center; gap: 6px; font-weight: 500; }
      #agy-quota-tooltip .agy-qt-dot { width: 7px; height: 7px; border-radius: 9999px; flex-shrink: 0; }
      #agy-quota-tooltip .agy-qt-pct { font-weight: 600; font-variant-numeric: tabular-nums; }
      #agy-quota-tooltip .agy-qt-sub { font-size: 10.5px; color: ${uiMutedInk}; opacity: 0.85; padding-left: 13px; }
      #agy-quota-tooltip .agy-qt-cost { margin-top: 6px; padding: 6px 0 2px 0; border-top: 1px solid ${softLine}; display: flex; flex-direction: column; gap: 3px; }
      #agy-quota-tooltip .agy-qt-tok-bar { display: flex; align-items: stretch; gap: 2px; height: 7px; border-radius: 9999px; overflow: hidden; margin: 3px 0 4px 0; background: ${softLine}; }
      #agy-quota-tooltip .agy-qt-tok-seg { height: 100%; border-radius: 9999px; min-width: 3px; }
      #agy-quota-tooltip .agy-qt-tok-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 10.5px; }
      #agy-quota-tooltip .agy-qt-tok-item { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
      #agy-quota-tooltip .agy-qt-tok-sq { width: 8px; height: 8px; border-radius: 2.5px; flex-shrink: 0; }
      #agy-quota-tooltip .agy-qt-tok-lbl { color: ${uiMutedInk}; opacity: 0.85; }
      #agy-quota-tooltip .agy-qt-tok-val { font-weight: 600; color: ${uiInk}; font-variant-numeric: tabular-nums; }
      #agy-quota-tooltip .agy-qt-cost-line { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 3px; font-size: 10.5px; color: ${uiMutedInk}; opacity: 0.85; font-variant-numeric: tabular-nums; }
      #agy-quota-tooltip .agy-qt-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 5px; padding-top: 5px; font-size: 10.5px; color: ${uiMutedInk}; opacity: 0.78; border-top: 1px solid ${softLine}; }
      #agy-quota-tooltip .agy-qt-speed { font-variant-numeric: tabular-nums; white-space: nowrap; }
    `;

    syncTitleBarOverlay(st);
    scheduleTitleBarSync(st);
    const openUsage = document.getElementById('agy-usage-inline-inner');
    if (openUsage?.isConnected && document.querySelector('.settings-modal-container[data-agy-usage-tab="1"]')) {
      try { renderUsagePanel(openUsage); } catch {}
    }
    if (window.__AGY_QUOTA_RT__?.hoverTarget?.isConnected) {
      try { updateQuotaTooltipContent(); } catch {}
    }
  }

  function syncTitleBarOverlay(stOverride) {
    const st = stOverride || getState();
    const activeTh = THEMES[st.themeName] || THEMES[DEFAULT_THEME_KEY] || {};
    try {
      window.electronNative?.setTitleBarOverlay?.({
        color: st.wpEnabled ? '#00000000' : '#111114',
        symbolColor: (st.wpEnabled && activeTh.isLight) ? '#0f172a' : '#f8fafc'
      });
    } catch {}
  }

  function clearTitleBarTimers() {
    window.__AGY_TBO_TIMERS__?.forEach(clearTimeout);
    window.__AGY_TBO_TIMERS__ = [];
  }

  function scheduleTitleBarSync(stOverride) {
    clearTitleBarTimers();
    syncTitleBarOverlay(stOverride || getState());
    [300, 900, 2000, 4000, 7000].forEach((ms) => window.__AGY_TBO_TIMERS__.push(setTimeout(() => syncTitleBarOverlay(), ms)));
  }

  function removeCustomTheme() {
    clearTitleBarTimers();
    cleanupQuotaTracker(true);
    if (window.__AGY_TICK_TIMER__) { clearTimeout(window.__AGY_TICK_TIMER__); window.__AGY_TICK_TIMER__ = 0; }
    if (window.__AGY_QUOTA_IDLE__) {
      try { (window.cancelIdleCallback || clearTimeout)(window.__AGY_QUOTA_IDLE__); } catch {}
      window.__AGY_QUOTA_IDLE__ = 0;
    }
    for (const k of SVG_VAR_KEYS) {
      document.documentElement?.style.removeProperty(`--agy-svg-${k}`);
      if (document.documentElement) delete document.documentElement.dataset[`agySvgKey_${k}`];
    }
    try { window.__AGY_SCROLL_AC__?.abort(); } catch {}
    document.getElementById('antigravity-custom-theme-active')?.remove();
    removeByIds(STALE_IDS);
    const inlinePane = document.getElementById('agy-custom-theme-inline-pane');
    if (inlinePane) {
      const parent = inlinePane.parentElement;
      inlinePane.remove();
      if (parent) Array.from(parent.children).forEach((ch) => { ch.style.display = ''; });
    }
    const settingsModal = document.querySelector('.settings-modal-container');
    if (settingsModal) {
      delete settingsModal.dataset.agyCustomTab;
      delete settingsModal.dataset.agyUsageTab;
    }
    const shell = document.querySelector('.agy-shell');
    if (shell) {
      delete shell.dataset.agyHoleActive;
      shell.style.removeProperty('--agy-hole-clip');
      shell.style.removeProperty('--agy-l-glass-bg');
    }
    try { window.electronNative?.setTitleBarOverlay?.({ color: '#111114', symbolColor: '#f8fafc' }); } catch {}
  }

  window.__ANTIGRAVITY_APPLY_CUSTOM_THEME__ = applyTheme;
  window.__ANTIGRAVITY_REMOVE_CUSTOM_THEME__ = removeCustomTheme;
  window.__ANTIGRAVITY_OPEN_THEME_MODAL__ = openCustomThemeModal;
  applyTheme();

  function activateSettingsCustomTab(modal) {
    if (!modal) return false;
    deactivateSettingsUsageTab(modal);
    const customBtn = modal.querySelector('#agy-settings-custom-theme-btn');
    const tabStack = modal.querySelector('div.flex.w-full.h-full.overflow-auto.min-h-0 > div.grow.w-full') || modal.querySelector('div.grow.w-full');
    if (!customBtn || !tabStack) return false;
    modal.dataset.agyCustomTab = '1';
    customBtn.dataset.agyActive = '1';
    let inlinePane = tabStack.querySelector('#agy-custom-theme-inline-pane');
    if (!inlinePane) {
      inlinePane = document.createElement('div');
      inlinePane.id = 'agy-custom-theme-inline-pane';
      inlinePane.className = 'w-full bg-transparent h-full overflow-y-auto';
      inlinePane.innerHTML = '<div id="agy-custom-theme-inline-inner" class="p-6 flex flex-col gap-4 w-full max-w-2xl mx-auto"></div>';
      tabStack.appendChild(inlinePane);
    }
    inlinePane.style.display = 'block';
    renderThemePanels(inlinePane.querySelector('#agy-custom-theme-inline-inner') || inlinePane);
    return true;
  }

  function deactivateSettingsCustomTab(modal) {
    if (!modal) return;
    delete modal.dataset.agyCustomTab;
    const customBtn = modal.querySelector('#agy-settings-custom-theme-btn');
    if (customBtn) delete customBtn.dataset.agyActive;
    const inlinePane = modal.querySelector('#agy-custom-theme-inline-pane');
    if (inlinePane) inlinePane.style.display = 'none';
  }

  function activateSettingsUsageTab(modal) {
    if (!modal) return false;
    deactivateSettingsCustomTab(modal);
    const usageBtn = modal.querySelector('#agy-settings-usage-btn');
    const tabStack = modal.querySelector('div.flex.w-full.h-full.overflow-auto.min-h-0 > div.grow.w-full') || modal.querySelector('div.grow.w-full');
    if (!usageBtn || !tabStack) return false;
    modal.dataset.agyUsageTab = '1';
    usageBtn.dataset.agyActive = '1';
    let pane = tabStack.querySelector('#agy-usage-inline-pane');
    if (!pane) {
      pane = document.createElement('div');
      pane.id = 'agy-usage-inline-pane';
      pane.className = 'w-full bg-transparent h-full overflow-y-auto';
      pane.innerHTML = '<div id="agy-usage-inline-inner" class="p-6 flex flex-col gap-4 w-full max-w-2xl mx-auto"></div>';
      tabStack.appendChild(pane);
    }
    pane.style.display = 'block';
    renderUsagePanel(pane.querySelector('#agy-usage-inline-inner') || pane);
    return true;
  }

  function deactivateSettingsUsageTab(modal) {
    if (!modal) return;
    delete modal.dataset.agyUsageTab;
    const usageBtn = modal.querySelector('#agy-settings-usage-btn');
    if (usageBtn) delete usageBtn.dataset.agyActive;
    const pane = modal.querySelector('#agy-usage-inline-pane');
    if (pane) pane.style.display = 'none';
  }

  function openCustomThemeModal() {
    const existingModal = document.querySelector('.settings-modal-container');
    if (existingModal) {
      injectSettingsModalNavTab();
      if (activateSettingsCustomTab(existingModal)) return;
    }
    const nativeSettingsBtn = document.querySelector('[data-testid="settings-button"]');
    if (!nativeSettingsBtn) return;
    nativeSettingsBtn.click();
    let tries = 0;
    const waitAndActivate = () => {
      const m = document.querySelector('.settings-modal-container');
      if (m) {
        injectSettingsModalNavTab();
        if (activateSettingsCustomTab(m)) return;
      }
      if (tries++ < 20) requestAnimationFrame(waitAndActivate);
    };
    requestAnimationFrame(waitAndActivate);
  }

  function renderThemePanels(container) {
    const st = getState();
    const mainTheme = THEMES[st.themeName] || THEMES[DEFAULT_THEME_KEY];
    const previewGfs = Object.values(FONT_PRESETS).map((f) => f.gf).filter(Boolean);
    ensureGoogleFontLink('agy-google-fonts-preview', previewGfs);
    const effUserAv = effAvatar(st, mainTheme, 'user');
    const effAgentAv = effAvatar(st, mainTheme, 'agent');
    const effLogoUrl = effLogo(st, mainTheme);
    const logoActionLabel = (st.customLogo === 'none' || Boolean(st.customLogo)) ? (mainTheme.logoSvg ? 'Theme' : 'Off') : 'Off';
    const logoActionDisplay = (mainTheme.logoSvg || st.customLogo) ? '' : 'display: none;';
    const studioCardBg = mainTheme.cardBg || 'rgba(15, 23, 42, 0.82)';
    const studioCardSelBg = mainTheme.cardSelectedBg || 'rgba(38, 32, 68, 0.76)';

    container.innerHTML = `
      <div id="agy-theme-scroll-container" style="padding: 0 0 24px 0; width: 100%; color: #f4f4f5;">
        <style>
          #agy-theme-scroll-container .agy-st-panel { border: 1px solid ${mainTheme.borderColor}; border-radius: 12px; display: flex; flex-direction: column; }
          #agy-theme-scroll-container .agy-st-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; }
          #agy-theme-scroll-container .agy-st-flex { display: flex; align-items: center; flex-wrap: wrap; }
          #agy-theme-scroll-container :is(.agy-st-btn, .agy-st-av-btn) { padding: 5px 10px; border-radius: 8px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16); color: #f4f4f5; font-size: 12px; cursor: pointer; white-space: nowrap; }
          #agy-theme-scroll-container .agy-st-av-btn { padding: 4px 10px; border-radius: 7px; border-color: ${mainTheme.borderColor}; }
          #agy-theme-scroll-container .agy-st-av-off { display: none; padding: 4px 8px; border-radius: 7px; background: transparent; border: 1px solid rgba(255,255,255,0.14); color: #a1a1aa; font-size: 11.5px; cursor: pointer; }
          #agy-theme-scroll-container .agy-st-btn-red { background: rgba(239, 68, 68, 0.14); border-color: rgba(239, 68, 68, 0.35); color: #fca5a5; }
          #agy-theme-scroll-container .agy-st-btn-pri { padding: 5px 12px; border-radius: 7px; background: ${mainTheme.primary}; color: #090d16; font-weight: 600; font-size: 12px; border: none; cursor: pointer; }
          #agy-theme-scroll-container .agy-st-chk { accent-color: ${mainTheme.primary}; cursor: pointer; }
          #agy-theme-scroll-container .agy-st-rng { cursor: pointer; height: 5px; }
          #agy-theme-scroll-container .agy-st-av-prev { width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #a1a1aa; }
          #agy-theme-scroll-container .agy-st-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
          #agy-theme-scroll-container .agy-st-lbl { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #a1a1aa; }
          #agy-theme-scroll-container .agy-st-h { font-size: 15px; font-weight: 600; color: #ffffff; margin-bottom: 4px; }
          #agy-theme-scroll-container .agy-st-sub { font-size: 12.5px; color: #a1a1aa; margin-bottom: 14px; }
          #agy-theme-scroll-container .agy-st-orn { position: absolute; background-size: contain; background-repeat: no-repeat; pointer-events: none; }
          #agy-theme-scroll-container .agy-preset-card { border-radius: 12px; background: rgba(14,12,12,0.82); overflow: hidden; cursor: pointer; display: flex; flex-direction: column; transition: border-color 0.15s ease; }
          #agy-theme-scroll-container .agy-st-pre-hero { height: 68px; width: 100%; background-size: cover; position: relative; display: flex; align-items: flex-end; padding: 8px 14px; }
          #agy-theme-scroll-container .agy-bubble-card { position: relative; border-radius: 12px; padding: 24px 18px 14px 18px; cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; min-height: 112px; transition: border-color 0.15s ease, background-color 0.15s ease; }
          #agy-theme-scroll-container .agy-st-bub-wrap { display: flex; justify-content: center; align-items: center; width: 100%; margin: 6px 0 10px 0; }
          #agy-theme-scroll-container .agy-st-bub-frame { position: relative; width: 192px; height: 46px; padding: 1.2px; border-radius: 12px; }
          #agy-theme-scroll-container .agy-st-bub-in { position: relative; width: 100%; height: 100%; border-radius: 11px; display: flex; align-items: center; padding: 0 16px; }
        </style>
        <div style="margin-bottom: 18px;">
          <div class="agy-st-flex" style="gap: 10px; margin-bottom: 4px;">
            <h2 style="margin: 0; font-size: 20px; font-weight: 600; color: #f4f4f5;">Custom Theme</h2>
            <span style="font-size: 11px; padding: 2px 8px; border-radius: 9999px; background: ${mainTheme.glow}; color: ${mainTheme.primary}; border: 1px solid ${mainTheme.borderColor};">${THEME_KEYS.length} Preset${THEME_KEYS.length > 1 ? 's' : ''}</span>
          </div>
          <div style="font-size: 13px; color: #a1a1aa;">Customize backdrop, pre-baked glass, app logos, chat bubbles, composer frames, and avatars.</div>
        </div>
        <div class="agy-st-panel" style="background: ${studioCardBg}; padding: 16px 20px; margin-bottom: 14px; gap: 12px;">
          <div class="agy-st-row" style="gap: 10px;">
            <div>
              <div style="font-size: 14.5px; font-weight: 600; color: #f4f4f5; margin-bottom: 2px;">Wallpaper, Pre-Baked Blur & Config</div>
              <div style="font-size: 12.5px; color: #a1a1aa;">Balance artwork clarity, 120fps pre-baked frosted glass blur, or share config JSON.</div>
            </div>
            <div class="agy-st-flex" style="gap: 10px;">
              <label class="agy-st-lbl" style="font-size: 12.5px; color: #d4d4d8; cursor: pointer;"><input id="agy-wp-toggle" class="agy-st-chk" type="checkbox" ${st.wpEnabled ? 'checked' : ''} /> Backdrop</label>
              <label class="agy-st-lbl" style="font-size: 12.5px; color: #d4d4d8; cursor: pointer;"><input id="agy-ide-sync-toggle" class="agy-st-chk" type="checkbox" ${st.ideSyncEnabled ? 'checked' : ''} /> Sync IDE</label>
              <label class="agy-st-lbl">Dim <input id="agy-dim-slider" class="agy-st-rng" type="range" min="15" max="92" value="${st.dimming}" style="width: 96px; accent-color: #ffffff;" /> <span id="agy-dim-val" style="min-width: 32px; text-align: right;">${st.dimming}%</span></label>
              <label class="agy-st-lbl">Blur <input id="agy-blur-slider" class="agy-st-rng" type="range" min="0" max="16" value="${st.glassBlur}" style="width: 78px; accent-color: ${mainTheme.primary};" /> <span id="agy-blur-val" style="min-width: 30px; text-align: right;">${st.glassBlur}px</span></label>
              <label class="agy-st-btn" style="border-color: ${mainTheme.borderColor};">Custom Image <input id="agy-wp-upload" type="file" accept="image/webp,image/png,.webp,.png" style="display: none;" /></label>
              <button id="agy-export-btn" type="button" class="agy-st-btn">Export JSON</button>
              <button id="agy-import-toggle" type="button" class="agy-st-btn">Import JSON</button>
              <button id="agy-reset-btn" type="button" class="agy-st-btn agy-st-btn-red">Reset</button>
            </div>
          </div>
          <div id="agy-import-box" style="display: none; flex-direction: column; gap: 8px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.08);">
            <textarea id="agy-import-text" rows="3" placeholder='Paste exported theme config JSON here (e.g. {"themeName":"Furina Halloween","dimming":38,...})' style="width: 100%; box-sizing: border-box; background: rgba(0,0,0,0.35); color: #f4f4f5; border: 1px solid ${mainTheme.borderColor}; border-radius: 8px; padding: 8px 10px; font-family: monospace; font-size: 12px; resize: vertical;"></textarea>
            <div style="display: flex; justify-content: flex-end; align-items: center; gap: 8px;">
              <span id="agy-import-msg" style="font-size: 12px; color: #fca5a5;"></span>
              <button id="agy-import-apply" type="button" class="agy-st-btn-pri">Apply JSON</button>
            </div>
          </div>
        </div>

        <div class="agy-st-panel" style="background: ${mainTheme.cardBg || 'rgba(22, 16, 14, 0.72)'}; padding: 14px 20px; margin-bottom: 24px; gap: 12px;">
          <div class="agy-st-row" style="gap: 12px;">
            <div style="font-size: 14px; font-weight: 600; color: #f4f4f5;">Avatars &amp; App Logo</div>
            <div class="agy-st-flex" style="gap: 14px;">
              ${[['user', 'U', 'User', effUserAv, mainTheme.primary], ['agent', 'AI', 'Agent', effAgentAv, mainTheme.secondary || mainTheme.primary]].map(([k, fb, lbl, av, bc]) => `
                <div class="agy-st-flex" style="gap: 8px;">
                  <div id="agy-${k}-av-preview" class="agy-st-av-prev" style="border-radius: ${st.avatarRadius}%; border: 1.5px solid ${bc}; background: rgba(255,255,255,0.06) ${av ? `url('${av}') center/cover no-repeat` : ''};">${av ? '' : fb}</div>
                  <label class="agy-st-av-btn">${lbl} <input id="agy-${k}-av-upload" type="file" accept="image/webp,image/png,.webp,.png" style="display: none;" /></label>
                  <button id="agy-${k}-av-clear" type="button" class="agy-st-av-off">Off</button>
                </div>
              `).join('')}
              <div class="agy-st-flex" style="gap: 8px; padding-left: 12px; border-left: 1px solid rgba(255,255,255,0.12);">
                <div id="agy-logo-preview" class="agy-st-av-prev" style="border-radius: 8px; border: 1.5px solid ${mainTheme.primary}; background: rgba(255,255,255,0.06) ${effLogoUrl ? `url('${effLogoUrl}') center/contain no-repeat` : ''};">${effLogoUrl ? '' : 'A'}</div>
                <label class="agy-st-av-btn">Logo <input id="agy-logo-upload" type="file" accept="image/svg+xml,image/webp,image/png,.svg,.webp,.png" style="display: none;" /></label>
                <button id="agy-logo-action" type="button" style="${logoActionDisplay} padding: 4px 8px; border-radius: 7px; background: transparent; border: 1px solid rgba(255,255,255,0.16); color: #a1a1aa; font-size: 11.5px; cursor: pointer;">${logoActionLabel}</button>
              </div>
            </div>
          </div>
          <div class="agy-st-row" style="gap: 10px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.08);">
            <div>
              <div style="font-size: 13.5px; font-weight: 600; color: #f4f4f5;">App Font</div>
              <div style="font-size: 11.5px; color: #a1a1aa;">Applies across Manager UI only (IDE untouched).</div>
            </div>
            <div class="agy-st-flex" style="gap: 8px;">
              ${Object.entries(FONT_PRESETS).map(([k, fp]) => {
                const isSel = k === st.appFont;
                const ffStyle = fp.css ? `font-family: ${fp.css} !important;` : '';
                return `<button type="button" class="agy-st-btn agy-font-btn" data-font="${k}" style="${ffStyle} padding: 5px 11px; background: ${isSel ? studioCardSelBg : 'rgba(255,255,255,0.06)'}; border: ${isSel ? `1.5px solid ${mainTheme.primary}` : '1px solid rgba(255,255,255,0.14)'}; color: ${isSel ? '#ffffff' : '#d4d4d8'};">${fp.label}</button>`;
              }).join('')}
            </div>
          </div>
        </div>

        <div style="margin-bottom: 28px;">
          <div class="agy-st-h">Theme Presets (${THEME_KEYS.length})</div>
          <div class="agy-st-sub">Each theme brings its own wallpaper, palette, app logo, chat bubble, composer, and ornaments.</div>
          <div class="agy-st-grid">
            ${THEME_KEYS.map((name) => {
              const th = THEMES[name];
              const isSel = name === st.themeName;
              const thumbUrl = resolveAssetUrl(th.wallpaper, true);
              const logoThumbUrl = resolveAssetUrl(th.logoSvg || '');
              const stickerUrl = resolveAssetUrl(th.sticker || '');
              const thumbBg = thumbUrl ? `linear-gradient(180deg, rgba(0,0,0,0.15), rgba(14,12,12,0.85)), url('${thumbUrl}')` : (th.pureBg || th.bg);
              const ornCss = (th.isOrnament ?? Boolean(stickerUrl || th.cornerSvg))
                ? 'right: 10px; bottom: 8px; width: 76px; height: 24px; background-position: center;'
                : 'right: 12px; bottom: 4px; width: 42px; height: 38px; background-position: bottom center;';
              return `
                <div class="agy-preset-card" data-name="${name}" style="border: ${isSel ? '1.5px solid #f4f4f5' : '1px solid rgba(255,255,255,0.12)'};">
                  <div class="agy-st-pre-hero" style="background-image: ${thumbBg}; background-position: ${th.bgPosition || 'center'};">
                    ${stickerUrl ? `<div class="agy-st-orn" style="${ornCss} background-image: url('${stickerUrl}');"></div>` : ''}
                    <div style="display: flex; align-items: center; gap: 8px; position: relative; z-index: 2;">
                      ${logoThumbUrl ? `<div style="width: 22px; height: 22px; flex-shrink: 0; background-image: url('${logoThumbUrl}'); background-size: contain; background-position: center; background-repeat: no-repeat; filter: drop-shadow(0 1px 4px rgba(0,0,0,0.75));"></div>` : ''}
                      <span style="font-size: 13.5px; font-weight: 600; color: #fff;">${name}</span>
                    </div>
                  </div>
                  <div class="agy-st-row" style="padding: 10px 14px;"><span style="font-size: 12px; color: #a1a1aa;">${th.concept || ''}</span><div class="agy-card-check-slot">${isSel ? CHECK_SVG : ''}</div></div>
                </div>`;
            }).join('')}
          </div>
        </div>

        <div>
          <div class="agy-st-h">User Chat Bubble</div>
          <div class="agy-st-sub">Mix and match bubble frame & ornament independently from the active wallpaper.</div>
          <div class="agy-st-grid">
            ${THEME_KEYS.map((name) => {
              const th = THEMES[name];
              const isSel = name === st.bubbleName;
              const stickerUrl = resolveAssetUrl(th.sticker || '');
              const sTop = Math.round((th.stickerTop ?? -18) * 0.85);
              const sW = Math.round((th.stickerW ?? 44) * 0.78);
              const sH = Math.round((th.stickerH ?? 44) * 0.8);
              return `
                <div class="agy-bubble-card" data-name="${name}" style="border: ${isSel ? '1.5px solid #f4f4f5' : '1px solid rgba(255,255,255,0.12)'}; background: ${isSel ? studioCardSelBg : studioCardBg};">
                  <div class="agy-st-bub-wrap">
                    <div class="agy-st-bub-frame" style="background: ${th.frameBg}; box-shadow: 0 4px 14px rgba(0,0,0,0.45), 0 0 10px ${th.glow};">
                      <div class="agy-st-bub-in" style="background: ${th.bg}; border: ${th.innerBorder || '1px solid ' + th.borderColor};">
                        ${stickerUrl ? `<div class="agy-st-orn" style="top: ${sTop}px; right: 8px; width: ${sW}px; height: ${sH}px; background-image: url('${stickerUrl}'); background-position: center;"></div>` : ''}
                        <span style="font-size: 13.5px; font-weight: 500; color: ${th.textColor || '#f8fafc'};">Hello ✨</span>
                      </div>
                    </div>
                  </div>
                  <div class="agy-st-row"><span style="font-size: 13.5px; font-weight: 500; color: #e4e4e7;">${name}</span><div class="agy-card-check-slot">${isSel ? CHECK_SVG : ''}</div></div>
                </div>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    const q = (sel) => container.querySelector(sel);
    const bindRange = (id, valId, key, unit, onExtra) => {
      const inp = q(id), lbl = q(valId);
      inp?.addEventListener('input', (e) => {
        const v = parseInt(e.target.value, 10);
        if (lbl) lbl.textContent = v + unit;
        onExtra?.(v);
        applyTheme({ [key]: v });
      });
    };
    const syncImgPreview = (el, url, fb, fit = 'cover') => {
      if (!el) return;
      el.style.backgroundImage = url ? `url("${url}")` : 'none';
      if (url) { el.style.backgroundSize = fit; el.style.backgroundPosition = 'center'; el.style.backgroundRepeat = 'no-repeat'; }
      el.textContent = url ? '' : fb;
    };
    const userAvPreview = q('#agy-user-av-preview'), agentAvPreview = q('#agy-agent-av-preview');
    const logoPreview = q('#agy-logo-preview'), logoActionBtn = q('#agy-logo-action');
    const syncLogoControl = () => {
      const cur = getState();
      const curTh = THEMES[cur.themeName] || THEMES[DEFAULT_THEME_KEY] || {};
      const url = effLogo(cur, curTh);
      syncImgPreview(logoPreview, url, 'A', 'contain');
      if (logoPreview) logoPreview.style.borderColor = curTh.primary || mainTheme.primary;
      if (logoActionBtn) {
        const hasThemeLogo = Boolean(curTh.logoSvg);
        const isCustomOrOff = cur.customLogo === 'none' || Boolean(cur.customLogo);
        logoActionBtn.style.display = (hasThemeLogo || cur.customLogo) ? '' : 'none';
        logoActionBtn.textContent = isCustomOrOff ? (hasThemeLogo ? 'Theme' : 'Off') : 'Off';
      }
    };
    const bindAvatar = (kind, fb, previewEl) => {
      q(`#agy-${kind}-av-upload`)?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        compressAvatarFile(file, (dataUrl) => {
          applyTheme({ [`${kind}Avatar`]: dataUrl });
          syncImgPreview(previewEl, dataUrl, fb);
        });
      });
      q(`#agy-${kind}-av-clear`)?.addEventListener('click', () => {
        applyTheme({ [`${kind}Avatar`]: 'none' });
        syncImgPreview(previewEl, '', fb);
      });
    };

    bindRange('#agy-dim-slider', '#agy-dim-val', 'dimming', '%');
    bindRange('#agy-blur-slider', '#agy-blur-val', 'glassBlur', 'px');
    bindAvatar('user', 'U', userAvPreview);
    bindAvatar('agent', 'AI', agentAvPreview);
    q('#agy-logo-upload')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      compressLogoFile(file, (dataUrl) => {
        applyTheme({ customLogo: dataUrl });
        syncLogoControl();
      });
    });
    const syncFontBtns = (activeKey) => {
      const curTh = THEMES[getState().themeName] || mainTheme;
      container.querySelectorAll('.agy-font-btn').forEach((btn) => {
        const isSel = btn.dataset.font === activeKey;
        btn.style.background = isSel ? (curTh.cardSelectedBg || studioCardSelBg) : 'rgba(255,255,255,0.06)';
        btn.style.border = isSel ? `1.5px solid ${curTh.primary || mainTheme.primary}` : '1px solid rgba(255,255,255,0.14)';
        btn.style.color = isSel ? '#ffffff' : '#d4d4d8';
      });
    };
    container.querySelectorAll('.agy-font-btn').forEach((btn) => btn.addEventListener('click', () => {
      const fk = btn.dataset.font || 'default';
      applyTheme({ appFont: fk });
      syncFontBtns(fk);
    }));
    logoActionBtn?.addEventListener('click', () => {
      const cur = getState();
      const next = (cur.customLogo === 'none' || Boolean(cur.customLogo)) ? '' : 'none';
      applyTheme({ customLogo: next });
      syncLogoControl();
    });

    const wpToggle = q('#agy-wp-toggle');
    wpToggle?.addEventListener('change', (e) => applyTheme({ wpEnabled: e.target.checked }));
    const ideSyncToggle = q('#agy-ide-sync-toggle');
    ideSyncToggle?.addEventListener('change', (e) => applyTheme({ ideSyncEnabled: e.target.checked }));
    q('#agy-wp-upload')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        applyTheme({ customWp: reader.result, wpEnabled: true });
        if (wpToggle) wpToggle.checked = true;
      };
      reader.readAsDataURL(file);
    });

    const exportBtn = q('#agy-export-btn'), importBox = q('#agy-import-box'), importText = q('#agy-import-text'), importMsg = q('#agy-import-msg');
    const showImportFallback = (json) => {
      if (!importBox || !importText) return;
      importBox.style.display = 'flex';
      importText.value = json;
      importText.select();
    };
    exportBtn?.addEventListener('click', () => {
      const json = JSON.stringify(getState(), null, 2);
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(json).then(() => {
          exportBtn.textContent = 'Copied ✓';
          setTimeout(() => { exportBtn.textContent = 'Export JSON'; }, 1500);
        }).catch(() => showImportFallback(json));
      } else {
        showImportFallback(json);
      }
    });
    q('#agy-import-toggle')?.addEventListener('click', () => {
      if (importBox) importBox.style.display = importBox.style.display === 'none' ? 'flex' : 'none';
      if (importMsg) importMsg.textContent = '';
    });
    q('#agy-import-apply')?.addEventListener('click', () => {
      try {
        const parsed = JSON.parse((importText?.value || '').trim());
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Config must be a JSON object');
        const allowed = {};
        for (const k of Object.keys(CONFIG_SPEC)) { if (parsed[k] !== undefined) allowed[k] = parsed[k]; }
        applyTheme(allowed);
        renderThemePanels(container);
      } catch (err) {
        if (importMsg) importMsg.textContent = 'Invalid JSON: ' + err.message;
      }
    });

    const syncStudioCards = (sel, selectedVal, setBg) => {
      container.querySelectorAll(sel).forEach((el) => {
        const isSel = el.dataset.name === selectedVal;
        el.style.border = isSel ? '1.5px solid #f4f4f5' : '1px solid rgba(255, 255, 255, 0.12)';
        if (setBg) el.style.background = isSel ? studioCardSelBg : studioCardBg;
        const slot = el.querySelector('.agy-card-check-slot');
        if (slot) slot.innerHTML = isSel ? CHECK_SVG : '';
      });
    };

    q('#agy-reset-btn')?.addEventListener('click', () => {
      const defaults = {};
      for (const [k, [lsKey, def]] of Object.entries(CONFIG_SPEC)) {
        localStorage.removeItem(lsKey);
        defaults[k] = k === 'bubbleName' ? DEFAULT_THEME_KEY : def;
      }
      applyTheme(defaults);
      const defTh = THEMES[DEFAULT_THEME_KEY] || {};
      syncImgPreview(userAvPreview, resolveAssetUrl(defTh.userAvatar || ''), 'U');
      syncImgPreview(agentAvPreview, resolveAssetUrl(defTh.agentAvatar || ''), 'AI');
      syncLogoControl();
      syncFontBtns('default');
      if (userAvPreview) userAvPreview.style.borderRadius = '50%';
      if (agentAvPreview) agentAvPreview.style.borderRadius = '50%';
      for (const [id, val, txtId, txt] of [['#agy-dim-slider', 38, '#agy-dim-val', '38%'], ['#agy-blur-slider', 3, '#agy-blur-val', '3px']]) {
        const inp = q(id), lbl = q(txtId);
        if (inp) inp.value = val;
        if (lbl) lbl.textContent = txt;
      }
      if (wpToggle) wpToggle.checked = true;
      if (ideSyncToggle) ideSyncToggle.checked = true;
      syncStudioCards('.agy-preset-card', DEFAULT_THEME_KEY, false);
      syncStudioCards('.agy-bubble-card', DEFAULT_THEME_KEY, true);
    });

    container.querySelectorAll('.agy-preset-card').forEach((card) => card.addEventListener('click', () => {
      const name = card.dataset.name;
      applyTheme({ themeName: name, bubbleName: name, customWp: '', customLogo: '' });
      syncLogoControl();
      syncStudioCards('.agy-preset-card', name, false);
      syncStudioCards('.agy-bubble-card', name, true);
    }));
    container.querySelectorAll('.agy-bubble-card').forEach((card) => card.addEventListener('click', () => {
      const name = card.dataset.name;
      applyTheme({ bubbleName: name });
      syncStudioCards('.agy-bubble-card', name, true);
    }));
  }

  function injectSettingsModalNavTab() {
    const modal = document.querySelector('.settings-modal-container');
    if (!modal) return;
    if (!modal.dataset.agyNavBound) {
      modal.dataset.agyNavBound = '1';
      modal.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        if (btn.id === 'agy-settings-custom-theme-btn') { activateSettingsCustomTab(modal); return; }
        if (btn.id === 'agy-settings-usage-btn') { activateSettingsUsageTab(modal); return; }
        if (btn.closest('.bg-sidebar')) {
          if (modal.dataset.agyCustomTab === '1') deactivateSettingsCustomTab(modal);
          if (modal.dataset.agyUsageTab === '1') deactivateSettingsUsageTab(modal);
        }
      }, true);
    }
    if (modal.querySelector('#agy-settings-custom-theme-item')) return;
    const appBtn = modal.querySelector('[data-testid="settings-nav-item-Appearance"]') ||
      Array.from(modal.querySelectorAll('.bg-sidebar button')).find((b) => (b.textContent || '').trim() === 'Appearance');
    const anchorRow = appBtn ? (appBtn.closest('.group\\/nav-item') || appBtn.parentElement) : null;
    if (!anchorRow?.parentNode) return;
    const item = document.createElement('div');
    item.id = 'agy-settings-custom-theme-item';
    item.className = 'relative group/nav-item mx-2';
    item.innerHTML = `<button type="button" id="agy-settings-custom-theme-btn" data-testid="settings-nav-item-CustomTheme" class="flex items-center gap-1.5 w-full px-2 py-1 rounded-lg cursor-pointer border-none text-left transition-all outline-none hover:bg-sidebar-muted"><span class="transition-colors select-none truncate flex-1 text-secondary-foreground group-hover/nav-item:text-foreground">Custom Theme</span></button>`;
    anchorRow.parentNode.insertBefore(item, anchorRow.nextSibling);

    if (!modal.querySelector('#agy-settings-usage-item')) {
      const usageItem = document.createElement('div');
      usageItem.id = 'agy-settings-usage-item';
      usageItem.className = 'relative group/nav-item mx-2';
      usageItem.innerHTML = `<button type="button" id="agy-settings-usage-btn" data-testid="settings-nav-item-Usage" class="flex items-center gap-1.5 w-full px-2 py-1 rounded-lg cursor-pointer border-none text-left transition-all outline-none hover:bg-sidebar-muted"><span class="transition-colors select-none truncate flex-1 text-secondary-foreground group-hover/nav-item:text-foreground">Usage</span></button>`;
      anchorRow.parentNode.insertBefore(usageItem, item.nextSibling);
    }
  }

  function hookSidebarScroll() {
    if (!window.__AGY_SCROLL_AC__) return;
    document.querySelectorAll('.agy-shell .bg-sidebar .overflow-y-auto').forEach((sc) => {
      if (sc.dataset.agyScrollBound) return;
      sc.dataset.agyScrollBound = '1';
      const sync = () => sc.classList.toggle('agy-scrolled', sc.scrollTop > 2);
      sync();
      sc.addEventListener('scroll', sync, { passive: true, signal: window.__AGY_SCROLL_AC__.signal });
    });
  }

  function isUnifiedGlassActive() {
    const st = getState();
    const th = THEMES[st.themeName] || THEMES[DEFAULT_THEME_KEY] || {};
    return Boolean(st.wpEnabled && (st.customWp || th.wallpaper) && th.unifiedGlass);
  }

  function syncShellMetrics() {
    const shell = document.querySelector('.agy-shell');
    if (!shell) return;
    const unified = isUnifiedGlassActive();
    const hasHole = document.body.getAttribute('data-has-browser-hole') === 'true';
    const holeEl = hasHole ? shell.querySelector('[data-browser-hole]:not([data-browser-hole="false"])') : null;
    const sideBody = shell.querySelector('[data-side-panel-body="true"]');

    if (!unified && !holeEl && (!sideBody || sideBody.children.length === 0)) {
      window.__AGY_HOLE_EL__ = null;
      delete shell.dataset.agyHoleActive;
      shell.style.removeProperty('--agy-hole-clip');
      delete shell.dataset.agySideGlass;
      return;
    }

    const shellRect = shell.getBoundingClientRect();
    let sw = 0, hdrBottom = 35;
    if (unified) {
      const split = shell.querySelector('[data-testid="sidebar-split"]');
      const titleBar = shell.querySelector('[class*="@container/titlebar"]');
      sw = split?.firstElementChild ? Math.round(split.firstElementChild.getBoundingClientRect().width) : 0;
      hdrBottom = titleBar ? Math.round(titleBar.getBoundingClientRect().bottom - shellRect.top) : 35;
      shell.style.setProperty('--agy-sidebar-w', sw + 'px');
      shell.style.setProperty('--agy-hdr-h', hdrBottom + 'px');
    }

    if (holeEl) {
      if (window.__AGY_SHELL_RO__ && window.__AGY_HOLE_EL__ !== holeEl) {
        try { window.__AGY_SHELL_RO__.observe(holeEl); } catch {}
        window.__AGY_HOLE_EL__ = holeEl;
      }
      const r0 = holeEl.getBoundingClientRect();
      if (r0.width > 1 && r0.height > 1) {
        const l = Math.max(0, Math.round(r0.left - shellRect.left)), t = Math.max(0, Math.round(r0.top - shellRect.top));
        const r = Math.max(l, Math.round(r0.right - shellRect.left)), b = Math.max(t, Math.round(r0.bottom - shellRect.top));
        shell.style.setProperty('--agy-hole-clip', `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${l}px ${t}px, ${r}px ${t}px, ${r}px ${b}px, ${l}px ${b}px, ${l}px ${t}px)`);
        shell.dataset.agyHoleActive = '1';
        delete shell.dataset.agySideGlass;
        return;
      }
    }
    window.__AGY_HOLE_EL__ = null;
    delete shell.dataset.agyHoleActive;
    shell.style.removeProperty('--agy-hole-clip');

    if (unified && sideBody) {
      if (window.__AGY_SHELL_RO__ && window.__AGY_SIDE_EL__ !== sideBody) {
        try { window.__AGY_SHELL_RO__.observe(sideBody); } catch {}
        window.__AGY_SIDE_EL__ = sideBody;
      }
      const sr = sideBody.getBoundingClientRect();
      if (sideBody.children.length > 0 && sr.width > 24 && sr.height > 24 && sr.left < shellRect.right - 8 && sr.right > shellRect.left + 8) {
        const sl = Math.max(sw, Math.round(sr.left - shellRect.left)), st = Math.max(hdrBottom, Math.round(sr.top - shellRect.top));
        const sR = Math.min(Math.round(shellRect.width), Math.max(sl, Math.round(sr.right - shellRect.left)));
        const sB = Math.min(Math.round(shellRect.height), Math.max(st, Math.round(sr.bottom - shellRect.top)));
        if (sR - sl > 20 && sB - st > 20) {
          shell.style.setProperty('--agy-side-l', sl + 'px');
          shell.style.setProperty('--agy-side-t', st + 'px');
          shell.style.setProperty('--agy-side-r', sR + 'px');
          shell.style.setProperty('--agy-side-b', sB + 'px');
          shell.dataset.agySideGlass = '1';
          return;
        }
      }
    }
    delete shell.dataset.agySideGlass;
  }

  function scheduleShellMetrics() {
    if (window.__AGY_RO_RAF__) return;
    window.__AGY_RO_RAF__ = requestAnimationFrame(() => { window.__AGY_RO_RAF__ = 0; syncShellMetrics(); });
  }

  function hookShellMetrics() {
    const shell = document.querySelector('.agy-shell');
    if (!shell) return;
    if (!shell.dataset.agyTboMounted) { shell.dataset.agyTboMounted = '1'; scheduleTitleBarSync(); }
    if (!window.__AGY_SHELL_RO__ && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(scheduleShellMetrics);
      ro.observe(shell);
      if (isUnifiedGlassActive()) {
        const sp = shell.querySelector('[data-testid="sidebar-split"]')?.firstElementChild;
        if (sp) ro.observe(sp);
      }
      window.__AGY_SHELL_RO__ = ro;
    }
    syncShellMetrics();
  }

  let pendingMetricsSync = false, pendingDomCheck = false;
  const FEAT_PAGE_SEL = '[data-testid="customizations-search"], [data-testid="sidecar-list"], [data-testid="sidecar-new-button"], [data-testid="automation-model-value"], [data-testid="automation-next-run"], [data-testid="sidecars-search-input"]';
  const METRICS_NODE_SEL = '[data-browser-hole], [data-side-panel-body], [data-testid="sidebar-split"]';

  function syncPageFlags() {
    const pathname = window.location?.pathname || '';
    const isChatRoute = pathname.startsWith('/c/');
    const mainBody = document.querySelector('.agy-shell [data-main-content-body="true"]');
    if (mainBody) {
      if (isChatRoute) {
        if (mainBody.dataset.agyFeatPage) delete mainBody.dataset.agyFeatPage;
      } else {
        const isFeat = Boolean(mainBody.querySelector(FEAT_PAGE_SEL));
        if (isFeat) {
          if (mainBody.dataset.agyFeatPage !== '1') mainBody.dataset.agyFeatPage = '1';
        } else if (mainBody.dataset.agyFeatPage) {
          delete mainBody.dataset.agyFeatPage;
        }
      }
    }
    const bodyHasHole = document.body.getAttribute('data-has-browser-hole') === 'true';
    const sideBody = document.querySelector('.agy-shell [data-side-panel-body="true"]');
    if (sideBody) {
      const hasHole = bodyHasHole && Boolean(sideBody.querySelector('[data-browser-hole]:not([data-browser-hole="false"])'));
      if (hasHole) {
        if (sideBody.dataset.agyHasHole !== '1') sideBody.dataset.agyHasHole = '1';
      } else if (sideBody.dataset.agyHasHole) {
        delete sideBody.dataset.agyHasHole;
      }
    }
    const inputBox = document.querySelector('.agy-shell [data-testid="agent-input-box"]');
    if (inputBox) {
      for (let i = 0; i < inputBox.children.length; i += 1) {
        const ch = inputBox.children[i];
        if (ch.tagName !== 'DIV' || ch.classList.contains('surface-composer') || ch.classList.contains('hidden-if-empty')) continue;
        const hasBtn = Boolean(ch.querySelector('button'));
        if (hasBtn) {
          if (ch.dataset.agyHasBtn !== '1') ch.dataset.agyHasBtn = '1';
        } else if (ch.dataset.agyHasBtn) {
          delete ch.dataset.agyHasBtn;
        }
      }
    }
    if (document.getElementsByTagName('table').length > 0) {
      document.querySelectorAll('.agy-shell [data-testid="agent-response"] table:not([data-agy-tbl-checked])').forEach((tbl) => {
        tbl.dataset.agyTblChecked = '1';
        const parent = tbl.parentElement;
        if (parent && !parent.classList.contains('md-table-scroll') && !parent.classList.contains('md-table-frame')) {
          parent.dataset.agyTblWrap = '1';
        }
      });
    }
  }

  function classifyMutations(mutations) {
    if (!Array.isArray(mutations)) return { hasEl: true, hasMetrics: true };
    const needMetricsCheck = isUnifiedGlassActive() || document.body.getAttribute('data-has-browser-hole') === 'true';
    if (mutations.length > 24) return { hasEl: true, hasMetrics: needMetricsCheck };
    let hasEl = false, hasMetrics = false, checked = 0;
    for (let i = 0; i < mutations.length; i += 1) {
      const m = mutations[i];
      if (m.type === 'attributes') { hasMetrics = true; break; }
      if (needMetricsCheck) {
        const t = m.target;
        if (t && t.nodeType === 1 && t.matches?.('.agy-shell, [data-side-panel-body], [data-testid="sidebar-split"]')) {
          hasMetrics = true;
        }
      }
      const lists = [m.addedNodes, m.removedNodes];
      for (let li = 0; li < 2; li += 1) {
        const list = lists[li];
        for (let j = 0; j < list.length; j += 1) {
          const n = list[j];
          if (n.nodeType !== 1) continue;
          hasEl = true;
          checked += 1;
          if (needMetricsCheck && !hasMetrics && n.matches?.(METRICS_NODE_SEL)) hasMetrics = true;
          if (checked > 32) return { hasEl: true, hasMetrics };
        }
      }
      if (hasMetrics) break;
    }
    return { hasEl, hasMetrics };
  }

  const QUOTA_RING_R = 10.5;
  const QUOTA_RING_C = 2 * Math.PI * QUOTA_RING_R;
  const QUOTA_RPC_URL = '/exa.language_server_pb.LanguageServerService/RetrieveUserQuotaSummary';
  const CTX_RPC_URL = '/exa.language_server_pb.LanguageServerService/GetCascadeTrajectoryGeneratorMetadata';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const quotaRt = (window.__AGY_QUOTA_RT__ ||= {
    data: null,
    ctx: null,
    hit: null,
    speed: null,
    cost: null,
    ctxBreakdown: null,
    ctxMaxTokens: 0,
    ctxCascadeId: null,
    ctxOffset: 0,
    loading: false,
    disabled: false,
    lastFetchAt: 0,
    turnTimer: 0,
    inFlight: null,
    abortCtrl: null,
    wasRunning: false,
    hoverTarget: null,
  });

  function readCsrfToken() {
    const appTok = window.__APP_CONFIG__?.csrfToken;
    if (appTok) return appTok;
    try {
      const lsTok = localStorage.getItem('agy_session_csrf_token');
      if (lsTok) return lsTok;
    } catch {}
    return '';
  }

  async function refreshCsrfToken(signal) {
    try {
      const res = await fetch(window.location.href, { cache: 'no-store', signal });
      if (!res.ok) return '';
      const html = await res.text();
      const re = /"?csrfToken"?\s*:\s*"([^"]*)"/;
      const m = html.match(re);
      const tok = m ? m[1] : '';
      if (tok) {
        try {
          if (localStorage.getItem('agy_session_csrf_token') !== null) {
            localStorage.setItem('agy_session_csrf_token', tok);
          }
        } catch {}
      }
      return tok;
    } catch {
      return '';
    }
  }

  function parseQuotaBucket(bucket) {
    if (!bucket || bucket.disabled) return null;
    let frac = null;
    if (typeof bucket.remainingFraction === 'number') {
      frac = bucket.remainingFraction;
    } else if (bucket.remaining?.case === 'remainingFraction' && typeof bucket.remaining.value === 'number') {
      frac = bucket.remaining.value;
    } else if (bucket.resetTime) {
      frac = 0;
    }
    if (frac === null || !Number.isFinite(frac)) return null;
    const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
    return { pct, resetTime: bucket.resetTime || '' };
  }

  function extractGeminiQuota(payload) {
    const resp = payload?.response || payload;
    const groups = Array.isArray(resp?.groups) ? resp.groups : [];
    const geminiRe = /gemini/i;
    const geminiGroup = groups.find((g) => geminiRe.test(g?.displayName || ''));
    let buckets = Array.isArray(geminiGroup?.buckets) ? geminiGroup.buckets : [];
    if (!buckets.length) {
      const allBuckets = groups.flatMap((g) => (Array.isArray(g?.buckets) ? g.buckets : []));
      if (Array.isArray(resp?.buckets)) allBuckets.push(...resp.buckets);
      buckets = allBuckets.filter((b) => geminiRe.test(b?.bucketId || '') || geminiRe.test(b?.displayName || ''));
    }
    const fiveHRe = /5[\s-]*h|five[\s-]*hour/i;
    const weekRe = /week/i;
    const b5h = buckets.find((b) => b?.bucketId === 'gemini-5h' || String(b?.window || '').toLowerCase() === '5h' || fiveHRe.test(b?.displayName || ''));
    const b1w = buckets.find((b) => b?.bucketId === 'gemini-weekly' || String(b?.window || '').toLowerCase() === 'weekly' || weekRe.test(b?.displayName || ''));
    return {
      fiveH: parseQuotaBucket(b5h),
      oneW: parseQuotaBucket(b1w),
    };
  }

  function formatResetLabel(resetIso) {
    if (!resetIso) return '';
    const target = new Date(resetIso);
    const ts = target.getTime();
    if (!Number.isFinite(ts)) return '';
    const diffMs = ts - Date.now();
    let countdown = 'Resets soon';
    if (diffMs > 0) {
      const totalMin = Math.floor(diffMs / 60000);
      const d = Math.floor(totalMin / 1440);
      const h = Math.floor((totalMin % 1440) / 60);
      const m = totalMin % 60;
      if (d > 0) countdown = h > 0 ? `Resets in ${d}d ${h}h` : `Resets in ${d}d`;
      else if (h > 0) countdown = m > 0 ? `Resets in ${h}h ${m}m` : `Resets in ${h}h`;
      else countdown = `Resets in ${Math.max(1, m)}m`;
    }
    const timeStr = diffMs > 86400000
      ? target.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : target.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${countdown} (${timeStr})`;
  }

  const mkEl = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  };
  const mkSvg = (tag, attrs) => {
    const e = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };

  function createQuotaItemDom(key, shortLbl) {
    const item = mkEl('span', 'agy-gq-item');
    item.dataset.bucket = key;
    item.dataset.empty = '1';
    const ringWrap = mkEl('span', 'agy-gq-ring-wrap');
    const svg = mkSvg('svg', { class: 'agy-gq-ring', viewBox: '0 0 26 26', 'aria-hidden': 'true', 'shape-rendering': 'geometricPrecision' });
    svg.append(
      mkSvg('circle', { class: 'agy-gq-track', cx: '13', cy: '13', r: String(QUOTA_RING_R) }),
      mkSvg('circle', {
        class: 'agy-gq-arc', cx: '13', cy: '13', r: String(QUOTA_RING_R),
        transform: 'rotate(-90 13 13)', 'stroke-dasharray': QUOTA_RING_C.toFixed(2), 'stroke-dashoffset': QUOTA_RING_C.toFixed(2),
      }),
    );
    ringWrap.append(svg, mkEl('span', 'agy-gq-pct', '--'));
    item.append(ringWrap, mkEl('span', 'agy-gq-lbl', shortLbl));
    return item;
  }

  function createQuotaWidget() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'agy-gemini-quota';
    btn.setAttribute('aria-label', 'Gemini Quota (5h, 1w), Context and Cache Hit - click to refresh');
    btn.append(
      createQuotaItemDom('fiveH', '5h'),
      createQuotaItemDom('oneW', '1w'),
      createQuotaItemDom('ctx', 'ctx'),
      createQuotaItemDom('hit', 'hit'),
    );
    btn.addEventListener('mousedown', (e) => { e.preventDefault(); });
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      refreshGeminiQuota(true);
    });
    btn.addEventListener('mouseenter', () => showQuotaTooltip(btn));
    btn.addEventListener('focus', () => showQuotaTooltip(btn));
    btn.addEventListener('mouseleave', () => hideQuotaTooltip());
    btn.addEventListener('blur', () => hideQuotaTooltip());
    return btn;
  }

  function renderBucketDom(item, bucket) {
    const arc = item.querySelector('.agy-gq-arc');
    const pctEl = item.querySelector('.agy-gq-pct');
    if (!bucket || bucket.pct === null) {
      item.dataset.empty = '1';
      delete item.dataset.low;
      delete item.dataset.info;
      delete item.dataset.three;
      if (arc) arc.setAttribute('stroke-dashoffset', QUOTA_RING_C.toFixed(2));
      if (pctEl) pctEl.textContent = '--';
      return;
    }
    const isLow = typeof bucket.isLow === 'boolean' ? bucket.isLow : bucket.pct < 20;
    if (isLow) item.dataset.low = '1';
    else delete item.dataset.low;
    if (bucket.info) item.dataset.info = '1';
    else delete item.dataset.info;
    const text = bucket.displayText !== undefined ? String(bucket.displayText) : String(bucket.pct);
    if (text.length >= 3) item.dataset.three = '1';
    else delete item.dataset.three;
    const ringPct = bucket.ringPct !== undefined ? bucket.ringPct : bucket.pct;
    if (ringPct <= 0) item.dataset.empty = '1';
    else delete item.dataset.empty;
    const offset = QUOTA_RING_C * (1 - Math.max(0, Math.min(100, ringPct)) / 100);
    if (arc) arc.setAttribute('stroke-dashoffset', offset.toFixed(2));
    if (pctEl) pctEl.textContent = text;
  }

  function syncQuotaWidgets() {
    const data = quotaRt.data;
    document.querySelectorAll('.agy-gemini-quota').forEach((btn) => {
      btn.classList.toggle('is-loading', quotaRt.loading);
      const item5h = btn.querySelector('[data-bucket="fiveH"]');
      const item1w = btn.querySelector('[data-bucket="oneW"]');
      const itemCtx = btn.querySelector('[data-bucket="ctx"]');
      const itemHit = btn.querySelector('[data-bucket="hit"]');
      if (item5h) renderBucketDom(item5h, data?.fiveH || null);
      if (item1w) renderBucketDom(item1w, data?.oneW || null);
      if (itemCtx) renderBucketDom(itemCtx, quotaRt.ctx || null);
      if (itemHit) renderBucketDom(itemHit, quotaRt.hit || null);
    });
    if (quotaRt.hoverTarget?.isConnected) updateQuotaTooltipContent();
  }

  function buildTooltipRow(label, bucket) {
    const uPal = getUsagePalette();
    const row = mkEl('div', 'agy-qt-row');
    const top = mkEl('div', 'agy-qt-top');
    const name = mkEl('span', 'agy-qt-name');
    const dot = mkEl('span', 'agy-qt-dot');
    const hasPct = bucket && bucket.pct !== null;
    const isLow = hasPct && (typeof bucket.isLow === 'boolean' ? bucket.isLow : bucket.pct < 20);
    dot.style.background = !hasPct ? '#94a3b8' : (isLow ? uPal.quotaLow : uPal.quotaDot);
    name.append(dot, mkEl('span', '', label));

    const pctEl = mkEl('span', 'agy-qt-pct', hasPct ? (bucket.pctText || `${bucket.pct}% left`) : 'Unavailable');
    if (isLow) pctEl.style.color = uPal.quotaLow;
    top.append(name, pctEl);
    row.appendChild(top);

    const subText = hasPct ? (bucket.subtext !== undefined ? bucket.subtext : formatResetLabel(bucket.resetTime)) : '';
    if (subText) row.appendChild(mkEl('div', 'agy-qt-sub', subText));
    return row;
  }

  function updateQuotaTooltipContent() {
    const tip = document.getElementById('agy-quota-tooltip');
    if (!tip) return;
    tip.textContent = '';

    const head = mkEl('div', 'agy-qt-head');
    head.append(mkEl('span', '', 'Gemini Quota & Telemetry'), mkEl('span', 'agy-qt-status', quotaRt.loading ? 'Refreshing...' : ''));
    tip.appendChild(head);

    const colL = mkEl('div');
    colL.append(
      buildTooltipRow('5-hour limit', quotaRt.data?.fiveH || null),
      buildTooltipRow('Weekly limit', quotaRt.data?.oneW || null),
      buildTooltipRow('Context window', quotaRt.ctx || null),
      buildTooltipRow('Cache hit', quotaRt.hit || null),
    );

    const bd = quotaRt.ctxBreakdown;
    if (Array.isArray(bd) && bd.length) {
      const cols = mkEl('div', 'agy-qt-cols');
      const colR = mkEl('div', 'agy-qt-col-r');
      colR.appendChild(mkEl('div', 'agy-qt-subhead', 'Context Breakdown'));
      const maxTok = quotaRt.ctxMaxTokens || 512000;
      bd.forEach((g) => {
        const r = mkEl('div', 'agy-qt-bd-row');
        const vWrap = mkEl('span');
        vWrap.append(mkEl('span', 'agy-qt-bd-val', formatCompactTokens(g.numTokens)), mkEl('span', 'agy-qt-bd-pct', `(${Math.round((g.numTokens / maxTok) * 100)}%)`));
        r.append(mkEl('span', '', g.name), vWrap);
        colR.appendChild(r);
      });
      cols.append(colL, colR);
      tip.appendChild(cols);
    } else {
      tip.appendChild(colL);
    }

    if (quotaRt.cost && quotaRt.cost.totalIn + quotaRt.cost.totalCache + (quotaRt.cost.totalCacheWrite || 0) + quotaRt.cost.totalOut > 0) {
      const c = quotaRt.cost;
      const cw = c.totalCacheWrite || 0;
      const totalTok = c.totalIn + c.totalOut + cw + c.totalCache;
      const costBox = mkEl('div', 'agy-qt-cost');

      const tokTop = mkEl('div', 'agy-qt-top');
      tokTop.append(
        mkEl('span', 'agy-qt-name', 'Tokens'),
        mkEl('span', 'agy-qt-pct', formatCompactTokens(totalTok)),
      );

      const uPal = getUsagePalette();
      const segs = [
        { label: 'Input', val: c.totalIn, color: uPal.tokInput },
        { label: 'Output', val: c.totalOut, color: uPal.tokOutput },
        ...(cw > 0 ? [{ label: 'Cache write', val: cw, color: uPal.tokCacheWrite }] : []),
        { label: 'Cache read', val: c.totalCache, color: uPal.tokCacheRead },
      ];

      const bar = mkEl('div', 'agy-qt-tok-bar');
      const legend = mkEl('div', 'agy-qt-tok-legend');
      segs.forEach((s) => {
        if (s.val > 0 && totalTok > 0) {
          const segEl = mkEl('span', 'agy-qt-tok-seg');
          segEl.style.background = s.color;
          segEl.style.flex = `${s.val} 0 auto`;
          bar.appendChild(segEl);
        }
        const item = mkEl('span', 'agy-qt-tok-item');
        const sq = mkEl('span', 'agy-qt-tok-sq');
        sq.style.background = s.color;
        item.append(sq, mkEl('span', 'agy-qt-tok-lbl', s.label), mkEl('span', 'agy-qt-tok-val', formatCompactTokens(s.val)));
        legend.appendChild(item);
      });

      const costLine = mkEl('div', 'agy-qt-cost-line');
      costLine.append(
        mkEl('span', '', c.lastModel ? `Est. Cost (${c.lastModel})` : 'Est. Cost'),
        mkEl('span', '', `Last: ${formatUsd(c.lastUsd)} \u00b7 Session: ${formatUsd(c.sessionUsd)}`),
      );

      costBox.append(tokTop, bar, legend, costLine);
      tip.appendChild(costBox);
    }

    const foot = mkEl('div', 'agy-qt-foot');
    let footTxt = 'Click to refresh';
    if (quotaRt.lastFetchAt > 0) {
      const s = Math.max(0, Math.round((Date.now() - quotaRt.lastFetchAt) / 1000));
      footTxt = `Updated ${s < 5 ? 'just now' : (s < 60 ? `${s}s ago` : `${Math.floor(s / 60)}m ago`)} \u00b7 Click to refresh`;
    }
    foot.appendChild(mkEl('span', '', footTxt));
    if (quotaRt.speed) {
      const sp = quotaRt.speed;
      foot.appendChild(mkEl('span', 'agy-qt-speed', `${sp.tokPerSec} tok/s \u00b7 Out ${formatCompactTokens(sp.outTok)}${sp.ttftStr ? ` \u00b7 ${sp.ttftStr}` : ''}`));
    }
    tip.appendChild(foot);
  }

  function showQuotaTooltip(anchor) {
    if (quotaRt.disabled || !anchor?.isConnected) return;
    quotaRt.hoverTarget = anchor;
    let tip = document.getElementById('agy-quota-tooltip');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'agy-quota-tooltip';
      document.body.appendChild(tip);
    }
    updateQuotaTooltipContent();
    tip.style.left = '0px';
    tip.style.top = '0px';
    tip.classList.add('is-visible');

    const rect = anchor.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - tipRect.width - 8, rect.left + (rect.width - tipRect.width) / 2));
    const top = Math.max(8, rect.top - tipRect.height - 8);
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function hideQuotaTooltip() {
    quotaRt.hoverTarget = null;
    document.getElementById('agy-quota-tooltip')?.classList.remove('is-visible');
  }

  function getCurrentCascadeId() {
    const m = (window.location?.pathname || '').match(/\/c\/([^/?]+)/);
    return m ? m[1] : null;
  }

  function formatCompactTokens(n) {
    if (!Number.isFinite(n) || n <= 0) return '0';
    if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '')}K`;
    return String(Math.round(n));
  }

  function extractContextFromMetadata(list) {
    if (!Array.isArray(list) || !list.length) return null;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const cm = list[i]?.chatModel;
      const max = Number(cm?.chatStartMetadata?.contextWindowMetadata?.maxContextTokens || 0);
      if (max <= 0) continue;
      const estUsed = Number(cm?.chatStartMetadata?.contextWindowMetadata?.estimatedTokensUsed || 0);
      const inputTok = Number(cm?.usage?.inputTokens || 0);
      const cacheTok = Number(cm?.usage?.cacheReadTokens || 0);
      const outTok = Number(cm?.usage?.outputTokens || 0);
      const usageUsed = inputTok + cacheTok + outTok;
      const used = usageUsed > 0 ? Math.max(usageUsed, estUsed) : estUsed;
      const pct = Math.max(0, Math.min(100, Math.round((used / max) * 100)));

      const totalIn = inputTok + cacheTok;
      let hit = null;
      if (totalIn > 0) {
        const hitPct = Math.max(0, Math.min(100, Math.round((cacheTok / totalIn) * 100)));
        hit = {
          pct: hitPct,
          isLow: hitPct < 20,
          pctText: `${hitPct}% cached`,
          subtext: `${formatCompactTokens(cacheTok)} / ${formatCompactTokens(totalIn)} input`,
        };
      }

      const streamSec = parseFloat(cm?.streamingDuration || '0');
      const ttftSec = parseFloat(cm?.timeToFirstToken || '0');
      let speed = null;
      if (outTok > 0 && Number.isFinite(streamSec) && streamSec > 0) {
        const thinkTok = Number(cm?.usage?.thinkingOutputTokens || 0);
        const respTok = Number(cm?.usage?.responseOutputTokens || 0);
        const tokPerSec = Math.round(outTok / streamSec);
        speed = {
          tokPerSec,
          ringPct: Math.max(8, Math.min(100, Math.round((tokPerSec / 160) * 100))),
          outTok,
          thinkTok,
          respTok,
          ttftStr: Number.isFinite(ttftSec) && ttftSec > 0 ? `TTFT ${ttftSec.toFixed(1)}s` : '',
        };
      }

      const rawGroups = cm?.chatStartMetadata?.contextWindowMetadata?.tokenBreakdown?.groups;
      const breakdown = Array.isArray(rawGroups)
        ? rawGroups
          .map((g) => ({ name: g?.name || 'Other', numTokens: Number(g?.numTokens || 0) }))
          .filter((g) => g.numTokens > 0)
          .sort((a, b) => b.numTokens - a.numTokens)
        : null;

      return {
        ctx: {
          pct,
          isLow: pct > 80,
          pctText: `${pct}% used`,
          subtext: `${formatCompactTokens(used)} / ${formatCompactTokens(max)} tokens`,
        },
        hit,
        speed,
        breakdown,
        maxTokens: max,
      };
    }
    return null;
  }

  async function postLsRpc(url, bodyObj, token, signal) {
    const send = (tok) => fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        ...(tok ? { 'x-codeium-csrf-token': tok } : {}),
      },
      body: JSON.stringify(bodyObj),
      signal,
    });
    let resp = await send(token);
    if (resp.status === 401) {
      const fresh = await refreshCsrfToken(signal);
      if (fresh) resp = await send(fresh);
    }
    return resp;
  }

  const GEMINI_PRICES = {
    carbon: ['Carbon', 4.0, 0.2, 20.0],
    neon: ['Neon', 3.0, 0.3, 15.0],
    hydrogen: ['Hydrogen', 1.5, 0.15, 7.5],
    argon: ['Argon', 0.25, 0.025, 1.5],
  };

  function formatUsd(v) {
    if (!Number.isFinite(v) || v <= 0) return '$0';
    if (v < 0.01) return `$${v.toFixed(4)}`;
    if (v < 1) return `$${v.toFixed(3)}`;
    return `$${v.toFixed(2)}`;
  }

  function calcTurnUsageCost(cm) {
    const u = cm?.usage;
    if (!u) return null;
    const inTok = Number(u.inputTokens || 0);
    const cacheTok = Number(u.cacheReadTokens || 0);
    const cacheWriteTok = Number(u.cacheCreationInputTokens || u.cacheWriteTokens || 0);
    const outTok = Number(u.outputTokens || 0);
    if (inTok + cacheTok + cacheWriteTok + outTok <= 0) return null;
    const rawName = String(cm?.modelDisplayName || cm?.responseModel || '').toLowerCase();
    const match = Object.entries(GEMINI_PRICES).find(([k]) => rawName.includes(k));
    const [label, pIn, pCache, pOut] = match ? match[1] : ['', 0, 0, 0];
    const usd = (inTok * pIn + cacheTok * pCache + outTok * pOut) / 1000000;
    return { label, usd, inTok, cacheTok, cacheWriteTok, outTok };
  }

  const USAGE_LEDGER_KEY = 'agy_usage_ledger_v1';
  const USAGE_META_KEY = 'agy_usage_meta_v1';
  const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

  function loadUsageLedger() {
    try {
      const raw = localStorage.getItem(USAGE_LEDGER_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch { return {}; }
  }

  function loadUsageMeta() {
    try {
      const raw = localStorage.getItem(USAGE_META_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch { return {}; }
  }

  function getCurrentChatMeta() {
    const rawTitle = String(document.title || '').trim();
    const parts = rawTitle.split(' - ').map((s) => s.trim()).filter(Boolean);
    if (parts.length && /^antigravity$/i.test(parts[parts.length - 1])) parts.pop();
    const title = parts[0] || 'Untitled Chat';
    let project = parts.length >= 2 ? parts[parts.length - 1] : '';
    if (!project) {
      const qProj = new URLSearchParams(window.location?.search || '').get('project');
      if (qProj) project = qProj.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }
    if (!project) project = 'No Project';
    const url = `${window.location?.pathname || ''}${window.location?.search || ''}`;
    return { title, project, url };
  }

  function saveChatMeta(cascadeId) {
    if (!cascadeId) return;
    try {
      const meta = loadUsageMeta();
      const cur = getCurrentChatMeta();
      const prev = meta[cascadeId];
      if (!prev || prev.title !== cur.title || prev.project !== cur.project || prev.url !== cur.url) {
        meta[cascadeId] = cur;
        localStorage.setItem(USAGE_META_KEY, JSON.stringify(meta));
      }
    } catch {}
  }

  function saveUsageLedger(ledger) {
    try {
      const cutoff = Date.now() - SEVEN_DAYS_MS;
      const clean = {};
      const activeCids = new Set();
      for (const [k, v] of Object.entries(ledger)) {
        if (Array.isArray(v) && Number(v[0]) >= cutoff) {
          clean[k] = v;
          activeCids.add(k.split(':')[0]);
        }
      }
      localStorage.setItem(USAGE_LEDGER_KEY, JSON.stringify(clean));
      const meta = loadUsageMeta();
      let metaChanged = false;
      for (const cid of Object.keys(meta)) {
        if (!activeCids.has(cid)) { delete meta[cid]; metaChanged = true; }
      }
      if (metaChanged) localStorage.setItem(USAGE_META_KEY, JSON.stringify(meta));
    } catch {}
  }

  function aggregateUsage(windowMs) {
    const ledger = loadUsageLedger();
    const meta = loadUsageMeta();
    const cutoff = Date.now() - windowMs;
    const chats = new Set();
    const byModel = {};
    const byChat = {};
    const byProject = {};
    let turns = 0, inTok = 0, outTok = 0, cwTok = 0, cacheTok = 0, usd = 0;
    for (const [key, entry] of Object.entries(ledger)) {
      if (!Array.isArray(entry) || Number(entry[0]) < cutoff) continue;
      const cid = key.split(':')[0] || 'unknown';
      chats.add(cid);
      const iT = Number(entry[1] || 0);
      const oT = Number(entry[2] || 0);
      const wT = Number(entry[3] || 0);
      const cT = Number(entry[4] || 0);
      const uVal = Number(entry[5] || 0);
      const mdl = String(entry[6] || 'Gemini');
      const turnTok = iT + oT + wT + cT;
      turns += 1;
      inTok += iT;
      outTok += oT;
      cwTok += wT;
      cacheTok += cT;
      usd += uVal;
      if (!byModel[mdl]) byModel[mdl] = { turns: 0, tokens: 0, usd: 0 };
      byModel[mdl].turns += 1;
      byModel[mdl].tokens += turnTok;
      byModel[mdl].usd += uVal;

      const cm = meta[cid] || { title: `Chat ${cid.slice(0, 8)}`, project: 'No Project', url: `/c/${cid}` };
      if (!byChat[cid]) byChat[cid] = { cid, title: cm.title, project: cm.project, url: cm.url, turns: 0, tokens: 0, usd: 0 };
      byChat[cid].turns += 1;
      byChat[cid].tokens += turnTok;
      byChat[cid].usd += uVal;

      const pKey = cm.project || 'No Project';
      if (!byProject[pKey]) byProject[pKey] = { project: pKey, chats: new Set(), turns: 0, tokens: 0, usd: 0 };
      byProject[pKey].chats.add(cid);
      byProject[pKey].turns += 1;
      byProject[pKey].tokens += turnTok;
      byProject[pKey].usd += uVal;
    }
    const totalTok = inTok + outTok + cwTok + cacheTok;
    const totalIn = inTok + cacheTok;
    const cacheHitPct = totalIn > 0 ? Math.round((cacheTok / totalIn) * 100) : 0;
    const topChats = Object.values(byChat).sort((a, b) => b.tokens - a.tokens);
    const topProjects = Object.values(byProject)
      .map((p) => ({ project: p.project, chatCount: p.chats.size, turns: p.turns, tokens: p.tokens, usd: p.usd }))
      .sort((a, b) => b.tokens - a.tokens);
    return { turns, chats: chats.size, inTok, outTok, cwTok, cacheTok, totalTok, usd, cacheHitPct, byModel, topChats, topProjects };
  }

  let activeUsageWindow = '5h';
  let activeRankMode = 'chats';
  let usageSyncInFlight = false;
  let usageAutoSyncedOnce = false;

  function parseSidebarTimeMs(text) {
    const s = String(text || '').trim().toLowerCase();
    if (!s) return null;
    if (s === 'now' || s === 'just now') return Date.now();
    const m = s.match(/^(\d+)\s*(s|sec|m|min|h|hr|d|w|mo|y)$/i);
    if (!m) return null;
    const n = Number(m[1]);
    const u = m[2].toLowerCase();
    const unitMs = u.startsWith('s') ? 1000
      : u.startsWith('m') && u !== 'mo' ? 60000
      : u.startsWith('h') ? 3600000
      : u === 'd' ? 86400000
      : u === 'w' ? 7 * 86400000
      : u === 'mo' ? 30 * 86400000
      : 365 * 86400000;
    return Date.now() - n * unitMs;
  }

  function collectSidebarChats() {
    const map = new Map();
    document.querySelectorAll('.agy-shell .bg-sidebar a[href*="/c/"]').forEach((a) => {
      const href = a.getAttribute('href') || '';
      const m = href.match(/\/c\/([^/?#]+)/);
      if (!m) return;
      const cid = m[1];
      if (map.has(cid)) return;
      const qIdx = href.indexOf('?');
      const qProj = qIdx !== -1 ? new URLSearchParams(href.slice(qIdx + 1)).get('project') : '';
      const project = qProj
        ? qProj.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
        : 'No Project';
      let approxTs = null;
      let title = '';
      const row = a.closest('.agy-sidebar-row') || a;
      row.querySelectorAll('span, div').forEach((el) => {
        if (el.children.length > 0) return;
        const t = (el.textContent || '').trim();
        if (!t) return;
        const parsed = parseSidebarTimeMs(t);
        if (parsed !== null) {
          approxTs = parsed;
        } else if (!title && t.length > 1) {
          title = t;
        }
      });
      if (!title) title = (a.textContent || '').trim().split('\n')[0] || `Chat ${cid.slice(0, 8)}`;
      map.set(cid, { cid, title, project, url: href, approxTs });
    });
    return Array.from(map.values());
  }

  async function syncAllSidebarChats(onProgress) {
    if (usageSyncInFlight) return;
    usageSyncInFlight = true;
    try {
      const chats = collectSidebarChats();
      const cutoff = Date.now() - SEVEN_DAYS_MS;
      const targets = chats.filter((c) => c.approxTs === null || c.approxTs >= cutoff);
      if (!targets.length) return;
      const ctrl = new AbortController();
      const token = readCsrfToken() || await refreshCsrfToken(ctrl.signal);
      const ledger = loadUsageLedger();
      const meta = loadUsageMeta();
      let dirty = false;
      let done = 0;

      const batchSize = 3;
      for (let i = 0; i < targets.length; i += batchSize) {
        const batch = targets.slice(i, i + batchSize);
        await Promise.all(batch.map(async (c) => {
          try {
            meta[c.cid] = { title: c.title, project: c.project, url: c.url };
            const resp = await postLsRpc(CTX_RPC_URL, { cascadeId: c.cid, generatorMetadataOffset: 0 }, token, ctrl.signal);
            if (!resp.ok) return;
            const json = await resp.json();
            const list = Array.isArray(json?.generatorMetadata) ? json.generatorMetadata : [];
            const fallbackTs = c.approxTs || Date.now();
            for (let idx = 0; idx < list.length; idx += 1) {
              const item = list[idx];
              const tc = calcTurnUsageCost(item?.chatModel);
              if (!tc) continue;
              const turnKey = `${c.cid}:${idx}`;
              if (!ledger[turnKey]) {
                const rawTs = item?.chatModel?.timestamp || item?.timestamp || item?.createdAt || item?.chatModel?.chatStartMetadata?.createdAt;
                const parsedTs = rawTs ? Date.parse(rawTs) : NaN;
                const ts = Number.isFinite(parsedTs) ? parsedTs : fallbackTs;
                ledger[turnKey] = [ts, tc.inTok, tc.outTok, tc.cacheWriteTok || 0, tc.cacheTok, +tc.usd.toFixed(6), tc.label || 'Gemini'];
                dirty = true;
              }
            }
          } catch {}
          finally {
            done += 1;
            onProgress?.(done, targets.length);
          }
        }));
      }
      try { localStorage.setItem(USAGE_META_KEY, JSON.stringify(meta)); } catch {}
      if (dirty) saveUsageLedger(ledger);
    } finally {
      usageSyncInFlight = false;
    }
  }
  function renderUsagePanel(container) {
    if (!container) return;
    container.textContent = '';

    const topBar = mkEl('div', 'flex items-center justify-between gap-3');
    const titleWrap = mkEl('div');
    const h2 = mkEl('h2', 'text-lg font-semibold', 'Usage');
    const sub = mkEl('div', 'text-xs opacity-75', 'Live quota limits & local token / estimated cost summary');
    titleWrap.append(h2, sub);

    const actions = mkEl('div', 'flex items-center gap-2');
    const segWrap = mkEl('div', 'agy-us-seg-wrap');
    const btn5h = mkEl('button', 'agy-us-seg-btn', '5 Hours');
    btn5h.type = 'button';
    if (activeUsageWindow === '5h') btn5h.dataset.active = '1';
    const btn1w = mkEl('button', 'agy-us-seg-btn', '7 Days (1w)');
    btn1w.type = 'button';
    if (activeUsageWindow === '1w') btn1w.dataset.active = '1';
    btn5h.addEventListener('click', () => { activeUsageWindow = '5h'; renderUsagePanel(container); });
    btn1w.addEventListener('click', () => { activeUsageWindow = '1w'; renderUsagePanel(container); });
    segWrap.append(btn5h, btn1w);

    const syncBtn = mkEl('button', 'agy-us-seg-btn', usageSyncInFlight ? 'Syncing...' : 'Sync All');
    syncBtn.type = 'button';
    syncBtn.style.border = '1px solid rgba(180,220,255,0.22)';
    syncBtn.addEventListener('click', async () => {
      if (usageSyncInFlight) return;
      syncBtn.textContent = 'Syncing...';
      await syncAllSidebarChats((d, tot) => { syncBtn.textContent = `${d}/${tot}`; });
      renderUsagePanel(container);
    });

    const refreshBtn = mkEl('button', 'agy-us-seg-btn', 'Refresh');
    refreshBtn.type = 'button';
    refreshBtn.style.border = '1px solid rgba(180,220,255,0.22)';
    refreshBtn.addEventListener('click', async () => {
      refreshBtn.textContent = '...';
      await Promise.all([
        refreshGeminiQuota(true),
        syncAllSidebarChats((d, tot) => { syncBtn.textContent = `${d}/${tot}`; }),
      ]);
      renderUsagePanel(container);
    });
    actions.append(segWrap, syncBtn, refreshBtn);
    topBar.append(titleWrap, actions);
    container.appendChild(topBar);

    if (!usageAutoSyncedOnce && !usageSyncInFlight) {
      usageAutoSyncedOnce = true;
      syncBtn.textContent = 'Syncing...';
      syncAllSidebarChats((d, tot) => { syncBtn.textContent = `${d}/${tot}`; }).then(() => {
        if (container.isConnected) renderUsagePanel(container);
      });
    }

    const uPal = getUsagePalette();

    // 1. Live Quota Limits Card (5h & Weekly)
    const quotaCard = mkEl('div', 'agy-us-card flex flex-col gap-3');
    quotaCard.appendChild(mkEl('div', 'text-xs font-semibold uppercase tracking-wider opacity-75', 'Live Quota Limits'));
    const buildQuotaBar = (label, bucket) => {
      const wrap = mkEl('div');
      const row = mkEl('div', 'flex items-center justify-between text-xs');
      const left = mkEl('span', 'font-medium', label);
      const hasPct = bucket && bucket.pct !== null;
      const usedPct = hasPct ? (100 - bucket.pct) : 0;
      const rightTxt = hasPct ? `${bucket.pct}% left (${formatResetLabel(bucket.resetTime) || 'active'})` : 'Unavailable';
      const right = mkEl('span', 'opacity-85', rightTxt);
      row.append(left, right);
      const track = mkEl('div', 'agy-us-qtrack');
      const fill = mkEl('div', 'agy-us-qfill');
      fill.style.width = `${hasPct ? bucket.pct : 0}%`;
      fill.style.background = !hasPct ? '#64748b' : (bucket.pct < 20 ? uPal.quotaLow : (usedPct > 65 ? uPal.quotaWarn : uPal.quotaBar));
      track.appendChild(fill);
      wrap.append(row, track);
      return wrap;
    };
    quotaCard.append(
      buildQuotaBar('5-hour limit', quotaRt.data?.fiveH || null),
      buildQuotaBar('Weekly limit', quotaRt.data?.oneW || null),
    );
    container.appendChild(quotaCard);

    // 2. Claude-style Activity & Tokens Card for selected window (5h or 1w)
    const winMs = activeUsageWindow === '5h' ? FIVE_HOURS_MS : SEVEN_DAYS_MS;
    const winTitle = activeUsageWindow === '5h' ? 'Activity & Tokens (Last 5 Hours)' : 'Activity & Tokens (Last 7 Days)';
    const stats = aggregateUsage(winMs);

    const tokCard = mkEl('div', 'agy-us-card flex flex-col gap-4');
    tokCard.appendChild(mkEl('div', 'text-xs font-semibold uppercase tracking-wider opacity-75', winTitle));

    const grid = mkEl('div', 'agy-us-grid');
    const mkStat = (val, lbl, color) => {
      const box = mkEl('div');
      const v = mkEl('div', 'agy-us-stat-val', val);
      if (color) v.style.color = color;
      box.append(v, mkEl('div', 'agy-us-stat-lbl', lbl));
      return box;
    };
    grid.append(
      mkStat(String(stats.turns), 'Turns'),
      mkStat(String(stats.chats), 'Chats'),
      mkStat(formatUsd(stats.usd), 'Est. Cost', uPal.costColor),
      mkStat(`${stats.cacheHitPct}%`, 'Cache hit', uPal.hitColor),
    );
    tokCard.appendChild(grid);

    const tokSec = mkEl('div');
    const tokHead = mkEl('div', 'flex items-center justify-between text-sm font-medium');
    tokHead.append(mkEl('span', '', 'Tokens'), mkEl('span', 'font-semibold', formatCompactTokens(stats.totalTok)));

    const segs = [
      { label: 'Input', val: stats.inTok, color: uPal.tokInput },
      { label: 'Output', val: stats.outTok, color: uPal.tokOutput },
      ...(stats.cwTok > 0 ? [{ label: 'Cache write', val: stats.cwTok, color: uPal.tokCacheWrite }] : []),
      { label: 'Cache read', val: stats.cacheTok, color: uPal.tokCacheRead },
    ];
    const bar = mkEl('div', 'agy-us-bar');
    const legend = mkEl('div', 'agy-us-legend');
    segs.forEach((s) => {
      if (s.val > 0 && stats.totalTok > 0) {
        const segEl = mkEl('span', 'agy-us-bar-seg');
        segEl.style.background = s.color;
        segEl.style.flex = `${s.val} 0 auto`;
        bar.appendChild(segEl);
      }
      const item = mkEl('span', 'agy-us-leg-item');
      const sq = mkEl('span', 'agy-us-sq');
      sq.style.background = s.color;
      const lbl = mkEl('span', 'opacity-80', s.label);
      const val = mkEl('span', 'font-semibold', formatCompactTokens(s.val));
      item.append(sq, lbl, val);
      legend.appendChild(item);
    });
    tokSec.append(tokHead, bar, legend);
    tokCard.appendChild(tokSec);
    container.appendChild(tokCard);

    // 3. Top Threads / Top Projects Card (Claude-style table)
    const rankCard = mkEl('div', 'agy-us-card flex flex-col gap-2');
    const rankTop = mkEl('div', 'flex items-center justify-between gap-2 mb-1');
    rankTop.appendChild(mkEl('div', 'text-xs font-semibold uppercase tracking-wider opacity-75', activeRankMode === 'chats' ? 'Top Threads' : 'Top Projects'));
    const rankSeg = mkEl('div', 'agy-us-seg-wrap');
    const rChatsBtn = mkEl('button', 'agy-us-seg-btn', 'Threads');
    rChatsBtn.type = 'button';
    if (activeRankMode === 'chats') rChatsBtn.dataset.active = '1';
    const rProjBtn = mkEl('button', 'agy-us-seg-btn', 'Projects');
    rProjBtn.type = 'button';
    if (activeRankMode === 'projects') rProjBtn.dataset.active = '1';
    rChatsBtn.addEventListener('click', () => { activeRankMode = 'chats'; renderUsagePanel(container); });
    rProjBtn.addEventListener('click', () => { activeRankMode = 'projects'; renderUsagePanel(container); });
    rankSeg.append(rChatsBtn, rProjBtn);
    rankTop.appendChild(rankSeg);
    rankCard.appendChild(rankTop);

    const headRow = mkEl('div', 'agy-us-rank-head');
    headRow.append(
      mkEl('span', '', activeRankMode === 'chats' ? 'Threads' : 'Projects'),
      mkEl('span', '', activeRankMode === 'chats' ? 'Project' : 'Activity'),
      mkEl('span', 'agy-us-rank-share', 'Tokens'),
      mkEl('span', 'agy-us-rank-share', 'Share'),
    );
    rankCard.appendChild(headRow);

    const rowsData = activeRankMode === 'chats' ? stats.topChats.slice(0, 10) : stats.topProjects.slice(0, 10);
    if (rowsData.length === 0) {
      rankCard.appendChild(mkEl('div', 'text-xs opacity-65 py-2', 'No recorded conversations in this window yet. Open or send a message in any chat to record it.'));
    } else {
      rowsData.forEach((item) => {
        const pct = stats.totalTok > 0 ? Math.max(1, Math.round((item.tokens / stats.totalTok) * 100)) : 0;
        const row = mkEl('div', 'agy-us-rank-row');
        if (activeRankMode === 'chats') {
          const link = mkEl('button', 'agy-us-thread-link', item.title);
          link.type = 'button';
          link.title = `${item.title} (${item.turns} turns · ${formatUsd(item.usd)})`;
          link.addEventListener('click', () => {
            if (item.url) window.location.assign(item.url);
          });
          row.append(
            link,
            mkEl('span', 'agy-us-rank-sub', `${item.project} \u00b7 ${item.turns}t`),
            mkEl('span', 'agy-us-rank-num', formatCompactTokens(item.tokens)),
            mkEl('span', 'agy-us-rank-share', `${pct}%`),
          );
        } else {
          const pName = mkEl('span', 'font-medium truncate', item.project);
          pName.title = `${item.project} (${formatUsd(item.usd)})`;
          row.append(
            pName,
            mkEl('span', 'agy-us-rank-sub', `${item.chatCount} chat${item.chatCount > 1 ? 's' : ''} \u00b7 ${item.turns}t \u00b7 ${formatUsd(item.usd)}`),
            mkEl('span', 'agy-us-rank-num', formatCompactTokens(item.tokens)),
            mkEl('span', 'agy-us-rank-share', `${pct}%`),
          );
        }
        rankCard.appendChild(row);
      });
    }
    container.appendChild(rankCard);

    // 4. Per-model breakdown (if any)
    const modelEntries = Object.entries(stats.byModel).sort((a, b) => b[1].usd - a[1].usd);
    if (modelEntries.length > 0) {
      const mCard = mkEl('div', 'agy-us-card flex flex-col gap-1');
      mCard.appendChild(mkEl('div', 'text-xs font-semibold uppercase tracking-wider opacity-75 mb-1', 'By Model'));
      modelEntries.forEach(([mName, mStats]) => {
        const row = mkEl('div', 'agy-us-tbl-row');
        row.append(
          mkEl('span', 'font-medium', mName),
          mkEl('span', 'opacity-85', `${mStats.turns} turns \u00b7 ${formatCompactTokens(mStats.tokens)} tok \u00b7 ${formatUsd(mStats.usd)}`),
        );
        mCard.appendChild(row);
      });
      const totRow = mkEl('div', 'agy-us-tbl-row');
      totRow.style.borderTopWidth = '1.5px';
      totRow.style.paddingTop = '8px';
      totRow.style.marginTop = '2px';
      const totLbl = mkEl('span', 'font-semibold', 'Total');
      const totVal = mkEl('span', 'font-semibold');
      totVal.append(
        mkEl('span', '', `${stats.turns} turns \u00b7 ${formatCompactTokens(stats.totalTok)} tok \u00b7 `),
      );
      const totUsd = mkEl('span', '', formatUsd(stats.usd));
      totUsd.style.color = uPal.costColor;
      totVal.appendChild(totUsd);
      totRow.append(totLbl, totVal);
      mCard.appendChild(totRow);
      container.appendChild(mCard);
    }

    // 5. Footer note + Reset button
    const foot = mkEl('div', 'flex items-center justify-between gap-3 text-xs opacity-70 pt-1');
    foot.appendChild(mkEl('span', '', 'Token & cost totals are tracked locally across chats (rolling 7-day window).'));
    const resetBtn = mkEl('button', 'agy-us-seg-btn', 'Reset Stats');
    resetBtn.type = 'button';
    resetBtn.style.border = '1px solid rgba(239,68,68,0.35)';
    resetBtn.style.color = '#f87171';
    resetBtn.addEventListener('click', () => {
      try {
        localStorage.removeItem(USAGE_LEDGER_KEY);
        localStorage.removeItem(USAGE_META_KEY);
      } catch {}
      renderUsagePanel(container);
    });
    foot.appendChild(resetBtn);
    container.appendChild(foot);
  }

  function resetContextRuntime(cascadeId) {
    quotaRt.ctxCascadeId = cascadeId || null;
    quotaRt.ctxOffset = 0;
    quotaRt.ctx = null;
    quotaRt.hit = null;
    quotaRt.speed = null;
    quotaRt.cost = null;
    quotaRt.ctxBreakdown = null;
    quotaRt.ctxMaxTokens = 0;
  }

  async function fetchContextUsage(token, signal) {
    const cascadeId = getCurrentCascadeId();
    if (!cascadeId) {
      resetContextRuntime(null);
      return;
    }
    if (quotaRt.ctxCascadeId !== cascadeId) {
      resetContextRuntime(cascadeId);
    }
    saveChatMeta(cascadeId);
    const resp = await postLsRpc(CTX_RPC_URL, { cascadeId, generatorMetadataOffset: quotaRt.ctxOffset }, token, signal);
    if (!resp.ok) return;
    const json = await resp.json();
    const list = Array.isArray(json?.generatorMetadata) ? json.generatorMetadata : [];
    if (list.length > 0) {
      const startOffset = quotaRt.ctxOffset;
      quotaRt.ctxOffset += list.length;
      const costAcc = quotaRt.cost || { lastUsd: 0, sessionUsd: 0, lastModel: '', lastIn: 0, lastCache: 0, lastCacheWrite: 0, lastOut: 0, totalIn: 0, totalCache: 0, totalCacheWrite: 0, totalOut: 0 };
      const ledger = loadUsageLedger();
      let ledgerDirty = false;
      let hasCost = false;
      for (let idx = 0; idx < list.length; idx += 1) {
        const item = list[idx];
        const tc = calcTurnUsageCost(item?.chatModel);
        if (!tc) continue;
        hasCost = true;
        costAcc.lastUsd = tc.usd;
        if (tc.label) costAcc.lastModel = tc.label;
        costAcc.lastIn = tc.inTok;
        costAcc.lastCache = tc.cacheTok;
        costAcc.lastCacheWrite = tc.cacheWriteTok || 0;
        costAcc.lastOut = tc.outTok;
        costAcc.sessionUsd += tc.usd;
        costAcc.totalIn += tc.inTok;
        costAcc.totalCache += tc.cacheTok;
        costAcc.totalCacheWrite = (costAcc.totalCacheWrite || 0) + (tc.cacheWriteTok || 0);
        costAcc.totalOut += tc.outTok;
        const turnKey = `${cascadeId}:${startOffset + idx}`;
        if (!ledger[turnKey]) {
          const rawTs = item?.chatModel?.timestamp || item?.timestamp;
          const parsedTs = rawTs ? Date.parse(rawTs) : NaN;
          const ts = Number.isFinite(parsedTs) ? parsedTs : Date.now();
          ledger[turnKey] = [ts, tc.inTok, tc.outTok, tc.cacheWriteTok || 0, tc.cacheTok, +tc.usd.toFixed(6), tc.label || 'Gemini'];
          ledgerDirty = true;
        }
      }
      if (ledgerDirty) saveUsageLedger(ledger);
      if (hasCost) quotaRt.cost = costAcc;
      const next = extractContextFromMetadata(list);
      if (next) {
        quotaRt.ctx = next.ctx;
        quotaRt.hit = next.hit;
        quotaRt.speed = next.speed;
        quotaRt.ctxBreakdown = next.breakdown;
        quotaRt.ctxMaxTokens = next.maxTokens;
      }
    }
  }

  async function refreshGeminiQuota(forceRefresh = false) {
    if (quotaRt.disabled) return;
    if (quotaRt.inFlight) return quotaRt.inFlight;
    quotaRt.loading = true;
    syncQuotaWidgets();

    const ctrl = new AbortController();
    quotaRt.abortCtrl = ctrl;

    quotaRt.inFlight = (async () => {
      try {
        const token = readCsrfToken() || await refreshCsrfToken(ctrl.signal);
        const [resp] = await Promise.all([
          postLsRpc(QUOTA_RPC_URL, { forceRefresh: Boolean(forceRefresh) }, token, ctrl.signal),
          fetchContextUsage(token, ctrl.signal).catch(() => {}),
        ]);
        if (resp.ok) {
          const json = await resp.json();
          quotaRt.data = extractGeminiQuota(json);
          quotaRt.lastFetchAt = Date.now();
        }
      } catch {}
      finally {
        quotaRt.loading = false;
        quotaRt.inFlight = null;
        if (quotaRt.abortCtrl === ctrl) quotaRt.abortCtrl = null;
        if (!quotaRt.disabled) syncQuotaWidgets();
      }
    })();
    return quotaRt.inFlight;
  }

  function ensureQuotaWidgets() {
    if (quotaRt.disabled) return;
    let mountedAny = false;
    document.querySelectorAll('[data-testid="model-selector-trigger"]').forEach((trigger) => {
      const footer = trigger.closest('.agy-composer-footer');
      const host = footer?.firstElementChild;
      if (!host) return;
      if (!host.querySelector('.agy-gemini-quota')) {
        host.appendChild(createQuotaWidget());
        mountedAny = true;
      }
    });
    const cid = getCurrentCascadeId();
    const cidChanged = quotaRt.ctxCascadeId !== cid;
    if (cidChanged) {
      resetContextRuntime(cid);
    }
    if (mountedAny || cidChanged) {
      syncQuotaWidgets();
      if (!quotaRt.data || cidChanged) {
        const force = mountedAny && !quotaRt.data;
        if (window.__AGY_QUOTA_IDLE__) {
          try { (window.cancelIdleCallback || clearTimeout)(window.__AGY_QUOTA_IDLE__); } catch {}
          window.__AGY_QUOTA_IDLE__ = 0;
        }
        const runFetch = () => {
          window.__AGY_QUOTA_IDLE__ = 0;
          if (!quotaRt.disabled) refreshGeminiQuota(force);
        };
        if (cidChanged && typeof window.requestIdleCallback === 'function') {
          window.__AGY_QUOTA_IDLE__ = window.requestIdleCallback(runFetch, { timeout: 260 });
        } else if (cidChanged) {
          window.__AGY_QUOTA_IDLE__ = setTimeout(runFetch, 180);
        } else {
          runFetch();
        }
      }
    }
  }

  function syncTurnCompletion() {
    if (quotaRt.disabled) return;
    const isRunning = Boolean(document.querySelector('[data-testid="input-cancel-button"]'));
    if (quotaRt.wasRunning && !isRunning) {
      clearTimeout(quotaRt.turnTimer);
      quotaRt.turnTimer = setTimeout(() => {
        if (!quotaRt.disabled) refreshGeminiQuota(true);
      }, 1500);
    }
    quotaRt.wasRunning = isRunning;
  }

  function cleanupQuotaTracker(disable = false) {
    quotaRt.disabled = disable;
    clearTimeout(quotaRt.turnTimer);
    quotaRt.turnTimer = 0;
    try { quotaRt.abortCtrl?.abort(); } catch {}
    quotaRt.abortCtrl = null;
    quotaRt.inFlight = null;
    quotaRt.loading = false;
    quotaRt.hoverTarget = null;
    document.querySelectorAll('.agy-gemini-quota').forEach((el) => el.remove());
    document.getElementById('agy-quota-tooltip')?.remove();
  }

  function tick(needsMetrics = false) {
    if (document.querySelector('.settings-modal-container')) injectSettingsModalNavTab();
    if (document.querySelector('.agy-shell .bg-sidebar .overflow-y-auto:not([data-agy-scroll-bound])')) hookSidebarScroll();
    syncPageFlags();
    ensureQuotaWidgets();
    syncTurnCompletion();
    if (needsMetrics) hookShellMetrics();
  }

  let lastTickAt = 0;
  function scheduleTick(mutations) {
    const { hasEl, hasMetrics } = classifyMutations(mutations);
    if (!hasEl && !hasMetrics) return;
    if (hasEl) pendingDomCheck = true;
    if (hasMetrics) pendingMetricsSync = true;
    if (window.__AGY_TICK_RAF__ || window.__AGY_TICK_TIMER__) return;
    const run = () => {
      window.__AGY_TICK_RAF__ = 0;
      window.__AGY_TICK_TIMER__ = 0;
      lastTickAt = performance.now();
      const m = pendingMetricsSync, d = pendingDomCheck;
      pendingMetricsSync = pendingDomCheck = false;
      if (d || m) tick(m);
    };
    const elapsed = performance.now() - lastTickAt;
    if (elapsed < 90) {
      window.__AGY_TICK_TIMER__ = setTimeout(() => {
        window.__AGY_TICK_TIMER__ = 0;
        window.__AGY_TICK_RAF__ = requestAnimationFrame(run);
      }, 90 - elapsed);
    } else {
      window.__AGY_TICK_RAF__ = requestAnimationFrame(run);
    }
  }

  clearTitleBarTimers();
  cleanupQuotaTracker(false);
  if (window.__AGY_TICK_RAF__) { cancelAnimationFrame(window.__AGY_TICK_RAF__); window.__AGY_TICK_RAF__ = 0; }
  if (window.__AGY_TICK_TIMER__) { clearTimeout(window.__AGY_TICK_TIMER__); window.__AGY_TICK_TIMER__ = 0; }
  try { window.__AGY_SHELL_RO__?.disconnect(); } catch {}
  window.__AGY_SHELL_RO__ = null;
  try { window.__AGY_SCROLL_AC__?.abort(); } catch {}
  window.__AGY_SCROLL_AC__ = new AbortController();
  const sig = { signal: window.__AGY_SCROLL_AC__.signal };
  window.addEventListener('load', () => scheduleTitleBarSync(), sig);
  window.addEventListener('focus', () => syncTitleBarOverlay(), sig);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncTitleBarOverlay(); }, sig);
  document.querySelectorAll('[data-agy-scroll-bound]').forEach((el) => delete el.dataset.agyScrollBound);
  document.querySelectorAll('[data-agy-tbo-mounted]').forEach((el) => delete el.dataset.agyTboMounted);
  removeByIds([...STALE_IDS, 'agy-custom-theme-inline-pane']);

  window.__AGY_HOLE_EL__ = null;
  window.__AGY_MODAL_OBSERVER__?.disconnect();
  window.__AGY_MODAL_OBSERVER__ = new MutationObserver(scheduleTick);
  const mountBodyObserver = () => {
    if (!document.body) return;
    window.__AGY_MODAL_OBSERVER__.observe(document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['data-has-browser-hole', 'data-browser-hole']
    });
    tick(true);
  };
  if (document.body) {
    mountBodyObserver();
  } else {
    window.addEventListener('DOMContentLoaded', mountBodyObserver, { once: true });
  }
  return 'Antigravity Custom Theme Engine Ready!';
})();

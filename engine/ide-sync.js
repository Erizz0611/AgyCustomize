(() => {
  if (window.__AGY_IDE_SYNC_BOOTED__) return;
  window.__AGY_IDE_SYNC_BOOTED__ = true;

  const PORTS = [47391, 47392, 47393, 47394, 47395];
  const CACHE_KEY = 'agy_ide_sync_cache_v1';
  const FLAG_ATTRS = [
    'data-agy-corner',
    'data-agy-watermark',
    'data-agy-ornament',
    'data-agy-pin',
    'data-agy-divider',
    'data-agy-bubble-ornament',
    'data-agy-bubble-pin',
    'data-agy-user-av',
    'data-agy-agent-av',
    'data-agy-logo',
  ];

  const flipCache = new Map();
  const blobSlots = {
    wp: { ref: '', url: '' },
    userAv: { ref: '', url: '' },
    agentAv: { ref: '', url: '' },
    logo: { ref: '', url: '' },
  };

  let liveSheet = null;
  let fallbackStyleEl = null;
  let activeBase = '';
  let es = null;
  let reconnectTimer = 0;
  let backoffMs = 2000;
  let lastPayloadSig = '';
  let applySeq = 0;

  const numOr = (v, d) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  };

  const toBgLayer = (val, fallback) => {
    const s = val || fallback;
    return s.includes('gradient(') || s.includes('url(') ? s : `linear-gradient(${s}, ${s})`;
  };

  const toCssUrl = (uri) => (uri ? `url("${uri.replace(/"/g, '\\"')}")` : 'none');

  function revokeUrl(url) {
    if (url) {
      try { URL.revokeObjectURL(url); } catch {}
    }
  }

  function resetSlot(slot) {
    revokeUrl(slot.url);
    slot.ref = slot.url = '';
  }

  function flipSvg180(uri) {
    if (!uri || typeof uri !== 'string' || !uri.startsWith('data:image/svg+xml,')) return uri || '';
    const hit = flipCache.get(uri);
    if (hit) return hit;
    try {
      const raw = decodeURIComponent(uri.slice(19));
      const openEnd = raw.indexOf('>');
      const closeStart = raw.lastIndexOf('</svg>');
      if (openEnd === -1 || closeStart <= openEnd) return uri;
      const vb = raw.slice(0, openEnd).match(/viewBox=["'][\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)["']/i);
      const cx = vb ? Number(vb[1]) / 2 : 64;
      const cy = vb ? Number(vb[2]) / 2 : 64;
      const out = `data:image/svg+xml,${encodeURIComponent(`${raw.slice(0, openEnd + 1)}<g transform="rotate(180 ${cx} ${cy})">${raw.slice(openEnd + 1, closeStart)}</g></svg>`)}`;
      flipCache.set(uri, out);
      return out;
    } catch {
      return uri;
    }
  }

  function badgeInkFor(hex) {
    const m = String(hex || '').trim().match(/^#([0-9a-f]{6})$/i);
    if (!m) return '#0a0f1c';
    const n = parseInt(m[1], 16);
    const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    return lum > 0.55 ? '#0a0f1c' : '#f8fafc';
  }

  function applySheetText(cssText) {
    if (typeof CSSStyleSheet !== 'undefined' && Array.isArray(document.adoptedStyleSheets)) {
      liveSheet ||= new CSSStyleSheet();
      liveSheet.replaceSync(cssText);
      if (!document.adoptedStyleSheets.includes(liveSheet)) {
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, liveSheet];
      }
      return;
    }
    if (!fallbackStyleEl) {
      fallbackStyleEl = document.createElement('style');
      fallbackStyleEl.id = 'agy-ide-live-style';
      (document.head || document.documentElement).appendChild(fallbackStyleEl);
    }
    fallbackStyleEl.textContent = cssText;
  }

  function setFlags(flags) {
    const root = document.documentElement;
    if (!root) return;
    for (const attr of FLAG_ATTRS) {
      if (flags[attr]) root.setAttribute(attr, '1');
      else root.removeAttribute(attr);
    }
  }

  function clearLiveTheme() {
    if (liveSheet && Array.isArray(document.adoptedStyleSheets)) {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== liveSheet);
    }
    liveSheet = null;
    if (fallbackStyleEl) {
      fallbackStyleEl.remove();
      fallbackStyleEl = null;
    }
    setFlags({});
    Object.values(blobSlots).forEach(resetSlot);
    try { localStorage.removeItem(CACHE_KEY); } catch {}
  }

  async function resolveAssetBlob(base, slotName, rawRef) {
    const slot = blobSlots[slotName];
    if (!rawRef || rawRef === 'none') {
      resetSlot(slot);
      return '';
    }
    if (!rawRef.startsWith('@asset/')) return rawRef;
    if (slot.ref === rawRef && slot.url) return slot.url;

    const rest = rawRef.slice(7);
    const qIdx = rest.indexOf('?');
    const relPath = qIdx === -1 ? rest : rest.slice(0, qIdx);
    const ver = qIdx === -1 ? '' : `&${rest.slice(qIdx + 1)}`;
    const res = await fetch(`${base}/asset?path=${encodeURIComponent(relPath)}${ver}`, { cache: 'force-cache' });
    if (!res.ok) return '';

    const objUrl = URL.createObjectURL(await res.blob());
    const prevUrl = slot.url;
    slot.ref = rawRef;
    slot.url = objUrl;
    if (prevUrl) setTimeout(() => revokeUrl(prevUrl), 250);
    return objUrl;
  }

  function buildVarsCss(payload, wpUrl, userAvUrl, agentAvUrl, logoUrl) {
    const m = payload.mainTheme || {};
    const b = payload.bubbleTheme || m;
    const dimming = Math.min(92, Math.max(15, Number(payload.dimming) || 38));
    const ratio = (dimming - 15) / 77;
    const scrimAlpha = +(0.04 + ratio * 0.68).toFixed(3);
    const panelAlpha = +(0.72 + ratio * 0.16).toFixed(3);
    const editorAlpha = +(0.76 + ratio * 0.14).toFixed(3);

    const isLight = Boolean(m.isLight);
    const rgb = m.overlayRgb || '10, 15, 28';
    const editorRgb = isLight ? '15, 23, 42' : rgb;
    const panelBg = `rgba(${editorRgb}, ${isLight ? Math.max(0.76, panelAlpha) : panelAlpha})`;
    const editorBg = `rgba(${editorRgb}, ${isLight ? Math.max(0.80, editorAlpha) : editorAlpha})`;

    const primary = m.primary || '#a78bfa';
    const secondary = m.secondary || primary;
    const glow = m.glow || 'rgba(167, 139, 250, 0.25)';
    const secondaryGlow = m.secondaryGlow || glow;
    const border = m.borderColor || 'rgba(180, 220, 255, 0.36)';
    const aiBorder = m.aiCardBorder || 'rgba(180, 220, 255, 0.22)';
    const hoverBg = m.sidebarHoverBg || 'rgba(167, 139, 250, 0.16)';
    const selectedBg = m.cardSelectedBg || hoverBg;

    const pureFallback = m.pureBg || `radial-gradient(circle at 75% 30%, ${glow} 0%, transparent 60%), linear-gradient(160deg, rgba(${rgb}, 0.96) 0%, #070910 100%)`;
    const wbBg = payload.wpEnabled
      ? (wpUrl
        ? `linear-gradient(180deg, rgba(${rgb}, ${scrimAlpha}) 0%, rgba(${rgb}, ${scrimAlpha}) 100%), url("${wpUrl}")`
        : (m.wallpaper ? 'var(--img-0)' : pureFallback))
      : pureFallback;

    const cornerTl = m.cornerSvg || '';
    const cornerBr = flipSvg180(cornerTl);
    const bCornerTl = b.cornerSvg || cornerTl;
    const bCornerBr = flipSvg180(bCornerTl);
    const ornament = m.sticker || '';
    const bOrnament = b.sticker || ornament;
    const pin = m.pinSvg || '';
    const bPin = b.pinSvg || pin;
    const watermark = m.watermarkSvg || '';
    const divider = m.dividerSvg || '';
    const bDivider = b.dividerSvg || divider;

    const stickerW = Math.max(36, Number(m.stickerW) || 44);
    const stickerH = Math.max(36, Number(m.stickerH) || 44);
    const stickerTop = numOr(m.stickerTop, -18);
    const stickerRight = Math.max(-10, numOr(m.stickerRight, -8));
    const avSize = Math.min(52, Math.max(22, Number(payload.avatarSize) || 32));
    const avRad = Math.min(50, Math.max(0, numOr(payload.avatarRadius, 50)));

    const flags = {
      'data-agy-corner': Boolean(cornerTl),
      'data-agy-watermark': Boolean(watermark),
      'data-agy-ornament': Boolean(ornament),
      'data-agy-pin': Boolean(pin),
      'data-agy-divider': Boolean(divider),
      'data-agy-bubble-ornament': Boolean(bOrnament),
      'data-agy-bubble-pin': Boolean(bPin),
      'data-agy-user-av': Boolean(userAvUrl),
      'data-agy-agent-av': Boolean(agentAvUrl),
      'data-agy-logo': Boolean(logoUrl),
    };

    const varsCss = `:root, .monaco-workbench {
--agy-primary: ${primary};
--agy-secondary: ${secondary};
--agy-glow: ${glow};
--agy-secondary-glow: ${secondaryGlow};
--agy-border: ${border};
--agy-ai-border: ${aiBorder};
--agy-bg-pos: ${m.bgPosition || 'center center'};
--agy-wb-bg: ${wbBg};
--agy-panel-bg: ${panelBg};
--agy-editor-bg: ${editorBg};
--agy-hover-bg: ${hoverBg};
--agy-selected-bg: ${selectedBg};
--agy-badge-ink: ${badgeInkFor(primary)};
--agy-modal-bg: ${m.modalBg || 'rgba(10, 15, 28, 0.96)'};
--agy-card-bg: ${m.cardBg || 'rgba(15, 23, 42, 0.84)'};
--agy-input-solid: ${m.inputGlassBg || 'rgba(10, 15, 28, 0.65)'};
--agy-input-bg: ${toBgLayer(m.inputCardBg || m.bg, 'rgba(10, 15, 28, 0.88)')};
--agy-ai-bg: ${toBgLayer(m.bg || m.aiCardBg, 'rgba(10, 15, 28, 0.86)')};
--agy-bubble-bg: ${toBgLayer(b.bg, 'rgba(15, 23, 42, 0.88)')};
--agy-bubble-frame: ${b.frameBg || border};
--agy-bubble-glow: ${b.glow || glow};
--agy-bubble-text: ${b.textColor || '#f8fafc'};
--agy-bubble-inner-border: ${b.innerBorder || '1px solid rgba(255, 255, 255, 0.12)'};
--agy-corner-tl: ${toCssUrl(cornerTl)};
--agy-corner-br: ${toCssUrl(cornerBr)};
--agy-bubble-corner-tl: ${toCssUrl(bCornerTl)};
--agy-bubble-corner-br: ${toCssUrl(bCornerBr)};
--agy-ornament: ${toCssUrl(ornament)};
--agy-bubble-ornament: ${toCssUrl(bOrnament)};
--agy-pin: ${toCssUrl(pin)};
--agy-bubble-pin: ${toCssUrl(bPin)};
--agy-watermark: ${toCssUrl(watermark)};
--agy-divider: ${toCssUrl(divider)};
--agy-bubble-divider: ${toCssUrl(bDivider)};
--agy-sticker-w: ${stickerW}px;
--agy-sticker-h: ${stickerH}px;
--agy-sticker-top: ${stickerTop}px;
--agy-sticker-right: ${stickerRight}px;
--agy-user-av: ${toCssUrl(userAvUrl)};
--agy-agent-av: ${toCssUrl(agentAvUrl)};
--agy-logo: ${toCssUrl(logoUrl)};
--agy-av-size: ${avSize}px;
--agy-av-rad: ${avRad}%;
}`;

    return { varsCss, flags };
  }

  async function syncNow(base) {
    const seq = ++applySeq;
    const [themeRes, tplRes] = await Promise.all([
      fetch(`${base}/ide/theme.json`, { cache: 'no-store' }),
      fetch(`${base}/ide/template.css`, { cache: 'no-store' }),
    ]);
    if (!themeRes.ok || !tplRes.ok) return;
    const [rawJson, tplCss] = await Promise.all([themeRes.text(), tplRes.text()]);
    if (seq !== applySeq) return;

    const sig = `${rawJson.length}:${rawJson}|${tplCss.length}`;
    if (sig === lastPayloadSig && liveSheet) return;

    const payload = JSON.parse(rawJson);
    if (payload.ideSyncEnabled === false) {
      lastPayloadSig = sig;
      clearLiveTheme();
      return;
    }

    const m = payload.mainTheme || {};
    const wpRaw = payload.wpEnabled ? (payload.customWp || m.wallpaper || '') : '';
    const userAvRaw = payload.userAvatar === 'none' ? '' : (payload.userAvatar || m.userAvatar || '');
    const agentAvRaw = payload.agentAvatar === 'none' ? '' : (payload.agentAvatar || m.agentAvatar || '');
    const logoRaw = payload.customLogo === 'none' ? '' : (payload.customLogo || m.logoSvg || '');

    const [wpUrl, userAvUrl, agentAvUrl, logoUrl] = await Promise.all([
      resolveAssetBlob(base, 'wp', wpRaw),
      resolveAssetBlob(base, 'userAv', userAvRaw),
      resolveAssetBlob(base, 'agentAv', agentAvRaw),
      resolveAssetBlob(base, 'logo', logoRaw),
    ]);
    if (seq !== applySeq) return;

    const { varsCss, flags } = buildVarsCss(payload, wpUrl, userAvUrl, agentAvUrl, logoUrl);
    setFlags(flags);
    applySheetText(`${varsCss}\n${tplCss}`);
    lastPayloadSig = sig;

    try {
      const cacheVars = buildVarsCss(
        payload,
        wpRaw.startsWith('data:') ? wpRaw : '',
        userAvRaw.startsWith('data:') ? userAvRaw : '',
        agentAvRaw.startsWith('data:') ? agentAvRaw : '',
        logoRaw.startsWith('data:') ? logoRaw : ''
      );
      localStorage.setItem(CACHE_KEY, JSON.stringify({ css: `${cacheVars.varsCss}\n${tplCss}`, flags }));
    } catch {}
  }

  function hydrateFromCache() {
    try {
      const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (parsed && typeof parsed.css === 'string') {
        setFlags(parsed.flags || {});
        applySheetText(parsed.css);
      }
    } catch {}
  }

  async function discoverBase() {
    const candidates = [
      ...(activeBase ? [activeBase] : []),
      ...PORTS.map((p) => `http://127.0.0.1:${p}`),
    ];
    for (const base of candidates) {
      try {
        const res = await fetch(`${base}/ide/theme.json`, { cache: 'no-store' });
        if (res.ok) return (activeBase = base);
      } catch {}
    }
    return (activeBase = '');
  }

  function scheduleReconnect() {
    if (reconnectTimer) return;
    const wait = backoffMs;
    backoffMs = Math.min(20000, Math.round(backoffMs * 1.6));
    reconnectTimer = setTimeout(() => {
      reconnectTimer = 0;
      connectLoop();
    }, wait);
  }

  async function connectLoop() {
    if (es) {
      try { es.close(); } catch {}
      es = null;
    }
    const base = await discoverBase();
    if (!base) return scheduleReconnect();

    backoffMs = 2000;
    try { await syncNow(base); } catch {}

    try {
      const source = new EventSource(`${base}/ide/events`);
      es = source;
      source.addEventListener('theme', () => {
        syncNow(base).catch(() => {});
      });
      source.onerror = () => {
        if (es === source) {
          try { source.close(); } catch {}
          es = null;
          activeBase = '';
          scheduleReconnect();
        }
      };
    } catch {
      scheduleReconnect();
    }
  }

  hydrateFromCache();
  connectLoop();
})();

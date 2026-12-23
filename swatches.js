/* Renderizador ligero de muestras de color (sólidos, degradados, acid wash, glaseado, glitter, espejo, etc.) */
(function (global) {
  const SAFE_COLOR_RE = /^(#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))$/i;
  const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

  const PRESETS = {
    'bg-acid-wash-blue': { nombre: 'Acid Wash Turquesa', tipo: 'patron', color_1: '#49aaff', color_2: '#1d6fb8', angulo: 135, patron: 'acid_wash', patron_color: '#ffffff', patron_opacidad: 0.85 },
    'bg-acid-wash-mezclilla': { nombre: 'Acid Wash Mezclilla', tipo: 'patron', color_1: '#2f5f8a', color_2: '#1c3b57', angulo: 135, patron: 'acid_wash', patron_color: '#ffffff', patron_opacidad: 0.82 },
    'bg-acid-wash-verde': { nombre: 'Acid Wash Verde', tipo: 'patron', color_1: '#9edf6a', color_2: '#64a33b', angulo: 135, patron: 'acid_wash', patron_color: '#0f1f0a', patron_opacidad: 0.65 },
    'bg-acid-wash-black': { nombre: 'Acid Wash Negro', tipo: 'patron', color_1: '#4d5058', color_2: '#23252a', angulo: 135, patron: 'acid_wash', patron_color: '#e5e7eb', patron_opacidad: 0.82 },
    'bg-acid-wash-gray-light': { nombre: 'Acid Wash Gris Claro', tipo: 'patron', color_1: '#e4e5e9', color_2: '#bfc3ca', angulo: 135, patron: 'acid_wash', patron_color: '#4b5563', patron_opacidad: 0.65 },
    'bg-acid-wash-pink': { nombre: 'Acid Wash Rosa', tipo: 'patron', color_1: '#ec4899', color_2: '#be185d', angulo: 135, patron: 'acid_wash', patron_color: '#f9d5e5', patron_opacidad: 0.82 },
    'bg-gradient-to-tr from-yellow-300 to-yellow-600': { nombre: 'Dorado brillante', tipo: 'degradado', color_1: '#fde047', color_2: '#ca8a04', angulo: 45 },
    'bg-gradient-to-br from-gray-300 to-gray-500': { nombre: 'Plateado', tipo: 'degradado', color_1: '#d1d5db', color_2: '#6b7280', angulo: 135 },
    'bg-gradient-to-br from-pink-300 to-blue-200': { nombre: 'Rosa / Azul', tipo: 'degradado', color_1: '#f9a8d4', color_2: '#bfdbfe', angulo: 135 },
  };

  const LEGACY_SOLID = {
    'bg-white': ['Blanco', '#ffffff'],
    'bg-black': ['Negro', '#111111'],
    'bg-gray-100': ['Blanco humo', '#f3f4f6'],
    'bg-gray-300': ['Plata', '#d1d5db'],
    'bg-gray-400': ['Gris', '#9ca3af'],
    'bg-gray-500': ['Gris medio', '#6b7280'],
    'bg-gray-600': ['Gris oscuro', '#4b5563'],
    'bg-gray-800': ['Grafito', '#1f2937'],
    'bg-gray-900': ['Negro mate', '#111827'],
    'bg-red-600': ['Rojo', '#dc2626'],
    'bg-red-900': ['Vino', '#7f1d1d'],
    'bg-blue-300': ['Azul cielo', '#93c5fd'],
    'bg-blue-400': ['Azul claro', '#60a5fa'],
    'bg-blue-500': ['Azul', '#3b82f6'],
    'bg-blue-700': ['Azul rey', '#1d4ed8'],
    'bg-blue-800': ['Azul cobalto', '#1e40af'],
    'bg-blue-900': ['Azul marino', '#1e3a8a'],
    'bg-sky-400': ['Celeste', '#38bdf8'],
    'bg-cyan-300': ['Aqua', '#67e8f9'],
    'bg-cyan-400': ['Turquesa', '#22d3ee'],
    'bg-green-200': ['Verde menta', '#bbf7d0'],
    'bg-green-400': ['Verde claro', '#4ade80'],
    'bg-green-500': ['Verde', '#22c55e'],
    'bg-lime-400': ['Verde lima', '#a3e635'],
    'bg-pink-200': ['Rosa pastel', '#fbcfe8'],
    'bg-pink-300': ['Rosa claro', '#f9a8d4'],
    'bg-pink-400': ['Rosa', '#f472b6'],
    'bg-pink-600': ['Fiusha', '#db2777'],
    'bg-pink-700': ['Magenta oscuro', '#be185d'],
    'bg-yellow-100': ['Crema', '#fef9c3'],
    'bg-yellow-300': ['Amarillo claro', '#fde047'],
    'bg-yellow-400': ['Amarillo', '#facc15'],
    'bg-yellow-500': ['Dorado', '#eab308'],
    'bg-orange-400': ['Naranja', '#fb923c'],
    'bg-purple-500': ['Morado', '#a855f7'],
    'bg-amber-800': ['Café', '#92400e'],
  };

  function safeColor(v, fb) {
    const s = String(v || '').trim();
    return SAFE_COLOR_RE.test(s) ? s : fb;
  }

  function clamp(v, min, max, fb) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
  }

  function isLight(hex) {
    const s = String(hex || '').trim();
    if (!HEX_RE.test(s)) return false;
    let h = s.slice(1);
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (h.length < 6) return false;
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 165;
  }

  function enc(svg) {
    return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}")`;
  }

  function patternLayer(patron, colorVeta, opacidad) {
    const c = safeColor(colorVeta, '#ffffff');
    const op = clamp(opacidad, 0, 1, 0.75);
    const opSoft = (op * 0.45).toFixed(2);
    const opMid = (op * 0.72).toFixed(2);
    const opHi = op.toFixed(2);
    const dark = isLight(c) ? '#000000' : '#ffffff';

    if (patron === 'acid_wash') {
      return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="a" cx="32%" cy="30%" r="65%"><stop offset="0%" stop-color="${c}" stop-opacity="${opSoft}"/><stop offset="100%" stop-color="${dark}" stop-opacity="0.28"/></radialGradient><radialGradient id="b" cx="76%" cy="72%" r="55%"><stop offset="0%" stop-color="${c}" stop-opacity="${opSoft}"/><stop offset="100%" stop-color="${dark}" stop-opacity="0.34"/></radialGradient></defs><rect width="100" height="100" fill="url(#a)"/><rect width="100" height="100" fill="url(#b)"/><g stroke="${dark}" stroke-linecap="round" stroke-linejoin="round" opacity="${opMid}" fill="none"><path d="M-5,78 L23,60 L15,42 L46,28 L39,12 L69,-3" stroke-width="5"/><path d="M26,90 L49,74 L43,56 L76,40 L69,24 L99,10" stroke-width="5"/><path d="M6,37 L29,26 L23,14 L51,2" stroke-width="4"/><path d="M51,100 L71,86 L66,70 L96,56" stroke-width="4.5"/></g><g stroke="${c}" stroke-linecap="round" stroke-linejoin="round" opacity="${opHi}" fill="none"><path d="M-6,76 L21,58 L13,40 L44,26 L37,10 L67,-5" stroke-width="2.8"/><path d="M24,88 L47,72 L41,54 L74,38 L67,22 L97,8" stroke-width="3"/><path d="M5,35 L28,24 L22,12 L50,0" stroke-width="2.4"/><path d="M49,98 L69,84 L64,68 L94,54" stroke-width="2.7"/><path d="M13,40 L28,24" stroke-width="1.8" opacity="0.75"/><path d="M64,68 L80,82" stroke-width="2" opacity="0.75"/></g><circle cx="32" cy="32" r="7" fill="${c}" opacity="0.24"/><circle cx="70" cy="64" r="9" fill="${c}" opacity="0.2"/></svg>`);
    }
    if (patron === 'glaseado') {
      return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c}" stop-opacity="${opHi}"/><stop offset="45%" stop-color="${c}" stop-opacity="0.08"/><stop offset="100%" stop-color="${c}" stop-opacity="${opSoft}"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><g fill="${c}" opacity="${(op * 0.42).toFixed(2)}"><circle cx="18" cy="22" r="1.4"/><circle cx="44" cy="14" r="1"/><circle cx="76" cy="26" r="1.6"/><circle cx="28" cy="54" r="1.1"/><circle cx="62" cy="48" r="1.4"/><circle cx="84" cy="70" r="1.3"/><circle cx="20" cy="82" r="1.5"/><circle cx="52" cy="86" r="1"/></g></svg>`);
    }
    if (patron === 'glitter') {
      return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><g fill="${c}" opacity="${opHi}"><circle cx="12" cy="14" r="2.2"/><circle cx="34" cy="8" r="1.6"/><circle cx="58" cy="18" r="2.5"/><circle cx="70" cy="10" r="1.4"/><circle cx="22" cy="34" r="1.9"/><circle cx="46" cy="30" r="2.6"/><circle cx="68" cy="40" r="1.8"/><circle cx="10" cy="56" r="2.4"/><circle cx="34" cy="60" r="1.7"/><circle cx="56" cy="54" r="2.3"/><circle cx="72" cy="68" r="2.1"/><circle cx="20" cy="72" r="1.5"/><circle cx="44" cy="74" r="1.8"/></g><g fill="#000000" opacity="0.22"><circle cx="26" cy="20" r="1.6"/><circle cx="62" cy="32" r="1.8"/><circle cx="16" cy="44" r="1.4"/><circle cx="50" cy="66" r="1.6"/></g></svg>`);
    }
    if (patron === 'metalico') {
      return `linear-gradient(125deg, transparent 15%, rgba(255,255,255,${(op * 0.7).toFixed(2)}) 34%, transparent 48%, rgba(0,0,0,0.2) 66%, rgba(255,255,255,${(op * 0.45).toFixed(2)}) 82%, transparent 94%)`;
    }
    if (patron === 'jaspeado') {
      return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="${c}" opacity="${opSoft}"><ellipse cx="22" cy="24" rx="18" ry="12" transform="rotate(-22 22 24)"/><ellipse cx="74" cy="32" rx="16" ry="10" transform="rotate(18 74 32)"/><ellipse cx="40" cy="72" rx="22" ry="11" transform="rotate(-12 40 72)"/><ellipse cx="82" cy="78" rx="14" ry="12"/></g><g fill="${dark}" opacity="0.16"><ellipse cx="56" cy="20" rx="10" ry="7"/><ellipse cx="18" cy="66" rx="12" ry="8"/></g></svg>`);
    }
    if (patron === 'tie_dye') {
      return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="${c}" stroke-linecap="round" opacity="${opMid}"><path d="M50,50 m-10,0 a10,10 0 1,0 20,0 a14,14 0 1,0 -28,0 a22,22 0 1,0 44,0 a32,32 0 1,0 -64,0 a44,44 0 1,0 88,0" stroke-width="6"/></g></svg>`);
    }
    if (patron === 'rayas') {
      return `repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(255,255,255,${(op * 0.4).toFixed(2)}) 4px, rgba(255,255,255,${(op * 0.4).toFixed(2)}) 7px)`;
    }
    return '';
  }

  function swatchStyle(sw) {
    if (!sw) return 'background-color:#d1d5db;';
    if (sw.style) return sw.style;
    if (sw.css_custom && !/url\s*\(|javascript:|expression|;/i.test(sw.css_custom)) {
      return `background:${sw.css_custom};`;
    }
    const c1 = safeColor(sw.color_1, '#9ca3af');
    const c2 = sw.color_2 ? safeColor(sw.color_2, '') : '';
    const c3 = sw.color_3 ? safeColor(sw.color_3, '') : '';
    const ang = Math.round(clamp(sw.angulo, 0, 360, 135));
    const stops = [c1, c2, c3].filter(Boolean);
    const hasGrad = (sw.tipo === 'degradado' || (sw.tipo === 'patron' && stops.length > 1)) && stops.length > 1;
    const baseGrad = hasGrad ? `linear-gradient(${ang}deg, ${stops.join(', ')})` : '';
    const overlay = sw.tipo === 'patron' && sw.patron && sw.patron !== 'ninguno' ? patternLayer(sw.patron, sw.patron_color, sw.patron_opacidad) : '';
    const layers = [overlay, baseGrad].filter(Boolean);
    if (!layers.length) return `background-color:${c1};`;
    return `background-color:${c1};background-image:${layers.join(', ')};background-size:cover;background-position:center;`;
  }

  function normalizeSwatch(c) {
    if (!c) return null;
    if (typeof c === 'string') {
      const s = c.trim();
      if (!s) return null;
      if (PRESETS[s]) return { ...PRESETS[s], style: swatchStyle(PRESETS[s]) };
      if (LEGACY_SOLID[s]) {
        const [nombre, color_1] = LEGACY_SOLID[s];
        return { nombre, tipo: 'solido', color_1, style: `background-color:${color_1};` };
      }
      if (SAFE_COLOR_RE.test(s)) return { nombre: s.toUpperCase(), tipo: 'solido', color_1: s, style: `background-color:${s};` };
      return { nombre: s, tipo: 'solido', color_1: '#9ca3af', style: 'background-color:#9ca3af;' };
    }
    if (typeof c !== 'object') return null;
    return { ...c, nombre: String(c.nombre || 'Color').trim(), style: swatchStyle(c) };
  }

  global.FP_SWATCHES = { normalizeSwatch, swatchStyle };
})(window);

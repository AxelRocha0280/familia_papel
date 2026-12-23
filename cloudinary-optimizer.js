// Optimización de imágenes con Cloudinary + Plan B (rutas locales en Netlify).
// Las URLs completas (ej. Supabase Storage) se cargan directo para no consumir créditos de fetch.
const cloudName = 'kevax';
const CLD_PRESETS = {
    card: 'f_auto,q_auto,w_600,c_limit',
    thumb: 'f_auto,q_auto,w_200,c_fill,ar_1:1',
    large: 'f_auto,q_auto,w_1000,c_limit',
};

const cldUrl = (file, preset = 'card') => {
    if (!file) return '';
    const s = String(file).trim();
    if (/^(https?:|data:|blob:)/i.test(s) || s.includes('res.cloudinary.com')) return s;
    const t = CLD_PRESETS[preset] || CLD_PRESETS.card;
    return `https://res.cloudinary.com/${cloudName}/image/upload/${t}/${s}`;
};

// Si Cloudinary falla, cambia a la ruta local (Netlify).
function imgFallback(e, local) {
    const img = e.target;
    if (!img || !local || img.dataset.fallbackDone) return false;
    if (!img.src.includes('res.cloudinary.com')) return false;
    img.dataset.fallbackDone = '1';
    img.src = local;
    return true;
}

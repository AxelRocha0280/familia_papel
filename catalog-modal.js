const ACC = { c: '#009fe3', m: '#e3007b', y: '#ffed00' };
const kind = g => /real|láser/i.test(g.tag) ? 'real' : 'design';
const slug = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const setHash = h => { try { history.replaceState(null, '', h || location.pathname + location.search); } catch {} };

// Conexión de solo lectura a la vista pública de Supabase (sin costos ni datos internos).
const SUPABASE_URL = 'https://wojowjwiskswvulclpkz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_PDtAOlwU0V3RUWYldWi3Aw_hz9VxStC';

const CAT_MAP = {
  'Tazas': 'Tazas',
  'Tazas Acero': 'Tazas',
  'Termos': 'Termos',
  'Vasos y Botellas': 'Botellas y Vasos',
  'Playeras': 'Playeras y Gorras',
  'Cojín': 'Cojines y Bolsas',
  'Llaveros': 'Llaveros',
  'Otros': 'Regalos y Decoración',
};

const COLOR_MAP = {
  blanco: 'bg-white', blanca: 'bg-white',
  negro: 'bg-black', negra: 'bg-black',
  rojo: 'bg-red-600', roja: 'bg-red-600',
  azul: 'bg-blue-500', 'azul marino': 'bg-blue-900', celeste: 'bg-sky-400', turquesa: 'bg-cyan-400',
  rosa: 'bg-pink-400', fiusha: 'bg-pink-600', magenta: 'bg-pink-600',
  verde: 'bg-green-500', 'verde lima': 'bg-lime-400',
  amarillo: 'bg-yellow-400', dorado: 'bg-yellow-500',
  gris: 'bg-gray-400', plata: 'bg-gray-300', plateado: 'bg-gray-300',
  naranja: 'bg-orange-400', morado: 'bg-purple-500', cafe: 'bg-amber-800', café: 'bg-amber-800',
};

const fmtMxn = v => '$' + Number(v || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mapColor = c => {
  const s = String(c || '').trim();
  if (!s) return '';
  if (s.startsWith('bg-')) return s;
  return COLOR_MAP[s.toLowerCase()] || 'bg-gray-300';
};

function normalizarItem(p) {
  p.id = p.id || slug(p.title);
  p.colors = (p.colors || []).map(mapColor).filter(Boolean);
  p.badges = p.badges || [];
  p.oldPrice = p.oldPrice || '';
  const rawGal = p.gallery || p.Gallery;
  if (!rawGal || !rawGal.length) {
    p.gallery = p.img ? [{ src: p.img, local: p.local || '', tag: 'Diseño' }] : [];
  } else {
    p.gallery = rawGal.map(g => ({ src: g.src, local: g.local || g.localSrc || '', tag: g.tag || 'Diseño' }));
  }
  p.realImg = p.gallery.find(g => kind(g) === 'real');
  return p;
}

function desdeSupabase(r) {
  const gal = Array.isArray(r.galeria) ? r.galeria.filter(g => g && g.src) : [];
  const img = (r.imagen_url || '').trim() || (gal[0]?.src || '');
  const localUrl = /^https?:\/\//i.test(img) ? img : '';
  const gallery = gal.length
    ? gal.map(g => ({ src: g.src.trim(), local: /^https?:\/\//i.test(g.src) ? g.src.trim() : '', tag: g.tag || 'Diseño' }))
    : (img ? [{ src: img, local: localUrl, tag: 'Diseño' }] : []);
  const precioNum = Number(r.precio || 0);
  const precioAnt = Number(r.precio_anterior || 0);
  const prices = !r.disponible
    ? ['No disponible']
    : (r.precio_texto && r.precio_texto.trim() ? [r.precio_texto.trim()] : [fmtMxn(precioNum)]);

  return normalizarItem({
    id: slug(r.titulo) || String(r.id),
    title: r.titulo,
    desc: r.descripcion || '',
    img,
    local: localUrl,
    emoji: '🛍️',
    colors: Array.isArray(r.colores) ? r.colores : [],
    badges: Array.isArray(r.badges) ? r.badges : [],
    oldPrice: r.disponible && precioAnt > precioNum ? fmtMxn(precioAnt) : '',
    prices,
    unavailable: !r.disponible,
    gallery,
  });
}

// Normaliza los datos base una sola vez
CATALOG.sections.forEach(s => { s.items = s.items.map(normalizarItem); });

function fusionarSecciones(baseSections, filas) {
  const secciones = baseSections.map(s => ({ ...s, items: [...s.items] }));
  const accCycle = ['c', 'm', 'y'];

  filas.forEach(r => {
    if (!r || !r.titulo) return;
    const targetTitle = CAT_MAP[r.categoria] || r.categoria || 'Otros';
    let sec = secciones.find(s => s.title.toLowerCase() === targetTitle.toLowerCase());
    if (!sec) {
      sec = { title: targetTitle, acc: accCycle[secciones.length % 3], desc: '', items: [] };
      secciones.push(sec);
    }
    const item = desdeSupabase(r);
    const idx = sec.items.findIndex(x => x.id === item.id || slug(x.title) === item.id);
    if (idx >= 0) sec.items[idx] = { ...sec.items[idx], ...item };
    else sec.items.push(item);
  });

  return secciones;
}

function catalog() {
  return {
    q: '', cat: 'Todo', open: false, cur: { gallery: [], prices: [], colors: [], badges: [], oldPrice: '' },
    tab: 'design', i: 0, zoom: false, ox: 50, oy: 50, tx: 0, ACC,
    sections: CATALOG.sections,
    tabs: [{ k: 'design', l: 'Diseño digital' }, { k: 'real', l: 'Foto real' }],
    get cats() { return ['Todo', ...this.sections.map(s => s.title)]; },
    async init() {
      this.abrirDesdeHash();
      await this.cargarDesdeSupabase();
    },
    abrirDesdeHash() {
      const h = location.hash.slice(1);
      if (!h) return;
      const p = this.sections.flatMap(s => s.items).find(x => x.id === h);
      if (p && !p.unavailable) this.show(p);
    },
    async cargarDesdeSupabase() {
      if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/catalogo_publico?select=*&order=titulo.asc`, {
          headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        });
        if (!res.ok) return;
        const filas = await res.json();
        if (Array.isArray(filas) && filas.length) {
          this.sections = fusionarSecciones(CATALOG.sections, filas);
          if (!this.open) this.abrirDesdeHash();
        }
      } catch {
        // Si no hay red o Supabase está pausado, mantiene el catálogo base sin errores.
      }
    },
    get visible() {
      const q = this.q.trim().toLowerCase();
      return this.sections.filter(s => this.cat === 'Todo' || s.title === this.cat)
        .map(s => ({ ...s, items: s.items.filter(p => !q || (s.title + ' ' + p.title + ' ' + p.desc).toLowerCase().includes(q)) }))
        .filter(s => s.items.length);
    },
    n(t) { return this.cur.gallery.filter(g => kind(g) === t).length; },
    get imgs() { return this.cur.gallery.filter(g => kind(g) === this.tab); },
    get main() { return this.imgs[this.i]; },
    show(p) {
      this.cur = p; this.tab = this.n('design') ? 'design' : 'real';
      this.i = 0; this.zoom = false; this.open = true; setHash('#' + p.id);
    },
    close() { this.open = false; this.zoom = false; setHash(); },
    setTab(t) { if (this.n(t)) { this.tab = t; this.i = 0; this.zoom = false; } },
    go(i) { this.i = i; this.zoom = false; },
    step(d) { const l = this.imgs.length; if (l > 1) this.go((this.i + d + l) % l); },
    onKey(e) {
      if (!this.open) return;
      if (e.key === 'Escape') this.close();
      if (e.key === 'ArrowRight') this.step(1);
      if (e.key === 'ArrowLeft') this.step(-1);
    },
    pan(e) {
      if (!this.zoom) return;
      const r = e.currentTarget.getBoundingClientRect();
      this.ox = (e.clientX - r.left) / r.width * 100; this.oy = (e.clientY - r.top) / r.height * 100;
    },
    swipe(e) { const d = e.changedTouches[0].clientX - this.tx; if (!this.zoom && Math.abs(d) > 60) this.step(d < 0 ? 1 : -1); },
    wa(t) {
      const m = t ? `Hola, me interesa el producto: ${t}` : 'Hola, me interesa un producto de su catálogo en línea.';
      return `https://wa.me/${CATALOG.phone}?text=` + encodeURIComponent(m);
    },
  };
}

// Conexión de solo lectura al Catálogo Web Público en Supabase (cero costos ni notas internas).
const SUPABASE_URL = 'https://wojowjwiskswvulclpkz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_PDtAOlwU0V3RUWYldWi3Aw_hz9VxStC';

const DEFAULT_CONFIG = {
  nombre_sitio: 'Familia de Papel',
  titulo_hero: 'Hacemos tu idea realidad.',
  subtitulo_hero: 'Personalizamos cualquier producto de este catálogo con el diseño que tú elijas. Las imágenes son ejemplos: tú pones las reglas, solo envíanos tu diseño o idea.',
  nota_hero: 'Es posible que algunos productos no sean 100% idénticos a las imágenes.',
  logo_url: 'img/logoFamiPapelHor.png',
  logo_local: 'img/logoFamiPapelHor.png',
  hero_imagen_url: 'FamiliaDePapelInsta.png',
  telefono_whatsapp: '524778124210',
  telefono_visible: '477 812 4210',
  instagram: 'familia_de_papel_r',
  mensaje_whatsapp_base: 'Hola, me interesa un producto de su catálogo en línea.',
  banner_activo: false,
  banner_texto: '',
  banner_color: '#e3007b',
  footer_titulo: 'Información de venta',
  footer_texto: 'Tiempo de entrega de 3 a 5 días hábiles (según el producto), a partir de la confirmación y el anticipo.',
  copyright_texto: '© 2026 Familia de Papel. Todos los derechos reservados.',
  acento_primario: '#009fe3',
  acento_secundario: '#e3007b',
  acento_terciario: '#ffed00',
  tema_default: 'oscuro',
  permitir_cambiar_tema: true,
  mostrar_precios: true,
  mostrar_agotados: true,
  mostrar_boton_pdf: true,
  mostrar_whatsapp_flotante: true,
};

const kind = (g) => (/real|láser/i.test(g?.tag || '') ? 'real' : 'design');
const slug = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const setHash = (h) => {
  try {
    history.replaceState(null, '', h || location.pathname + location.search);
  } catch {}
};

const fmtMxn = (v) => '$' + Number(v || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const normColor = (c) => (window.FP_SWATCHES ? window.FP_SWATCHES.normalizeSwatch(c) : null);

function resolveAccent(acc, cfg) {
  if (!acc) return cfg.acento_primario || '#009fe3';
  if (acc === 'c') return cfg.acento_primario || '#009fe3';
  if (acc === 'm') return cfg.acento_secundario || '#e3007b';
  if (acc === 'y') return cfg.acento_terciario || '#ffed00';
  return acc;
}

function normalizeItem(raw) {
  const rawGal = Array.isArray(raw.gallery) ? raw.gallery : (Array.isArray(raw.Gallery) ? raw.Gallery : []);
  const gallery = rawGal
    .filter((g) => g && g.src)
    .map((g) => ({
      src: String(g.src).trim(),
      local: String(g.local || g.localSrc || '').trim(),
      tag: /real|láser/i.test(g.tag || '') ? 'Foto Real' : 'Diseño',
      caption: g.caption ? String(g.caption).trim() : '',
    }));

  const img = String(raw.img || raw.imagen_url || '').trim() || gallery[0]?.src || '';
  const local = String(raw.local || raw.imagen_local || '').trim() || gallery[0]?.local || '';
  if (img && !gallery.some((g) => g.src === img)) {
    gallery.unshift({ src: img, local, tag: 'Diseño', caption: '' });
  }

  const colors = (Array.isArray(raw.colors) ? raw.colors : [])
    .map(normColor)
    .filter(Boolean);

  const prices = Array.isArray(raw.prices) && raw.prices.length
    ? raw.prices
    : (raw.unavailable ? ['No disponible'] : ['Cotizar']);

  return {
    id: raw.id || raw.slug || slug(raw.title),
    title: String(raw.title || raw.titulo || '').trim(),
    desc: String(raw.desc || raw.descripcion || '').trim(),
    emoji: String(raw.emoji || '🛍️').trim() || '🛍️',
    img,
    local,
    colors,
    badges: Array.isArray(raw.badges) ? raw.badges.filter(Boolean) : [],
    prices,
    oldPrice: raw.oldPrice || '',
    unavailable: !!raw.unavailable,
    featured: !!(raw.featured || raw.destacado),
    gallery,
    realImg: gallery.find((g) => kind(g) === 'real') || null,
  };
}

function mapSupabaseProduct(r) {
  const unavailable = r.disponible === false;
  let prices = ['Cotizar'];
  if (unavailable) {
    prices = ['No disponible'];
  } else if (Array.isArray(r.precios_lineas) && r.precios_lineas.filter(Boolean).length) {
    prices = r.precios_lineas.filter(Boolean).map(String);
  } else if (r.precio_texto && String(r.precio_texto).trim()) {
    prices = [String(r.precio_texto).trim()];
  } else if (Number(r.precio_desde) > 0) {
    const d = Number(r.precio_desde);
    const h = Number(r.precio_hasta);
    prices = Number.isFinite(h) && h > d ? [`${fmtMxn(d)} - ${fmtMxn(h)}`] : [fmtMxn(d)];
  }

  const oldPrice = unavailable
    ? ''
    : (r.precio_anterior_texto && String(r.precio_anterior_texto).trim()
        ? String(r.precio_anterior_texto).trim()
        : (Number(r.precio_anterior) > 0 ? fmtMxn(r.precio_anterior) : ''));

  return normalizeItem({
    id: r.slug || slug(r.titulo) || String(r.id),
    title: r.titulo,
    desc: r.descripcion,
    emoji: r.emoji,
    img: r.imagen_url,
    local: r.imagen_local,
    colors: r.colores,
    badges: r.badges,
    prices,
    oldPrice,
    unavailable,
    featured: !!r.destacado,
    gallery: r.galeria,
  });
}

function mapFallbackSections(fallback, cfg) {
  return (fallback?.sections || []).map((s) => ({
    slug: s.slug || slug(s.title),
    title: s.title,
    icono: s.icono || '',
    acc: resolveAccent(s.acc, cfg),
    desc: s.desc || '',
    extras: s.extras && Array.isArray(s.extras.items) && s.extras.items.length ? s.extras : null,
    items: (s.items || []).map(normalizeItem),
  }));
}

function applyBranding(cfg, theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  if (cfg.acento_primario) root.style.setProperty('--c1', cfg.acento_primario);
  if (cfg.acento_secundario) root.style.setProperty('--c2', cfg.acento_secundario);
  if (cfg.acento_terciario) root.style.setProperty('--c3', cfg.acento_terciario);
  document.title = `Catálogo | ${cfg.nombre_sitio || 'Familia de Papel'}`;
}

function loadInitialTheme(cfg) {
  try {
    const saved = localStorage.getItem('fp-catalog-theme');
    if (saved === 'light' || saved === 'oscuro' || saved === 'dark') {
      return saved === 'light' ? 'light' : 'dark';
    }
  } catch {}
  return cfg.tema_default === 'claro' ? 'light' : 'dark';
}

function catalog() {
  const fallbackCfg = {
    ...DEFAULT_CONFIG,
    ...(typeof CATALOG !== 'undefined' && CATALOG.config ? CATALOG.config : {}),
    ...(typeof CATALOG !== 'undefined' && CATALOG.phone && !(CATALOG.config && CATALOG.config.telefono_whatsapp) ? { telefono_whatsapp: CATALOG.phone } : {}),
    ...(typeof CATALOG !== 'undefined' && CATALOG.instagram && !(CATALOG.config && CATALOG.config.instagram) ? { instagram: CATALOG.instagram } : {}),
  };
  const fallbackSections = typeof CATALOG !== 'undefined' ? mapFallbackSections(CATALOG, fallbackCfg) : [];
  const hasSupabase = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
  const initialTheme = loadInitialTheme(fallbackCfg);
  applyBranding(fallbackCfg, initialTheme);

  return {
    cfg: fallbackCfg,
    theme: initialTheme,
    loading: hasSupabase,
    source: hasSupabase ? 'supabase' : 'local', // local | supabase
    q: '',
    cat: 'Todo',
    soloDisp: false,
    soloDestacados: false,
    open: false,
    cur: { gallery: [], prices: [], colors: [], badges: [], oldPrice: '' },
    selectedColor: '',
    tab: 'design',
    i: 0,
    zoom: false,
    ox: 50,
    oy: 50,
    tx: 0,
    copied: false,
    lastFocus: null,
    sections: hasSupabase ? [] : fallbackSections,
    tabs: [
      { k: 'design', l: 'Diseño digital' },
      { k: 'real', l: 'Foto real' },
    ],

    get cats() {
      return [
        { slug: 'Todo', label: 'Todo', icono: '', acc: this.cfg.acento_primario || '#009fe3' },
        ...this.sections.map((s) => ({ slug: s.title, label: s.title, icono: s.icono, acc: s.acc })),
      ];
    },

    get hasFeatured() {
      return this.sections.some((s) => s.items.some((p) => p.featured));
    },

    get visible() {
      const q = this.q.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const clean = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return this.sections
        .filter((s) => this.cat === 'Todo' || s.title === this.cat)
        .map((s) => ({
          ...s,
          items: s.items.filter((p) => {
            if (!this.cfg.mostrar_agotados && p.unavailable) return false;
            if (this.soloDisp && p.unavailable) return false;
            if (this.soloDestacados && !p.featured) return false;
            if (!q) return true;
            const hay = clean([s.title, p.title, p.desc, ...(p.badges || []), ...(p.colors || []).map((c) => c.nombre)].join(' '));
            return hay.includes(q);
          }),
        }))
        .filter((s) => s.items.length);
    },

    get totalVisibleItems() {
      return this.visible.reduce((acc, s) => acc + s.items.length, 0);
    },

    async init() {
      if (!this.loading) {
        this.abrirDesdeHash();
        return;
      }
      await this.cargarDesdeSupabase();
    },

    usarRespaldo() {
      this.sections = fallbackSections;
      this.source = 'local';
      if (this.cat !== 'Todo' && !this.sections.some((s) => s.title === this.cat)) {
        this.cat = 'Todo';
      }
    },

    toggleTheme() {
      this.theme = this.theme === 'dark' ? 'light' : 'dark';
      applyBranding(this.cfg, this.theme);
      try {
        localStorage.setItem('fp-catalog-theme', this.theme);
      } catch {}
    },

    abrirDesdeHash() {
      const h = decodeURIComponent(location.hash.slice(1));
      if (!h) return;
      const p = this.sections.flatMap((s) => s.items).find((x) => x.id === h);
      if (p && !p.unavailable) this.show(p);
    },

    async cargarDesdeSupabase() {
      if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
        this.usarRespaldo();
        this.loading = false;
        if (!this.open) this.abrirDesdeHash();
        return;
      }
      this.loading = true;
      const headers = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 6000) : null;
      const opts = ctrl ? { headers, signal: ctrl.signal } : { headers };
      let cargado = false;
      try {
        const [rCfg, rSec, rProd] = await Promise.all([
          fetch(`${SUPABASE_URL}/rest/v1/catalogo_config?id=eq.principal&select=valor`, opts),
          fetch(`${SUPABASE_URL}/rest/v1/catalogo_secciones?select=*&order=orden.asc,titulo.asc`, opts),
          fetch(`${SUPABASE_URL}/rest/v1/vista_catalogo_publico?select=*&order=orden.asc,titulo.asc`, opts),
        ]);

        if (!rSec.ok || !rProd.ok) return;

        const [cfgRows, secRows, prodRows] = await Promise.all([
          rCfg.ok ? rCfg.json() : [],
          rSec.json(),
          rProd.json(),
        ]);

        if (Array.isArray(cfgRows) && cfgRows[0]?.valor) {
          this.cfg = { ...this.cfg, ...cfgRows[0].valor };
          const theme = this.cfg.permitir_cambiar_tema ? loadInitialTheme(this.cfg) : (this.cfg.tema_default === 'claro' ? 'light' : 'dark');
          this.theme = theme;
          applyBranding(this.cfg, theme);
        }

        if (Array.isArray(secRows) && Array.isArray(prodRows) && (secRows.length || prodRows.length)) {
          const porSec = {};
          const sinSec = [];
          for (const row of prodRows) {
            const item = mapSupabaseProduct(row);
            if (row.seccion_id) {
              (porSec[row.seccion_id] ||= []).push(item);
            } else {
              sinSec.push(item);
            }
          }

          const mapped = secRows.map((s) => ({
            slug: s.slug || slug(s.titulo),
            title: s.titulo,
            icono: s.icono || '',
            acc: resolveAccent(s.color_acento, this.cfg),
            desc: s.descripcion || '',
            extras: Array.isArray(s.extras_items) && s.extras_items.length
              ? { title: s.extras_titulo || 'También disponibles bajo pedido:', items: s.extras_items }
              : null,
            items: porSec[s.id] || [],
          }));

          if (sinSec.length) {
            mapped.push({
              slug: 'otros',
              title: 'Otros',
              icono: '🛍️',
              acc: this.cfg.acento_primario || '#009fe3',
              desc: '',
              extras: null,
              items: sinSec,
            });
          }

          this.sections = mapped;
          this.source = 'supabase';
          cargado = true;
          if (this.cat !== 'Todo' && !this.sections.some((s) => s.title === this.cat)) {
            this.cat = 'Todo';
          }
        }
      } catch {
        // Si falla la red o se agota el tiempo de espera, cae al respaldo estático.
      } finally {
        if (timer) clearTimeout(timer);
        if (!cargado) this.usarRespaldo();
        this.loading = false;
        if (!this.open) this.abrirDesdeHash();
      }
    },

    n(t) {
      return this.cur.gallery.filter((g) => kind(g) === t).length;
    },
    get imgs() {
      return this.cur.gallery.filter((g) => kind(g) === this.tab);
    },
    get main() {
      return this.imgs[this.i];
    },

    show(p, triggerEl) {
      this.lastFocus = triggerEl || document.activeElement;
      this.cur = p;
      this.selectedColor = p.colors?.length ? p.colors[0].nombre : '';
      this.tab = this.n('design') ? 'design' : 'real';
      this.i = 0;
      this.zoom = false;
      this.copied = false;
      this.open = true;
      setHash('#' + p.id);
      this.$nextTick(() => {
        this.$refs.closeBtn?.focus?.();
      });
    },

    close() {
      this.open = false;
      this.zoom = false;
      this.copied = false;
      setHash();
      const prev = this.lastFocus;
      this.lastFocus = null;
      if (prev && typeof prev.focus === 'function') {
        this.$nextTick(() => prev.focus());
      }
    },

    setTab(t) {
      if (this.n(t)) {
        this.tab = t;
        this.i = 0;
        this.zoom = false;
      }
    },

    go(i) {
      this.i = i;
      this.zoom = false;
    },

    step(d) {
      const l = this.imgs.length;
      if (l > 1) this.go((this.i + d + l) % l);
    },

    onKey(e) {
      if (!this.open) return;
      if (e.key === 'Escape') this.close();
      if (e.key === 'ArrowRight') this.step(1);
      if (e.key === 'ArrowLeft') this.step(-1);
    },

    pan(e) {
      if (!this.zoom) return;
      const r = e.currentTarget.getBoundingClientRect();
      this.ox = ((e.clientX - r.left) / r.width) * 100;
      this.oy = ((e.clientY - r.top) / r.height) * 100;
    },

    swipe(e) {
      const d = e.changedTouches[0].clientX - this.tx;
      if (!this.zoom && Math.abs(d) > 60) this.step(d < 0 ? 1 : -1);
    },

    async copyLink() {
      try {
        await navigator.clipboard.writeText(location.href);
        this.copied = true;
        setTimeout(() => { this.copied = false; }, 2200);
      } catch {}
    },

    wa(title, color) {
      const base = this.cfg.mensaje_whatsapp_base || 'Hola, me interesa un producto de su catálogo en línea.';
      let m = title ? `Hola, me interesa el producto: ${title}` : base;
      if (title && color) m += ` (Color / acabado: ${color})`;
      const phone = String(this.cfg.telefono_whatsapp || '524778124210').replace(/\D/g, '');
      return `https://wa.me/${phone}?text=${encodeURIComponent(m)}`;
    },

    swatchStyle(c) {
      return window.FP_SWATCHES ? window.FP_SWATCHES.swatchStyle(c) : 'background:#d1d5db';
    },

    resetFilters() {
      this.q = '';
      this.cat = 'Todo';
      this.soloDisp = false;
      this.soloDestacados = false;
    },
  };
}

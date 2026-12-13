/* Funciones compartidas entre la tienda y el panel. */
(function () {
  const cfg = window.TIENDA_CONFIG || {};
  const configured = /^https:\/\/.+\.supabase\.co\/?$/.test(cfg.SUPABASE_URL || '') && (cfg.SUPABASE_ANON_KEY || '').length > 20;

  const DEFAULTS = {
    store_name: 'Tidy Den',
    hero_title: 'Todo lo que buscas, en un solo lugar',
    hero_subtitle: 'Productos seleccionados con calidad y al mejor precio. Escríbenos y te lo apartamos.',
    currency: 'Q', whatsapp: '', instagram: '', facebook: '', tiktok: '',
    address: '', hours: 'Lunes a sábado, 9:00 a 19:00', email_contact: '',
    color1: '#7c5cff', color2: '#ff4d8d', theme: 'moderno',
  };

  /* Estilos de la tienda que se eligen en el panel (Ajustes).
     c1/c2 = colores sugeridos; bg/card/text/line/font/r = datos para la vista previa. */
  const THEMES = {
    moderno:   { name: 'Moderno', desc: 'Oscuro, neón y con mucha animación.', c1: '#7c5cff', c2: '#ff4d8d', bg: '#0a0a10', card: '#15151f', text: '#f2f2f7', line: '#ffffff1f', font: 'Syne, sans-serif', r: '10px', fonts: '' },
    comodo:    { name: 'Cómodo', desc: 'Claro, cálido y fácil de leer.', c1: '#d9734e', c2: '#e9a23b', bg: '#faf6f0', card: '#ffffff', text: '#2b2621', line: '#2b26211f', font: 'Nunito, sans-serif', r: '12px', fonts: 'family=Nunito:wght@400;600;700;800' },
    elegante:  { name: 'Elegante', desc: 'Negro y dorado, con letra clásica.', c1: '#c9a45c', c2: '#ecd9a8', bg: '#0b0a09', card: '#171513', text: '#f3ede2', line: '#d4b98340', font: "'Playfair Display', Georgia, serif", r: '2px', fonts: 'family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500' },
    llamativo: { name: 'Llamativo', desc: 'Colores fuertes y bordes gruesos.', c1: '#ff2e88', c2: '#ff7a00', bg: '#fff4d6', card: '#ffffff', text: '#111111', line: '#111111', font: 'Anton, Impact, sans-serif', r: '8px', fonts: 'family=Anton' },
    minimal:   { name: 'Minimalista', desc: 'Blanco, limpio y sin distracciones.', c1: '#1a1a1a', c2: '#7a7a7a', bg: '#ffffff', card: '#f4f4f4', text: '#111111', line: '#e5e5e5', font: 'Manrope, sans-serif', r: '8px', fonts: '' },
  };
  const themeKey = k => Object.prototype.hasOwnProperty.call(THEMES, k) ? k : 'moderno';

  function loadThemeFont(k) {
    const f = THEMES[themeKey(k)].fonts;
    if (!f || document.getElementById('font-' + k)) return;
    const l = document.createElement('link');
    l.id = 'font-' + k; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?' + f + '&display=swap';
    document.head.appendChild(l);
  }

  function applyTheme(s) {
    const k = themeKey(s.theme);
    loadThemeFont(k);
    document.documentElement.dataset.theme = k;
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = THEMES[k].bg;
    try { localStorage.setItem('td-theme', k); } catch (e) { /* sin almacenamiento */ }
    return k;
  }

  const sb = configured
    ? window.supabase.createClient(cfg.SUPABASE_URL.replace(/\/$/, ''), cfg.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeColor = (c, fb) => /^#[0-9a-f]{6}$/i.test(c || '') ? c : fb;
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';

  async function loadSettings() {
    const s = { ...DEFAULTS };
    if (!sb) return s;
    const { data, error } = await sb.from('settings').select('k,v');
    if (!error) data.forEach(r => { if (r.k in s) s[r.k] = r.v ?? ''; });
    return s;
  }

  function money(n, s) {
    return (s.currency || 'Q') + ' ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function imageUrl(path) {
    if (!path) return '';
    if (/^https?:\/\//.test(path) || path.startsWith('data:')) return path;
    return sb ? sb.storage.from('productos').getPublicUrl(path).data.publicUrl : '';
  }

  function applyColors(s) {
    document.documentElement.style.setProperty('--c1', safeColor(s.color1, DEFAULTS.color1));
    document.documentElement.style.setProperty('--c2', safeColor(s.color2, DEFAULTS.color2));
  }

  window.Tienda = { sb, configured, DEFAULTS, THEMES, themeKey, loadThemeFont, applyTheme, esc, safeColor, safeUrl, loadSettings, money, imageUrl, applyColors };
})();

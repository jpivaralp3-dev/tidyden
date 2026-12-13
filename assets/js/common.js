/* Funciones compartidas entre la tienda y el panel. */
(function () {
  const cfg = window.TIENDA_CONFIG || {};
  const configured = /^https:\/\/.+\.supabase\.co\/?$/.test(cfg.SUPABASE_URL || '') && (cfg.SUPABASE_ANON_KEY || '').length > 20;

  const DEFAULTS = {
    store_name: 'Mi Tienda',
    hero_title: 'Todo lo que buscas, en un solo lugar',
    hero_subtitle: 'Productos seleccionados con calidad y al mejor precio. Escríbenos y te lo apartamos.',
    currency: 'Q', whatsapp: '', instagram: '', facebook: '', tiktok: '',
    address: '', hours: 'Lunes a sábado, 9:00 a 19:00', email_contact: '',
    color1: '#7c5cff', color2: '#ff4d8d',
  };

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

  window.Tienda = { sb, configured, DEFAULTS, esc, safeColor, safeUrl, loadSettings, money, imageUrl, applyColors };
})();

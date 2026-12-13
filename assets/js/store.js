/* =====================================================
   TIENDA PÚBLICA: carga los datos de Supabase,
   dibuja la página y activa las animaciones.
   ===================================================== */
(async function () {
  'use strict';
  const T = window.Tienda;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = T.esc;

  /* ---------- 1. Cargar datos ---------- */
  let S = { ...T.DEFAULTS }, rows = [];
  if (T.configured) {
    try {
      S = await T.loadSettings();
      const { data, error } = await T.sb.from('products').select('*').eq('active', true)
        .order('featured', { ascending: false }).order('created_at', { ascending: false });
      if (error) throw error;
      rows = data;
    } catch (err) { console.error('Error cargando la tienda:', err); }
  } else {
    $('#demo-banner').hidden = false;
    rows = demoProducts();
    S.whatsapp = '50200000000';
  }
  T.applyColors(S);
  T.applyTheme(S);

  const products = rows.map(r => ({
    id: r.id, name: r.name, desc: r.description || '', cat: r.category || 'General',
    price: +r.price, priceTxt: T.money(r.price, S),
    oldTxt: r.old_price ? T.money(r.old_price, S) : '',
    off: r.old_price ? Math.round((1 - r.price / r.old_price) * 100) : 0,
    stock: +r.stock, featured: !!r.featured,
    imgs: (r.images || []).map(T.imageUrl).filter(Boolean),
    created: new Date(r.created_at).getTime(),
  }));
  const byId = Object.fromEntries(products.map(p => [p.id, p]));
  const featured = products.filter(p => p.featured);
  const categories = [...new Set(products.map(p => p.cat))].sort((a, b) => a.localeCompare(b, 'es'));

  /* ---------- 2. Dibujar la página ---------- */
  document.title = `${S.store_name} · ${S.hero_title}`;
  $('meta[name=description]').content = S.hero_subtitle;
  $$('[data-s]').forEach(el => el.textContent = S[el.dataset.s] || '');
  $('#loader-name').innerHTML = [...S.store_name].map((ch, i) => `<span style="--i:${i}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('');
  $('#year').textContent = new Date().getFullYear();
  $('#stat-products').dataset.count = products.length;
  $('#stat-cats').dataset.count = categories.length;

  const wa = (S.whatsapp || '').replace(/\D/g, '');
  $$('.wa-link').forEach(a => wa ? a.href = 'https://wa.me/' + wa : a.remove());

  // Tarjetas flotantes de la portada
  const heroItems = [...featured, ...products].filter((p, i, arr) => p.imgs.length && arr.indexOf(p) === i).slice(0, 3);
  $('#hero-visual').innerHTML = heroItems.length
    ? heroItems.map((p, i) => `<div class="float-card fc${i}" data-open="${p.id}" data-depth="${(i + 1) * 12}">
        <img src="${esc(p.imgs[0])}" alt="${esc(p.name)}"><div><b>${esc(p.name)}</b><span>${esc(p.priceTxt)}</span></div></div>`).join('')
    : '<div class="orb" data-depth="20"></div>';

  // Cinta de categorías
  if (categories.length) $('#track').innerHTML = Array(4).fill(categories.map(c => `<span>${esc(c)}</span><i>✦</i>`).join('')).join('');
  else $('#marquee').remove();

  // Destacados
  if (featured.length) $('#carousel').innerHTML = featured.map(card).join('');
  else { $('#destacados').remove(); $('#nav-dest').remove(); }

  // Catálogo
  if (categories.length) $('#chips').innerHTML = `<button class="chip on" data-cat="*">Todo</button>` + categories.map(c => `<button class="chip" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
  $('#grid').innerHTML = products.map(card).join('');
  $('#empty').hidden = products.length > 0;

  // Contacto
  $('#contact-info').innerHTML = [
    S.address && `<span>📍 ${esc(S.address)}</span>`,
    S.hours && `<span>🕒 ${esc(S.hours)}</span>`,
    S.email_contact && `<a href="mailto:${esc(S.email_contact)}">✉️ ${esc(S.email_contact)}</a>`,
  ].filter(Boolean).join('');
  $('#contact-cta').innerHTML = (wa ? `<a class="btn magnetic" href="https://wa.me/${wa}" target="_blank" rel="noopener">Escribir por WhatsApp</a>` : '')
    + [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok']]
      .filter(([k]) => T.safeUrl(S[k])).map(([k, n]) => `<a class="btn ghost" href="${esc(S[k])}" target="_blank" rel="noopener">${n}</a>`).join('');

  function stockLabel(n) {
    if (n <= 0) return ['Agotado', 'out'];
    if (n <= 5) return [`¡Últimas ${n}!`, 'low'];
    return ['Disponible', 'ok'];
  }
  function card(p, i) {
    const [label, cls] = stockLabel(p.stock);
    const img = p.imgs.length
      ? `<img src="${esc(p.imgs[0])}" alt="${esc(p.name)}" loading="lazy">` + (p.imgs[1] ? `<img class="alt" src="${esc(p.imgs[1])}" alt="" loading="lazy">` : '')
      : `<div class="ph">${esc(p.name.charAt(0))}</div>`;
    return `<article class="card reveal" style="--d:${(i % 4) * 80}ms" tabindex="0" data-id="${p.id}" data-cat="${esc(p.cat)}" data-name="${esc((p.name + ' ' + p.cat).toLowerCase())}" data-price="${p.price}" data-created="${p.created}">
      <div class="card-img">${img}${p.off > 0 ? `<span class="badge sale">-${p.off}%</span>` : ''}${p.stock <= 0 ? '<span class="badge out">Agotado</span>' : ''}<span class="view">Ver producto</span></div>
      <div class="card-body"><small>${esc(p.cat)}</small><h3>${esc(p.name)}</h3>
      <div class="price"><b>${esc(p.priceTxt)}</b>${p.oldTxt ? `<s>${esc(p.oldTxt)}</s>` : ''}</div>
      <span class="stock ${cls}">${label}</span>${p.stock > 0 ? `<button class="add-btn" data-add="${p.id}" aria-label="Agregar ${esc(p.name)} al carrito" title="Agregar al carrito">+</button>` : ''}</div></article>`;
  }

  /* ---------- 3. Animaciones ---------- */
  const fine = matchMedia('(pointer:fine)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  setTimeout(() => $('#loader').classList.add('done'), 600);

  $$('.split').forEach(el => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = '';
    words.forEach((w, i) => {
      const o = document.createElement('span'); o.className = 'w';
      const n = document.createElement('span'); n.textContent = w; n.style.setProperty('--i', i);
      o.append(n); el.append(o, ' ');
    });
  });

  const io = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal, .split').forEach(el => io.observe(el));

  const countIO = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    const el = en.target, end = +el.dataset.count, t0 = performance.now();
    const tick = now => { const k = Math.min(1, (now - t0) / 1400); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick); countIO.unobserve(el);
  }));
  $$('[data-count]').forEach(el => countIO.observe(el));

  const nav = $('.nav'), bar = $('.progress');
  let lastY = 0;
  addEventListener('scroll', () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
    nav.classList.toggle('hide', y > lastY && y > 300 && !nav.classList.contains('open'));
    lastY = y;
  }, { passive: true });

  const secIO = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) $$('.links a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id));
  }), { threshold: .35 });
  $$('section[id]').forEach(s => secIO.observe(s));

  $('.burger').addEventListener('click', () => nav.classList.toggle('open'));
  $$('.links a').forEach(a => a.addEventListener('click', () => nav.classList.remove('open')));

  if (fine && !calm) {
    const glow = $('.cursor-glow');
    addEventListener('mousemove', e => { glow.style.left = e.clientX + 'px'; glow.style.top = e.clientY + 'px'; });
    const hero = $('.hero');
    hero.addEventListener('mousemove', e => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      $$('[data-depth]', hero).forEach(el => {
        const d = +el.dataset.depth;
        el.style.transform = `translate(${-x * d}px, ${-y * d}px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
      });
    });
    document.addEventListener('mousemove', e => {
      const c = e.target.closest('.card.in');
      $$('.card.tilt').forEach(x => { if (x !== c) { x.classList.remove('tilt'); x.style.transform = ''; } });
      if (!c) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.classList.add('tilt');
      c.style.transition = 'transform .15s, box-shadow .4s, border-color .4s';
      c.style.transform = `perspective(900px) rotateY(${(x - .5) * 10}deg) rotateX(${(.5 - y) * 10}deg) translateY(-6px)`;
      c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
    });
    $$('.magnetic').forEach(b => {
      b.addEventListener('mousemove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px, ${(e.clientY - r.top - r.height / 2) * .35}px)`;
      });
      b.addEventListener('mouseleave', () => b.style.transform = '');
    });
  }

  /* ---------- 4. Filtros, búsqueda y orden ---------- */
  const grid = $('#grid'), cards = $$('.card', grid), original = cards.slice();
  let cat = '*';
  const apply = () => {
    const q = $('#q').value.toLowerCase().trim();
    let shown = 0;
    cards.forEach(c => {
      const ok = (cat === '*' || c.dataset.cat === cat) && (!q || c.dataset.name.includes(q));
      if (ok && c.classList.contains('hide')) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
      c.classList.toggle('hide', !ok);
      if (ok) { shown++; c.classList.add('in'); }
    });
    $('#none').hidden = shown > 0 || !cards.length;
  };
  $$('.chip').forEach(ch => ch.addEventListener('click', () => {
    $$('.chip').forEach(x => x.classList.toggle('on', x === ch)); cat = ch.dataset.cat; apply();
  }));
  $('#q').addEventListener('input', apply);
  $('#sort').addEventListener('change', e => {
    const v = e.target.value;
    const sorted = v === 'default' ? original.slice() : cards.slice().sort((a, b) =>
      v === 'low' ? a.dataset.price - b.dataset.price : v === 'high' ? b.dataset.price - a.dataset.price : b.dataset.created - a.dataset.created);
    sorted.forEach(c => { grid.append(c); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop', 'in'); });
  });
  $$('[data-scroll]').forEach(b => b.addEventListener('click', () => {
    const car = $('#carousel'); car.scrollBy({ left: +b.dataset.scroll * car.clientWidth * .8, behavior: 'smooth' });
  }));

  /* ---------- 5. Ventana de producto ---------- */
  const modal = $('#modal'), mainImg = $('#m-main'), thumbs = $('#m-thumbs');
  let current = null, idx = 0;

  const showImg = i => {
    if (!current) return;
    mainImg.classList.remove('zoom');
    if (!current.imgs.length) { mainImg.innerHTML = `<div class="ph">${esc(current.name.charAt(0))}</div>`; return; }
    idx = (i + current.imgs.length) % current.imgs.length;
    const img = new Image(); img.src = current.imgs[idx]; img.alt = current.name;
    mainImg.replaceChildren(img);
    $$('img', thumbs).forEach((t, k) => t.classList.toggle('on', k === idx));
  };

  function openProduct(id) {
    const p = byId[id]; if (!p) return;
    current = p;
    $('#m-cat').textContent = p.cat;
    $('#m-name').textContent = p.name;
    $('#m-price').textContent = p.priceTxt;
    $('#m-old').textContent = p.oldTxt;
    const off = $('#m-off'); off.textContent = p.off > 0 ? `-${p.off}%` : ''; off.style.display = p.off > 0 ? '' : 'none';
    const st = $('#m-stock');
    const [label, cls] = p.stock <= 0 ? ['Agotado', 'out'] : p.stock <= 5 ? [`¡Solo quedan ${p.stock}!`, 'low'] : ['Disponible', 'ok'];
    st.textContent = label; st.className = 'stock ' + cls;
    $('#m-desc').textContent = p.desc;
    $('#m-add').style.display = p.stock > 0 ? '' : 'none';
    const w = $('#m-wa');
    if (wa) {
      const msg = p.stock > 0 ? `¡Hola! Me interesa: ${p.name} (${p.priceTxt}). ¿Está disponible?` : `¡Hola! ¿Cuándo vuelven a tener: ${p.name}?`;
      w.href = `https://wa.me/${wa}?text=${encodeURIComponent(msg)}`;
      w.textContent = p.stock > 0 ? 'Preguntar 💬' : 'Avísame cuando llegue 🔔';
      w.classList.toggle('ghost', p.stock > 0);
      w.style.display = '';
    } else w.style.display = 'none';
    thumbs.innerHTML = '';
    p.imgs.forEach((src, k) => { const t = new Image(); t.src = src; t.alt = ''; t.addEventListener('click', () => showImg(k)); thumbs.append(t); });
    $$('.g-nav').forEach(b => b.style.display = p.imgs.length > 1 ? '' : 'none');
    showImg(0);
    modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lock');
    history.replaceState(null, '', '#p-' + p.id);
    $('.modal-x').focus({ preventScroll: true });
  }
  function closeProduct() {
    modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lock');
    history.replaceState(null, '', location.pathname + location.search);
    current = null;
  }

  document.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) { e.preventDefault(); addToCart(add.dataset.add, 1, add); return; }
    const c = e.target.closest('.card, [data-open]');
    if (c) openProduct(c.dataset.id || c.dataset.open);
    if (e.target.closest('[data-close]')) closeProduct();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.classList?.contains('card')) openProduct(e.target.dataset.id);
    if (!current) return;
    if (e.key === 'Escape') closeProduct();
    if (e.key === 'ArrowRight') showImg(idx + 1);
    if (e.key === 'ArrowLeft') showImg(idx - 1);
  });
  $('.g-nav.prev').addEventListener('click', () => showImg(idx - 1));
  $('.g-nav.next').addEventListener('click', () => showImg(idx + 1));
  mainImg.addEventListener('click', () => { if (current?.imgs.length) mainImg.classList.toggle('zoom'); });
  mainImg.addEventListener('mousemove', e => {
    const img = $('img', mainImg); if (!img || !mainImg.classList.contains('zoom')) return;
    const r = mainImg.getBoundingClientRect();
    img.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`;
  });
  let sx = 0;
  mainImg.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
  mainImg.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 45) showImg(idx + (dx < 0 ? 1 : -1)); });
  $('#m-share').addEventListener('click', async () => {
    const url = location.href;
    if (navigator.share) { try { await navigator.share({ title: current.name, url }); } catch (_) {} return; }
    try { await navigator.clipboard.writeText(url); toast('¡Enlace copiado!'); } catch (_) { toast(url); }
  });
  const m = location.hash.match(/^#p-(\d+)$/);
  if (m) setTimeout(() => openProduct(+m[1]), 700);

  $('#m-add').addEventListener('click', () => { if (current) addToCart(current.id, 1, $('#m-add')); });

  /* ---------- 6. Carrito de compras ---------- */
  // Se guarda en este navegador. El pedido se envía por WhatsApp (no hay cobro en línea).
  const CART_KEY = 'td-cart';
  const cartEl = $('#cart'), cartBtn = $('#cart-open');
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (_) { cart = []; }
  // Limpia lo que ya no existe, está agotado o supera las existencias
  cart = (Array.isArray(cart) ? cart : []).map(it => ({ id: String(it.id), qty: Math.floor(+it.qty || 0) }))
    .filter(it => byId[it.id] && byId[it.id].stock > 0 && it.qty > 0)
    .map(it => ({ ...it, qty: Math.min(it.qty, byId[it.id].stock) }));

  const saveCart = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (_) {} };
  const cartCount = () => cart.reduce((n, it) => n + it.qty, 0);
  const cartTotal = () => cart.reduce((s, it) => s + byId[it.id].price * it.qty, 0);

  function addToCart(id, n, from) {
    id = String(id); const p = byId[id]; if (!p || p.stock <= 0) return;
    const it = cart.find(x => x.id === id);
    const have = it ? it.qty : 0;
    if (have >= p.stock) return toast(`Solo hay ${p.stock} disponible${p.stock > 1 ? 's' : ''} 😊`);
    if (it) it.qty = Math.min(p.stock, it.qty + n); else cart.push({ id, qty: Math.min(p.stock, n) });
    saveCart(); renderCart();
    cartBtn.classList.remove('bump'); void cartBtn.offsetWidth; cartBtn.classList.add('bump');
    if (from) { from.classList.remove('added'); void from.offsetWidth; from.classList.add('added'); }
    toast(`🛒 ${p.name} agregado`);
  }
  function setQty(id, q) {
    const it = cart.find(x => x.id === id); if (!it) return;
    const max = byId[id].stock;
    if (q > max) toast(`Solo hay ${max} disponible${max > 1 ? 's' : ''} 😊`);
    it.qty = Math.max(0, Math.min(max, q));
    if (!it.qty) cart = cart.filter(x => x.id !== id);
    saveCart(); renderCart();
  }

  function orderMessage() {
    const lines = cart.map(it => { const p = byId[it.id]; return `• ${it.qty} × ${p.name} — ${T.money(p.price * it.qty, S)}`; });
    const name = $('#cart-name').value.trim(), note = $('#cart-note').value.trim();
    const out = [`¡Hola! Quiero hacer este pedido en ${S.store_name}:`, '', ...lines, '', `Total: ${T.money(cartTotal(), S)}`];
    if (name) out.push(`Nombre: ${name}`);
    if (note) out.push(`Nota: ${note}`);
    return out.join('\n');
  }
  function updateSendLink() {
    const send = $('#cart-send');
    if (wa && cart.length) send.href = `https://wa.me/${wa}?text=${encodeURIComponent(orderMessage())}`;
  }

  function renderCart() {
    const n = cartCount(), count = $('#cart-count');
    count.textContent = n > 99 ? '99+' : n; count.hidden = n === 0;
    cartBtn.setAttribute('aria-label', n ? `Abrir carrito (${n} producto${n > 1 ? 's' : ''})` : 'Abrir carrito');
    $('#cart-empty').hidden = cart.length > 0;
    $('#cart-foot').hidden = cart.length === 0;
    $('#cart-items').innerHTML = cart.map(it => {
      const p = byId[it.id];
      const img = p.imgs[0] ? `<img src="${esc(p.imgs[0])}" alt="" loading="lazy">` : `<div class="ph">${esc(p.name.charAt(0))}</div>`;
      return `<div class="cart-item" data-item="${esc(it.id)}">
        <div class="ci-img">${img}</div>
        <div class="ci-info"><b>${esc(p.name)}</b><span>${esc(p.priceTxt)} c/u</span>
          <div class="ci-qty"><button data-dec aria-label="Quitar uno">−</button><span>${it.qty}</span><button data-inc aria-label="Agregar uno" ${it.qty >= p.stock ? 'disabled' : ''}>+</button></div></div>
        <div class="ci-side"><b>${esc(T.money(p.price * it.qty, S))}</b><button class="ci-del" data-del aria-label="Eliminar ${esc(p.name)}">Eliminar</button></div>
      </div>`;
    }).join('');
    $('#cart-total').textContent = T.money(cartTotal(), S);
    $('#cart-send').style.display = wa ? '' : 'none';
    $('#cart-hint').textContent = wa ? 'Te confirmaremos disponibilidad y forma de entrega por WhatsApp.' : 'La tienda aún no tiene WhatsApp configurado para recibir pedidos.';
    updateSendLink();
  }

  function openCart() {
    if (current) closeProduct();
    cartEl.classList.add('open'); cartEl.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lock');
    $('.cart-x').focus({ preventScroll: true });
  }
  function closeCart() {
    cartEl.classList.remove('open'); cartEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lock');
  }

  cartBtn.addEventListener('click', openCart);
  cartEl.addEventListener('click', e => {
    if (e.target.closest('[data-cart-close]')) return closeCart();
    const row = e.target.closest('[data-item]'); if (!row) return;
    const id = row.dataset.item, it = cart.find(x => x.id === id); if (!it) return;
    if (e.target.closest('[data-inc]')) setQty(id, it.qty + 1);
    else if (e.target.closest('[data-dec]')) setQty(id, it.qty - 1);
    else if (e.target.closest('[data-del]')) setQty(id, 0);
  });
  $('#cart-name').addEventListener('input', updateSendLink);
  $('#cart-note').addEventListener('input', updateSendLink);
  $('#cart-send').addEventListener('click', () => { updateSendLink(); toast('Abriendo WhatsApp… 💬'); });
  $('#cart-clear').addEventListener('click', () => { if (confirm('¿Vaciar el carrito?')) { cart = []; saveCart(); renderCart(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && cartEl.classList.contains('open')) closeCart(); });
  addEventListener('storage', e => { if (e.key === CART_KEY) { try { cart = JSON.parse(e.newValue || '[]').filter(it => byId[it.id]); } catch (_) {} renderCart(); } });
  renderCart();

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------- Productos de ejemplo (solo modo demo) ---------- */
  function demoProducts() {
    const img = (a, b, t) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><defs><linearGradient id="g" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="800" height="800" fill="url(#g)"/><text x="400" y="430" font-family="sans-serif" font-size="90" font-weight="bold" fill="#fff" fill-opacity=".9" text-anchor="middle">${t}</text></svg>`);
    const now = Date.now();
    return [
      { id: 1, name: 'Audífonos inalámbricos', description: 'Sonido envolvente y graves potentes.\nBatería de 30 horas.', category: 'Electrónica', price: 450, old_price: 600, stock: 12, featured: true, images: [img('#7c5cff', '#38d9ff', 'Audio'), img('#38d9ff', '#7c5cff', 'Audio 2')], created_at: now },
      { id: 2, name: 'Reloj inteligente', description: 'Mide pasos, sueño y ritmo cardiaco.', category: 'Electrónica', price: 899, stock: 2, featured: true, images: [img('#ff4d8d', '#ffb547', 'Reloj')], created_at: now - 1e6 },
      { id: 3, name: 'Lámpara nórdica', description: 'Luz cálida para tu sala.', category: 'Hogar', price: 220, stock: 0, featured: true, images: [img('#ffb547', '#ff5470', 'Lámpara')], created_at: now - 2e6 },
      { id: 4, name: 'Chumpa de mezclilla', description: 'Tallas S a XL.', category: 'Ropa', price: 350, stock: 20, featured: false, images: [img('#2fd18b', '#3a6bff', 'Chumpa')], created_at: now - 3e6 },
    ];
  }
})();

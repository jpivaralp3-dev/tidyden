/* =====================================================
   PANEL ADMINISTRATIVO (una sola página)
   Registro, confirmación por correo, login, productos,
   inventario, fotos y ajustes, todo con Supabase.
   ===================================================== */
(async function () {
  'use strict';
  const T = window.Tienda, sb = T.sb, esc = T.esc;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = $('#root');
  const ADMIN_URL = location.origin + location.pathname;
  const MAX_IMAGES = 8, MAX_MB = 8, IDLE_MINUTES = 30;
  const IMG_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

  let S = await T.loadSettings();
  let user = null, adminName = '';
  T.applyColors(S);

  /* ================= Utilidades ================= */
  const alertBox = (type, msg) => `<div class="alert alert-${type}">${esc(msg)}</div>`;
  const passProblem = p => p.length < 8 ? 'La contraseña debe tener al menos 8 caracteres.'
    : !/[A-Za-z]/.test(p) || !/\d/.test(p) ? 'La contraseña debe tener letras y números.' : null;
  const busy = (btn, on, txt) => { btn.disabled = on; if (on) { btn.dataset.t = btn.textContent; btn.textContent = txt || 'Un momento…'; } else btn.textContent = btn.dataset.t || btn.textContent; };
  const translate = m => {
    m = String(m || '');
    if (/invalid login credentials/i.test(m)) return 'Usuario o contraseña incorrectos.';
    if (/email not confirmed/i.test(m)) return 'Tu cuenta aún no está confirmada. Revisa tu correo.';
    if (/already registered|already been registered/i.test(m)) return 'Ese correo ya está registrado.';
    if (/rate limit|too many|security purposes/i.test(m)) return 'Demasiados intentos. Espera unos minutos e intenta de nuevo.';
    if (/signups not allowed|signup is disabled/i.test(m)) return 'El registro está cerrado.';
    if (/row-level security|permission denied/i.test(m)) return 'No tienes permiso para hacer esto.';
    if (/should be different/i.test(m)) return 'La nueva contraseña debe ser distinta a la anterior.';
    if (/failed to fetch|network/i.test(m)) return 'No hay conexión con el servidor. Revisa tu internet.';
    return m;
  };

  function strengthMeter(scope) {
    $$('[data-strength]', scope).forEach(inp => {
      const bar = inp.closest('label').nextElementSibling.querySelector('i');
      inp.addEventListener('input', () => {
        const v = inp.value; let s = 0;
        if (v.length >= 8) s++; if (v.length >= 12) s++;
        if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++;
        if (/\d/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++;
        bar.style.width = s / 5 * 100 + '%';
        bar.style.background = ['#ff5470', '#ff5470', '#ffb547', '#ffd447', '#2fd18b', '#2fd18b'][s];
      });
    });
  }

  /* ================= Pantallas de acceso ================= */
  function authView(title, html) {
    document.body.className = 'auth-body';
    document.title = title + ' · Panel';
    root.innerHTML = `<div class="auth-bg"><span></span><span></span></div>
      <main class="auth-card"><div class="auth-logo"><img class="logo-img" src="../assets/img/logo-180.png" alt="" width="44" height="44">${esc(S.store_name)}</div><h1>${esc(title)}</h1>${html}</main>`;
    strengthMeter(root);
    $$('.eye', root).forEach(b => b.addEventListener('click', () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; }));
    $$('[data-go]', root).forEach(a => a.addEventListener('click', e => { e.preventDefault(); ({ login: showLogin, forgot: showForgot, register: showRegister })[a.dataset.go](); }));
  }

  function showSetup() {
    authView('Falta conectar Supabase', `
      <p class="muted">Este panel necesita una base de datos gratuita en Supabase para guardar tus productos, tu cuenta y tus fotos.</p>
      <ol class="steps">
        <li>Crea una cuenta en <b>supabase.com</b> y un proyecto nuevo.</li>
        <li>En <b>SQL Editor</b>, pega y ejecuta el archivo <b>supabase/setup.sql</b>.</li>
        <li>En <b>Project Settings → API</b>, copia la <b>Project URL</b> y la <b>anon public key</b>.</li>
        <li>Pégalas en <b>assets/js/config.js</b> y recarga esta página.</li>
      </ol>
      <p class="muted">Los pasos detallados están en el archivo <b>LEEME.md</b>.</p>`);
  }

  async function showEntry(msg) {
    const { data: exists, error } = await sb.rpc('admin_exists');
    if (error) return authView('Error de conexión', alertBox('err', 'No se pudo conectar con la base de datos. ¿Ejecutaste supabase/setup.sql? (' + translate(error.message) + ')'));
    exists ? showLogin(msg) : showRegister(msg);
  }

  function showRegister(msg) {
    authView('Crear cuenta de administrador', `
      <p class="muted">Esto se hace una sola vez. La primera cuenta confirmada será la única con acceso al panel.</p>
      ${msg || ''}<div id="err"></div>
      <form class="form" id="f" autocomplete="off">
        <label>Nombre de usuario <input name="username" required minlength="3" maxlength="40" pattern="[A-Za-z0-9_.\\-]{3,40}"></label>
        <label>Correo electrónico <input type="email" name="email" required></label>
        <label>Contraseña <input type="password" name="password" required minlength="8" data-strength autocomplete="new-password"></label>
        <div class="strength"><i></i></div>
        <label>Repite la contraseña <input type="password" name="password2" required minlength="8" autocomplete="new-password"></label>
        <button class="btn">Crear cuenta</button>
      </form>
      <p class="center"><a href="#" data-go="login">Ya tengo cuenta</a></p>`);
    $('#f').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, d = Object.fromEntries(new FormData(f)), btn = $('button', f), errs = [];
      d.username = d.username.trim(); d.email = d.email.trim();
      if (!/^[A-Za-z0-9_.-]{3,40}$/.test(d.username)) errs.push('El usuario debe tener de 3 a 40 caracteres: letras, números, punto, guion o guion bajo.');
      const p = passProblem(d.password); if (p) errs.push(p);
      if (d.password !== d.password2) errs.push('Las contraseñas no coinciden.');
      if (errs.length) return $('#err').innerHTML = errs.map(x => alertBox('err', x)).join('');
      busy(btn, true, 'Creando cuenta…');
      const { data, error } = await sb.auth.signUp({ email: d.email, password: d.password, options: { data: { username: d.username }, emailRedirectTo: ADMIN_URL } });
      busy(btn, false);
      if (error) return $('#err').innerHTML = alertBox('err', translate(error.message));
      if (data.session) return enterApp(data.user); // confirmación de correo desactivada en Supabase
      authView('Revisa tu correo', `${alertBox('ok', 'Te enviamos un correo a ' + d.email + '. Abre el enlace para confirmar tu cuenta (revisa también spam).')}
        <p class="muted">Cuando lo confirmes, esta misma página te dejará entrar.</p>
        <p class="center"><a href="#" data-go="login">Ir a iniciar sesión</a></p>`);
    });
  }

  function showLogin(msg) {
    authView('Iniciar sesión', `${msg || ''}<div id="err"></div>
      <form class="form" id="f">
        <label>Usuario o correo <input name="login" required autofocus autocomplete="username"></label>
        <label>Contraseña <span class="pass-wrap"><input type="password" name="password" required autocomplete="current-password"><button type="button" class="eye" aria-label="Mostrar contraseña">👁</button></span></label>
        <button class="btn">Entrar</button>
      </form>
      <p class="center"><a href="#" data-go="forgot">¿Olvidaste tu contraseña?</a></p>`);
    $('#f').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, btn = $('button.btn', f);
      let login = f.login.value.trim(); const password = f.password.value;
      busy(btn, true, 'Entrando…');
      if (!login.includes('@')) {
        const { data } = await sb.rpc('admin_login_email', { p_username: login });
        login = data || 'no-existe@invalid.local';
      }
      const { data, error } = await sb.auth.signInWithPassword({ email: login, password });
      busy(btn, false);
      if (error) return $('#err').innerHTML = alertBox('err', translate(error.message));
      enterApp(data.user);
    });
  }

  function showForgot() {
    authView('Recuperar contraseña', `<div id="err"></div>
      <form class="form" id="f"><label>Tu correo <input type="email" name="email" required autofocus></label><button class="btn">Enviar enlace</button></form>
      <p class="center"><a href="#" data-go="login">Volver</a></p>`);
    $('#f').addEventListener('submit', async e => {
      e.preventDefault();
      const btn = $('button', e.target); busy(btn, true, 'Enviando…');
      const { error } = await sb.auth.resetPasswordForEmail(e.target.email.value.trim(), { redirectTo: ADMIN_URL });
      busy(btn, false);
      if (error && /rate|security/i.test(error.message)) return $('#err').innerHTML = alertBox('err', translate(error.message));
      authView('Recuperar contraseña', alertBox('ok', 'Si ese correo pertenece a una cuenta, te enviamos un enlace para cambiar la contraseña.') + '<p class="center"><a href="#" data-go="login">Volver</a></p>');
    });
  }

  function showReset() {
    authView('Nueva contraseña', `<div id="err"></div>
      <form class="form" id="f">
        <label>Nueva contraseña <input type="password" name="p1" required minlength="8" data-strength autocomplete="new-password"></label>
        <div class="strength"><i></i></div>
        <label>Repítela <input type="password" name="p2" required minlength="8" autocomplete="new-password"></label>
        <button class="btn">Guardar contraseña</button>
      </form>`);
    $('#f').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, btn = $('button', f);
      const p = passProblem(f.p1.value) || (f.p1.value !== f.p2.value ? 'Las contraseñas no coinciden.' : null);
      if (p) return $('#err').innerHTML = alertBox('err', p);
      busy(btn, true);
      const { data, error } = await sb.auth.updateUser({ password: f.p1.value });
      busy(btn, false);
      if (error) return $('#err').innerHTML = alertBox('err', translate(error.message));
      flashNext = ['ok', 'Contraseña actualizada.'];
      enterApp(data.user);
    });
  }

  /* ================= Entrar al panel ================= */
  let flashNext = null, idleTimer = null;

  async function enterApp(u) {
    const name = (u.user_metadata?.username || u.email.split('@')[0]).replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 40).padEnd(3, '0');
    const { data: ok, error } = await sb.rpc('claim_admin', { p_username: name });
    if (error || !ok) {
      await sb.auth.signOut();
      return showLogin(alertBox('err', error ? translate(error.message) : 'Esta cuenta no tiene permiso para entrar al panel.'));
    }
    const { data: me } = await sb.from('admins').select('username').eq('user_id', u.id).single();
    user = u; adminName = me?.username || name;
    startIdleWatch();
    showProducts();
  }

  function startIdleWatch() {
    let last = Date.now();
    ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'].forEach(ev => addEventListener(ev, () => last = Date.now(), { passive: true }));
    clearInterval(idleTimer);
    idleTimer = setInterval(async () => {
      if (Date.now() - last > IDLE_MINUTES * 60000) {
        clearInterval(idleTimer); await sb.auth.signOut(); user = null;
        showLogin(alertBox('warn', 'Tu sesión se cerró por inactividad.'));
      }
    }, 30000);
  }

  function appView(title, active, html) {
    document.body.className = '';
    document.title = title + ' · Panel';
    const nav = [['products', 'Productos', 'M3 7h18M3 12h18M3 17h18'], ['new', 'Agregar producto', 'M12 5v14M5 12h14'], ['settings', 'Ajustes de la tienda', 'M12 15a3 3 0 100-6 3 3 0 000 6z']];
    root.innerHTML = `
      <aside class="side">
        <div class="side-logo"><img class="logo-img" src="../assets/img/logo-180.png" alt="" width="42" height="42"><span>${esc(S.store_name)}<small>Panel</small></span></div>
        <nav>
          ${nav.map(([v, l, d]) => `<a href="#" data-view="${v}" class="${v === active ? 'on' : ''}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="${d}"/></svg>${l}</a>`).join('')}
          <a href="../" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 3h7v7M10 14L21 3M21 14v7H3V3h7"/></svg>Ver mi tienda</a>
        </nav>
        <div class="side-user"><span>Hola, <b>${esc(adminName)}</b></span><button class="link" id="logout">Cerrar sesión</button></div>
      </aside>
      <main class="content"><header class="top"><h1>${esc(title)}</h1></header><div id="flash"></div>${html}</main>`;
    $$('[data-view]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); ({ products: showProducts, new: () => showProductForm(null), settings: showSettings })[a.dataset.view](); }));
    $('#logout').addEventListener('click', async () => { clearInterval(idleTimer); await sb.auth.signOut(); user = null; showLogin(alertBox('ok', 'Cerraste sesión.')); });
    if (flashNext) { flash(...flashNext); flashNext = null; }
    scrollTo(0, 0);
  }

  function flash(type, msg) {
    const box = $('#flash'); if (!box) return;
    box.innerHTML = alertBox(type, msg);
    clearTimeout(box._t); box._t = setTimeout(() => box.innerHTML = '', 5000);
  }

  /* ================= Productos ================= */
  async function showProducts() {
    appView('Productos', 'products', '<p class="muted">Cargando productos…</p>');
    const { data: list, error } = await sb.from('products').select('*').order('created_at', { ascending: false });
    if (error) return flash('err', translate(error.message));
    const units = list.reduce((a, p) => a + p.stock, 0);
    const out = list.filter(p => p.stock === 0).length;
    const value = list.reduce((a, p) => a + p.price * p.stock, 0);

    $('.content').insertAdjacentHTML('beforeend', '');
    $('.content > .muted').outerHTML = `
      <section class="stats">
        <div class="stat"><span>Productos</span><b>${list.length}</b></div>
        <div class="stat"><span>Unidades en inventario</span><b>${units}</b></div>
        <div class="stat warn"><span>Agotados</span><b>${out}</b></div>
        <div class="stat"><span>Valor del inventario</span><b>${esc(T.money(value, S))}</b></div>
      </section>
      <div class="toolbar"><input type="search" id="filter" placeholder="Buscar producto o categoría…"><button class="btn" id="add">+ Agregar producto</button></div>
      ${!list.length ? `<div class="empty"><p>Todavía no tienes productos.</p><button class="btn" id="add2">Agregar mi primer producto</button></div>` : `
      <div class="table-wrap"><table class="table" id="ptable">
        <thead><tr><th></th><th>Producto</th><th>Categoría</th><th>Precio</th><th>Cantidad</th><th>Visible</th><th></th></tr></thead>
        <tbody>${list.map(p => `
          <tr data-id="${p.id}" data-search="${esc((p.name + ' ' + p.category).toLowerCase())}">
            <td>${p.images[0] ? `<img class="thumb" src="${esc(T.imageUrl(p.images[0]))}" alt="">` : `<div class="thumb ph">${esc(p.name.charAt(0))}</div>`}</td>
            <td><b>${esc(p.name)}</b>${p.featured ? ' <span class="tag">★ Destacado</span>' : ''}</td>
            <td>${esc(p.category)}</td>
            <td>${esc(T.money(p.price, S))}</td>
            <td><div class="stock-form"><button type="button" class="step" data-step="-1">−</button><input type="number" value="${p.stock}" min="0" class="${p.stock === 0 ? 'zero' : ''}" data-start="${p.stock}"><button type="button" class="step" data-step="1">+</button><button class="save" title="Guardar">✓</button></div></td>
            <td><button class="switch ${p.active ? 'on' : ''}" title="Mostrar u ocultar en la tienda"><i></i></button></td>
            <td class="actions"><button class="btn sm ghost edit">Editar</button><button class="btn sm danger del">Eliminar</button></td>
          </tr>`).join('')}</tbody></table></div>`}`;

    ['#add', '#add2'].forEach(s => $(s)?.addEventListener('click', () => showProductForm(null)));
    $('#filter').addEventListener('input', e => {
      const q = e.target.value.toLowerCase().trim();
      $$('#ptable tbody tr').forEach(tr => tr.style.display = tr.dataset.search.includes(q) ? '' : 'none');
    });

    $$('#ptable tbody tr').forEach(tr => {
      const id = +tr.dataset.id, p = list.find(x => x.id === id);
      const sf = $('.stock-form', tr), inp = $('input', sf);
      const mark = () => { sf.classList.toggle('dirty', inp.value !== inp.dataset.start); inp.classList.toggle('zero', +inp.value === 0); };
      $$('.step', sf).forEach(b => b.addEventListener('click', () => { inp.value = Math.max(0, (+inp.value || 0) + +b.dataset.step); mark(); }));
      inp.addEventListener('input', mark);
      $('.save', sf).addEventListener('click', async () => {
        const v = Math.max(0, parseInt(inp.value, 10) || 0);
        const { error } = await sb.from('products').update({ stock: v }).eq('id', id);
        if (error) return flash('err', translate(error.message));
        flashNext = ['ok', 'Cantidad actualizada.']; showProducts();
      });
      $('.switch', tr).addEventListener('click', async () => {
        const { error } = await sb.from('products').update({ active: !p.active }).eq('id', id);
        if (error) return flash('err', translate(error.message));
        flashNext = ['ok', 'Visibilidad actualizada.']; showProducts();
      });
      $('.edit', tr).addEventListener('click', () => showProductForm(p));
      $('.del', tr).addEventListener('click', async () => {
        if (!confirm(`¿Eliminar «${p.name}»? No se puede deshacer.`)) return;
        const { error } = await sb.from('products').delete().eq('id', id);
        if (error) return flash('err', translate(error.message));
        if (p.images.length) await sb.storage.from('productos').remove(p.images);
        flashNext = ['ok', 'Producto eliminado.']; showProducts();
      });
    });
  }

  async function showProductForm(p) {
    const isNew = !p;
    p = p || { name: '', category: '', price: '', old_price: '', stock: 1, description: '', featured: false, active: true, images: [] };
    const { data: catRows } = await sb.from('products').select('category');
    const cats = [...new Set((catRows || []).map(r => r.category))].sort();

    appView(isNew ? 'Agregar producto' : 'Editar producto', isNew ? 'new' : '', `
      <div id="ferr"></div>
      <form class="form grid-form" id="pf">
        <div class="card">
          <label>Nombre del producto <input name="name" value="${esc(p.name)}" required maxlength="160" placeholder="Ej. Audífonos inalámbricos"></label>
          <label>Categoría <input name="category" value="${esc(p.category)}" list="cats" maxlength="80" placeholder="Ej. Electrónica, Ropa, Hogar…">
            <datalist id="cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
          <div class="row3">
            <label>Precio (${esc(S.currency)}) <input name="price" value="${esc(p.price)}" required inputmode="decimal" placeholder="0.00"></label>
            <label>Precio antes <small>(opcional, para ofertas)</small> <input name="old_price" value="${esc(p.old_price ?? '')}" inputmode="decimal" placeholder="—"></label>
            <label>Cantidad disponible <input type="number" name="stock" value="${esc(p.stock)}" min="0" required></label>
          </div>
          <label>Descripción <textarea name="description" rows="6" maxlength="5000" placeholder="Cuenta lo mejor del producto: materiales, medidas, colores, garantía…">${esc(p.description)}</textarea></label>
          <div class="checks">
            <label class="check"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}> Visible en la tienda</label>
            <label class="check"><input type="checkbox" name="featured" ${p.featured ? 'checked' : ''}> ★ Destacado (sale en la portada)</label>
          </div>
        </div>
        <div class="card">
          <h3>Fotos <small>(hasta ${MAX_IMAGES}, JPG/PNG/WEBP, máx. ${MAX_MB} MB c/u)</small></h3>
          <div class="img-grid">${p.images.map((path, i) => `
            <div class="img-item"><img src="${esc(T.imageUrl(path))}" alt="">
              <label class="check"><input type="radio" name="main" value="${i}" ${i === 0 ? 'checked' : ''}> Principal</label>
              <label class="check del"><input type="checkbox" name="remove" value="${i}"> Quitar</label></div>`).join('')}</div>
          <label class="drop" id="drop"><input type="file" id="files" accept="image/jpeg,image/png,image/webp,image/gif" multiple><span>📷 Arrastra fotos aquí o <u>haz clic para elegir</u></span></label>
          <div class="img-grid" id="preview"></div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn ghost" id="cancel">Cancelar</button>
          ${isNew ? '<button type="submit" class="btn ghost" data-again="1">Guardar y agregar otro</button>' : ''}
          <button type="submit" class="btn">Guardar producto</button>
        </div>
      </form>`);

    const files = $('#files'), drop = $('#drop'), prev = $('#preview');
    const render = () => { prev.innerHTML = ''; [...files.files].forEach(f => { const d = document.createElement('div'); d.className = 'img-item new'; const im = new Image(); im.src = URL.createObjectURL(f); const s = document.createElement('span'); s.textContent = 'Nueva'; d.append(im, s); prev.append(d); }); };
    files.addEventListener('change', render);
    ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, () => drop.classList.add('over')));
    ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, () => drop.classList.remove('over')));
    drop.addEventListener('drop', () => setTimeout(render, 0));
    $('#cancel').addEventListener('click', showProducts);

    $('#pf').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, again = e.submitter?.dataset.again, btns = $$('button[type=submit]', f);
      const v = {
        name: f.name.value.trim(), category: f.category.value.trim() || 'General',
        price: f.price.value.replace(/,/g, '').trim(), old_price: f.old_price.value.replace(/,/g, '').trim(),
        stock: f.stock.value.trim(), description: f.description.value.trim(),
        featured: f.featured.checked, active: f.active.checked,
      };
      const errs = [];
      if (!v.name) errs.push('El nombre es obligatorio.');
      if (!/^\d+(\.\d{1,2})?$/.test(v.price)) errs.push('Escribe un precio válido (ej. 150 o 150.50).');
      if (v.old_price && (!/^\d+(\.\d{1,2})?$/.test(v.old_price) || +v.old_price <= +v.price)) errs.push('El "precio antes" debe ser mayor que el precio actual (o déjalo vacío).');
      if (!/^\d+$/.test(v.stock)) errs.push('La cantidad debe ser un número entero de 0 en adelante.');

      // Fotos
      const removeIdx = $$('input[name=remove]:checked', f).map(x => +x.value);
      const mainIdx = +($('input[name=main]:checked', f)?.value ?? 0);
      let keep = p.images.map((path, i) => ({ path, i })).filter(x => !removeIdx.includes(x.i));
      keep.sort((a, b) => (b.i === mainIdx) - (a.i === mainIdx));
      const newFiles = [...files.files];
      const bad = newFiles.filter(fl => !IMG_TYPES[fl.type] || fl.size > MAX_MB * 1048576);
      if (bad.length) errs.push(`${bad.length} foto(s) no son válidas (solo JPG, PNG, WEBP o GIF de máximo ${MAX_MB} MB).`);
      if (keep.length + newFiles.length > MAX_IMAGES) errs.push(`Máximo ${MAX_IMAGES} fotos por producto.`);
      if (errs.length) { $('#ferr').innerHTML = errs.map(x => alertBox('err', x)).join(''); return scrollTo(0, 0); }

      btns.forEach(b => busy(b, true, 'Guardando…'));
      const uploaded = [];
      for (const fl of newFiles) {
        const path = `${crypto.randomUUID()}.${IMG_TYPES[fl.type]}`;
        const { error } = await sb.storage.from('productos').upload(path, fl, { contentType: fl.type, cacheControl: '31536000' });
        if (error) { btns.forEach(b => busy(b, false)); if (uploaded.length) await sb.storage.from('productos').remove(uploaded); return $('#ferr').innerHTML = alertBox('err', 'No se pudo subir una foto: ' + translate(error.message)); }
        uploaded.push(path);
      }
      const row = {
        name: v.name, category: v.category, description: v.description,
        price: +v.price, old_price: v.old_price ? +v.old_price : null, stock: +v.stock,
        featured: v.featured, active: v.active, images: [...keep.map(x => x.path), ...uploaded],
      };
      const { error } = isNew ? await sb.from('products').insert(row) : await sb.from('products').update(row).eq('id', p.id);
      btns.forEach(b => busy(b, false));
      if (error) {
        if (uploaded.length) await sb.storage.from('productos').remove(uploaded);
        $('#ferr').innerHTML = alertBox('err', translate(error.message)); return scrollTo(0, 0);
      }
      const removed = p.images.filter((_, i) => removeIdx.includes(i));
      if (removed.length) await sb.storage.from('productos').remove(removed);
      flashNext = ['ok', 'Producto guardado.'];
      again ? showProductForm(null) : showProducts();
    });
  }

  /* ================= Ajustes ================= */
  const FIELDS = [
    ['store_name', 'Nombre de la tienda', 'text', 60], ['hero_title', 'Título grande de la portada', 'text', 120],
    ['hero_subtitle', 'Texto debajo del título', 'textarea', 300], ['currency', 'Símbolo de moneda', 'text', 5],
    ['whatsapp', 'WhatsApp (con código de país, ej. 50255551234)', 'text', 20], ['email_contact', 'Correo de contacto (público)', 'email', 120],
    ['instagram', 'Instagram (enlace completo)', 'url', 200], ['facebook', 'Facebook (enlace completo)', 'url', 200],
    ['tiktok', 'TikTok (enlace completo)', 'url', 200], ['address', 'Dirección', 'text', 200],
    ['hours', 'Horario', 'text', 120], ['color1', 'Color principal', 'color', 7], ['color2', 'Color secundario', 'color', 7],
  ];

  // Tarjetas para elegir el estilo, con una vista previa en miniatura
  function themeOptions() {
    const cur = T.themeKey(S.theme);
    return Object.entries(T.THEMES).map(([k, t]) => {
      T.loadThemeFont(k);
      const vars = `--pbg:${t.bg};--pcard:${t.card};--ptext:${t.text};--pline:${t.line};--pc1:${t.c1};--pc2:${t.c2};--pfont:${t.font};--pr:${t.r}`;
      return `<label class="theme-opt"><input type="radio" name="theme" value="${k}" ${k === cur ? 'checked' : ''}>
        <span class="theme-card">
          <span class="tp tp-${k}" style="${esc(vars)}" aria-hidden="true">
            <span class="tp-nav"><b>Tidy Den</b><i></i></span>
            <span class="tp-h">Todo en un lugar</span>
            <span class="tp-btn"></span>
            <span class="tp-cards"><i></i><i></i><i></i></span>
          </span>
          <span class="theme-name">${esc(t.name)}${k === cur ? ' <em>· actual</em>' : ''}</span>
          <span class="theme-desc">${esc(t.desc)}</span>
        </span></label>`;
    }).join('');
  }

  function showSettings() {
    appView('Ajustes de la tienda', 'settings', `
      <form class="form card" id="sf"><h3>Tu tienda</h3><div class="settings-grid">
        ${FIELDS.filter(f => f[2] !== 'color').map(([k, l, t, m]) => `<label class="${t === 'textarea' ? 'full' : ''}">${esc(l)}
          ${t === 'textarea' ? `<textarea name="${k}" rows="3" maxlength="${m}">${esc(S[k])}</textarea>` : `<input type="${t}" name="${k}" value="${esc(S[k])}" maxlength="${m}">`}</label>`).join('')}
      </div>
      <h3 class="sub">Estilo de la página <small>(cómo ven tu tienda los clientes)</small></h3>
      <div class="theme-pick">${themeOptions()}</div>
      <label class="check"><input type="checkbox" id="use-sug" checked> Usar los colores sugeridos al elegir un estilo</label>
      <div class="settings-grid">
        ${FIELDS.filter(f => f[2] === 'color').map(([k, l, t, m]) => `<label>${esc(l)}<input type="color" name="${k}" value="${esc(T.safeColor(S[k], T.DEFAULTS[k]))}"></label>`).join('')}
      </div>
      <p class="muted small">Elige un estilo y luego presiona <b>Guardar ajustes</b>. Abre <b>Ver mi tienda</b> para ver el resultado.</p>
      <div class="form-actions"><button class="btn">Guardar ajustes</button></div></form>
      <form class="form card narrow" id="pw"><h3>Cambiar contraseña</h3>
        <label>Contraseña actual <input type="password" name="current" required autocomplete="current-password"></label>
        <label>Nueva contraseña <input type="password" name="p1" required minlength="8" data-strength autocomplete="new-password"></label>
        <div class="strength"><i></i></div>
        <label>Repite la nueva <input type="password" name="p2" required minlength="8" autocomplete="new-password"></label>
        <div class="form-actions"><button class="btn">Cambiar contraseña</button></div></form>`);
    strengthMeter(root);

    $$('input[name=theme]').forEach(r => r.addEventListener('change', () => {
      if (!$('#use-sug').checked) return;
      const th = T.THEMES[T.themeKey(r.value)];
      $('#sf').color1.value = th.c1; $('#sf').color2.value = th.c2;
    }));

    $('#sf').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, btn = $('button', f), errs = [], rows = [];
      for (const [k, l, t, m] of FIELDS) {
        let v = (f[k].value || '').trim().slice(0, m);
        if (t === 'url' && v && !/^https?:\/\//i.test(v)) { errs.push(`${l} debe empezar con https://`); continue; }
        if (t === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { errs.push(`${l} no es válido.`); continue; }
        if (t === 'color') v = T.safeColor(v, T.DEFAULTS[k]);
        if (k === 'whatsapp') v = v.replace(/\D/g, '');
        if (k === 'store_name' && !v) v = 'Tidy Den';
        rows.push({ k, v });
      }
      const chosen = $('input[name=theme]:checked', f);
      rows.push({ k: 'theme', v: T.themeKey(chosen ? chosen.value : S.theme) });
      busy(btn, true, 'Guardando…');
      const { error } = await sb.from('settings').upsert(rows);
      busy(btn, false);
      if (error) return flash('err', translate(error.message));
      S = await T.loadSettings(); T.applyColors(S);
      flashNext = errs.length ? ['err', 'Se guardó lo demás, pero: ' + errs.join(' ')] : ['ok', 'Ajustes guardados. Ya se ven en tu tienda.'];
      showSettings();
    });

    $('#pw').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, btn = $('button', f);
      const p = passProblem(f.p1.value) || (f.p1.value !== f.p2.value ? 'Las contraseñas nuevas no coinciden.' : null);
      if (p) return flash('err', p);
      busy(btn, true);
      const { error: e1 } = await sb.auth.signInWithPassword({ email: user.email, password: f.current.value });
      if (e1) { busy(btn, false); return flash('err', 'Tu contraseña actual no es correcta.'); }
      const { error } = await sb.auth.updateUser({ password: f.p1.value });
      busy(btn, false);
      if (error) return flash('err', translate(error.message));
      f.reset(); flash('ok', 'Contraseña cambiada.');
    });
  }

  /* ================= Inicio ================= */
  if (!T.configured) return showSetup();

  const h = new URLSearchParams((window.__initialHash || '').replace(/^#/, ''));
  if (h.get('error_description')) {
    history.replaceState(null, '', location.pathname);
    return showEntry(alertBox('err', /expired|invalid/i.test(h.get('error_description')) ? 'El enlace ya venció o ya se usó. Pide uno nuevo.' : h.get('error_description')));
  }
  const recovery = h.get('type') === 'recovery';
  let recoveryShown = false;
  sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY' && !recoveryShown) { recoveryShown = true; showReset(); } });

  const { data: { session } } = await sb.auth.getSession();
  if (recovery && session) { if (!recoveryShown) { recoveryShown = true; showReset(); } return; }
  if (session) {
    if (h.get('type') === 'signup') flashNext = ['ok', '¡Cuenta confirmada! Bienvenido a tu panel.'];
    return enterApp(session.user);
  }
  showEntry();
})();

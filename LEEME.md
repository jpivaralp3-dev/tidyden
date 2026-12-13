# Tu tienda en HTML: GitHub Pages + Supabase

Esta versión es **100% HTML, CSS y JavaScript**. No necesita PHP, XAMPP ni hosting de pago:

- **GitHub Pages** (gratis) muestra la página.
- **Supabase** (gratis) guarda los productos, las fotos y tu cuenta, y envía el correo de confirmación.

```
tienda-html/
├── index.html            ← la tienda que ve el público
├── admin/index.html      ← tu panel privado
├── assets/css/           ← diseño
├── assets/js/config.js   ← EL ÚNICO ARCHIVO QUE TIENES QUE EDITAR
├── assets/js/            ← lógica y animaciones
└── supabase/setup.sql    ← se pega una vez en Supabase
```

Mientras no conectes Supabase, la tienda se ve en **modo demostración**, con productos de ejemplo.

---

## Paso 1: crear la base de datos en Supabase (10 min)

1. Entra a **https://supabase.com**, crea una cuenta gratis y dale **New project**.
   - Ponle un nombre (ej. `mitienda`), inventa una contraseña para la base de datos (guárdala) y elige la región más cercana (ej. *East US*).
2. Cuando termine de crearse, ve al menú **SQL Editor** → **New query**.
3. Abre el archivo `supabase/setup.sql`, copia **todo**, pégalo y dale **Run**. Debe decir *Success*.
4. Ve a **Project Settings → API** (o **Data API**) y copia:
   - **Project URL** (ej. `https://abcdefgh.supabase.co`)
   - **anon public key** (un texto largo que empieza con `eyJ...`)
5. Abre `assets/js/config.js` y pégalos:
   ```js
   SUPABASE_URL: 'https://abcdefgh.supabase.co',
   SUPABASE_ANON_KEY: 'eyJhbGciOi...',
   ```

> La **anon key es pública a propósito**: se puede subir a GitHub sin problema. La seguridad la dan las reglas de `setup.sql`: el público solo puede **ver** los productos, y solo tu cuenta puede cambiarlos. **Nunca** pongas la `service_role key`.

---

## Paso 2: subir a GitHub y activar GitHub Pages

1. Crea una cuenta en **https://github.com** e instala **GitHub Desktop** (https://desktop.github.com).
2. En GitHub Desktop: **File → Add local repository** y elige la carpeta **`tienda-html`**. Si te dice que no es un repositorio, dale **create a repository**.
   - ⚠️ Elige **solo `tienda-html`**, no la carpeta "Mi Tienda" completa. La versión PHP (`tienda`) tiene `config.php`, que no debe subirse.
3. Escribe un mensaje (ej. "Mi tienda") → **Commit to main** → **Publish repository**.
   - Para GitHub Pages gratis, el repositorio debe ser **público**: desmarca *Keep this code private*. No hay contraseñas en estos archivos, así que no hay riesgo.
4. En github.com abre tu repositorio → **Settings → Pages**.
   - En *Source* elige **Deploy from a branch**, rama **main**, carpeta **/ (root)** → **Save**.
5. En 1 o 2 minutos tu tienda estará en:
   **`https://TU-USUARIO.github.io/NOMBRE-DEL-REPOSITORIO/`**

---

## Paso 3: conectar el correo de confirmación

En Supabase → **Authentication → URL Configuration**:

- **Site URL:** `https://TU-USUARIO.github.io/NOMBRE-DEL-REPOSITORIO/admin/`
- **Redirect URLs:** agrega la misma dirección.

Así, el enlace del correo te regresa a tu panel.

---

## Paso 4: crear tu cuenta de administrador

1. Abre `https://TU-USUARIO.github.io/NOMBRE-DEL-REPOSITORIO/admin/`
2. Escoge tu **usuario**, tu **correo** y tu **contraseña**.
3. Abre el correo de confirmación que te llega y dale clic al enlace.
4. Inicia sesión. **La primera cuenta confirmada se vuelve la única administradora**: aunque otra persona se registre después, no puede entrar ni cambiar nada.
5. 🔒 **Recomendado:** en Supabase → **Authentication → Sign In / Providers → Email**, desactiva **Allow new users to sign up**. Así nadie más puede ni siquiera crear una cuenta.

¡Listo! Agrega tus productos desde el panel. Los cambios se ven al instante en la tienda.

**Público vs. privado:** a los clientes dales solo `https://TU-USUARIO.github.io/NOMBRE-DEL-REPOSITORIO/`. La tienda no tiene ningún enlace hacia `/admin`.

---

## Para cambiar el diseño después

Edita los archivos en Dreamweaver (`assets/css/style.css`, `index.html`…). Después, en GitHub Desktop: **Commit** → **Push**, y en 1 o 2 minutos se actualiza tu página.

Productos, precios, cantidades, fotos, textos, colores y WhatsApp **no necesitan código**: se cambian desde el panel.

---

## Seguridad incluida

- Contraseñas manejadas por Supabase, cifradas, nunca visibles.
- Confirmación de la cuenta por correo, y recuperación de contraseña por correo.
- Solo el primer administrador confirmado puede editar. Esto lo revisa la base de datos (Row Level Security), no solo la página, así que no se puede saltar desde el navegador.
- Las fotos solo las puede subir o borrar el administrador; se aceptan solo imágenes de máximo 8 MB.
- Límite de intentos de inicio de sesión (Supabase).
- La sesión se cierra sola tras 30 minutos sin actividad.
- El panel no aparece en Google (`noindex`).

## Límites del plan gratis

- **Supabase:** 500 MB de base de datos y 1 GB de fotos. Alcanza para cientos de productos. Si el proyecto pasa 7 días sin visitas, se pausa; se reactiva con un clic en supabase.com.
- **Correos:** el correo integrado de Supabase permite pocos correos por hora. Para confirmar tu cuenta y recuperar la contraseña es suficiente.

## Problemas comunes

| Problema | Solución |
|---|---|
| Se ve "Modo demostración" | Falta llenar `assets/js/config.js`. |
| "Error de conexión" en el panel | Revisa la URL y la key en `config.js`, y que ejecutaste `setup.sql`. |
| El enlace del correo me manda a otra página | Revisa *Site URL* y *Redirect URLs* (Paso 3). |
| No llega el correo | Revisa spam. Espera unos minutos (hay límite por hora). |
| "Esta cuenta no tiene permiso" | Ya existe otro administrador. Solo la primera cuenta confirmada puede entrar. |
| La tienda no carga después de días | Entra a supabase.com y reactiva el proyecto si está pausado. |

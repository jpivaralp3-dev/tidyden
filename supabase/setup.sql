-- =====================================================================
--  CONFIGURACIÓN DE LA BASE DE DATOS DE TU TIENDA (Supabase)
--  Copia TODO este archivo, pégalo en Supabase → SQL Editor → New query
--  y dale "Run". Solo se hace una vez.
-- =====================================================================

-- ---------- Tablas ----------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  username   text not null unique check (username ~ '^[A-Za-z0-9_.-]{3,40}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id          bigint generated always as identity primary key,
  name        text not null check (char_length(name) between 1 and 160),
  description text not null default '' check (char_length(description) <= 5000),
  price       numeric(12,2) not null default 0 check (price >= 0),
  old_price   numeric(12,2) check (old_price is null or old_price > price),
  stock       integer not null default 0 check (stock >= 0),
  category    text not null default 'General' check (char_length(category) <= 80),
  featured    boolean not null default false,
  active      boolean not null default true,
  images      text[] not null default '{}' check (cardinality(images) <= 8),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.settings (
  k text primary key check (char_length(k) <= 50),
  v text check (char_length(v) <= 1000)
);

-- ---------- Permisos básicos (las reglas RLS de abajo deciden qué filas) ----------
grant usage on schema public to anon, authenticated;
grant select on public.products, public.settings to anon, authenticated;
grant insert, update, delete on public.products, public.settings to authenticated;
grant select on public.admins to authenticated;

-- ---------- Funciones de seguridad ----------
-- ¿El usuario que hace la petición es administrador?
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ¿Ya existe un administrador? (para cerrar el registro)
create or replace function public.admin_exists()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins);
$$;

-- El PRIMER usuario confirmado que inicia sesión se vuelve administrador.
-- Después de eso, nadie más puede volverse administrador.
create or replace function public.claim_admin(p_username text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.admins where user_id = auth.uid()) then return true; end if;
  lock table public.admins in exclusive mode;
  if exists (select 1 from public.admins) then return false; end if;
  insert into public.admins (user_id, username) values (auth.uid(), p_username);
  return true;
end;
$$;

-- Permite iniciar sesión con el nombre de usuario (devuelve el correo del administrador)
create or replace function public.admin_login_email(p_username text)
returns text language sql stable security definer set search_path = public, auth as $$
  select u.email from public.admins a join auth.users u on u.id = a.user_id
  where lower(a.username) = lower(p_username) limit 1;
$$;

revoke all on function public.claim_admin(text) from public, anon;
grant execute on function public.claim_admin(text) to authenticated;
grant execute on function public.is_admin(), public.admin_exists(), public.admin_login_email(text) to anon, authenticated;

-- Fecha de actualización automática
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- ---------- Reglas de acceso (Row Level Security) ----------
alter table public.admins   enable row level security;
alter table public.products enable row level security;
alter table public.settings enable row level security;

drop policy if exists "admins se ven a si mismos" on public.admins;
create policy "admins se ven a si mismos" on public.admins
  for select to authenticated using (user_id = auth.uid());

-- Productos: el público ve solo los visibles; el administrador ve y edita todo
drop policy if exists "publico ve productos activos" on public.products;
create policy "publico ve productos activos" on public.products
  for select to anon, authenticated using (active or public.is_admin());

drop policy if exists "admin crea productos" on public.products;
create policy "admin crea productos" on public.products
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admin edita productos" on public.products;
create policy "admin edita productos" on public.products
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin borra productos" on public.products;
create policy "admin borra productos" on public.products
  for delete to authenticated using (public.is_admin());

-- Ajustes: todos los leen, solo el administrador los cambia
drop policy if exists "publico lee ajustes" on public.settings;
create policy "publico lee ajustes" on public.settings
  for select to anon, authenticated using (true);

drop policy if exists "admin guarda ajustes" on public.settings;
create policy "admin guarda ajustes" on public.settings
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admin cambia ajustes" on public.settings;
create policy "admin cambia ajustes" on public.settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- Fotos (Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 8388608, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "admin sube fotos" on storage.objects;
create policy "admin sube fotos" on storage.objects
  for insert to authenticated with check (bucket_id = 'productos' and public.is_admin());

drop policy if exists "admin cambia fotos" on storage.objects;
create policy "admin cambia fotos" on storage.objects
  for update to authenticated using (bucket_id = 'productos' and public.is_admin());

drop policy if exists "admin borra fotos" on storage.objects;
create policy "admin borra fotos" on storage.objects
  for delete to authenticated using (bucket_id = 'productos' and public.is_admin());

-- ¡Listo! Ya puedes cerrar el SQL Editor.

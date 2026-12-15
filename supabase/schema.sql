-- Mapa Calistenia: base de datos pública en Supabase.
-- Cómo usarlo: Supabase → tu proyecto → SQL Editor → New query → pega todo este archivo → Run.
-- Se puede ejecutar varias veces sin perder datos.

-- ---------- Administración ----------
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;  -- sin políticas: solo se lee a través de is_admin()

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- Parques ----------
create table if not exists public.parques (
  id           uuid primary key default gen_random_uuid(),
  nombre       text not null check (char_length(nombre) between 1 and 80),
  ciudad       text not null default '' check (char_length(ciudad) <= 80),
  pais         text not null default '' check (char_length(pais) <= 60),
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  equipamiento text[] not null default '{}' check (cardinality(equipamiento) <= 20),
  extras       text[] not null default '{}' check (cardinality(extras) <= 10),
  descripcion  text not null default '' check (char_length(descripcion) <= 600),
  fotos        text[] not null default '{}' check (cardinality(fotos) <= 5),
  creado       timestamptz not null default now(),
  creado_por   uuid not null default auth.uid() references auth.users(id) on delete cascade
);
alter table public.parques add column if not exists estado text not null default 'pendiente';
alter table public.parques drop constraint if exists parques_estado_check;
alter table public.parques add constraint parques_estado_check check (estado in ('pendiente','aprobado'));
create index if not exists parques_creado_por_idx on public.parques (creado_por, creado);

-- Los parques nuevos siempre entran como 'pendiente' (salvo si los crea un admin).
create or replace function public.parques_antes_de_insertar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then new.estado := 'pendiente'; end if;
  new.creado_por := auth.uid();
  new.creado := now();
  return new;
end $$;
drop trigger if exists parques_antes_de_insertar on public.parques;
create trigger parques_antes_de_insertar before insert on public.parques for each row execute function public.parques_antes_de_insertar();

-- ---------- Valoraciones (una por persona y parque) ----------
create table if not exists public.valoraciones (
  parque    uuid not null references public.parques(id) on delete cascade,
  usuario   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  estrellas smallint not null check (estrellas between 1 and 5),
  fecha     timestamptz not null default now(),
  primary key (parque, usuario)
);

-- ---------- Comentarios y avisos (dañado / cerrado) ----------
create table if not exists public.comentarios (
  id        uuid primary key default gen_random_uuid(),
  parque    uuid not null references public.parques(id) on delete cascade,
  usuario   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo      text not null default 'comentario' check (tipo in ('comentario','danado','cerrado')),
  texto     text not null default '' check (char_length(texto) <= 500),
  creado    timestamptz not null default now(),
  resuelto  boolean not null default false
);
create index if not exists comentarios_parque_idx on public.comentarios (parque, creado desc);
create index if not exists comentarios_usuario_idx on public.comentarios (usuario, creado);

-- ---------- Límites anti-spam ----------
create or replace function public.parques_hoy(uid uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.parques where creado_por = uid and creado > now() - interval '1 day';
$$;
create or replace function public.comentarios_hoy(uid uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.comentarios where usuario = uid and creado > now() - interval '1 day';
$$;

-- ---------- Reglas de acceso (RLS) ----------
alter table public.parques enable row level security;
alter table public.valoraciones enable row level security;
alter table public.comentarios enable row level security;

-- Parques: todos ven los aprobados; cada cuenta ve también los suyos pendientes; admin ve todo.
drop policy if exists "parques: leer todos" on public.parques;
drop policy if exists "parques: leer" on public.parques;
create policy "parques: leer" on public.parques for select to anon, authenticated
  using (estado = 'aprobado' or creado_por = auth.uid() or public.is_admin());

drop policy if exists "parques: crear propios" on public.parques;
-- Sin límite diario de parques: todos entran como pendientes y la administración los revisa.
create policy "parques: crear propios" on public.parques for insert to authenticated
  with check (true);

drop policy if exists "parques: aprobar (admin)" on public.parques;
create policy "parques: aprobar (admin)" on public.parques for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "parques: borrar propios" on public.parques;
drop policy if exists "parques: borrar" on public.parques;
-- Solo la administración borra parques (ni siquiera quien lo subió).
create policy "parques: borrar" on public.parques for delete to authenticated
  using (public.is_admin());

-- Valoraciones
drop policy if exists "valoraciones: leer todas" on public.valoraciones;
create policy "valoraciones: leer todas" on public.valoraciones for select to anon, authenticated using (true);
drop policy if exists "valoraciones: crear propias" on public.valoraciones;
create policy "valoraciones: crear propias" on public.valoraciones for insert to authenticated with check (usuario = auth.uid());
drop policy if exists "valoraciones: cambiar propias" on public.valoraciones;
create policy "valoraciones: cambiar propias" on public.valoraciones for update to authenticated
  using (usuario = auth.uid()) with check (usuario = auth.uid());

-- Comentarios
drop policy if exists "comentarios: leer" on public.comentarios;
create policy "comentarios: leer" on public.comentarios for select to anon, authenticated using (true);
drop policy if exists "comentarios: crear" on public.comentarios;
create policy "comentarios: crear" on public.comentarios for insert to authenticated
  with check (usuario = auth.uid() and resuelto = false and public.comentarios_hoy(auth.uid()) < 30);
drop policy if exists "comentarios: resolver (admin)" on public.comentarios;
create policy "comentarios: resolver (admin)" on public.comentarios for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "comentarios: borrar" on public.comentarios;
create policy "comentarios: borrar" on public.comentarios for delete to authenticated
  using (usuario = auth.uid() or public.is_admin());

-- ---------- Fotos (Storage): bucket público, 3 MB por foto, solo imágenes ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "fotos: subir propias" on storage.objects;
create policy "fotos: subir propias" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "fotos: borrar propias" on storage.objects;
-- Cada cuenta borra sus fotos solo si ya no las usa ningún parque (p. ej. la foto vieja del perfil de entrenador);
-- las fotos de los parques solo las borra la administración.
create policy "fotos: borrar propias" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (public.is_admin() or ((storage.foldername(name))[1] = auth.uid()::text
         and not exists (select 1 from public.parques p where storage.objects.name = any(p.fotos)))));

-- ---------- Hacerte administrador ----------
-- 1) Supabase → Authentication → Users → Add user → Create new user: tu email y una contraseña (marca "Auto Confirm User").
-- 2) Ejecuta esta línea cambiando el email por el tuyo:
-- insert into public.admins (user_id) select id from auth.users where email = 'TU-EMAIL@ejemplo.com' on conflict do nothing;

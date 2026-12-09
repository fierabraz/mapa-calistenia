-- Mapa Calistenia: base de datos pública en Supabase.
-- Cómo usarlo: Supabase → tu proyecto → SQL Editor → New query → pega todo este archivo → Run.
-- Además: Authentication → Sign In / Providers → activa "Allow anonymous sign-ins".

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
  fotos        text[] not null default '{}' check (cardinality(fotos) <= 3),
  creado       timestamptz not null default now(),
  creado_por   uuid not null default auth.uid() references auth.users(id) on delete cascade
);
create index if not exists parques_creado_por_idx on public.parques (creado_por, creado);

-- ---------- Valoraciones (una por persona y parque) ----------
create table if not exists public.valoraciones (
  parque    uuid not null references public.parques(id) on delete cascade,
  usuario   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  estrellas smallint not null check (estrellas between 1 and 5),
  fecha     timestamptz not null default now(),
  primary key (parque, usuario)
);

-- ---------- Límite anti-spam: máximo 20 parques por cuenta y día ----------
create or replace function public.parques_hoy(uid uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.parques where creado_por = uid and creado > now() - interval '1 day';
$$;

-- ---------- Reglas de acceso (RLS) ----------
alter table public.parques enable row level security;
alter table public.valoraciones enable row level security;

drop policy if exists "parques: leer todos" on public.parques;
create policy "parques: leer todos" on public.parques for select to anon, authenticated using (true);

drop policy if exists "parques: crear propios" on public.parques;
create policy "parques: crear propios" on public.parques for insert to authenticated
  with check (creado_por = auth.uid() and public.parques_hoy(auth.uid()) < 20);

drop policy if exists "parques: borrar propios" on public.parques;
create policy "parques: borrar propios" on public.parques for delete to authenticated using (creado_por = auth.uid());

drop policy if exists "valoraciones: leer todas" on public.valoraciones;
create policy "valoraciones: leer todas" on public.valoraciones for select to anon, authenticated using (true);

drop policy if exists "valoraciones: crear propias" on public.valoraciones;
create policy "valoraciones: crear propias" on public.valoraciones for insert to authenticated with check (usuario = auth.uid());

drop policy if exists "valoraciones: cambiar propias" on public.valoraciones;
create policy "valoraciones: cambiar propias" on public.valoraciones for update to authenticated
  using (usuario = auth.uid()) with check (usuario = auth.uid());

-- ---------- Fotos (Storage): bucket público, 3 MB por foto, solo imágenes ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- Cada cuenta solo sube y borra dentro de su carpeta (<id de usuario>/foto.jpg).
drop policy if exists "fotos: subir propias" on storage.objects;
create policy "fotos: subir propias" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "fotos: borrar propias" on storage.objects;
create policy "fotos: borrar propias" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Mapa Calistenia: comunidad (apodos, check-ins y rachas, juntadas y retos con video).
-- Cómo usarlo: Supabase → SQL Editor → New query → pega todo este archivo → Run.
-- Necesita que schema.sql ya esté ejecutado (usa is_admin() y la tabla parques). Se puede ejecutar varias veces.
--
-- Cómo funciona:
--  * Cada cuenta (la anónima del navegador vale) puede ponerse un apodo, que es lo único que sale en los rankings.
--  * Check-in: solo con la función hacer_checkin(), que comprueba que la persona está a menos de 1 km del parque
--    (la ubicación no se guarda). Uno por parque y día.
--  * Juntadas: cualquiera crea una en un parque aprobado (máximo 5 al día, hasta 90 días a futuro) y otros se anotan.
--  * Retos: cada marca lleva un enlace a un video de Instagram, TikTok o YouTube (máximo 10 marcas al día).
--  * Cada cuenta borra lo suyo; un admin puede borrar todo.

-- ---------- Apodos ----------
create table if not exists public.atletas (
  usuario  uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  apodo    text not null check (char_length(apodo) between 2 and 24),
  creado   timestamptz not null default now()
);
create unique index if not exists atletas_apodo_unico on public.atletas (lower(apodo));
alter table public.atletas enable row level security;
drop policy if exists "atletas: leer" on public.atletas;
create policy "atletas: leer" on public.atletas for select to anon, authenticated using (true);
drop policy if exists "atletas: crear propio" on public.atletas;
create policy "atletas: crear propio" on public.atletas for insert to authenticated with check (usuario = auth.uid());
drop policy if exists "atletas: cambiar propio" on public.atletas;
create policy "atletas: cambiar propio" on public.atletas for update to authenticated
  using (usuario = auth.uid() or public.is_admin()) with check (usuario = auth.uid() or public.is_admin());
drop policy if exists "atletas: borrar" on public.atletas;
create policy "atletas: borrar" on public.atletas for delete to authenticated using (usuario = auth.uid() or public.is_admin());

-- ---------- Check-ins (rachas y ranking por parque) ----------
create table if not exists public.checkins (
  parque   uuid not null references public.parques(id) on delete cascade,
  usuario  uuid not null references auth.users(id) on delete cascade,
  dia      date not null,
  creado   timestamptz not null default now(),
  primary key (parque, usuario, dia)
);
create index if not exists checkins_usuario_idx on public.checkins (usuario, dia desc);
create index if not exists checkins_parque_idx on public.checkins (parque, dia desc);
alter table public.checkins enable row level security;
drop policy if exists "checkins: leer" on public.checkins;
create policy "checkins: leer" on public.checkins for select to anon, authenticated using (true);
drop policy if exists "checkins: borrar" on public.checkins;
create policy "checkins: borrar" on public.checkins for delete to authenticated using (usuario = auth.uid() or public.is_admin());
-- Sin política de insertar: el check-in se hace solo con esta función, que comprueba la distancia al parque.

create or replace function public.hacer_checkin(p_parque uuid, p_dia date, p_lat double precision, p_lng double precision)
returns void language plpgsql security definer set search_path = public as $$
declare
  pk record;
  dist double precision;
  hoy date := (now() at time zone 'utc')::date;
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  -- "dia" es la fecha del teléfono; se acepta ±1 día por las zonas horarias.
  if p_dia < hoy - 1 or p_dia > hoy + 1 then raise exception 'fecha no válida'; end if;
  if (select count(*) from public.checkins where usuario = auth.uid() and creado > now() - interval '1 day') >= 10 then
    raise exception 'límite de check-ins por hoy';
  end if;
  select lat, lng into pk from public.parques where id = p_parque and estado = 'aprobado';
  if not found then raise exception 'parque no encontrado'; end if;
  dist := 2 * 6371000 * asin(sqrt(power(sin(radians(p_lat - pk.lat) / 2), 2)
          + cos(radians(pk.lat)) * cos(radians(p_lat)) * power(sin(radians(p_lng - pk.lng) / 2), 2)));
  if dist > 1000 then raise exception 'demasiado lejos del parque'; end if;
  insert into public.checkins (parque, usuario, dia) values (p_parque, auth.uid(), p_dia) on conflict do nothing;
end $$;
revoke all on function public.hacer_checkin(uuid, date, double precision, double precision) from public, anon;
grant execute on function public.hacer_checkin(uuid, date, double precision, double precision) to authenticated;

-- ---------- Juntadas ----------
create table if not exists public.juntadas (
  id       uuid primary key default gen_random_uuid(),
  parque   uuid not null references public.parques(id) on delete cascade,
  usuario  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo   text not null check (char_length(titulo) between 2 and 80),
  cuando   timestamptz not null,
  nota     text not null default '' check (char_length(nota) <= 300),
  creado   timestamptz not null default now()
);
create index if not exists juntadas_cuando_idx on public.juntadas (cuando);
create index if not exists juntadas_parque_idx on public.juntadas (parque, cuando);
create table if not exists public.juntada_asistentes (
  juntada  uuid not null references public.juntadas(id) on delete cascade,
  usuario  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  creado   timestamptz not null default now(),
  primary key (juntada, usuario)
);
create or replace function public.juntadas_hoy(uid uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.juntadas where usuario = uid and creado > now() - interval '1 day';
$$;
alter table public.juntadas enable row level security;
alter table public.juntada_asistentes enable row level security;
drop policy if exists "juntadas: leer" on public.juntadas;
create policy "juntadas: leer" on public.juntadas for select to anon, authenticated using (true);
drop policy if exists "juntadas: crear" on public.juntadas;
create policy "juntadas: crear" on public.juntadas for insert to authenticated
  with check (usuario = auth.uid() and cuando > now() - interval '1 hour' and cuando < now() + interval '90 days'
              and public.juntadas_hoy(auth.uid()) < 5
              and exists (select 1 from public.parques p where p.id = parque and p.estado = 'aprobado'));
drop policy if exists "juntadas: borrar" on public.juntadas;
create policy "juntadas: borrar" on public.juntadas for delete to authenticated using (usuario = auth.uid() or public.is_admin());
drop policy if exists "asistentes: leer" on public.juntada_asistentes;
create policy "asistentes: leer" on public.juntada_asistentes for select to anon, authenticated using (true);
drop policy if exists "asistentes: anotarse" on public.juntada_asistentes;
create policy "asistentes: anotarse" on public.juntada_asistentes for insert to authenticated with check (usuario = auth.uid());
drop policy if exists "asistentes: borrarse" on public.juntada_asistentes;
create policy "asistentes: borrarse" on public.juntada_asistentes for delete to authenticated using (usuario = auth.uid() or public.is_admin());

-- ---------- Retos con video ----------
create table if not exists public.marcas (
  id       uuid primary key default gen_random_uuid(),
  reto     text not null check (reto in ('dominadas','fondos','flexiones','muscleups','lsit','pino')),
  parque   uuid not null references public.parques(id) on delete cascade,
  usuario  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  valor    integer not null check (valor between 1 and 3600),
  video    text not null check (char_length(video) <= 300
             and video ~* '^https://([a-z0-9-]+\.)*(instagram\.com|tiktok\.com|youtube\.com|youtu\.be)/\S+$'),
  creado   timestamptz not null default now()
);
create index if not exists marcas_reto_idx on public.marcas (reto, valor desc);
create index if not exists marcas_usuario_idx on public.marcas (usuario, creado);
create or replace function public.marcas_hoy(uid uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.marcas where usuario = uid and creado > now() - interval '1 day';
$$;
alter table public.marcas enable row level security;
drop policy if exists "marcas: leer" on public.marcas;
create policy "marcas: leer" on public.marcas for select to anon, authenticated using (true);
drop policy if exists "marcas: crear" on public.marcas;
create policy "marcas: crear" on public.marcas for insert to authenticated
  with check (usuario = auth.uid() and public.marcas_hoy(auth.uid()) < 10);
drop policy if exists "marcas: borrar" on public.marcas;
create policy "marcas: borrar" on public.marcas for delete to authenticated using (usuario = auth.uid() or public.is_admin());

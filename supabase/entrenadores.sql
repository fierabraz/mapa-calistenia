-- Mapa Calistenia: entrenadores con suscripción mensual.
-- Cómo usarlo: Supabase → SQL Editor → New query → pega todo este archivo → Run.
-- Necesita que schema.sql ya esté ejecutado (usa is_admin() y el bucket "fotos"). Se puede ejecutar varias veces.
--
-- Cómo funciona:
--  * Cada cuenta (anónima vale) puede tener un perfil de entrenador. Entra como 'pendiente' y sin pago.
--  * El email es privado: solo lo ven el propio entrenador y la administración (para cuadrar el pago).
--  * El perfil sale en la web solo si está 'aprobado' y pagado_hasta es hoy o después.
--  * Solo un admin puede cambiar el estado y la fecha de pago.

create table if not exists public.entrenadores (
  id              uuid primary key default gen_random_uuid(),
  usuario         uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  nombre          text not null check (char_length(nombre) between 2 and 60),
  foto            text not null default '' check (char_length(foto) <= 200),
  bio             text not null default '' check (char_length(bio) <= 500),
  especialidades  text[] not null default '{}' check (cardinality(especialidades) <= 10),
  precio          text not null default '' check (char_length(precio) <= 60),
  whatsapp        text not null default '' check (whatsapp ~ '^[0-9]{0,15}$'),
  instagram       text not null default '' check (instagram ~ '^[A-Za-z0-9._]{0,30}$'),
  email           text not null check (char_length(email) between 5 and 120),
  parques         uuid[] not null check (cardinality(parques) between 1 and 5),
  estado          text not null default 'pendiente' check (estado in ('pendiente','aprobado','pausado')),
  pagado_hasta    date,
  creado          timestamptz not null default now(),
  editado         timestamptz not null default now(),
  check (whatsapp <> '' or instagram <> '')
);
alter table public.entrenadores add column if not exists regalo boolean not null default false;  -- ya recibió los 3 meses de regalo
create index if not exists entrenadores_parques_idx on public.entrenadores using gin (parques);

-- Quien no es admin no puede tocar el estado ni la fecha de pago.
create or replace function public.entrenadores_proteger() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.usuario := auth.uid();
    new.creado := now();
    if not public.is_admin() then new.estado := 'pendiente'; new.pagado_hasta := null; new.regalo := false; end if;
  else
    new.usuario := old.usuario;
    new.creado := old.creado;
    if not public.is_admin() and coalesce(current_setting('app.regalo', true), '') <> '1' then
      new.estado := old.estado; new.pagado_hasta := old.pagado_hasta; new.regalo := old.regalo;
    end if;
  end if;
  new.editado := now();
  return new;
end $$;
drop trigger if exists entrenadores_proteger on public.entrenadores;
create trigger entrenadores_proteger before insert or update on public.entrenadores
  for each row execute function public.entrenadores_proteger();

alter table public.entrenadores enable row level security;
drop policy if exists "entrenadores: leer propio o admin" on public.entrenadores;
create policy "entrenadores: leer propio o admin" on public.entrenadores for select to authenticated
  using (usuario = auth.uid() or public.is_admin());
drop policy if exists "entrenadores: crear propio" on public.entrenadores;
create policy "entrenadores: crear propio" on public.entrenadores for insert to authenticated
  with check (usuario = auth.uid() or public.is_admin());
drop policy if exists "entrenadores: editar propio o admin" on public.entrenadores;
create policy "entrenadores: editar propio o admin" on public.entrenadores for update to authenticated
  using (usuario = auth.uid() or public.is_admin()) with check (usuario = auth.uid() or public.is_admin());
drop policy if exists "entrenadores: borrar propio o admin" on public.entrenadores;
create policy "entrenadores: borrar propio o admin" on public.entrenadores for delete to authenticated
  using (usuario = auth.uid() or public.is_admin());

-- Lo que ve todo el mundo: solo perfiles aprobados y al día, sin el email.
create or replace view public.entrenadores_publicos as
  select id, nombre, foto, bio, especialidades, precio, whatsapp, instagram, parques
  from public.entrenadores
  where estado = 'aprobado' and pagado_hasta >= current_date;
grant select on public.entrenadores_publicos to anon, authenticated;

-- ---------- Regalo: 3 meses gratis a quien agrega un parque ----------
-- Cuando un admin aprueba un parque, si quien lo creó tiene perfil de entrenador y aún no recibió el regalo,
-- se le suman 3 meses. También funciona al revés: si el parque ya estaba aprobado y después crea su perfil.
-- El perfil igual tiene que estar 'aprobado' por un admin para salir en el mapa.
create or replace function public.dar_regalo(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if uid is null then return; end if;
  if not exists (select 1 from public.parques where creado_por = uid and estado = 'aprobado') then return; end if;
  perform set_config('app.regalo', '1', true);
  update public.entrenadores
     set pagado_hasta = (greatest(coalesce(pagado_hasta, current_date), current_date) + interval '3 months')::date,
         regalo = true
   where usuario = uid and not regalo;
  perform set_config('app.regalo', '', true);
end $$;
revoke execute on function public.dar_regalo(uuid) from public, anon, authenticated;

create or replace function public.regalo_al_aprobar_parque() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.estado = 'aprobado' and (tg_op = 'INSERT' or old.estado is distinct from 'aprobado') then
    perform public.dar_regalo(new.creado_por);
  end if;
  return null;
end $$;
drop trigger if exists regalo_al_aprobar_parque on public.parques;
create trigger regalo_al_aprobar_parque after insert or update of estado on public.parques
  for each row execute function public.regalo_al_aprobar_parque();

create or replace function public.regalo_al_crear_entrenador() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.dar_regalo(new.usuario);
  return null;
end $$;
drop trigger if exists regalo_al_crear_entrenador on public.entrenadores;
create trigger regalo_al_crear_entrenador after insert on public.entrenadores
  for each row execute function public.regalo_al_crear_entrenador();

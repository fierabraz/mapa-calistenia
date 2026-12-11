-- Mapa Calistenia: fotos que los visitantes agregan a parques que ya existen.
-- Las fotos quedan pendientes hasta que la administración las aprueba en "Moderar".
-- Cada parque tiene como máximo 5 fotos (contando las que esperan revisión).
-- Cómo usarlo: Supabase → SQL Editor → New query → pega todo este archivo → Run.
-- Necesita que schema.sql ya esté ejecutado (usa is_admin() y el bucket "fotos"). Se puede ejecutar varias veces.

create table if not exists public.fotos_pendientes (
  id       uuid primary key default gen_random_uuid(),
  parque   uuid not null references public.parques(id) on delete cascade,
  usuario  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ruta     text not null unique check (char_length(ruta) between 1 and 200),
  creado   timestamptz not null default now()
);
create index if not exists fotos_pendientes_parque_idx on public.fotos_pendientes (parque);
create index if not exists fotos_pendientes_usuario_idx on public.fotos_pendientes (usuario, creado);
alter table public.fotos_pendientes enable row level security;

-- Quien sube y la fecha no se pueden falsear.
create or replace function public.fotos_pendientes_antes_de_insertar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.usuario := auth.uid();
  new.creado := now();
  return new;
end $$;
drop trigger if exists fotos_pendientes_antes_de_insertar on public.fotos_pendientes;
create trigger fotos_pendientes_antes_de_insertar before insert on public.fotos_pendientes
  for each row execute function public.fotos_pendientes_antes_de_insertar();

-- Huecos libres en un parque aprobado: 5 menos las fotos publicadas y las que esperan revisión.
create or replace function public.fotos_libres(p uuid) returns integer
language sql stable security definer set search_path = public as $$
  select 5 - coalesce((select cardinality(fotos) from public.parques where id = p and estado = 'aprobado'), 5)
           - (select count(*)::int from public.fotos_pendientes where parque = p);
$$;
grant execute on function public.fotos_libres(uuid) to anon, authenticated;

-- Límite anti-spam: 15 fotos por cuenta y día.
create or replace function public.fotos_pendientes_hoy(uid uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.fotos_pendientes where usuario = uid and creado > now() - interval '1 day';
$$;

drop policy if exists "fotos_pendientes: leer propias o admin" on public.fotos_pendientes;
create policy "fotos_pendientes: leer propias o admin" on public.fotos_pendientes for select to authenticated
  using (usuario = auth.uid() or public.is_admin());
drop policy if exists "fotos_pendientes: subir" on public.fotos_pendientes;
create policy "fotos_pendientes: subir" on public.fotos_pendientes for insert to authenticated
  with check (split_part(ruta, '/', 1) = auth.uid()::text
              and public.fotos_libres(parque) > 0
              and public.fotos_pendientes_hoy(auth.uid()) < 15);
drop policy if exists "fotos_pendientes: borrar propias o admin" on public.fotos_pendientes;
create policy "fotos_pendientes: borrar propias o admin" on public.fotos_pendientes for delete to authenticated
  using (usuario = auth.uid() or public.is_admin());

-- Aprobar: la foto pasa al parque (al final de su galería) y sale de la lista de pendientes.
create or replace function public.aprobar_foto(p_id uuid) returns text[]
language plpgsql security definer set search_path = public as $$
declare f public.fotos_pendientes; r text[];
begin
  if not public.is_admin() then raise exception 'solo administración' using errcode = '42501'; end if;
  select * into f from public.fotos_pendientes where id = p_id for update;
  if not found then raise exception 'foto no encontrada' using errcode = 'P0002'; end if;
  update public.parques set fotos = array_append(fotos, f.ruta)
    where id = f.parque and cardinality(fotos) < 5 and not (f.ruta = any(fotos))
    returning fotos into r;
  if r is null then raise exception 'el parque ya tiene 5 fotos' using errcode = 'P0001'; end if;
  delete from public.fotos_pendientes where id = p_id;
  return r;
end $$;
revoke execute on function public.aprobar_foto(uuid) from public, anon;
grant execute on function public.aprobar_foto(uuid) to authenticated;

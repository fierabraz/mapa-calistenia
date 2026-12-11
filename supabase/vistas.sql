-- Mapa Calistenia: cuántas veces se abre cada parque en la web (para ver qué parques interesan más).
-- Cómo usarlo: Supabase → SQL Editor → New query → pega todo este archivo → Run.
-- Necesita que schema.sql ya esté ejecutado (usa is_admin() y la tabla parques). Se puede ejecutar varias veces.
--
-- Cómo funciona:
--  * Cada vez que alguien abre la ficha de un parque, la web llama a sumar_vista() (una vez por parque y visita,
--    sin crear cuenta ni guardar quién fue). Se guarda solo un contador por parque y día.
--  * Solo la administración puede leer los números, con parques_mas_vistos(dias), en la pantalla "Moderar".
--  * Las visitas generales de la web (personas, países, de dónde llegan) se ven en Cloudflare Web Analytics.

create table if not exists public.vistas_parque (
  parque  uuid not null references public.parques(id) on delete cascade,
  dia     date not null default current_date,
  vistas  integer not null default 0,
  primary key (parque, dia)
);
alter table public.vistas_parque enable row level security;  -- sin políticas: solo se usa con las funciones de abajo

create or replace function public.sumar_vista(p_parque uuid) returns void
  language sql security definer set search_path = public as $$
  insert into public.vistas_parque (parque, dia, vistas)
  select id, current_date, 1 from public.parques where id = p_parque and estado = 'aprobado'
  on conflict (parque, dia) do update set vistas = public.vistas_parque.vistas + 1;
$$;
revoke all on function public.sumar_vista(uuid) from public;
grant execute on function public.sumar_vista(uuid) to anon, authenticated;

create or replace function public.parques_mas_vistos(dias integer default 30)
  returns table (parque uuid, vistas bigint)
  language sql stable security definer set search_path = public as $$
  select v.parque, sum(v.vistas)::bigint
  from public.vistas_parque v
  where public.is_admin() and v.dia > current_date - greatest(1, least(dias, 3650))
  group by v.parque
  order by 2 desc
  limit 50;
$$;
revoke all on function public.parques_mas_vistos(integer) from public;
grant execute on function public.parques_mas_vistos(integer) to authenticated;

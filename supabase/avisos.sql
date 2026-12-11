-- Mapa Calistenia: aviso por correo cuando alguien sube un parque o se inscribe un entrenador.
-- Cómo usarlo: primero crea la Edge Function "avisar" (ver README, sección "Avisos por correo").
-- Después: Supabase → SQL Editor → New query → pega todo este archivo → Run. Se puede ejecutar varias veces.
--
-- Cómo funciona:
--  * Al guardarse un parque pendiente o un perfil de entrenador, la base de datos llama a la función "avisar"
--    con solo el nombre de la tabla y el id (sin claves ni datos personales).
--  * La función vuelve a leer el registro, comprueba en la tabla "avisos" que no se haya avisado antes
--    y manda el correo con Resend. Así nadie puede usarla para mandar correos inventados ni repetidos.
--  * Si el aviso falla, el parque o el perfil se guarda igual.

create extension if not exists pg_net with schema extensions;

-- Registro de avisos ya enviados (uno por registro). Solo lo usa la función, con su clave de servicio.
create table if not exists public.avisos (
  tabla     text not null,
  registro  uuid not null,
  enviado   timestamptz not null default now(),
  primary key (tabla, registro)
);
alter table public.avisos enable row level security;  -- sin políticas: nadie lo lee desde la web

create or replace function public.avisar_por_correo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url     := 'https://ktbhzclzjusxauouxzdu.supabase.co/functions/v1/avisar',
    body    := jsonb_build_object('tabla', tg_table_name, 'id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return new;
exception when others then
  return new;  -- un aviso que falla nunca impide guardar
end $$;
revoke execute on function public.avisar_por_correo() from public, anon, authenticated;

-- Parques nuevos que quedan pendientes de revisar (los que sube un admin entran aprobados y no avisan).
drop trigger if exists avisar_parque on public.parques;
create trigger avisar_parque after insert on public.parques
  for each row when (new.estado = 'pendiente') execute function public.avisar_por_correo();

-- Entrenadores que se inscriben.
drop trigger if exists avisar_entrenador on public.entrenadores;
create trigger avisar_entrenador after insert on public.entrenadores
  for each row execute function public.avisar_por_correo();

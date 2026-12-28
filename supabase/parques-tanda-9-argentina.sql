-- Mapa Calistenia: novena tanda, más parques públicos de Argentina (10 parques).
-- Cómo usarlo: Supabase → tu proyecto → SQL Editor → New query → pega todo este archivo → Run.
-- Se puede ejecutar varias veces: no agrega un parque si ya hay otro a menos de ~150 m.
-- Los parques quedan 'aprobado' y a nombre de la cuenta de administración (la primera de la tabla admins).
-- Fuentes: lugares de Overture Maps (release 2026-12-16) y leisure=fitness_station de OpenStreetMap.
-- Solo espacios públicos (plazas, parques, costaneras); equipamiento estimado; ubicaciones aproximadas.

do $$
declare
  admin uuid := (select user_id from public.admins limit 1);
  n int;
begin
  if admin is null then raise exception 'No hay ninguna cuenta en la tabla admins: crea primero tu usuario de administración.'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);

  insert into public.parques (nombre, ciudad, pais, lat, lng, equipamiento, extras, descripcion, estado)
  select v.nombre, v.ciudad, v.pais, v.lat, v.lng, v.equipamiento, array['gratis']::text[], v.descripcion, 'aprobado'
  from (values
    ('Gimnasio al aire libre del Rosedal', 'Buenos Aires', 'Argentina', -34.57164, -58.41356, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en el Rosedal de Palermo (Parque Tres de Febrero). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Parque Saavedra', 'Buenos Aires', 'Argentina', -34.55069, -58.4827, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Barras de calistenia en el Parque Saavedra, donde también se dan clases de street workout. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Estación fitness Parque de los Patricios', 'Buenos Aires', 'Argentina', -34.63605, -58.40007, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Estación de ejercicios al aire libre en el Parque de los Patricios, Av. Caseros. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Estación de ejercicios Agronomía', 'Buenos Aires', 'Argentina', -34.59336, -58.47572, array['barra-alta', 'paralelas']::text[], 'Estación de ejercicios al aire libre (OpenStreetMap), Comuna 15. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Estación de ejercicios Palermo', 'Buenos Aires', 'Argentina', -34.57775, -58.44117, array['barra-alta', 'paralelas']::text[], 'Estación de ejercicios al aire libre (OpenStreetMap), Comuna 14. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Estación de ejercicios Comuna 9', 'Buenos Aires', 'Argentina', -34.67102, -58.49362, array['barra-alta', 'paralelas']::text[], 'Estación de ejercicios al aire libre (OpenStreetMap), Comuna 9. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Gimnasio al aire libre Paseo de la Costa Norte', 'Vicente López', 'Argentina', -34.51997, -58.47099, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Zona de entrenamiento al aire libre en el Paseo de la Costa, a la altura de la Av. Raúl Alfonsín. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Parque Quirós', 'Colón', 'Argentina', -32.22599, -58.13265, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Espacio de calistenia en el Parque Quirós, Colón (Entre Ríos). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Balneario Thompson', 'Paraná', 'Argentina', -31.71543, -60.50659, array['barra-alta', 'paralelas']::text[], 'Barras de calistenia en el Balneario Thompson, a orillas del río Paraná. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Plaza Saludable Saint Germain', 'Santiago del Estero', 'Argentina', -27.81499, -64.24781, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Plaza saludable con aparatos de ejercicio en el barrio Saint Germain. Ubicación aproximada: si la conoces, avísanos en los comentarios.')
  ) as v(nombre, ciudad, pais, lat, lng, equipamiento, descripcion)
  where not exists (
    select 1 from public.parques p
    where abs(p.lat - v.lat) < 0.0014 and abs(p.lng - v.lng) < 0.0014
  );
  get diagnostics n = row_count;
  raise notice 'Parques nuevos cargados: %', n;
end $$;

-- Para revisar lo cargado:
select pais, ciudad, nombre, estado from public.parques order by pais, ciudad, nombre;

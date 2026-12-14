-- Mapa Calistenia: sexta tanda, Argentina (11 parques).
-- Cómo usarlo: Supabase → tu proyecto → SQL Editor → New query → pega todo este archivo → Run.
-- Se puede ejecutar varias veces: no agrega un parque si ya hay otro a menos de ~150 m.
-- Los parques quedan 'aprobado' y a nombre de la cuenta de administración (la primera de la tabla admins).
-- Fuentes: circuitos oficiales de la Ciudad de Buenos Aires y de Mar del Plata, spots de calisthenics-parks.com
-- y lugares de Overture Maps; cada plaza ubicada con su polígono en Overture Maps / OpenStreetMap. Ubicaciones aproximadas.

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
    ('Calistenia Plaza Irlanda', 'Buenos Aires', 'Argentina', -34.61447, -58.45779, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Sector de calistenia de la Ciudad en la Plaza Irlanda, Caballito. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Paseo Versailles', 'Buenos Aires', 'Argentina', -34.63225, -58.52207, array['barra-alta', 'paralelas']::text[], 'Zona de street workout en el Paseo Versailles, Comuna 10. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Paseo Chacarita de los Colegiales', 'Buenos Aires', 'Argentina', -34.59321, -58.45597, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Circuito de calistenia de la Ciudad en el Paseo Chacarita de los Colegiales. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Plaza Libertad', 'Olivos', 'Argentina', -34.52767, -58.50303, array['barra-alta', 'paralelas']::text[], 'Barras de calistenia en la Plaza Libertad, Olivos, Vicente López. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Plaza Sarmiento', 'Carapachay', 'Argentina', -34.53151, -58.5346, array['barra-alta']::text[], 'Barras de dominadas en la Plaza Domingo Faustino Sarmiento, Carapachay. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Paseo de la Costa', 'Vicente López', 'Argentina', -34.52509, -58.46763, array['barra-alta', 'paralelas']::text[], 'Espacio de calistenia en el Paseo de la Costa, Vicente López. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Parque Primavesi', 'Mar del Plata', 'Argentina', -38.02866, -57.54239, array['barra-alta', 'paralelas', 'espalderas']::text[], 'Primera plataforma pública de calistenia de Mar del Plata, junto a la estación saludable del Parque Primavesi. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Velódromo', 'San Carlos de Bariloche', 'Argentina', -41.13635, -71.2925, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia junto al velódromo de Bariloche. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Parque de las Colectividades', 'Rosario', 'Argentina', -32.93232, -60.64714, array['barra-alta', 'paralelas', 'barras-bajas', 'banco']::text[], 'Barras de calistenia en el Parque de las Colectividades, Rosario. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Parque San Martín', 'Salta', 'Argentina', -24.79346, -65.40304, array['barra-alta', 'paralelas']::text[], 'Barras de calistenia en el Parque San Martín, Salta. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Costanera San Nicolás', 'San Nicolás de los Arroyos', 'Argentina', -33.32448, -60.21675, array['barra-alta', 'paralelas']::text[], 'Espacio de calistenia y street workout en la Costanera de San Nicolás. Ubicación aproximada: si la conoces, avísanos en los comentarios.')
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

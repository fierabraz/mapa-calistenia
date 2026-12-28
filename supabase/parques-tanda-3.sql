-- Mapa Calistenia: tercera tanda de parques (26: 22 en Estados Unidos y 4 en Buenos Aires).
-- Cómo usarlo: Supabase → tu proyecto → SQL Editor → New query → pega todo este archivo → Run.
-- Se puede ejecutar varias veces: no agrega un parque si ya hay otro a menos de ~150 m.
-- Los parques quedan 'aprobado' y a nombre de la cuenta de administración (la primera de la tabla admins).
-- Fuentes: lugares de Overture Maps (EE. UU.); circuitos de calistenia del Gobierno de la Ciudad de Buenos Aires,
-- ubicados con las plazas de Overture Maps / OpenStreetMap. Ubicaciones aproximadas.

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
    ('Original Muscle Beach', 'Santa Monica', 'Estados Unidos', 34.009, -118.49476, array['barra-alta', 'paralelas', 'anillas']::text[], 'El Muscle Beach original de Santa Monica, California: barras, paralelas y anillas junto al muelle, en Ocean Front Walk. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Muscle Beach Venice', 'Los Ángeles', 'Estados Unidos', 33.9852, -118.47299, array['barra-alta', 'paralelas', 'anillas']::text[], 'Zona de barras y paralelas del Muscle Beach de Venice Beach, Los Ángeles, California. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Fitness Court Marina Green', 'San Francisco', 'Estados Unidos', 37.80609, -122.43518, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Fitness Court al aire libre en el Marina Green, San Francisco, California. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Fitness Court Roosevelt Park', 'Sacramento', 'Estados Unidos', 38.57368, -121.49754, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Fitness Court en el Roosevelt Park, Sacramento, California. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Fitness Court Burkhart Park', 'Albany', 'Estados Unidos', 44.6371, -123.08029, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Fitness Court en el Burkhart Park, Albany, Oregón. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Lummus Park 6th Street Fitness Area', 'Miami Beach', 'Estados Unidos', 25.78377, -80.12993, array['barra-alta', 'paralelas', 'anillas']::text[], 'Zona de ejercicio al aire libre de Lummus Park, calle 6 y Ocean Drive, Miami Beach, Florida. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Anna Maria Calisthenics Park', 'Holmes Beach', 'Estados Unidos', 27.51151, -82.71375, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Flotilla Dr, Holmes Beach, Florida. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('FitLot West Manor Park', 'Atlanta', 'Estados Unidos', 33.73561, -84.49109, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Parque de ejercicio al aire libre FitLot en West Manor Park, Atlanta, Georgia. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Johnson-O''Hagan Outdoor Fitness Park', 'Lawrenceville', 'Estados Unidos', 33.93956, -84.11556, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Parque de ejercicio al aire libre en Lawrenceville, Georgia. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('FitLot Lamond Recreation Center', 'Washington D. C.', 'Estados Unidos', 38.96758, -77.00824, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Parque de ejercicio al aire libre FitLot en el Lamond Recreation Center, Washington D. C. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Neabsco Regional Park Fitness Station', 'Woodbridge', 'Estados Unidos', 38.61264, -77.27445, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Estación de ejercicio en el Neabsco Regional Park, Woodbridge, Virginia. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Muscle Beach Virginia Beach', 'Virginia Beach', 'Estados Unidos', 36.86394, -75.97911, array['barra-alta', 'paralelas']::text[], 'Zona de barras frente al mar en Atlantic Ave, Virginia Beach, Virginia. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Fitness Court Leeds Memorial Park', 'Leeds', 'Estados Unidos', 33.53968, -86.55969, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Fitness Court en el Leeds Memorial Park, Leeds, Alabama. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('FitLot Jacob Hoffner Park', 'Cincinnati', 'Estados Unidos', 39.16057, -84.54016, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Parque de ejercicio al aire libre FitLot en Jacob Hoffner Park, Cincinnati, Ohio. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('FitLot Hog Alley', 'Metairie', 'Estados Unidos', 29.99579, -90.13171, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Parque de ejercicio al aire libre FitLot en Metairie, Luisiana. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Fitness Court Callahan Park', 'Malden', 'Estados Unidos', 42.42396, -71.07635, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Fitness Court en el Callahan Park, Malden, Massachusetts. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('FitLot Derryfield Park', 'Manchester', 'Estados Unidos', 42.99562, -71.44439, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Parque de ejercicio al aire libre FitLot en Derryfield Park, Manchester, Nuevo Hampshire. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Venetian Shores Workout Station', 'Babylon', 'Estados Unidos', 40.67015, -73.34812, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Estación de ejercicio al aire libre en Venetian Shores Park, Babylon, Nueva York. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Fitness Court Brownstown', 'Brownstown', 'Estados Unidos', 42.15298, -83.26362, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Fitness Court en King Rd, Brownstown, Míchigan. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Fitness Court Aquatic Zoo', 'Mount Vernon', 'Estados Unidos', 38.29778, -88.93174, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Fitness Court junto al Aquatic Zoo, Mount Vernon, Illinois. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Fitness Court Lawton', 'Lawton', 'Estados Unidos', 34.60296, -98.43399, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Fitness Court en W Gore Blvd, Lawton, Oklahoma. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('FitLot Roosevelt Park', 'Rapid City', 'Estados Unidos', 44.08317, -103.20712, array['barra-alta', 'paralelas', 'fondos', 'banco']::text[], 'Parque de ejercicio al aire libre FitLot en Roosevelt Park, Rapid City, Dakota del Sur. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Plaza República de Haití', 'Buenos Aires', 'Argentina', -34.56763, -58.4205, array['barra-alta', 'paralelas', 'espalderas', 'barras-bajas']::text[], 'Circuito de calistenia de la Ciudad en la Plaza República de Haití, Palermo. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Plaza Onésimo Leguizamón', 'Buenos Aires', 'Argentina', -34.65587, -58.51845, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Polo de calistenia en la Plaza Dr. Onésimo Leguizamón, Versalles. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Parque Thays', 'Buenos Aires', 'Argentina', -34.58486, -58.38717, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Circuito de calistenia de la Ciudad en el Parque Carlos Thays, Recoleta. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Paseo del Bajo', 'Buenos Aires', 'Argentina', -34.6017, -58.36225, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Postas de calistenia en el Parque Lineal Paseo del Bajo (Plazoleta Francisco Urondo), Av. Huergo, Puerto Madero. Ubicación aproximada: si la conoces, avísanos en los comentarios.')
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

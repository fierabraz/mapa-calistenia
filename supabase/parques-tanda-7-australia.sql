-- Mapa Calistenia: séptima tanda, Australia (42 parques).
-- Cómo usarlo: Supabase → tu proyecto → SQL Editor → New query → pega todo este archivo → Run.
-- Se puede ejecutar varias veces: no agrega un parque si ya hay otro a menos de ~150 m.
-- Los parques quedan 'aprobado' y a nombre de la cuenta de administración (la primera de la tabla admins).
-- Fuentes: lugares de Overture Maps (gimnasios al aire libre y estaciones de ejercicio en parques públicos)
-- y leisure=fitness_station de OpenStreetMap. Equipamiento estimado; ubicaciones aproximadas.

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
    ('Meredith Pioneer Park Outdoor Gym', 'Meredith', 'Australia', -37.84638, 144.07444, array['barra-alta', 'barras-bajas']::text[], 'Gimnasio al aire libre en Pioneer Park, Meredith (Victoria). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Heathdale Glen Orden Wetlands Outdoor Gym', 'Werribee', 'Australia', -37.88427, 144.66987, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Circuito de ejercicios al aire libre en los humedales Heathdale Glen Orden, Werribee. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Homestead Run Outdoor Gym', 'Truganina', 'Australia', -37.88552, 144.75835, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Homestead Run, Truganina (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('M.O. Moran Reserve Outdoor Gym', 'Melbourne', 'Australia', -37.87829, 144.97594, array['barra-alta', 'paralelas', 'barras-bajas', 'banco']::text[], 'Gimnasio al aire libre y punto de street workout en M.O. Moran Reserve, St Kilda. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Docklands Fitness Station', 'Melbourne', 'Australia', -37.82027, 144.9478, array['barra-alta', 'paralelas']::text[], 'Estación de ejercicios junto a The Hub, Docklands. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Delahey Recreational Reserve Outdoor Gym', 'Delahey', 'Australia', -37.71645, 144.77418, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Delahey Recreational Reserve (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Sunvale Community Park Outdoor Gym', 'Sunshine West', 'Australia', -37.78275, 144.83599, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Sunvale Community Park (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Victory Park Outdoor Gym', 'Ballarat', 'Australia', -37.59319, 143.83942, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Victory Park, Ballarat. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('North Melbourne Recreation Reserve Fitness Station', 'Melbourne', 'Australia', -37.79907, 144.94023, array['barra-alta', 'paralelas']::text[], 'Estación de ejercicios en North Melbourne Recreation Reserve. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Galada Reserve Fitness Stations', 'Melbourne', 'Australia', -37.77995, 144.93995, array['barra-alta', 'paralelas']::text[], 'Dos estaciones de ejercicios en Galada Reserve, Parkville. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Craigieburn Gardens Outdoor Gym', 'Craigieburn', 'Australia', -37.6002, 144.9353, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Craigieburn Gardens (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Princes Park Fitness Stations', 'Melbourne', 'Australia', -37.78717, 144.96158, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Estaciones de ejercicios a lo largo del circuito de Princes Park, Carlton North. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('De Chene Reserve Outdoor Gym', 'Coburg', 'Australia', -37.74146, 144.97797, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en De Chene Reserve, Coburg (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Hilltop Nature Reserve Outdoor Gym', 'Narre Warren', 'Australia', -38.08125, 145.30304, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Hilltop Nature Reserve (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Thomas Street South Reserve Outdoor Gym', 'Brighton East', 'Australia', -37.94081, 145.01754, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Thomas Street South Reserve (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('J.C. Donath Reserve Outdoor Gym', 'Reservoir', 'Australia', -37.70093, 145.01275, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en J.C. Donath Reserve, Reservoir (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Morris Williams Reserve Outdoor Gym', 'Bulleen', 'Australia', -37.77089, 145.09014, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Morris Williams Reserve (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('1000 Steps Kokoda Track Outdoor Gym', 'Ferntree Gully', 'Australia', -37.88764, 145.31788, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre al pie de los 1000 Steps (Kokoda Track), Dandenong Ranges. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Doncaster Reserve Outdoor Gym', 'Doncaster', 'Australia', -37.78823, 145.15186, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Doncaster Reserve (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Warburton Water World Outdoor Gym', 'Warburton', 'Australia', -37.754, 145.70383, array['barra-alta', 'barras-bajas']::text[], 'Gimnasio al aire libre junto a Warburton Water World. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Wonguim Wilam Outdoor Gym', 'Ringwood North', 'Australia', -37.73652, 145.22243, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en el parque wonguim wilam (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Andrew Park Outdoor Gym', 'Templestowe', 'Australia', -37.71231, 145.14693, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Andrew Park (Melbourne). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Gwynneville Outdoor Gym', 'Wollongong', 'Australia', -34.41661, 150.88401, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Gwynneville, Wollongong. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Cook Park Fitness Station', 'Sídney', 'Australia', -33.98926, 151.1478, array['barra-alta', 'paralelas']::text[], 'Estación de ejercicios en Cook Park, frente a Botany Bay (Brighton-Le-Sands). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Greenhills Outdoor Exercise Equipment', 'Sídney', 'Australia', -34.04083, 151.16269, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Máquinas y barras de ejercicio al aire libre en Greenhills Beach, Cronulla. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Outdoor Gym Liverpool', 'Liverpool', 'Australia', -33.90642, 150.95742, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Liverpool (Sídney). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Johnson Park Outdoor Gym', 'Sídney', 'Australia', -33.90131, 151.13749, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Johnson Park, Dulwich Hill. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Maroubra Beach Outdoor Gym', 'Sídney', 'Australia', -33.9481, 151.25635, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre frente a Maroubra Beach. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Queens Park Outdoor Gym', 'Sídney', 'Australia', -33.90304, 151.24677, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Queens Park, Waverley. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Belvedere Fitness Station', 'Sídney', 'Australia', -33.89101, 151.24049, array['barra-alta', 'paralelas']::text[], 'Estación de ejercicios en Belvedere, Bondi Junction. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Clovelly Beach Outdoor Gym', 'Sídney', 'Australia', -33.91274, 151.27068, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Clovelly Beach. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('North Bondi Outdoor Gym', 'Sídney', 'Australia', -33.89009, 151.28027, array['barra-alta', 'paralelas', 'barras-bajas', 'anillas']::text[], 'Gimnasio al aire libre de North Bondi, frente a la playa: barras, paralelas y anillas. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Morrison Bay Park Outdoor Gym', 'Sídney', 'Australia', -33.82675, 151.11456, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Morrison Bay Park, Ryde. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Outdoor Gym Mona Vale', 'Mona Vale', 'Australia', -33.65367, 151.3224, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio de calistenia al aire libre en las playas del norte de Sídney. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Estación de ejercicios Bexley North', 'Sídney', 'Australia', -33.96555, 151.10812, array['barra-alta', 'paralelas']::text[], 'Estación de ejercicios al aire libre (OpenStreetMap) en el sur de Sídney. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Estación de ejercicios Armidale', 'Armidale', 'Australia', -30.51289, 151.66024, array['barra-alta', 'paralelas']::text[], 'Estación de ejercicios al aire libre (OpenStreetMap) en Armidale. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Macksville Outdoor Gym', 'Macksville', 'Australia', -30.70965, 152.92289, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Macksville (Nueva Gales del Sur). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Windemere Road Park Fitness Equipment', 'Brisbane', 'Australia', -27.52922, 153.21619, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Equipos de ejercicio en Windemere Road Park, Alexandra Hills (Brisbane). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Black Gully Reserve Outdoor Gym', 'Toowoomba', 'Australia', -27.54452, 151.93582, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Black Gully Reserve, Toowoomba. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Gladstone Fitness Trail', 'Gladstone', 'Australia', -23.85301, 151.2598, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Sendero de ejercicios Fun Family & Fitness Trail, Gladstone (Queensland). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Gamburra Drive Park Exercise Equipment', 'Cairns', 'Australia', -16.94414, 145.69365, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Equipos de ejercicio en Gamburra Drive Park, Cairns. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Estación de ejercicios Zuccoli', 'Darwin', 'Australia', -12.50809, 131.00632, array['barra-alta', 'paralelas']::text[], 'Estación de ejercicios al aire libre (OpenStreetMap) en Zuccoli, Palmerston (Darwin). Ubicación aproximada: si la conoces, avísanos en los comentarios.')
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

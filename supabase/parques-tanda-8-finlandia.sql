-- Mapa Calistenia: octava tanda, Finlandia (59 parques).
-- Cómo usarlo: Supabase → tu proyecto → SQL Editor → New query → pega todo este archivo → Run.
-- Se puede ejecutar varias veces: no agrega un parque si ya hay otro a menos de ~150 m.
-- Los parques quedan 'aprobado' y a nombre de la cuenta de administración (la primera de la tabla admins).
-- Fuentes: lugares de Overture Maps (ulkokuntosali, ulkokuntoilupiste, street workout) y leisure=fitness_station
-- de OpenStreetMap. Equipamiento estimado; ubicaciones aproximadas.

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
    ('Ahvenisjärven ulkokuntosali', 'Tampere', 'Finlandia', 61.44728, 23.84094, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre junto al lago Ahvenisjärvi, Hervanta. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Annalan ulkokuntoilupiste', 'Helsinki', 'Finlandia', 60.21138, 24.9743, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en el parque de Annala. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Epic Street Workout', 'Helsinki', 'Finlandia', 60.18646, 24.97935, array['barra-alta', 'paralelas', 'barras-bajas', 'espalderas', 'pasamanos']::text[], 'Parque de street workout en Kalasatamanpuisto, Kalasatama. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Fit Tammisto Outdoor Gym', 'Vantaa', 'Finlandia', 60.27566, 24.97453, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Tammisto, Vantaa. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Gallträsk ulkokuntosali', 'Kauniainen', 'Finlandia', 60.22112, 24.73478, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre junto al lago Gallträsk. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Hakkilan ulkokuntosali', 'Vantaa', 'Finlandia', 60.2893, 25.06686, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Hakkila, Vantaa. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Hiidensalmen ulkokuntoilupaikka', 'Lohja', 'Finlandia', 60.26533, 24.05733, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en Hiidensalmi, Lohja. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Joutseno Outdoor Gym', 'Lappeenranta', 'Finlandia', 61.1132, 28.50691, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Joutseno. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Jupperin rantapuiston ulkokuntosali', 'Espoo', 'Finlandia', 60.25721, 24.76125, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en el parque costero de Jupperi. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Keskusliikuntapuiston ulkokuntolaitteet', 'Kaarina', 'Finlandia', 60.41008, 22.35957, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Aparatos de ejercicio al aire libre en el parque deportivo central de Kaarina. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Keskuspuistontaipaleen ulkokuntoilupiste', 'Helsinki', 'Finlandia', 60.21384, 24.90991, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en el Parque Central (Keskuspuisto). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Kirjurinluodon Street Workout', 'Pori', 'Finlandia', 61.4949, 21.78712, array['barra-alta', 'paralelas', 'barras-bajas', 'espalderas', 'pasamanos']::text[], 'Parque de street workout en la isla parque de Kirjurinluoto. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Klariksenkallion ulkokuntoiluvälineet', 'Espoo', 'Finlandia', 60.18212, 24.74041, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Aparatos de ejercicio al aire libre en Klariksenkallio. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Klobbenin uimarannan ulkokuntosali', 'Espoo', 'Finlandia', 60.13582, 24.65132, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en la playa de Klobben, Soukka. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Korkeakankaan ulkokuntoilupaikka', 'Valkeakoski', 'Finlandia', 61.25316, 24.07965, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en Korkeakangas. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Koroisten ulkokuntoilulaitteet', 'Turku', 'Finlandia', 60.46718, 22.2862, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Aparatos de ejercicio al aire libre en Koroinen, junto al río Aura. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Kurikan kentän ulkokuntoilupiste', 'Pirkkala', 'Finlandia', 61.46389, 23.6628, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre junto al campo de Kurikka. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Kurkimäen ulkokuntosali', 'Helsinki', 'Finlandia', 60.23385, 25.06755, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Kurkimäki. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Kuusijärven ulkokuntosali', 'Vantaa', 'Finlandia', 60.31408, 25.11341, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre junto al lago Kuusijärvi. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Kyötikkälä Outdoor Gym', 'Kangasala', 'Finlandia', 61.47951, 24.01426, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Kyötikkälä, Kangasala. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Laakson ulkokuntoilupiste', 'Helsinki', 'Finlandia', 60.19437, 24.92099, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre junto a la pista ecuestre de Laakso. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Laurinlahti Outdoor Gym', 'Espoo', 'Finlandia', 60.14575, 24.63695, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en la playa de Laurinlahti. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Lietteen uimarannan street workout', 'Imatra', 'Finlandia', 61.22145, 28.85224, array['barra-alta', 'paralelas', 'barras-bajas', 'espalderas']::text[], 'Zona de street workout en la playa de Liete. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Littoisten uimarannan ulkokuntoilulaitteet', 'Kaarina', 'Finlandia', 60.45891, 22.37702, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Aparatos de ejercicio al aire libre en la playa de Littoinen. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Matarinkosken ulkokuntoilupaikka', 'Vantaa', 'Finlandia', 60.33272, 25.09107, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre junto al rápido de Matarinkoski. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Maunulanpuiston ulkokuntoilupiste', 'Helsinki', 'Finlandia', 60.22472, 24.9232, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en el parque de Maunula. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Mehtimäki Outdoor Gym', 'Joensuu', 'Finlandia', 62.60043, 29.74275, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en el centro deportivo de Mehtimäki. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Munkkiniemen uimarannan ulkokuntoilupiste', 'Helsinki', 'Finlandia', 60.2003, 24.85826, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en la playa de Munkkiniemi. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Muscle Beach Sipoonranta', 'Sipoo', 'Finlandia', 60.25968, 25.23145, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio de playa al aire libre en Sipoonranta. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Naskarlanpuiston ulkokuntosali', 'Paimio', 'Finlandia', 60.43034, 22.68953, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en el parque de Naskarla. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Olavinpuiston kuntoilupaikka', 'Salo', 'Finlandia', 60.38397, 23.12427, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en el parque Olavinpuisto. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Kaupin ulkokuntosali', 'Tampere', 'Finlandia', 61.50852, 23.80434, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en el bosque recreativo de Kauppi. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Puolarmaari Outdoor Gym', 'Espoo', 'Finlandia', 60.17641, 24.69712, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Puolarmaari. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Paloheinä Outdoor Gym', 'Helsinki', 'Finlandia', 60.25468, 24.91705, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en el área recreativa de Paloheinä. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Keravan parkour ja street workout', 'Kerava', 'Finlandia', 60.408, 25.1347, array['barra-alta', 'paralelas', 'barras-bajas', 'espalderas']::text[], 'Zona de parkour y street workout en Kerava. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Peltolammin uimarannan ulkokuntosali', 'Tampere', 'Finlandia', 61.44972, 23.74725, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en la playa de Peltolammi. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Perhepuiston kuntoilupaikka', 'Salo', 'Finlandia', 60.38018, 23.14704, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en Perhepuisto. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Pitkäkosken ulkokuntoilupaikka', 'Helsinki', 'Finlandia', 60.26752, 24.90059, array['barra-alta', 'paralelas']::text[], 'Punto de ejercicio al aire libre junto al rápido de Pitkäkoski (barras y paralelas). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Pitäjänmäen ulkokuntosali', 'Helsinki', 'Finlandia', 60.22488, 24.86195, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Pitäjänmäki. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Puistola Outdoor Gym', 'Helsinki', 'Finlandia', 60.26574, 25.05423, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en el parque deportivo de Puistola. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Rajamaanrannan kuntoilulaitteet', 'Pudasjärvi', 'Finlandia', 65.36419, 27.00131, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Aparatos de ejercicio al aire libre en la playa de Rajamaa. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Ratinan Street Workout', 'Tampere', 'Finlandia', 61.49126, 23.7596, array['barra-alta', 'paralelas', 'barras-bajas', 'espalderas', 'pasamanos']::text[], 'Barras de street workout bajo el puente de Ratina, junto al río Tammerkoski. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Rautaranta Outdoor Gym', 'Helsinki', 'Finlandia', 60.18274, 24.96358, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Rautaranta, junto a la bahía de Merihaka. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Siltamäen ulkokuntoilupiste', 'Helsinki', 'Finlandia', 60.27338, 24.9816, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en el parque deportivo de Siltamäki. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Tenholantien ulkokuntoilupiste', 'Helsinki', 'Finlandia', 60.20382, 24.90865, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en Tenholantie. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Töölönlahden ulkokuntoilupiste', 'Helsinki', 'Finlandia', 60.18019, 24.9308, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre junto a la bahía de Töölönlahti. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Uimastadionin ulkokuntoilupiste', 'Helsinki', 'Finlandia', 60.1908, 24.92629, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en la pista de trote del Estadio de Natación. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Jätkäsaaren ulkokuntoilupiste', 'Helsinki', 'Finlandia', 60.15513, 24.91682, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en Jätkäsaari. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Vuosaaren ulkokuntoilupiste', 'Helsinki', 'Finlandia', 60.2178, 25.13927, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en Vuosaari. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Matinkylän ulkokuntosali', 'Espoo', 'Finlandia', 60.15109, 24.75768, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Matinkylä. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Ruskeasuon ulkokuntosali', 'Helsinki', 'Finlandia', 60.19875, 24.91046, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Gimnasio al aire libre en Ruskeasuo. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Myyrmäen ulkokuntosali', 'Vantaa', 'Finlandia', 60.26239, 24.84075, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas']::text[], 'Gimnasio al aire libre del parque deportivo de Myyrmäki: barra, paralelas, pasamanos y espalderas (OpenStreetMap). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Pirkkolan ulkokuntosali', 'Helsinki', 'Finlandia', 60.23427, 24.90868, array['barra-alta', 'paralelas', 'pasamanos']::text[], 'Gimnasio al aire libre del parque deportivo de Pirkkola: barra, paralelas y pasamanos (OpenStreetMap). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Hannu Krankka -liikuntapuiston ulkokuntoilupaikka', 'Liminka', 'Finlandia', 64.81263, 25.41396, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Punto de ejercicio al aire libre en el parque deportivo Hannu Krankka. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Keravan ulkoliikuntalaitteet', 'Kerava', 'Finlandia', 60.40928, 25.09358, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Aparatos de ejercicio al aire libre en Kerava (OpenStreetMap). Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Estación de ejercicios Karvasmäki', 'Espoo', 'Finlandia', 60.21761, 24.67057, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Estación de ejercicios al aire libre (OpenStreetMap) en Karvasmäki. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Estación de ejercicios Kokkola', 'Kokkola', 'Finlandia', 63.85106, 23.14487, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Estación de ejercicios al aire libre (OpenStreetMap) en Kokkola. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Estación de ejercicios Vartiokylä', 'Helsinki', 'Finlandia', 60.21825, 25.07888, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Estación de ejercicios al aire libre (OpenStreetMap) en Vartiokylä. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Estación de ejercicios Suurmetsä', 'Helsinki', 'Finlandia', 60.25534, 25.03961, array['barra-alta', 'paralelas', 'barras-bajas']::text[], 'Estación de ejercicios al aire libre (OpenStreetMap) en Suurmetsä. Ubicación aproximada: si la conoces, avísanos en los comentarios.')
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

-- Mapa Calistenia: cuarta tanda de parques (74: 66 en Europa y 8 en Sudamérica).
-- Países: Alemania (15), Italia (7), Países Bajos (7), Polonia (7), Suiza (5), Hungría (5), Chequia (4), Francia (3), Croacia (3), Eslovaquia (3), Uruguay (3), Austria (2), Reino Unido (2), Brasil (2), Finlandia (1), Eslovenia (1), Rumania (1), Chile (1), Paraguay (1), Perú (1).
-- Cómo usarlo: Supabase → tu proyecto → SQL Editor → New query → pega todo este archivo → Run.
-- Se puede ejecutar varias veces: no agrega un parque si ya hay otro a menos de ~150 m.
-- Los parques quedan 'aprobado' y a nombre de la cuenta de administración (la primera de la tabla admins).
-- Fuentes: lugares de Overture Maps / OpenStreetMap; direcciones de calisthenics-parks.com ubicadas con
-- las direcciones oficiales de Overture Maps (Arica, Montevideo). Ubicaciones aproximadas.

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
    ('Calisthenics Park Oberndorf', 'Oberndorf bei Schwanenstadt', 'Austria', 48.05417, 13.75706, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Atzbacher Straße, Oberndorf bei Schwanenstadt. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenic Park Linz', 'Linz', 'Austria', 48.29788, 14.31459, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Linz, cerca de Ingenieur-Stern-Straße. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Schaffhausen', 'Schaffhausen', 'Suiza', 47.70026, 8.64102, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Schaffhausen. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Place Regensdorf', 'Regensdorf', 'Suiza', 47.43808, 8.46892, array['barra-alta', 'paralelas']::text[], 'Espacio de street workout junto a Schulstrasse, Regensdorf. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Sissach', 'Sissach', 'Suiza', 47.45836, 7.80568, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Zunzgerstrasse, Sissach. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Volksbad', 'St. Gallen', 'Suiza', 47.42833, 9.3842, array['barra-alta', 'paralelas']::text[], 'Parque de street workout junto al Volksbad, St. Gallen. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parco Calistenico Tesserete', 'Capriasca', 'Suiza', 46.06562, 8.96586, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Via Paredo, Tesserete. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Bystrc', 'Brno', 'Chequia', 49.21983, 16.51244, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Bystrc, Brno. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Workout Park Domovinka', 'Chomutov', 'Chequia', 50.46772, 13.39177, array['barra-alta', 'paralelas']::text[], 'Parque de workout en el área recreativa Domovinka, Chomutov. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Workout Park Stromovka', 'Praga', 'Chequia', 50.10935, 14.41729, array['barra-alta', 'paralelas']::text[], 'Parque de workout en el parque Stromovka, Praga. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Workout Park Stařeč', 'Stařeč', 'Chequia', 49.20011, 15.83087, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Stařeč. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Ebnet', 'Friburgo', 'Alemania', 47.98407, 7.91224, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Ebnet, Friburgo de Brisgovia. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Bexbach', 'Bexbach', 'Alemania', 49.35651, 7.25685, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia junto al Sportpark de Bexbach. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Wildau', 'Wildau', 'Alemania', 52.32125, 13.62876, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Jahnstraße, Wildau. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Steinhagen', 'Steinhagen', 'Alemania', 52.00171, 8.42616, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Steinhagen. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Niederheid', 'Düsseldorf', 'Alemania', 51.17049, 6.8489, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Niederheid, Düsseldorf. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Workout Park Stahlwerkstraße', 'Düsseldorf', 'Alemania', 51.21764, 6.80022, array['barra-alta', 'paralelas']::text[], 'Parque de workout en Stahlwerkstraße, Düsseldorf. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics-Park Stadtpark Leonberg', 'Leonberg', 'Alemania', 48.79219, 9.01514, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en el Stadtpark de Leonberg. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Cantianstraße', 'Berlín', 'Alemania', 52.54437, 13.4107, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Cantianstraße, Prenzlauer Berg, Berlín. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Ravensburg', 'Ravensburg', 'Alemania', 47.79055, 9.6054, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Brühlstraße, Ravensburg. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Königs Wusterhausen', 'Königs Wusterhausen', 'Alemania', 52.28994, 13.6085, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Königs Wusterhausen. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Anlage Südpark', 'Neuss', 'Alemania', 51.177, 6.67851, array['barra-alta', 'paralelas']::text[], 'Instalación de calistenia en el Südpark de Neuss. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Grugapark', 'Essen', 'Alemania', 51.44259, 6.97461, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia junto al Grugapark, Essen. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Gütersloh', 'Gütersloh', 'Alemania', 51.91854, 8.38185, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Gütersloh. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Ackermannbogen', 'Múnich', 'Alemania', 48.16488, 11.55795, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Ackermannbogen, Múnich. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Gießen', 'Gießen', 'Alemania', 50.59439, 8.69141, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Waldbrunnenweg, Gießen. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Kirjurinluoto Street Workout', 'Pori', 'Finlandia', 61.60131, 21.84094, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en el parque Kirjurinluoto, Pori. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Marcel Payen', 'Nanterre', 'Francia', 48.90262, 2.22823, array['barra-alta', 'paralelas']::text[], 'Zona de street workout en el complejo deportivo Marcel Payen, Nanterre. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Aire de Street Workout', 'Le Cannet-des-Maures', 'Francia', 43.38999, 6.3461, array['barra-alta', 'paralelas']::text[], 'Área de street workout en Le Cannet-des-Maures. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Parc du Coteau', 'Gentilly', 'Francia', 48.80809, 2.34297, array['barra-alta', 'paralelas']::text[], 'Street workout en el Parc du Coteau, Gentilly. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Woodthorpe Calisthenics Park', 'Nottingham', 'Reino Unido', 52.98432, -1.13573, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Woodthorpe Grange Park, Nottingham. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Worthing', 'Worthing', 'Reino Unido', 50.81271, -0.35659, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia frente al mar en Worthing. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Borik Workout Park', 'Bjelovar', 'Croacia', 45.9071, 16.83849, array['barra-alta', 'paralelas']::text[], 'Parque de workout en Borik, Bjelovar. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Novi Petruševec', 'Zagreb', 'Croacia', 45.77864, 16.04833, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Novi Petruševec, Zagreb. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Brda', 'Split', 'Croacia', 43.52256, 16.47018, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Brda, Split. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Mechwart tér Street Workout', 'Budapest', 'Hungría', 47.51221, 19.0316, array['barra-alta', 'paralelas']::text[], 'Street workout en la plaza Mechwart, Budapest. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Városliget Street Workout Park', 'Budapest', 'Hungría', 47.51244, 19.08797, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en el Városliget, Budapest. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Tabán Street Workout Park', 'Budapest', 'Hungría', 47.49327, 19.03798, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en el parque Tabán, Budapest. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Sámson Park Street Workout', 'Budapest', 'Hungría', 47.41361, 19.01839, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en el Sámson Park, Budapest. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Veresegyház', 'Veresegyház', 'Hungría', 47.64968, 19.29784, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Veresegyház. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Area Calisthenics Parco dell''Amicizia', 'Ferrara', 'Italia', 44.82622, 11.59937, array['barra-alta', 'paralelas']::text[], 'Área de calistenia en el Parco dell''Amicizia, Ferrara. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Lunetta Gamberini', 'Bolonia', 'Italia', 44.48072, 11.37099, array['barra-alta', 'paralelas']::text[], 'Calistenia en el parque Lunetta Gamberini, Bolonia. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Follonica', 'Follonica', 'Italia', 42.91684, 10.76576, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en la pineda de Follonica. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Villa De Sanctis Street Workout', 'Roma', 'Italia', 41.88384, 12.55295, array['barra-alta', 'paralelas']::text[], 'Street workout en el parque Villa De Sanctis, Roma. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Udine', 'Udine', 'Italia', 46.0796, 13.22025, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Via del Cotonificio, Udine. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parco Calisthenics Larino', 'Larino', 'Italia', 41.81439, 14.92556, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia y street workout en Larino. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parchetto di Calisthenics', 'Capranica', 'Italia', 42.25969, 12.1729, array['barra-alta', 'paralelas']::text[], 'Pequeño parque de calistenia en Capranica. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Hardinxveld', 'Hardinxveld-Giessendam', 'Países Bajos', 51.82957, 4.82367, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Hardinxveld-Giessendam. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Spankeren', 'Dieren', 'Países Bajos', 52.06017, 6.1048, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Spankeren, Dieren. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Schiedam', 'Schiedam', 'Países Bajos', 51.92981, 4.38849, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Schiedam. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Rembrandtpark', 'Ámsterdam', 'Países Bajos', 52.35721, 4.84826, array['barra-alta', 'paralelas']::text[], 'Calistenia en el Rembrandtpark, Ámsterdam. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Nesselande', 'Róterdam', 'Países Bajos', 51.98306, 4.59149, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Nesselande, Róterdam. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Sittard', 'Sittard', 'Países Bajos', 50.99799, 5.88889, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Sittard. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Capelle', 'Capelle aan den IJssel', 'Países Bajos', 51.92943, 4.5843, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Capelle aan den IJssel. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Leśnicki', 'Breslavia', 'Polonia', 51.14779, 16.87112, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Leśnica, Breslavia. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Piaseczno', 'Piaseczno', 'Polonia', 52.07593, 21.03418, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Chyliczkowska, Piaseczno. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Racibórz', 'Racibórz', 'Polonia', 50.09545, 18.21809, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Zamkowa, Racibórz. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Cegielnia', 'Żory', 'Polonia', 50.04376, 18.68354, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en el parque Cegielnia, Żory. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Rataje', 'Poznań', 'Polonia', 52.38751, 16.9527, array['barra-alta', 'paralelas']::text[], 'Parque de parkour y street workout en Rataje, Poznań. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Lubliniec', 'Lubliniec', 'Polonia', 50.66691, 18.68024, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Lubliniec. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Park Leszno', 'Leszno', 'Polonia', 51.83451, 16.58657, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en el Park Tysiąclecia, Leszno. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Domžale Calisthenics Park', 'Domžale', 'Eslovenia', 46.14156, 14.59422, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Domžale. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Workout Park Topoľčany', 'Topoľčany', 'Eslovaquia', 48.55217, 18.17854, array['barra-alta', 'paralelas']::text[], 'Parque de workout en el Park športovcov, Topoľčany. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Green Workout Park Kubínska hoľa', 'Dolný Kubín', 'Eslovaquia', 49.25168, 19.26953, array['barra-alta', 'paralelas']::text[], 'Parque de workout en Kubínska hoľa. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Octago Workout Park', 'Sereď', 'Eslovaquia', 48.28853, 17.74762, array['barra-alta', 'paralelas']::text[], 'Parque de workout cerca del camping de Sereď. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parc Calisthenics Galați', 'Galați', 'Rumania', 45.42524, 28.03106, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Galați. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Playa Chinchorro', 'Arica', 'Chile', -18.4402, -70.30304, array['barra-alta', 'pasamanos', 'barras-bajas']::text[], 'Barras de dominadas junto a la playa Chinchorro, calle Las Dunas, Arica. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Espacio Modelo Street Workout', 'Montevideo', 'Uruguay', -34.87331, -56.15308, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas']::text[], 'Parque de street workout en el Espacio Modelo, Thompson 3248, Montevideo. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Parque Rodó', 'Montevideo', 'Uruguay', -34.91484, -56.17299, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas']::text[], 'Parque de calistenia junto a la pista de patinaje del Parque Rodó, Rambla República Argentina. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Plaza Juan Ángel Silva', 'Montevideo', 'Uruguay', -34.91343, -56.17885, array['barra-alta', 'espalderas', 'barras-bajas']::text[], 'Gimnasio al aire libre con barras en la Plaza Juan Ángel Silva, Montevideo. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Parque de la Salud', 'Asunción', 'Paraguay', -25.27672, -57.58005, array['barra-alta', 'paralelas']::text[], 'Muchas barras y paralelas en el Parque de la Salud, Asunción. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de Calistenia Abancay', 'Abancay', 'Perú', -13.6418, -72.88898, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Abancay, Apurímac. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de Calistenia Lyall', 'Teutônia', 'Brasil', -29.44701, -51.96677, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia Lyall, Rio Grande do Sul. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Street Workout Goiânia', 'Goiânia', 'Brasil', -16.702, -49.26903, array['barra-alta', 'paralelas']::text[], 'Estación de street workout en Goiânia. Ubicación aproximada: si la conoces, avísanos en los comentarios.')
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

-- Mapa Calistenia: segunda tanda de parques (37: 18 en Santiago y 19 en otros países).
-- Cómo usarlo: Supabase → tu proyecto → SQL Editor → New query → pega todo este archivo → Run.
-- Se puede ejecutar varias veces: no agrega un parque si ya hay otro a menos de ~150 m (ni de esta tanda ni subido por alguien).
-- Los parques quedan 'aprobado' y a nombre de la cuenta de administración (la primera de la tabla admins).
-- Fuentes: direcciones de calisthenics-parks.com ubicadas con las direcciones oficiales de Overture Maps (Chile),
-- y lugares de Overture Maps (otros países). Ubicaciones aproximadas.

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
    ('Barras Humberto Romo', 'Pedro Aguirre Cerda', 'Chile', -33.498438, -70.683041, array['barra-alta', 'paralelas', 'banco']::text[], 'Barras de calistenia cerca de Av. Maipú 5890, Pedro Aguirre Cerda. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Tristán Matta', 'San Miguel', 'Chile', -33.500479, -70.662106, array['barra-alta', 'paralelas', 'espalderas', 'barras-bajas', 'banco']::text[], 'Parque de calistenia en Tristán Matta 1533, San Miguel. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Calle Florencia', 'San Miguel', 'Chile', -33.488581, -70.65873, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas', 'barras-bajas']::text[], 'Parque de calistenia cerca de Ramón Barros Luco 3961, San Miguel. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Los Apóstoles', 'Macul', 'Chile', -33.487642, -70.585827, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas', 'barras-bajas']::text[], 'Parque de calistenia en Av. Quilín 4579, Macul. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Av. Marathon', 'Macul', 'Chile', -33.490715, -70.61137, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas', 'barras-bajas']::text[], 'Parque de calistenia en Marathon 3932, Macul. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Universidad Católica', 'Macul', 'Chile', -33.498426, -70.615139, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas', 'barras-bajas']::text[], 'Barras de calistenia junto al Campus San Joaquín, Av. Vicuña Mackenna 4835. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Plaza Perú', 'Las Condes', 'Chile', -33.41493, -70.599194, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas', 'barras-bajas', 'banco']::text[], 'Parque de calistenia en la Plaza Perú, cerca de Carmencita 130. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras La Fragua', 'Renca', 'Chile', -33.405268, -70.747066, array['barra-alta', 'paralelas']::text[], 'Barras de calistenia en José Miguel Infante 7665, Renca. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Jorge Prat', 'Pudahuel', 'Chile', -33.453047, -70.746311, array['barra-alta', 'paralelas']::text[], 'Barras de calistenia cerca de Claudio Arrau 7982, Pudahuel. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Plaza Los Pitufos', 'Lo Barnechea', 'Chile', -33.353962, -70.503334, array['barra-alta', 'paralelas']::text[], 'Barras de calistenia en la plaza de Las Codornices 1542, Lo Barnechea. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Calle Centenario', 'Santiago', 'Chile', -33.475683, -70.669949, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas']::text[], 'Parque de calistenia en Av. Centenario, Santiago. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Av. El Sauce', 'Huechuraba', 'Chile', -33.360132, -70.677799, array['barra-alta', 'paralelas', 'pasamanos', 'barras-bajas']::text[], 'Parque de calistenia en El Sauce Norte 1673, Huechuraba. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Rigoberto Jara', 'Quilicura', 'Chile', -33.354824, -70.745274, array['barra-alta', 'paralelas', 'banco']::text[], 'Barras de calistenia en Rigoberto Jara 261, Quilicura. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Plaza Cartagena', 'San Ramón', 'Chile', -33.53084, -70.639545, array['barra-alta', 'paralelas']::text[], 'Barras de calistenia en la Plaza Cartagena, América Central 1845, San Ramón. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Calle Acapulco', 'Lo Espejo', 'Chile', -33.523256, -70.680523, array['barra-alta', 'banco']::text[], 'Barras de dominadas cerca de Pasaje Yucatán 1779, Lo Espejo. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Parque Mapuhue', 'La Pintana', 'Chile', -33.591421, -70.627632, array['barra-alta', 'paralelas', 'banco']::text[], 'Barras de calistenia en el Parque Mapuhue, Av. Santa Rosa 13690. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Villa Alegre', 'Peñalolén', 'Chile', -33.501528, -70.586994, array['barra-alta']::text[], 'Barras de dominadas en Villa Alegre 4790, Peñalolén. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Plazuela Los Pimientos', 'Estación Central', 'Chile', -33.449209, -70.686703, array['barra-alta', 'paralelas']::text[], 'Barras de calistenia en la plazuela de El Belloto 3837, Estación Central. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Park Palermo', 'Buenos Aires', 'Argentina', -34.58267, -58.39799, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia junto a Av. del Libertador, Buenos Aires. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de barras Ditaires', 'Itagüí', 'Colombia', 6.16741, -75.62651, array['barra-alta', 'paralelas']::text[], 'Parque de barras en el sector Ditaires, Itagüí. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calisthenics Park Santa Ana', 'Santa Ana', 'Costa Rica', 9.9441, -84.18228, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Santa Ana, San José. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Spot Calistenia Belén', 'Belén', 'Costa Rica', 9.98374, -84.18254, array['barra-alta', 'paralelas']::text[], 'Spot de calistenia en Belén, Heredia. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de Calistenia Glorieta de América', 'A Coruña', 'España', 43.36245, -8.41103, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia junto a la Glorieta de América, A Coruña. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Calistenia Cartagena', 'Barcelona', 'España', 41.40326, 2.18483, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en la zona de calle Cartagena, Barcelona. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Park Muntadas', 'Barcelona', 'España', 41.37726, 2.13988, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia cerca de Carrer de Muntadas, Barcelona. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Calistenia Benidorm', 'Benidorm', 'España', 38.53579, -0.12575, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Benidorm. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de Calistenia Plaza Soledad Torres Acosta', 'Madrid', 'España', 40.4275, -3.69641, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en la Plaza de Santa María Soledad Torres Acosta, Madrid. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de calistenia Murcia', 'Murcia', 'España', 37.98829, -1.14012, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Murcia. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de calistenia Valencia', 'Valencia', 'España', 39.48107, -0.37611, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Valencia. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Parque Hundido', 'Chihuahua', 'México', 28.64101, -106.08998, array['barra-alta', 'paralelas']::text[], 'Zona de calistenia en el Parque Hundido, Chihuahua. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Insurgentes', 'Ciudad de México', 'México', 19.42402, -99.16193, array['barra-alta', 'paralelas']::text[], 'Barras de street workout cerca de Av. Chapultepec e Insurgentes, Ciudad de México. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de Calistenia Mazatlán', 'Mazatlán', 'México', 23.21057, -106.42193, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en el Paseo Claussen, Mazatlán. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de Calistenia Carmen de la Legua', 'Callao', 'Perú', -12.03861, -77.09079, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en Av. Morales Duárez, Carmen de la Legua Reynoso. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Calistenia Comas', 'Lima', 'Perú', -11.90246, -77.04015, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en la urbanización San Felipe, Comas. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Circuito de Barras Parque Gonzáles Prada', 'Lima', 'Perú', -12.09506, -77.06718, array['barra-alta', 'paralelas']::text[], 'Circuito de barras de calistenia en el Parque Gonzáles Prada, Magdalena del Mar. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Malecón Bertolotto', 'Lima', 'Perú', -12.09295, -77.08067, array['barra-alta', 'paralelas']::text[], 'Barras de calistenia en el Malecón Bertolotto, San Miguel. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Palmas', 'Palmas', 'Brasil', -10.16592, -48.31308, array['barra-alta', 'paralelas']::text[], 'Espacio de calistenia en la Praça 506 Norte, Palmas. Ubicación aproximada: si la conoces, avísanos en los comentarios.')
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

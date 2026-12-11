-- Mapa Calistenia: parques iniciales de Chile (35 parques).
-- Cómo usarlo: Supabase → tu proyecto → SQL Editor → New query → pega todo este archivo → Run.
-- Se puede ejecutar varias veces: no duplica un parque que ya esté (mismo nombre a menos de ~100 m).
-- Los parques quedan 'aprobado' y a nombre de la cuenta de administración (la primera de la tabla admins).
-- Fuentes: direcciones de calisthenics-parks.com ubicadas con las direcciones oficiales de Overture Maps,
-- y lugares de Overture Maps / OpenStreetMap. Ubicaciones aproximadas (normalmente a menos de 100 m).

do $$
declare
  admin uuid := (select user_id from public.admins limit 1);
  n int;
begin
  if admin is null then raise exception 'No hay ninguna cuenta en la tabla admins: crea primero tu usuario de administración.'; end if;
  -- Se actúa como la cuenta de administración, para que el parque quede aprobado y a su nombre.
  perform set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);

  insert into public.parques (nombre, ciudad, pais, lat, lng, equipamiento, extras, descripcion, estado)
  select v.nombre, v.ciudad, 'Chile', v.lat, v.lng, v.equipamiento, array['gratis']::text[], v.descripcion, 'aprobado'
  from (values
    ('Parque Bustamante', 'Providencia', -33.440519, -70.631378, array['barra-alta', 'barras-bajas']::text[], 'Barras de varias alturas en el Parque Bustamante, a la altura de General Bustamante 86. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Inés de Suárez', 'Providencia', -33.44153, -70.608662, array['barra-alta']::text[], 'Barras de dominadas en el Parque Inés de Suárez, cerca de Vasconia 1852. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Uruguay', 'Providencia', -33.422762, -70.616154, array['barra-alta']::text[], 'Barras de dominadas en el Parque Uruguay, junto a Av. Andrés Bello 1895. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Santa Rosa de Apoquindo', 'Las Condes', -33.417494, -70.540985, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas']::text[], 'Parque de calistenia en el Parque Santa Rosa de Apoquindo, entrada por Visviri 1050. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Vital Apoquindo', 'Las Condes', -33.424839, -70.526272, array['barra-alta', 'paralelas', 'espalderas', 'banco']::text[], 'Parque de calistenia en el Parque Vital Apoquindo, Alejandro Fleming 9809. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Carlos Peña Otaegui', 'Las Condes', -33.411627, -70.509449, array['barra-alta', 'paralelas', 'pasamanos', 'banco']::text[], 'Barras de street workout en el Parque Carlos Peña Otaegui, cerca de San Ramón 2882. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Padre Hurtado', 'La Reina', -33.430586, -70.547291, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas']::text[], 'Parque de street workout en el Parque Padre Hurtado, por Av. Francisco Bilbao. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de calistenia CAR', 'Ñuñoa', -33.465391, -70.606495, array['barra-alta', 'paralelas', 'espalderas', 'pasamanos']::text[], 'Parque de calistenia junto al Centro de Alto Rendimiento (CAR), Av. Pedro de Valdivia 4598. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Juan Moya Morales', 'Ñuñoa', -33.46739, -70.589695, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas', 'barras-bajas']::text[], 'Parque de calistenia Juan Moya Morales, cerca de Limache 102. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque San Eugenio', 'Ñuñoa', -33.462732, -70.625195, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas', 'barras-bajas', 'banco', 'fondos']::text[], 'Barras de calistenia en el Parque San Eugenio, San Eugenio 1085. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque O''Higgins', 'Santiago', -33.470835, -70.658512, array['barra-alta', 'paralelas', 'banco']::text[], 'Barras de dominadas y paralelas en el Parque O''Higgins, sector Rondizzoni. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Quinta Normal', 'Santiago', -33.44001, -70.680717, array['barra-alta', 'paralelas']::text[], 'Barras de dominadas y paralelas en el Parque Quinta Normal, lado Matucana. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Bernardo Leighton', 'Estación Central', -33.465117, -70.693584, array['barra-alta']::text[], 'Barras de dominadas en el Parque Bernardo Leighton, cerca de Padre Vicente Irarrázaval 1227. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Metro Macul', 'La Florida', -33.509958, -70.592281, array['barra-alta', 'paralelas', 'pasamanos']::text[], 'Parque de calistenia junto a la estación Macul del Metro, Av. Departamental. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Metro Quilín', 'Macul', -33.488775, -70.582733, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas', 'barras-bajas']::text[], 'Parque de calistenia junto a la estación Quilín del Metro, Av. Quilín 4931. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Walker Martínez', 'La Florida', -33.523104, -70.579166, array['barra-alta', 'paralelas', 'pasamanos', 'espalderas']::text[], 'Parque de street workout en Av. La Florida, cerca de Walker Martínez. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Calistenia El Roble', 'La Pintana', -33.56053, -70.64091, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia El Roble, cerca de Violeta Parra 1964. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Calistenia San Miguel', 'San Miguel', -33.49117, -70.65191, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en San Miguel. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Plaza Mena', 'Valparaíso', -33.052988, -71.621059, array['barra-alta']::text[], 'Barras de dominadas en la Plaza Mena, Valparaíso. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Caleta Portales', 'Valparaíso', -33.03282, -71.59287, array['barra-alta', 'paralelas']::text[], 'Parque de barras de calistenia en el acceso a Caleta Portales. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Quilpué', 'Quilpué', -33.07252, -71.43265, array['barra-alta', 'paralelas']::text[], 'Espacio de calistenia en Quilpué. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras San Eladio', 'Los Andes', -32.846016, -70.588306, array['barra-alta']::text[], 'Barras de dominadas en San Eladio 451, Los Andes. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Avenida del Mar', 'La Serena', -29.920568, -71.276917, array['barra-alta', 'paralelas', 'pasamanos', 'barras-bajas', 'espalderas', 'banco']::text[], 'Parque de calistenia frente a la playa, Av. del Mar 2700. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de Calistenia UdeC', 'Concepción', -36.83153, -73.03437, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia en la Universidad de Concepción, cerca de Victoria 528. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Laguna Grande', 'San Pedro de la Paz', -36.845381, -73.10561, array['barra-alta', 'paralelas']::text[], 'Barras de dominadas y paralelas en el Parque Laguna Grande. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de Calistenia Los Ángeles', 'Los Ángeles', -37.468412, -72.347111, array['barra-alta', 'paralelas', 'barras-bajas', 'banco', 'pasamanos', 'espalderas']::text[], 'Parque de calistenia en José Manso de Velasco 485. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Barras Universidad del Bío-Bío', 'Chillán', -36.604185, -72.080482, array['barra-alta', 'paralelas', 'barras-bajas', 'espalderas', 'banco']::text[], 'Parque de barras en el campus Chillán de la Universidad del Bío-Bío, Av. Andrés Bello. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de calistenia El Toro', 'Arauco', -37.23911, -73.31579, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia El Toro, calle O''Higgins, Arauco. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque Street Workout Los Álamos', 'Los Álamos', -37.6266, -73.47075, array['barra-alta', 'paralelas']::text[], 'Parque de street workout en Los Álamos. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Plaza Calistenia', 'Temuco', -38.71593, -72.56269, array['barra-alta', 'paralelas']::text[], 'Plaza de calistenia en Temuco. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de Barras UFRO', 'Temuco', -38.74536, -72.61968, array['barra-alta', 'paralelas']::text[], 'Parque de barras junto a la Universidad de La Frontera, Av. Simón Bolívar. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Calistenia Villarrica', 'Villarrica', -39.27954, -72.2206, array['barra-alta', 'paralelas']::text[], 'Parque de calistenia junto al Paseo Creadores Embarcadero, calle General Körner. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de Barras Calistenia Valdivia', 'Valdivia', -39.82157, -73.23302, array['barra-alta', 'paralelas']::text[], 'Parque de barras de calistenia en Valdivia. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Parque de barras Street Workout La Unión', 'La Unión', -40.28598, -73.07735, array['barra-alta', 'paralelas']::text[], 'Parque de barras de street workout en La Unión. Ubicación aproximada: si la conoces, avísanos en los comentarios.'),
    ('Gimnasio público y calistenia', 'Iquique', -20.22615, -70.14917, array['barra-alta', 'paralelas']::text[], 'Gimnasio al aire libre con barras de calistenia en Av. Arturo Prat 889, frente al mar. Ubicación aproximada: si la conoces, avísanos en los comentarios.')
  ) as v(nombre, ciudad, lat, lng, equipamiento, descripcion)
  where not exists (
    select 1 from public.parques p
    where lower(p.nombre) = lower(v.nombre) and abs(p.lat - v.lat) < 0.001 and abs(p.lng - v.lng) < 0.001
  );
  get diagnostics n = row_count;
  raise notice 'Parques nuevos cargados: %', n;
end $$;

-- Para revisar lo cargado:
select nombre, ciudad, estado, lat, lng from public.parques where pais = 'Chile' order by ciudad, nombre;

# Mapa Calistenia

Mapa colaborativo e internacional de parques de calistenia y street workout: cualquier persona, en cualquier país, puede añadir parques con su ubicación exacta, equipamiento, hasta 5 fotos, valoraciones y comentarios.

- **Mapa de calles real**: [MapLibre GL JS](https://maplibre.org) con teselas de [OpenFreeMap](https://openfreemap.org) (datos © OpenStreetMap), con los nombres del mapa en el idioma de cada persona. Gratis y sin clave.
- **Idiomas**: español, inglés y portugués. Se detecta el idioma del navegador y se puede cambiar con el selector de la cabecera. Los textos están en `i18n.js`.
- **GPS**: "Usar mi ubicación actual" al añadir un parque y "Cerca de mí" para ordenar la lista. La ciudad y el país se rellenan solos en cualquier país (Nominatim de OpenStreetMap), y el buscador encuentra cualquier ciudad o dirección del mundo pulsando Intro.
- **Filtros** por equipamiento, servicios y valoración mínima.
- **Rutinas sugeridas** (principiante, intermedio, avanzado) según el equipamiento de cada parque.
- **Comentarios y avisos** de parque dañado o cerrado.
- **Comunidad**: check-ins con rachas y ranking por parque, juntas, retos con video, insignias por subir parques y los 3 parques más cercanos al abrir (ver más abajo).
- **Tienda de afiliados** con equipamiento para entrenar.
- **Moderación**: los parques nuevos quedan pendientes hasta que un administrador los aprueba. Panel en `#admin`.
- **App instalable (PWA)** que abre sin conexión con los últimos parques, mapas y fotos vistos.
- **Enlace directo** a cada parque (`…/#p-<id>`) y botón Compartir.
- **Datos y fotos públicos**: [Supabase](https://supabase.com) (Postgres + Storage). Cada visitante recibe una cuenta anónima la primera vez que guarda algo, sin registrarse.
- Sin compilación: HTML, CSS y JS estáticos. Las librerías están en `vendor/`.

Mientras `config.js` esté vacío, la web funciona en **modo demostración** (los parques se guardan solo en el navegador de cada persona).

## 1. Publicar en GitHub Pages

1. El repositorio tiene que ser **público** para usar GitHub Pages con una cuenta gratuita: Settings → General → Danger Zone → Change visibility → Public.
2. Settings → Pages → Build and deployment → Source: **Deploy from a branch** → Branch: `main` / `(root)` → Save.
3. En uno o dos minutos la web queda en `https://<usuario>.github.io/mapa-calistenia/`.

## 2. Conectar la base de datos (Supabase, plan gratuito)

1. Crea una cuenta en https://supabase.com (puedes entrar con GitHub) y pulsa **New project**. Nombre: `mapa-calistenia`; contraseña de la base de datos: genera una y guárdala; región: **South America (São Paulo)** si la mayoría de visitas serán de Sudamérica.
2. **SQL Editor → New query**: pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y pulsa **Run**. Crea las tablas, el bucket de fotos y todas las reglas de seguridad. Se puede volver a ejecutar sin perder datos.
3. **Authentication → Sign In / Providers**: activa **Allow anonymous sign-ins** y guarda.
4. **Tu cuenta de administración**: Authentication → Users → **Add user → Create new user** con tu email y una contraseña, marcando *Auto Confirm User*. Después, en SQL Editor ejecuta (con tu email):
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'TU-EMAIL' on conflict do nothing;
   ```
5. **Project Settings → API** (o el botón *Connect*): copia la *Project URL* y la clave *anon / publishable* en `config.js`:
   ```js
   window.CONFIG = {
     supabaseUrl: "https://xxxxxxxx.supabase.co",
     supabaseAnonKey: "eyJ... o sb_publishable_..."
   };
   ```
   Esa clave es pública por diseño; nunca pongas aquí la *service_role / secret*.
6. Haz commit del cambio. GitHub Pages se actualiza solo.

Para moderar, abre la web, baja hasta **Acceso de moderación** (o ve a `…/#admin`) y entra con tu email y contraseña. Verás los parques pendientes y los avisos abiertos.

Reglas que aplica la base de datos: cualquiera ve los parques aprobados, las valoraciones y los comentarios; para crear hace falta sesión (anónima vale); los parques nuevos entran como pendientes y solo los ve quien los creó hasta que un admin los aprueba; los parques solo los borra el admin; cada cuenta borra solo sus comentarios y el admin puede borrar todo; una valoración por persona y parque; máximo 5 fotos de 3 MB; sin límite de parques por día; máximo 30 comentarios por cuenta y día.

## Comunidad: check-ins, juntas, retos e insignias

Funciones para que la gente vuelva y traiga a otros. Para activarlas: **SQL Editor → New query** → pega [`supabase/comunidad.sql`](supabase/comunidad.sql) → **Run**. Mientras no lo ejecutes, estas secciones no se muestran (en `#admin` sale un aviso).

- **Check-ins y rachas**: en la ficha de cada parque, "Entrené aquí hoy". Solo funciona estando en el parque (la base de datos comprueba que la persona está a menos de 1 km; la ubicación no se guarda). Cada día seguido suma a la racha. La pestaña **Ranking** del parque muestra a los más constantes de los últimos 30 días.
- **Juntas**: pestaña **Juntas** de cada parque. Cualquiera crea una ("Sábado 10:00, dominadas") y otros pulsan **Voy**. El botón **Invitar** comparte el enlace por WhatsApp. En la lista principal salen las próximas juntas cerca.
- **Retos con video** (`#retos`): dominadas, fondos, flexiones, muscle-ups, L-sit y parada de manos. Cada marca lleva el enlace a un video de Instagram, TikTok o YouTube. Ranking del parque, por país y del mundo, y botón para compartir la marca.
- **Apodos**: lo único que sale en los rankings. Cada persona lo pone en `#perfil`, donde también ve su racha, sus insignias y sus marcas.
- **Insignias por subir parques**: Explorador (1 parque aprobado), Cartógrafo (5) y Leyenda del mapa (15). En la lista sale "Chile tiene N parques en el mapa, ¡agrega el tuyo!" con quien más ha subido en ese país.
- **Parque cerca de mí**: si la persona ya dio permiso de ubicación, al abrir la web se muestran sus 3 parques más cercanos con el botón **Ruta**. Si no, un botón lo pide.

Moderar: tú (admin) puedes borrar cualquier junta o marca desde la misma web (botón Borrar o ×). Un apodo ofensivo se cambia en Supabase → Table Editor → `atletas`. Límites por cuenta y día: 10 check-ins, 5 juntas y 10 marcas.

## Tienda de afiliados

La sección **Tienda** (`#tienda`) recomienda barra de puerta, anillas, bandas elásticas, paralelas cortas, chaleco con peso y magnesio. Los productos están en `config.js` → `tienda.productos`.

Para cobrar comisión, cambia cada `url` por tu enlace de afiliado:
1. Inscríbete en el programa de afiliados de Mercado Libre: https://www.mercadolibre.cl/l/afiliados
2. Con tu cuenta abierta, busca el producto (o la búsqueda) en Mercado Libre y usa **Compartir → Generar enlace** de la barra de afiliados.
3. Pega ese enlace en `url` del producto en `config.js` y haz commit.

Mientras no los cambies, los enlaces llevan a la búsqueda normal de Mercado Libre Chile (no generan comisión). Para esconder la tienda, deja `productos: []`.

## Entrenadores (suscripción mensual)

Los entrenadores publican su perfil (foto, presentación, especialidades, precio, WhatsApp/Instagram y hasta 5 parques) desde **¿Eres entrenador?** en la lista o desde la ficha de un parque (`…/#entrenador`). Su perfil aparece en esos parques **solo mientras tenga el mes pagado**. La gente los contacta gratis.

1. **Activar en la base de datos**: SQL Editor → New query → pega [`supabase/entrenadores.sql`](supabase/entrenadores.sql) → Run.
2. **Precio y forma de pago** en `config.js` → `entrenadores`: `precio`, los datos de `transferencia` (se muestran al entrenador con un botón "Copiar datos" y la instrucción de enviar el comprobante por email) y `mercadoPago: true` cuando tengas listo el cobro automático (abajo). Sin transferencia ni Mercado Pago, la web les dice que les escribirás por email.
3. **Activar a quien paga por transferencia**: en `#admin` → Entrenadores, busca su email (es privado, solo lo ves tú) y pulsa **+1 mes**. El perfil sale en el mapa hasta esa fecha y se oculta solo cuando vence. También puedes **Pausar** o **Borrar**.

### Cobro automático con Mercado Pago

Con esto el entrenador pulsa **Pagar con Mercado Pago**, autoriza una suscripción de $5.000 al mes con su tarjeta o saldo, y cada cobro aprobado suma 1 mes a su perfil (y lo aprueba si estaba pendiente). Tú no haces nada. La transferencia sigue disponible como alternativa. No hace falta crear un plan en Mercado Pago: la función crea una suscripción para cada entrenador, ligada a su perfil.

1. **Credenciales**: entra a https://www.mercadopago.cl/developers/panel/app → **Crear aplicación** (tipo: pagos online / suscripciones). En **Credenciales de producción** actívalas si te lo pide y copia el **Access Token** (`APP_USR-…`). Es secreto: no lo pegues en `config.js` ni en GitHub.
2. **Base de datos**: vuelve a ejecutar [`supabase/entrenadores.sql`](supabase/entrenadores.sql) (SQL Editor → Run). Agrega las columnas y la tabla `pagos_mp` sin borrar nada.
3. **Función**: Supabase → **Edge Functions → Deploy a new function → Via Editor**. Nombre: `mercadopago`. Borra el ejemplo, pega [`supabase/functions/mercadopago/index.ts`](supabase/functions/mercadopago/index.ts) y pulsa **Deploy**. Luego, en los ajustes de la función, desactiva **Enforce JWT verification** (Mercado Pago no manda token de Supabase; la función revisa al usuario por su cuenta).
4. **Secreto**: Edge Functions → **Secrets** → Add new secret: nombre `MP_ACCESS_TOKEN`, valor el Access Token del paso 1. Opcionales: `MP_PRECIO` (por defecto `5000`) y `SITIO_URL` (por defecto `https://mapacalistenia.cl`).
5. **Avisos (webhooks)**: en tu aplicación de Mercado Pago → **Webhooks → Configurar notificaciones** → modo productivo → URL `https://ktbhzclzjusxauouxzdu.supabase.co/functions/v1/mercadopago` → marca el evento **Planes y suscripciones** → Guardar. Si quieres comprobar la firma de los avisos, copia la **clave secreta** que muestra ahí a un secreto `MP_WEBHOOK_SECRET`.
6. **Encender el botón**: en `config.js` pon `mercadoPago: true`.

Si un aviso se pierde, no pasa nada: cuando el entrenador vuelve a su perfil la web pregunta a Mercado Pago por sus cobros, y en `#admin` tienes **Revisar pagos de Mercado Pago** para revisarlos todos. Cada cobro se cuenta una sola vez. El entrenador cancela cuando quiera desde su cuenta de Mercado Pago; su perfil sigue publicado hasta la fecha ya pagada. Para probar necesitas otra cuenta de Mercado Pago (no puedes pagarte a ti mismo). Los errores de la función se ven en Edge Functions → `mercadopago` → **Logs**.

**Regalo de 1 mes**: si un entrenador agrega un parque nuevo (desde el mismo teléfono o navegador de su perfil), al aprobar tú ese parque se le suma 1 mes gratis, una sola vez. También vale si el parque ya estaba aprobado y crea su perfil después. Igual tienes que pulsar **Aprobar** en su perfil para que salga en el mapa.

El perfil queda ligado a la cuenta anónima del navegador donde se creó: para editarlo hay que volver desde el mismo teléfono o navegador (o lo editas tú en Supabase → Table Editor → `entrenadores`).

## 3. Dominio principal: mapacalistenia.cl

NIC Chile no guarda registros DNS: hay que darle unos servidores DNS. Se usa Cloudflare (gratis).

1. Crea una cuenta en https://dash.cloudflare.com → **Add a domain** → `mapacalistenia.cl` → plan **Free**.
2. En Cloudflare → DNS → Records, borra lo que haya importado y crea (todos con la nube en **gris, "DNS only"**):
   - 4 registros **A**, nombre `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
   - 4 registros **AAAA**, nombre `@` → `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`.
   - 1 registro **CNAME**, nombre `www` → `fierabraz.github.io`.
3. Cloudflare te muestra 2 servidores (tipo `xxx.ns.cloudflare.com`). En https://www.nic.cl → Mis dominios → `mapacalistenia.cl` → Modificar → **Servidores DNS**, borra los que haya (o la redirección web) y pon esos 2.
4. Cuando Cloudflare diga que el dominio está activo (minutos a unas horas): GitHub → Settings → Pages → **Custom domain** → `mapacalistenia.cl` → Save. Espera el check verde y marca **Enforce HTTPS** (el GPS necesita HTTPS). Esto crea solo el archivo `CNAME` en el repositorio; no lo crees a mano antes, o la web dejaría de abrir mientras el DNS no esté listo.
5. Supabase → Authentication → URL Configuration → **Site URL** → `https://mapacalistenia.cl`.

## 4. Salir en Google

1. Entra a https://search.google.com/search-console → **Agregar propiedad** → **Dominio** → `mapacalistenia.cl`.
2. Google da un registro **TXT** (`google-site-verification=…`). Créalo en Cloudflare → DNS → Add record → tipo TXT, nombre `@`, contenido ese texto. Vuelve a Search Console → **Verificar**.
3. En Search Console → **Sitemaps** → escribe `sitemap.xml` → Enviar.
4. En **Inspección de URLs** → `https://mapacalistenia.cl/` → **Solicitar indexación**.

Google tarda de días a unas semanas en mostrar la web, y sube en los resultados a medida que hay más parques con fotos y valoraciones.

### Cómo está hecha la parte de Google

- Cada idioma tiene su dirección: `/` (español), `/en/` y `/pt/`, con títulos y descripciones pensados para lo que la gente busca ("parques de calistenia cerca de mí", "calisthenics park near me", "outdoor gym", "academia ao ar livre"…). El idioma lo decide la dirección; el selector lleva a la otra dirección.
- `seo/generar.py` escribe esos textos (el bloque `seo:inicio` de `index.html`, `en/index.html`, `pt/index.html`), y con los parques aprobados de Supabase crea una página por parque, ciudad y país en los tres idiomas, un directorio y `sitemap.xml`. Los textos se cambian en ese archivo, no en las páginas generadas.
- La acción **Páginas para Google** (`.github/workflows/seo.yml`) lo ejecuta cada día y en cada cambio de `main`. Para lanzarla a mano: pestaña Actions → Páginas para Google → Run workflow.
- El dominio principal está en `SITIO`, al principio de `seo/generar.py`.

## 5. Segundo dominio (si algún día compras mapacalistenia.com)

GitHub Pages sirve un solo dominio y Google muestra una sola versión de cada página, así que el segundo dominio redirige al principal:

1. Añade el `.com` a Cloudflare (si lo compras ahí ya está).
2. DNS → un registro **A**, nombre `@`, contenido `192.0.2.1`, con la nube **naranja** (Proxied); y otro igual con nombre `www`.
3. En esa zona: Rules → **Redirect Rules** → Create rule → *All incoming requests* → URL redirect **Dynamic**, expresión `concat("https://mapacalistenia.cl", http.request.uri.path)`, código **301**, marca *Preserve query string* → Deploy.

Si quieres que el `.com` pase a ser el principal (mejor para búsquedas fuera de Chile): cambia `SITIO` en `seo/generar.py`, el dominio en Settings → Pages, y la redirección pasa a ir del `.cl` al `.com`.

## Estadísticas de visitas

Dos partes, las dos gratis:

1. **Visitas de toda la web (Cloudflare Web Analytics).** Personas por día, países, celular o computador y de dónde llegan (Google, Instagram…). Sin cookies, así que no hace falta aviso de cookies.
   1. En [dash.cloudflare.com](https://dash.cloudflare.com) → menú de la izquierda **Analytics & Logs → Web Analytics** → **Add a site**.
   2. Escribe `mapacalistenia.cl` y elige la opción manual (**Manage site** → código JS), porque los registros DNS están en gris (DNS only) por GitHub Pages: la activación automática solo sirve con la nube naranja.
   3. Copia el valor de `"token"` del código que te muestra y pégalo en `config.js`, en `cloudflareAnalytics`. Las páginas de parques para Google lo toman de ahí en la siguiente pasada de la acción diaria.
   4. Los números aparecen en Web Analytics unos minutos después de las primeras visitas.
   5. **Verlas en "Moderar"** (opcional, para no tener que entrar a Cloudflare):
      1. Cloudflare → tu foto arriba a la derecha → **My Profile → API Tokens → Create Token → Create Custom Token**. Nombre: `Mapa Calistenia estadísticas`. Permiso: **Account · Account Analytics · Read**. Account Resources: tu cuenta. **Continue → Create Token** y copia el token.
      2. Copia tu **Account ID**: es el número largo que aparece en la dirección del panel (`dash.cloudflare.com/<ACCOUNT_ID>/...`).
      3. Supabase → **Edge Functions → Deploy a new function → Via Editor**. Nombre: `estadisticas`. Pega [`supabase/functions/estadisticas/index.ts`](supabase/functions/estadisticas/index.ts) → **Deploy function**. En sus detalles desactiva **Verify JWT** (la función revisa sola que seas admin).
      4. **Edge Functions → Secrets**: `CF_API_TOKEN` = el token del paso 1 y `CF_ACCOUNT_ID` = el número del paso 2. Si "Moderar" dice que no encuentra el sitio, agrega también `CF_SITE_TAG` (sale en la dirección de Web Analytics, después de `siteTag~in=`).
      5. En **Moderar → Visitas de la web** ves visitas, páginas vistas, un gráfico por día, países, de dónde llegan y si es celular o computador (últimos 7 o 30 días).
2. **Parques más vistos.** Ejecuta `supabase/vistas.sql` en Supabase (SQL Editor → pega → Run). Desde ese momento la web suma una vista cada vez que alguien abre la ficha de un parque, y en **Moderar** ves la lista de los más vistos en los últimos 30 días. Tus propias visitas como administración no cuentan.

## Avisos por correo (parques nuevos y entrenadores)

Te llega un correo cada vez que alguien sube un parque (queda pendiente de revisar) o se inscribe un entrenador. Usa [Resend](https://resend.com) (gratis hasta 3.000 correos al mes) y una Edge Function de Supabase. Ninguna clave queda en este repositorio.

1. **Resend**: crea una cuenta en https://resend.com **con el correo donde quieres recibir los avisos** (sin dominio propio, Resend solo deja enviar a ese correo). Luego **API Keys → Create API Key** (permiso *Sending access*) y copia la clave `re_...`.
2. **Supabase → Edge Functions → Deploy a new function → Via Editor**. Nombre: `avisar`. Borra el ejemplo, pega [`supabase/functions/avisar/index.ts`](supabase/functions/avisar/index.ts) y pulsa **Deploy function**.
3. En la función `avisar` → **Details** (o Settings): desactiva **Enforce JWT verification / Verify JWT** y guarda. La función se protege sola: solo avisa una vez por cada parque o entrenador real.
4. **Edge Functions → Secrets → Add new secret**: `RESEND_API_KEY` = la clave `re_...`, y `AVISO_EMAIL` = tu correo (el mismo de Resend).
5. **SQL Editor → New query** → pega [`supabase/avisos.sql`](supabase/avisos.sql) → **Run**.
6. Prueba: sube un parque desde el celular sin entrar como admin. El correo llega en segundos (revisa spam la primera vez). Si no llega, mira **Edge Functions → avisar → Logs**.

Más adelante, para enviar desde `avisos@mapacalistenia.cl` y a más de un correo: verifica el dominio en Resend (**Domains → Add domain**, agrega los registros DNS que te da) y crea el secret `AVISO_DESDE` = `Mapa Calistenia <avisos@mapacalistenia.cl>`. `AVISO_EMAIL` acepta varios correos separados por coma solo si el dominio está verificado.

## Fotos de visitantes en parques que ya existen

Cualquier persona puede pulsar **+ Agregar fotos** en la ficha de un parque aprobado. Las fotos quedan pendientes y aparecen en **Moderar → Fotos nuevas en parques**, donde las apruebas (pasan al final de la galería) o las rechazas (se borran). Cada parque tiene como máximo 5 fotos, contando las que esperan revisión, y cada cuenta puede subir hasta 15 fotos al día. Las fotos que subes tú con la cuenta de administración se publican al tiro.

Para activarlo: **SQL Editor → New query** → pega [`supabase/fotos-visitantes.sql`](supabase/fotos-visitantes.sql) → **Run**. Mientras no lo ejecutes, el botón no aparece (en `#admin` sale un aviso).

## Moderación

Desde el panel de Supabase (Table Editor → `parques`) puedes borrar cualquier parque. Las fotos están en Storage → `fotos`.

## Probar en local

```
python3 -m http.server 8000
```
y abre http://localhost:8000 (el GPS funciona en `localhost`).

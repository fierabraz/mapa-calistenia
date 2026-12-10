# Mapa Calistenia

Mapa colaborativo e internacional de parques de calistenia y street workout: cualquier persona, en cualquier país, puede añadir parques con su ubicación exacta, equipamiento, hasta 5 fotos, valoraciones y comentarios.

- **Mapa de calles real**: [MapLibre GL JS](https://maplibre.org) con teselas de [OpenFreeMap](https://openfreemap.org) (datos © OpenStreetMap), con los nombres del mapa en el idioma de cada persona. Gratis y sin clave.
- **Idiomas**: español, inglés y portugués. Se detecta el idioma del navegador y se puede cambiar con el selector de la cabecera. Los textos están en `i18n.js`.
- **GPS**: "Usar mi ubicación actual" al añadir un parque y "Cerca de mí" para ordenar la lista. La ciudad y el país se rellenan solos en cualquier país (Nominatim de OpenStreetMap), y el buscador encuentra cualquier ciudad o dirección del mundo pulsando Intro.
- **Filtros** por equipamiento, servicios y valoración mínima.
- **Rutinas sugeridas** (principiante, intermedio, avanzado) según el equipamiento de cada parque.
- **Comentarios y avisos** de parque dañado o cerrado.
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

Reglas que aplica la base de datos: cualquiera ve los parques aprobados, las valoraciones y los comentarios; para crear hace falta sesión (anónima vale); los parques nuevos entran como pendientes y solo los ve quien los creó hasta que un admin los aprueba; cada cuenta borra solo lo suyo y el admin puede borrar todo; una valoración por persona y parque; máximo 5 fotos de 3 MB; máximo 20 parques y 30 comentarios por cuenta y día.

## Entrenadores (suscripción mensual)

Los entrenadores publican su perfil (foto, presentación, especialidades, precio, WhatsApp/Instagram y hasta 5 parques) desde **¿Eres entrenador?** en la lista o desde la ficha de un parque (`…/#entrenador`). Su perfil aparece en esos parques **solo mientras tenga el mes pagado**. La gente los contacta gratis.

1. **Activar en la base de datos**: SQL Editor → New query → pega [`supabase/entrenadores.sql`](supabase/entrenadores.sql) → Run.
2. **Precio y enlace de pago** en `config.js`:
   ```js
   entrenadores: { precio: "$5.000 CLP al mes", pagoUrl: "https://www.mercadopago.cl/subscriptions/checkout?preapproval_plan_id=..." }
   ```
   El enlace puede ser un plan de suscripción de Mercado Pago, Flow o cualquier otro. Si lo dejas vacío, la web les dice que les escribirás por email.
3. **Activar a quien paga**: en `#admin` → Entrenadores, busca su email (es privado, solo lo ves tú) y pulsa **+1 mes**. El perfil sale en el mapa hasta esa fecha y se oculta solo cuando vence. También puedes **Pausar** o **Borrar**.

**Regalo de 1 mes**: si un entrenador agrega un parque nuevo (desde el mismo teléfono o navegador de su perfil), al aprobar tú ese parque se le suma 1 mes gratis, una sola vez. También vale si el parque ya estaba aprobado y crea su perfil después. Igual tienes que pulsar **Aprobar** en su perfil para que salga en el mapa.

El perfil queda ligado a la cuenta anónima del navegador donde se creó: para editarlo hay que volver desde el mismo teléfono o navegador (o lo editas tú en Supabase → Table Editor → `entrenadores`).

## 3. Dominio principal: mapacalistenia.com

El principal es el `.com` (Google lo muestra en todo el mundo); el `.cl` redirige a él (sección 5).

1. Compra `mapacalistenia.com` en Cloudflare (https://dash.cloudflare.com → Domain Registration → Register Domains). Así su DNS ya queda en Cloudflare. Si lo compras en otro sitio, añádelo a Cloudflare (**Add a domain**, plan **Free**) y pon en ese registrador los 2 servidores que te da Cloudflare.
2. En Cloudflare → `mapacalistenia.com` → DNS → Records, crea (todos con la nube en **gris, "DNS only"**):
   - 4 registros **A**, nombre `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
   - 4 registros **AAAA**, nombre `@` → `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`.
   - 1 registro **CNAME**, nombre `www` → `fierabraz.github.io`.
3. GitHub → Settings → Pages → **Custom domain** → `mapacalistenia.com` → Save. Espera el check verde y marca **Enforce HTTPS** (el GPS necesita HTTPS). Esto crea solo el archivo `CNAME` en el repositorio; no lo crees a mano antes, o la web dejaría de abrir mientras el DNS no esté listo.
4. Supabase → Authentication → URL Configuration → **Site URL** → `https://mapacalistenia.com`.

## 4. Salir en Google

1. Entra a https://search.google.com/search-console → **Agregar propiedad** → **Dominio** → `mapacalistenia.com`.
2. Google da un registro **TXT** (`google-site-verification=…`). Créalo en Cloudflare → `mapacalistenia.com` → DNS → Add record → tipo TXT, nombre `@`, contenido ese texto. Vuelve a Search Console → **Verificar**.
3. En Search Console → **Sitemaps** → escribe `sitemap.xml` → Enviar.
4. En **Inspección de URLs** → `https://mapacalistenia.com/` → **Solicitar indexación**.

Google tarda de días a unas semanas en mostrar la web, y sube en los resultados a medida que hay más parques con fotos y valoraciones.

### Cómo está hecha la parte de Google

- Cada idioma tiene su dirección: `/` (español), `/en/` y `/pt/`, con títulos y descripciones pensados para lo que la gente busca ("parques de calistenia cerca de mí", "calisthenics park near me", "outdoor gym", "academia ao ar livre"…). El idioma lo decide la dirección; el selector lleva a la otra dirección.
- `seo/generar.py` escribe esos textos (el bloque `seo:inicio` de `index.html`, `en/index.html`, `pt/index.html`), y con los parques aprobados de Supabase crea una página por parque, ciudad y país en los tres idiomas, un directorio y `sitemap.xml`. Los textos se cambian en ese archivo, no en las páginas generadas.
- La acción **Páginas para Google** (`.github/workflows/seo.yml`) lo ejecuta cada día y en cada cambio de `main`. Para lanzarla a mano: pestaña Actions → Páginas para Google → Run workflow.
- El dominio principal está en `SITIO`, al principio de `seo/generar.py`.

## 5. Segundo dominio: mapacalistenia.cl redirige al .com

NIC Chile no guarda registros DNS, así que el `.cl` también se maneja en Cloudflare:

1. Cloudflare → **Add a domain** → `mapacalistenia.cl` → plan **Free**. Te da 2 servidores (tipo `xxx.ns.cloudflare.com`).
2. En https://www.nic.cl → Mis dominios → `mapacalistenia.cl` → Modificar → **Servidores DNS**: quita los que haya (o la redirección web) y pon esos 2.
3. En Cloudflare → `mapacalistenia.cl` → DNS: un registro **A**, nombre `@`, contenido `192.0.2.1`, con la nube **naranja** (Proxied); y otro igual con nombre `www`.
4. En esa zona: Rules → **Redirect Rules** → Create rule → *All incoming requests* → URL redirect **Dynamic**, expresión `concat("https://mapacalistenia.com", http.request.uri.path)`, código **301**, marca *Preserve query string* → Deploy.

Si algún día cambias cuál es el principal: cambia `SITIO` en `seo/generar.py`, el dominio en Settings → Pages, y las secciones 3 y 5.

## Moderación

Desde el panel de Supabase (Table Editor → `parques`) puedes borrar cualquier parque. Las fotos están en Storage → `fotos`.

## Probar en local

```
python3 -m http.server 8000
```
y abre http://localhost:8000 (el GPS funciona en `localhost`).

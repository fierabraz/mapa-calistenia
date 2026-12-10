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

## 3. Dominio propio (opcional)

1. Compra el dominio (p. ej. `mapacalistenia.com`) en cualquier registrador.
2. En el DNS del dominio:
   - Para el dominio raíz, cuatro registros **A** → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
   - Para `www`, un **CNAME** → `<usuario>.github.io`.
3. En GitHub: Settings → Pages → Custom domain → escribe el dominio → Save, y marca **Enforce HTTPS** cuando aparezca (el GPS necesita HTTPS).
4. En Supabase: Authentication → URL Configuration → Site URL → tu dominio.

## Moderación

Desde el panel de Supabase (Table Editor → `parques`) puedes borrar cualquier parque. Las fotos están en Storage → `fotos`.

## Probar en local

```
python3 -m http.server 8000
```
y abre http://localhost:8000 (el GPS funciona en `localhost`).

# Mapa Calistenia

Mapa colaborativo de parques de calistenia y street workout de todo el mundo: ubicación exacta sobre un mapa de calles real, equipamiento, hasta 3 fotos por parque y valoraciones de 1 a 5 estrellas.

- **Mapa**: [MapLibre GL JS](https://maplibre.org) con teselas de [OpenFreeMap](https://openfreemap.org) (datos © OpenStreetMap). Gratis y sin clave.
- **GPS**: botón "Usar mi ubicación actual" al añadir un parque y "Cerca de mí" para ordenar la lista. Funciona porque la web se sirve por HTTPS.
- **Datos y fotos públicos**: [Supabase](https://supabase.com) (Postgres + Storage). Cada visitante recibe una cuenta anónima la primera vez que guarda algo, sin registrarse.
- **Ciudad y país automáticos** al marcar el punto (Nominatim de OpenStreetMap).
- Sin compilación: HTML, CSS y JS estáticos. Las librerías están en `vendor/`.

Mientras `config.js` esté vacío, la web funciona en **modo demostración** (los parques se guardan solo en el navegador de cada persona).

## 1. Publicar en GitHub Pages

1. El repositorio tiene que ser **público** para usar GitHub Pages con una cuenta gratuita: Settings → General → Danger Zone → Change visibility → Public.
2. Settings → Pages → Build and deployment → Source: **Deploy from a branch** → Branch: `main` / `(root)` → Save.
3. En uno o dos minutos la web queda en `https://<usuario>.github.io/mapa-calistenia/`.

## 2. Conectar la base de datos (Supabase, plan gratuito)

1. Crea una cuenta en https://supabase.com y un proyecto nuevo (región cercana, p. ej. Europa).
2. **SQL Editor → New query**: pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y pulsa **Run**. Crea las tablas `parques` y `valoraciones`, el bucket de fotos `fotos` y todas las reglas de seguridad.
3. **Authentication → Sign In / Providers**: activa **Allow anonymous sign-ins**.
   Recomendado contra spam: Authentication → Attack Protection → activa CAPTCHA (Cloudflare Turnstile) más adelante.
4. **Project Settings → API** (o *Connect*): copia la *Project URL* y la clave *anon / publishable* en `config.js`:
   ```js
   window.CONFIG = {
     supabaseUrl: "https://xxxxxxxx.supabase.co",
     supabaseAnonKey: "eyJ... o sb_publishable_..."
   };
   ```
   Esa clave es pública por diseño; nunca pongas aquí la *service_role / secret*.
5. Haz commit del cambio. GitHub Pages se actualiza solo.

Reglas que aplica la base de datos: cualquiera puede ver parques y valoraciones; para crear hace falta sesión (anónima vale); cada cuenta solo borra sus parques y fotos; una valoración por persona y parque; máximo 3 fotos de 3 MB; máximo 20 parques por cuenta y día.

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

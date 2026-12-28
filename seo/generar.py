#!/usr/bin/env python3
"""Genera las páginas que lee Google.

- Rellena el bloque SEO de index.html (español) y crea en/index.html y pt/index.html.
- Con los parques aprobados de Supabase crea páginas por parque, ciudad y país en los tres idiomas,
  un directorio por idioma y sitemap.xml.

Uso:  python3 seo/generar.py                  (lee Supabase con la clave pública de config.js)
      python3 seo/generar.py --datos x.json   (parques de prueba: {"parques": [...], "valoraciones": [...]})
      python3 seo/generar.py --sin-parques    (solo idiomas; deja las páginas de parques como están)

Para cambiar el dominio principal, cambia SITIO.
"""
import html, json, os, re, shutil, sys, unicodedata, urllib.request
from collections import defaultdict
from datetime import date

SITIO = "https://mapacalistenia.cl"
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANGS = ["es", "en", "pt"]
PREF = {"es": "", "en": "en/", "pt": "pt/"}
OG_LOCALE = {"es": "es_CL", "en": "en_US", "pt": "pt_BR"}
# Carpetas de cada tipo de página, por idioma (se borran y se regeneran enteras).
DIR = {
    "parque": {"es": "parque", "en": "park", "pt": "parque"},
    "ciudad": {"es": "ciudad", "en": "city", "pt": "cidade"},
    "pais": {"es": "pais", "en": "country", "pt": "pais"},
    "dir": {"es": "parques", "en": "parks", "pt": "parques"},
}

TX = {
    "es": {
        "title": "Parques de calistenia cerca de ti · Mapa de street workout | Mapa Calistenia",
        "desc": "Encuentra parques de calistenia y street workout cerca de ti: barras para hacer ejercicio, gimnasios al aire libre, fotos, equipamiento y valoraciones. Mapa gratuito y colaborativo de todo el mundo.",
        "og_title": "Mapa Calistenia · Parques de street workout de todo el mundo",
        "noscript_h": "Mapa de parques de calistenia y street workout",
        "noscript_p": "Mapa Calistenia reúne parques de calistenia, street workout y gimnasios al aire libre de Chile y de todo el mundo: ubicación exacta, equipamiento (barras de dominadas, paralelas, pasamanos), fotos, valoraciones y rutinas según tu nivel. Cualquiera puede añadir un parque. Activa JavaScript para ver el mapa.",
        "dir_link": "Ver todos los parques por país y ciudad",
        "dir_title": "Parques de calistenia por país y ciudad",
        "dir_desc": "Directorio de parques de calistenia y street workout de todo el mundo, ordenados por país y ciudad.",
        "pais_title": "Parques de calistenia en {x}",
        "pais_desc": "{n} parques de calistenia y street workout en {x}: barras para hacer ejercicio al aire libre, con mapa, fotos y valoraciones.",
        "ciudad_title": "Parques de calistenia en {x}",
        "ciudad_desc": "{n} parques de calistenia y street workout en {x}: barras de dominadas, paralelas y gimnasios al aire libre, con mapa, fotos y valoraciones.",
        "parque_title": "{n} · Parque de calistenia en {x}",
        "parque_desc": "Parque de calistenia y street workout en {x}. Equipamiento: {eq}. Ubicación exacta, fotos y valoraciones.",
        "equip": "Equipamiento", "servicios": "Servicios", "valoracion": "Valoración",
        "votos": "{n} valoraciones", "sin_votos": "Aún sin valoraciones",
        "abrir": "Ver en el mapa", "como_llegar": "Cómo llegar",
        "parques": "{n} parques", "un_parque": "1 parque", "ciudades": "Ciudades",
        "inicio": "Mapa", "todos": "Todos los países", "anadir": "¿Falta un parque? Añádelo en el mapa",
        "sin_ciudad": "Sin ciudad",
    },
    "en": {
        "title": "Calisthenics parks near you · Street workout map | Mapa Calistenia",
        "desc": "Find calisthenics parks, outdoor gyms and street workout spots near you: pull-up bars, parallel bars, photos, equipment and ratings. A free, crowd-sourced map of the whole world.",
        "og_title": "Mapa Calistenia · Calisthenics parks around the world",
        "noscript_h": "Map of calisthenics parks and street workout spots",
        "noscript_p": "Mapa Calistenia lists calisthenics parks, street workout spots and outdoor gyms around the world: exact location, equipment (pull-up bars, parallel bars, monkey bars), photos, ratings and workouts for your level. Anyone can add a park. Turn on JavaScript to see the map.",
        "dir_link": "Browse all parks by country and city",
        "dir_title": "Calisthenics parks by country and city",
        "dir_desc": "Directory of calisthenics and street workout parks around the world, sorted by country and city.",
        "pais_title": "Calisthenics parks in {x}",
        "pais_desc": "{n} calisthenics and street workout parks in {x}: outdoor gyms and pull-up bars, with map, photos and ratings.",
        "ciudad_title": "Calisthenics parks in {x}",
        "ciudad_desc": "{n} calisthenics and street workout parks in {x}: pull-up bars, parallel bars and outdoor gyms, with map, photos and ratings.",
        "parque_title": "{n} · Calisthenics park in {x}",
        "parque_desc": "Calisthenics and street workout park in {x}. Equipment: {eq}. Exact location, photos and ratings.",
        "equip": "Equipment", "servicios": "Amenities", "valoracion": "Rating",
        "votos": "{n} ratings", "sin_votos": "No ratings yet",
        "abrir": "Open in the map", "como_llegar": "Directions",
        "parques": "{n} parks", "un_parque": "1 park", "ciudades": "Cities",
        "inicio": "Map", "todos": "All countries", "anadir": "Missing a park? Add it on the map",
        "sin_ciudad": "No city",
    },
    "pt": {
        "title": "Parques de calistenia perto de você · Mapa de street workout | Mapa Calistenia",
        "desc": "Encontre parques de calistenia, academias ao ar livre e pontos de street workout perto de você: barras, paralelas, fotos, equipamentos e avaliações. Mapa gratuito e colaborativo do mundo todo.",
        "og_title": "Mapa Calistenia · Parques de calistenia do mundo todo",
        "noscript_h": "Mapa de parques de calistenia e street workout",
        "noscript_p": "O Mapa Calistenia reúne parques de calistenia, street workout e academias ao ar livre do mundo todo: localização exata, equipamentos (barra fixa, paralelas, escada horizontal), fotos, avaliações e treinos para o seu nível. Qualquer pessoa pode adicionar um parque. Ative o JavaScript para ver o mapa.",
        "dir_link": "Ver todos os parques por país e cidade",
        "dir_title": "Parques de calistenia por país e cidade",
        "dir_desc": "Diretório de parques de calistenia e street workout do mundo todo, por país e cidade.",
        "pais_title": "Parques de calistenia em {x}",
        "pais_desc": "{n} parques de calistenia e street workout em {x}: academias ao ar livre e barras, com mapa, fotos e avaliações.",
        "ciudad_title": "Parques de calistenia em {x}",
        "ciudad_desc": "{n} parques de calistenia e street workout em {x}: barra fixa, paralelas e academias ao ar livre, com mapa, fotos e avaliações.",
        "parque_title": "{n} · Parque de calistenia em {x}",
        "parque_desc": "Parque de calistenia e street workout em {x}. Equipamentos: {eq}. Localização exata, fotos e avaliações.",
        "equip": "Equipamentos", "servicios": "Serviços", "valoracion": "Avaliação",
        "votos": "{n} avaliações", "sin_votos": "Ainda sem avaliações",
        "abrir": "Ver no mapa", "como_llegar": "Como chegar",
        "parques": "{n} parques", "un_parque": "1 parque", "ciudades": "Cidades",
        "inicio": "Mapa", "todos": "Todos os países", "anadir": "Falta um parque? Adicione no mapa",
        "sin_ciudad": "Sem cidade",
    },
}

LABELS = {
    "barra-alta": ("Barra alta / dominadas", "High bar / pull-ups", "Barra alta / barra fixa"),
    "paralelas": ("Paralelas", "Parallel bars", "Paralelas"),
    "barras-bajas": ("Barras bajas (remo)", "Low bars (rows)", "Barras baixas (remada)"),
    "fondos": ("Barras de fondos", "Dip bars", "Barras de mergulho"),
    "espalderas": ("Espalderas", "Wall bars", "Espaldar"),
    "pasamanos": ("Pasamanos", "Monkey bars", "Escada horizontal"),
    "anillas": ("Anillas", "Rings", "Argolas"),
    "banco": ("Banco de abdominales", "Sit-up bench", "Banco abdominal"),
    "muscle-up": ("Barra muscle-up", "Muscle-up bar", "Barra de muscle-up"),
    "caucho": ("Suelo de caucho", "Rubber flooring", "Piso de borracha"),
    "luz": ("Iluminación nocturna", "Night lighting", "Iluminação noturna"),
    "agua": ("Fuente de agua", "Drinking fountain", "Bebedouro"),
    "sombra": ("Sombra o techado", "Shade or roof", "Sombra ou cobertura"),
    "gratis": ("Gratis 24 h", "Free 24 h", "Grátis 24 h"),
}


def label(k, lang):
    v = LABELS.get(k)
    return v[LANGS.index(lang)] if v else k


def e(s):
    return html.escape(str(s), quote=True)


def slug(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-") or "x"


def url(lang, path=""):
    return f"{SITIO}/{PREF[lang]}{path}"


def escribir(rel, texto):
    p = os.path.join(RAIZ, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        f.write(texto)


def alternates(urls):
    """urls: {lang: url absoluta}. Devuelve los <link hreflang>."""
    out = [f'<link rel="alternate" hreflang="{l}" href="{e(u)}">' for l, u in urls.items()]
    if "es" in urls:
        out.append(f'<link rel="alternate" hreflang="x-default" href="{e(urls["es"])}">')
    return "\n".join(out)


def head_seo(lang, title, desc, canon, alts, og_title=None, image=None, ld=None):
    image = image or f"{SITIO}/icons/icon-512.png"
    og_title = og_title or title
    lines = [
        f"<title>{e(title)}</title>",
        f'<meta name="description" content="{e(desc)}">',
        f'<link rel="canonical" href="{e(canon)}">',
        alternates(alts),
        '<meta name="robots" content="index,follow,max-image-preview:large">',
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="Mapa Calistenia">',
        f'<meta property="og:url" content="{e(canon)}">',
        f'<meta property="og:locale" content="{OG_LOCALE[lang]}">',
        *[f'<meta property="og:locale:alternate" content="{OG_LOCALE[l]}">' for l in LANGS if l != lang],
        f'<meta property="og:title" content="{e(og_title)}">',
        f'<meta property="og:description" content="{e(desc)}">',
        f'<meta property="og:image" content="{e(image)}">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{e(og_title)}">',
        f'<meta name="twitter:description" content="{e(desc)}">',
        f'<meta name="twitter:image" content="{e(image)}">',
    ]
    if ld:
        lines.append('<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace("</", "<\\/") + "</script>")
    return "\n".join(lines)


# ---------------------------------------------------------------- portada en 3 idiomas
def portadas(hay_directorio):
    with open(os.path.join(RAIZ, "index.html"), encoding="utf-8") as f:
        base = f.read()
    alts = {l: url(l) for l in LANGS}
    for lang in LANGS:
        t = TX[lang]
        ld = {
            "@context": "https://schema.org", "@type": "WebSite", "name": "Mapa Calistenia",
            "url": url(lang), "inLanguage": lang, "description": t["desc"],
        }
        bloque = head_seo(lang, t["title"], t["desc"], url(lang), alts, og_title=t["og_title"], ld=ld)
        dir_link = f'<p><a href="{e(url(lang, DIR["dir"][lang] + "/"))}">{e(t["dir_link"])}</a></p>' if hay_directorio else ""
        nos = (f'<noscript><div class="noscript"><h2>{e(t["noscript_h"])}</h2><p>{e(t["noscript_p"])}</p>{dir_link}</div></noscript>')
        s = re.sub(r"<!-- seo:inicio.*?<!-- seo:fin -->",
                   lambda m: "<!-- seo:inicio (lo escribe seo/generar.py) -->\n" + bloque + "\n<!-- seo:fin -->", base, flags=re.S)
        s = re.sub(r"<!-- noscript:inicio -->.*?<!-- noscript:fin -->",
                   lambda m: "<!-- noscript:inicio -->" + nos + "<!-- noscript:fin -->", s, flags=re.S)
        if lang == "es":
            escribir("index.html", s)
            continue
        s = s.replace('<html lang="es" data-page-lang="es">', f'<html lang="{lang}" data-page-lang="{lang}">')
        # Rutas relativas de la raíz -> "../" desde /en/ y /pt/.
        s = re.sub(r'(\s(?:href|src))="(?!https?:|data:|#|/|\.\./)([^"]+)"', r'\1="../\2"', s)
        escribir(f"{lang}/index.html", "<!-- Generado por seo/generar.py desde index.html: no editar a mano -->\n" + s)


# ---------------------------------------------------------------- páginas de parques
CSS = """body{margin:0;font-family:Archivo,system-ui,sans-serif;background:#0e0f0c;color:#f2f2ec;line-height:1.55}
a{color:#c6f135}main{max-width:760px;margin:0 auto;padding:20px 18px 60px}
nav{font-size:14px;color:#9a9b92;margin-bottom:14px}nav a{color:#9a9b92}
h1{font-size:30px;line-height:1.15;margin:6px 0 10px;font-weight:900}h2{font-size:18px;margin:26px 0 8px}
.muted{color:#9a9b92}.chips{display:flex;flex-wrap:wrap;gap:6px;list-style:none;padding:0;margin:0}
.chips li{border:1px solid #33342e;border-radius:999px;padding:4px 10px;font-size:14px}
.btn{display:inline-block;background:#c6f135;color:#0e0f0c;font-weight:800;text-decoration:none;padding:10px 16px;border-radius:10px;margin:10px 8px 0 0}
.btn.ghost{background:none;color:#f2f2ec;border:1px solid #33342e}
.fotos{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;margin-top:16px}
.fotos img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;background:#1b1c18}
ul.lista{padding-left:18px}ul.lista li{margin:4px 0}footer{margin-top:40px;font-size:14px}
.langs{float:right}.langs a{margin-left:10px}"""


def pagina(lang, title, desc, canon, alts, cuerpo, migas, image=None, ld=None):
    langs = " ".join(f'<a href="{e(u)}" hreflang="{l}" lang="{l}">{l.upper()}</a>' for l, u in alts.items() if l != lang)
    return f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
{head_seo(lang, title, desc, canon, alts, image=image, ld=ld)}
<meta name="theme-color" content="#0e0f0c">
<link rel="icon" href="/icons/icon-192.png">
<style>{CSS}</style>
{beacon_cloudflare()}</head>
<body>
<main>
<nav><span class="langs">{langs}</span>{migas}</nav>
{cuerpo}
<footer class="muted"><a href="{e(url(lang))}">Mapa Calistenia</a> · {e(TX[lang]["anadir"])}</footer>
</main>
</body>
</html>
"""


def migas_html(items):
    return " › ".join(f'<a href="{e(u)}">{e(n)}</a>' if u else e(n) for n, u in items)


def breadcrumb_ld(items):
    return {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, **({"item": u} if u else {})} for i, (n, u) in enumerate(items)]}


def parques_paginas(parques, valoraciones, supa_url):
    for d in DIR.values():
        for lang in LANGS:
            shutil.rmtree(os.path.join(RAIZ, PREF[lang] + d[lang]), ignore_errors=True)

    votos = defaultdict(list)
    for v in valoraciones:
        votos[v["parque"]].append(v["estrellas"])

    def foto(p):
        return f"{supa_url}/storage/v1/object/public/fotos/{p}"

    # slugs estables y únicos
    for p in parques:
        p["_slug"] = f'{slug(p["nombre"])}-{p["id"][:6]}'
        p["_pais"] = (p.get("pais") or "").strip() or "—"
        p["_ciudad"] = (p.get("ciudad") or "").strip()
        p["_ps"] = slug(p["_pais"])
        p["_cs"] = slug(p["_ciudad"]) if p["_ciudad"] else ""
    paises = defaultdict(lambda: defaultdict(list))
    for p in parques:
        paises[p["_ps"]][p["_cs"]].append(p)

    urls = []  # (alts) para el sitemap
    hoy = date.today().isoformat()

    def u_parque(lang, p): return url(lang, f'{DIR["parque"][lang]}/{p["_slug"]}/')
    def u_pais(lang, ps): return url(lang, f'{DIR["pais"][lang]}/{ps}/')
    def u_ciudad(lang, ps, cs): return url(lang, f'{DIR["ciudad"][lang]}/{ps}-{cs}/')
    def u_dir(lang): return url(lang, f'{DIR["dir"][lang]}/')

    def n_parques(lang, n): return TX[lang]["un_parque"] if n == 1 else TX[lang]["parques"].format(n=n)

    def item_parque(lang, p):
        lugar = ", ".join(x for x in [p["_ciudad"], p["_pais"]] if x and x != "—")
        return f'<li><a href="{e(u_parque(lang, p))}">{e(p["nombre"])}</a> <span class="muted">· {e(lugar)}</span></li>'

    # --- parque
    for p in parques:
        alts = {l: u_parque(l, p) for l in LANGS}
        urls.append(alts)
        vs = votos.get(p["id"], [])
        media = round(sum(vs) / len(vs), 1) if vs else None
        fotos = [foto(f) for f in (p.get("fotos") or [])]
        lugar = ", ".join(x for x in [p["_ciudad"], p["_pais"]] if x and x != "—")
        for lang in LANGS:
            t = TX[lang]
            eq = [label(k, lang) for k in (p.get("equipamiento") or [])]
            ex = [label(k, lang) for k in (p.get("extras") or [])]
            title = t["parque_title"].format(n=p["nombre"], x=lugar or p["_pais"])
            desc = t["parque_desc"].format(x=lugar or p["_pais"], eq=", ".join(eq) or "—")
            if p.get("descripcion"):
                desc = (p["descripcion"].strip().replace("\n", " ")[:150] + " · " + desc)[:300]
            migas = [(t["inicio"], url(lang)), (t["todos"], u_dir(lang)), (p["_pais"], u_pais(lang, p["_ps"]))]
            if p["_cs"]:
                migas.append((p["_ciudad"], u_ciudad(lang, p["_ps"], p["_cs"])))
            migas.append((p["nombre"], None))
            ld = {"@context": "https://schema.org", "@graph": [{
                "@type": ["Park", "SportsActivityLocation"], "name": p["nombre"], "url": u_parque(lang, p),
                "description": p.get("descripcion") or desc,
                "geo": {"@type": "GeoCoordinates", "latitude": p["lat"], "longitude": p["lng"]},
                "address": {"@type": "PostalAddress", "addressLocality": p["_ciudad"], "addressCountry": p["_pais"]},
                "amenityFeature": [{"@type": "LocationFeatureSpecification", "name": x, "value": True} for x in eq + ex],
                "publicAccess": True, "isAccessibleForFree": True,
                **({"image": fotos} if fotos else {}),
                **({"aggregateRating": {"@type": "AggregateRating", "ratingValue": media, "ratingCount": len(vs), "bestRating": 5, "worstRating": 1}} if vs else {}),
            }, breadcrumb_ld(migas)]}
            mapa = f'{url(lang)}#p-{p["id"]}'
            ruta = f'https://www.google.com/maps/dir/?api=1&destination={p["lat"]},{p["lng"]}'
            cuerpo = f"""<h1>{e(p["nombre"])}</h1>
<p class="muted">{e(lugar)}</p>
<p>{e(t["valoracion"])}: {f"★ {media} / 5 · " + e(t["votos"].format(n=len(vs))) if vs else e(t["sin_votos"])}</p>
{f'<p>{e(p["descripcion"])}</p>' if p.get("descripcion") else ""}
<a class="btn" href="{e(mapa)}">{e(t["abrir"])}</a><a class="btn ghost" href="{e(ruta)}" rel="nofollow">{e(t["como_llegar"])}</a>
{f'<h2>{e(t["equip"])}</h2><ul class="chips">' + "".join(f"<li>{e(x)}</li>" for x in eq) + "</ul>" if eq else ""}
{f'<h2>{e(t["servicios"])}</h2><ul class="chips">' + "".join(f"<li>{e(x)}</li>" for x in ex) + "</ul>" if ex else ""}
{'<div class="fotos">' + "".join(f'<img src="{e(f)}" alt="{e(p["nombre"])} · {e(lugar)}" loading="lazy">' for f in fotos) + "</div>" if fotos else ""}"""
            escribir(u_parque(lang, p)[len(SITIO) + 1:] + "index.html",
                     pagina(lang, title, desc, u_parque(lang, p), alts, cuerpo, migas_html(migas), image=fotos[0] if fotos else None, ld=ld))

    # --- ciudad
    for ps, ciudades in paises.items():
        pais = next(iter(ciudades.values()))[0]["_pais"]
        for cs, lista in ciudades.items():
            if not cs:
                continue
            ciudad = lista[0]["_ciudad"]
            alts = {l: u_ciudad(l, ps, cs) for l in LANGS}
            urls.append(alts)
            lista = sorted(lista, key=lambda p: p["nombre"].lower())
            for lang in LANGS:
                t = TX[lang]
                x = f"{ciudad}, {pais}"
                migas = [(t["inicio"], url(lang)), (t["todos"], u_dir(lang)), (pais, u_pais(lang, ps)), (ciudad, None)]
                ld = {"@context": "https://schema.org", "@graph": [{"@type": "ItemList", "name": t["ciudad_title"].format(x=x),
                      "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": u_parque(lang, p), "name": p["nombre"]} for i, p in enumerate(lista)]},
                      breadcrumb_ld(migas)]}
                cuerpo = (f'<h1>{e(t["ciudad_title"].format(x=ciudad))}</h1><p class="muted">{e(pais)} · {e(n_parques(lang, len(lista)))}</p>'
                          f'<p>{e(t["ciudad_desc"].format(n=len(lista), x=x))}</p><ul class="lista">' + "".join(item_parque(lang, p) for p in lista) + "</ul>"
                          f'<a class="btn" href="{e(url(lang))}">{e(t["abrir"])}</a>')
                escribir(alts[lang][len(SITIO) + 1:] + "index.html",
                         pagina(lang, t["ciudad_title"].format(x=x) + " | Mapa Calistenia", t["ciudad_desc"].format(n=len(lista), x=x), alts[lang], alts, cuerpo, migas_html(migas), ld=ld))

    # --- país
    for ps, ciudades in paises.items():
        pais = next(iter(ciudades.values()))[0]["_pais"]
        todos = [p for l in ciudades.values() for p in l]
        alts = {l: u_pais(l, ps) for l in LANGS}
        urls.append(alts)
        for lang in LANGS:
            t = TX[lang]
            migas = [(t["inicio"], url(lang)), (t["todos"], u_dir(lang)), (pais, None)]
            partes = [f'<h1>{e(t["pais_title"].format(x=pais))}</h1><p class="muted">{e(n_parques(lang, len(todos)))}</p>'
                      f'<p>{e(t["pais_desc"].format(n=len(todos), x=pais))}</p>']
            con = sorted((cs, l) for cs, l in ciudades.items() if cs)
            if con:
                partes.append(f'<h2>{e(t["ciudades"])}</h2><ul class="lista">' + "".join(
                    f'<li><a href="{e(u_ciudad(lang, ps, cs))}">{e(l[0]["_ciudad"])}</a> <span class="muted">· {e(n_parques(lang, len(l)))}</span></li>' for cs, l in con) + "</ul>")
            sin = ciudades.get("")
            if sin:
                partes.append(f'<h2>{e(t["sin_ciudad"])}</h2><ul class="lista">' + "".join(item_parque(lang, p) for p in sorted(sin, key=lambda p: p["nombre"].lower())) + "</ul>")
            partes.append(f'<a class="btn" href="{e(url(lang))}">{e(t["abrir"])}</a>')
            escribir(alts[lang][len(SITIO) + 1:] + "index.html",
                     pagina(lang, t["pais_title"].format(x=pais) + " | Mapa Calistenia", t["pais_desc"].format(n=len(todos), x=pais), alts[lang], alts,
                            "".join(partes), migas_html(migas), ld={"@context": "https://schema.org", **breadcrumb_ld(migas)}))

    # --- directorio
    alts = {l: u_dir(l) for l in LANGS}
    urls.append(alts)
    for lang in LANGS:
        t = TX[lang]
        filas = sorted(paises.items(), key=lambda kv: next(iter(kv[1].values()))[0]["_pais"].lower())
        cuerpo = (f'<h1>{e(t["dir_title"])}</h1><p>{e(t["dir_desc"])}</p><ul class="lista">' + "".join(
            f'<li><a href="{e(u_pais(lang, ps))}">{e(next(iter(c.values()))[0]["_pais"])}</a> <span class="muted">· {e(n_parques(lang, sum(len(l) for l in c.values())))}</span></li>'
            for ps, c in filas) + "</ul>" + f'<a class="btn" href="{e(url(lang))}">{e(t["abrir"])}</a>')
        migas = [(t["inicio"], url(lang)), (t["todos"], None)]
        escribir(alts[lang][len(SITIO) + 1:] + "index.html",
                 pagina(lang, t["dir_title"] + " | Mapa Calistenia", t["dir_desc"], alts[lang], alts, cuerpo, migas_html(migas)))
    return urls, hoy


def sitemap(urls):
    hoy = date.today().isoformat()
    todas = [{l: url(l) for l in LANGS}] + urls
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for alts in todas:
        for l, u in alts.items():
            out.append(f"  <url><loc>{e(u)}</loc><lastmod>{hoy}</lastmod>")
            for l2, u2 in alts.items():
                out.append(f'    <xhtml:link rel="alternate" hreflang="{l2}" href="{e(u2)}"/>')
            out.append(f'    <xhtml:link rel="alternate" hreflang="x-default" href="{e(alts["es"])}"/>')
            out.append("  </url>")
    out.append("</urlset>\n")
    escribir("sitemap.xml", "\n".join(out))
    escribir("robots.txt", f"User-agent: *\nAllow: /\n\nSitemap: {SITIO}/sitemap.xml\n")


def beacon_cloudflare():
    """Código de Cloudflare Web Analytics para las páginas de parques, ciudades y países (token en config.js)."""
    try:
        with open(os.path.join(RAIZ, "config.js"), encoding="utf-8") as f:
            m = re.search(r'cloudflareAnalytics:\s*"([^"]*)"', f.read())
    except OSError:
        return ""
    if not m or not m.group(1):
        return ""
    datos = json.dumps({"token": m.group(1)})
    return f'<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\'{e(datos)}\'></script>\n'


def leer_config():
    with open(os.path.join(RAIZ, "config.js"), encoding="utf-8") as f:
        c = f.read()
    u = re.search(r'supabaseUrl:\s*"([^"]*)"', c).group(1)
    k = re.search(r'supabaseAnonKey:\s*"([^"]*)"', c).group(1)
    return u.rstrip("/"), k


def leer_supabase(u, k):
    def get(path):
        # Supabase entrega como máximo 1.000 filas por consulta: se piden de a páginas hasta traer todas.
        out = []
        while True:
            req = urllib.request.Request(f"{u}/rest/v1/{path}&limit=1000&offset={len(out)}",
                                         headers={"apikey": k, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=60) as r:
                pagina = json.load(r)
            out += pagina
            if len(pagina) < 1000:
                return out
    parques = get("parques?select=id,nombre,ciudad,pais,lat,lng,equipamiento,extras,descripcion,fotos&estado=eq.aprobado&order=creado,id")
    valoraciones = get("valoraciones?select=parque,estrellas&order=parque,usuario")
    return parques, valoraciones


def main():
    args = sys.argv[1:]
    supa_url, key = leer_config()
    urls = None
    if "--sin-parques" not in args:
        if "--datos" in args:
            with open(args[args.index("--datos") + 1], encoding="utf-8") as f:
                d = json.load(f)
            parques, valoraciones = d["parques"], d.get("valoraciones", [])
        else:
            if not supa_url or not key:
                sys.exit("config.js no tiene Supabase: usa --sin-parques o --datos")
            parques, valoraciones = leer_supabase(supa_url, key)
        urls, _ = parques_paginas(parques, valoraciones, supa_url)
        print(f"{len(parques)} parques")
    hay_dir = os.path.isdir(os.path.join(RAIZ, DIR["dir"]["es"]))
    portadas(hay_dir)
    if urls is not None:
        sitemap(urls)
    elif not os.path.exists(os.path.join(RAIZ, "sitemap.xml")):
        sitemap([])


if __name__ == "__main__":
    main()

// Mapa Calistenia: Edge Function "estadisticas".
// Lee las visitas de la web en Cloudflare Web Analytics y se las da al panel "Moderar" (solo a la administración).
// Secrets que necesita (Edge Functions → Secrets):
//   CF_API_TOKEN   token de Cloudflare con permiso "Account → Account Analytics → Read".
//   CF_ACCOUNT_ID  el número de cuenta de Cloudflare (sale en la dirección del panel: dash.cloudflare.com/<ACCOUNT_ID>/...).
//   CF_SITE_TAG    opcional: el "site tag" del sitio en Web Analytics. Si falta, se busca solo el sitio mapacalistenia.cl.
// Al crearla, desactiva "Verify JWT": la función comprueba sola que quien pregunta sea admin (is_admin()).
import { createClient } from "npm:@supabase/supabase-js@2";

const CF = "https://api.cloudflare.com/client/v4";
const TOKEN = Deno.env.get("CF_API_TOKEN") ?? "";
const CUENTA = Deno.env.get("CF_ACCOUNT_ID") ?? "";
const HOST = "mapacalistenia.cl";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

let siteTag = Deno.env.get("CF_SITE_TAG") ?? "";
async function buscarSitio(): Promise<string> {
  if (siteTag) return siteTag;
  const r = await fetch(`${CF}/accounts/${CUENTA}/rum/site_info/list?per_page=100`, { headers: { Authorization: `Bearer ${TOKEN}` } });
  const d = await r.json().catch(() => ({}));
  const sitios: any[] = d?.result ?? [];
  const s = sitios.find((x) => JSON.stringify(x).includes(HOST)) ?? (sitios.length === 1 ? sitios[0] : null);
  if (!s?.site_tag) throw new Error("No encontré el sitio en Web Analytics: agrega el secret CF_SITE_TAG.");
  return (siteTag = s.site_tag);
}

const QUERY = `query Visitas($cuenta: String!, $filtro: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!) {
  viewer { accounts(filter: { accountTag: $cuenta }) {
    total: rumPageloadEventsAdaptiveGroups(limit: 1, filter: $filtro) { count sum { visits } }
    dias: rumPageloadEventsAdaptiveGroups(limit: 100, filter: $filtro, orderBy: [date_ASC]) { count sum { visits } dimensions { date } }
    paises: rumPageloadEventsAdaptiveGroups(limit: 10, filter: $filtro, orderBy: [sum_visits_DESC]) { sum { visits } dimensions { countryName } }
    origen: rumPageloadEventsAdaptiveGroups(limit: 10, filter: $filtro, orderBy: [sum_visits_DESC]) { sum { visits } dimensions { refererHost } }
    equipos: rumPageloadEventsAdaptiveGroups(limit: 5, filter: $filtro, orderBy: [sum_visits_DESC]) { sum { visits } dimensions { deviceType } }
  } }
}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json(405, { error: "solo POST" });

  // Solo la administración: se usa la sesión de quien llama para preguntar is_admin().
  const auth = req.headers.get("Authorization") ?? "";
  const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false }, global: { headers: { Authorization: auth } },
  });
  const { data: admin } = await supa.rpc("is_admin");
  if (admin !== true) return json(403, { error: "solo administración" });
  if (!TOKEN || !CUENTA) return json(500, { error: "Faltan los secrets CF_API_TOKEN y CF_ACCOUNT_ID." });

  let dias = 30;
  try { dias = Number((await req.json())?.dias) || 30; } catch { /* sin cuerpo */ }
  dias = Math.min(Math.max(Math.round(dias), 1), 31);
  const hasta = new Date();
  const desde = new Date(hasta.getTime() - dias * 864e5);

  try {
    const tag = await buscarSitio();
    const filtro = { AND: [{ datetime_geq: desde.toISOString(), datetime_leq: hasta.toISOString() }, { siteTag: tag }] };
    const r = await fetch(`${CF}/graphql`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { cuenta: CUENTA, filtro } }),
    });
    const d = await r.json();
    if (d.errors?.length) return json(502, { error: d.errors.map((e: any) => e.message).join("; ") });
    const a = d.data?.viewer?.accounts?.[0] ?? {};
    const lista = (xs: any[] = [], k: string) => xs.map((x) => ({ nombre: x.dimensions?.[k] || "", visitas: x.sum?.visits ?? 0 }));
    return json(200, {
      dias,
      visitas: a.total?.[0]?.sum?.visits ?? 0,
      paginas: a.total?.[0]?.count ?? 0,
      porDia: (a.dias ?? []).map((x: any) => ({ dia: x.dimensions.date, visitas: x.sum?.visits ?? 0, paginas: x.count ?? 0 })),
      paises: lista(a.paises, "countryName"),
      origen: lista(a.origen, "refererHost"),
      equipos: lista(a.equipos, "deviceType"),
    });
  } catch (e) {
    return json(502, { error: String((e as Error)?.message ?? e) });
  }
});

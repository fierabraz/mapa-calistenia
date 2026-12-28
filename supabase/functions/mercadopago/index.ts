// Mapa Calistenia · Cobro mensual de entrenadores con Mercado Pago (Supabase Edge Function).
//
// Una sola función hace tres cosas:
//  1. POST {accion:"suscribir", email}  → crea la suscripción mensual del entrenador que llama y devuelve el enlace de pago.
//  2. POST {accion:"revisar"}           → pregunta a Mercado Pago por los cobros de la suscripción y activa los meses pagados
//                                         (un entrenador revisa la suya; un admin revisa todas).
//  3. Aviso (webhook) de Mercado Pago   → cada cobro aprobado suma 1 mes a pagado_hasta, sin que tengas que hacer nada.
//
// Nunca se confía en lo que trae el aviso: con su id se vuelve a preguntar a Mercado Pago con tu Access Token,
// y cada cobro se registra una sola vez (tabla pagos_mp), así que un aviso repetido no suma meses de más.
//
// Secretos (Supabase → Edge Functions → Secrets):
//   MP_ACCESS_TOKEN      obligatorio. Access Token de producción de tu aplicación de Mercado Pago (APP_USR-…).
//   MP_PRECIO            opcional. Monto mensual en pesos chilenos. Por defecto 5000.
//   SITIO_URL            opcional. Adónde vuelve el entrenador después de pagar. Por defecto https://mapacalistenia.cl
//   MP_WEBHOOK_SECRET    opcional. "Clave secreta" de Webhooks en Mercado Pago; si está, se comprueba la firma de cada aviso.
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los pone Supabase solo.
//
// Al crearla en el panel, desactiva "Verify JWT" / "Enforce JWT verification": Mercado Pago no manda token de Supabase,
// y para las llamadas de la web la función comprueba al usuario por su cuenta.

import { createClient } from "npm:@supabase/supabase-js@2";

const MP = "https://api.mercadopago.com";
const TOKEN = Deno.env.get("MP_ACCESS_TOKEN") ?? "";
const PRECIO = Number(Deno.env.get("MP_PRECIO") ?? "5000");
const SITIO = (Deno.env.get("SITIO_URL") ?? "https://mapacalistenia.cl").replace(/\/+$/, "");
const SECRETO = Deno.env.get("MP_WEBHOOK_SECRET") ?? "";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function mp(path: string, init: RequestInit = {}) {
  const r = await fetch(MP + path, {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Mercado Pago ${r.status} en ${path.split("?")[0]}: ${JSON.stringify(data).slice(0, 300)}`);
  return data;
}

// ---------- Registrar cobros ----------

// Un cobro mensual (authorized_payment) aprobado → +1 mes, una sola vez por cobro.
// deno-lint-ignore no-explicit-any
async function procesarCobro(cobro: any): Promise<boolean> {
  const pago = cobro?.payment;
  if (!pago || pago.status !== "approved" || !cobro.preapproval_id) return false;
  const sus = await mp(`/preapproval/${encodeURIComponent(cobro.preapproval_id)}`);
  if (!sus.external_reference) return false;
  const { data, error } = await db.rpc("mp_registrar_pago", {
    p_pago: String(pago.id ?? cobro.id),
    p_entrenador: sus.external_reference,
    p_suscripcion: String(sus.id),
    p_monto: Number(cobro.transaction_amount ?? sus.auto_recurring?.transaction_amount ?? 0),
  });
  if (error) throw error;
  return !!data;
}

// Guarda el estado de la suscripción (pending, authorized, paused, cancelled) y revisa todos sus cobros.
async function revisarSuscripcion(id: string): Promise<number> {
  const sus = await mp(`/preapproval/${encodeURIComponent(id)}`);
  if (!sus.external_reference) return 0;
  const { error } = await db.rpc("mp_guardar_suscripcion", {
    p_entrenador: sus.external_reference, p_suscripcion: String(sus.id), p_estado: String(sus.status ?? ""),
  });
  if (error) throw error;
  const res = await mp(`/authorized_payments/search?preapproval_id=${encodeURIComponent(sus.id)}&limit=50`);
  let nuevos = 0;
  for (const cobro of res.results ?? []) if (await procesarCobro(cobro)) nuevos++;
  return nuevos;
}

// ---------- Avisos de Mercado Pago ----------

async function firmaValida(req: Request, dataId: string): Promise<boolean> {
  if (!SECRETO) return true;
  const partes = Object.fromEntries(
    (req.headers.get("x-signature") ?? "").split(",").map((p) => p.trim().split("=", 2)),
  );
  const ts = partes.ts, v1 = partes.v1;
  if (!ts || !v1) return false;
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifiesto = `id:${id};request-id:${req.headers.get("x-request-id") ?? ""};ts:${ts};`;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(SECRETO), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const firma = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(manifiesto)));
  return [...firma].map((b) => b.toString(16).padStart(2, "0")).join("") === v1;
}

// deno-lint-ignore no-explicit-any
async function aviso(req: Request, url: URL, body: any) {
  const tipo = String(body?.type ?? body?.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "");
  const id = String(body?.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (!tipo || !id) return json({ ok: true, ignorado: "sin tipo o id" });
  if (!(await firmaValida(req, url.searchParams.get("data.id") ?? id))) {
    console.warn("Aviso con firma inválida", tipo, id);
    return json({ error: "firma" }, 401);
  }
  try {
    if (tipo === "subscription_authorized_payment") {
      await procesarCobro(await mp(`/authorized_payments/${encodeURIComponent(id)}`));
    } else if (tipo === "subscription_preapproval" || tipo === "preapproval") {
      await revisarSuscripcion(id);
    }
    return json({ ok: true });
  } catch (e) {
    console.error("Error al procesar aviso", tipo, id, e);
    return json({ error: "reintentar" }, 500); // Mercado Pago lo vuelve a enviar más tarde
  }
}

// ---------- Llamadas desde la web ----------

async function usuario(req: Request) {
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data } = await db.auth.getUser(jwt);
  return data.user ?? null;
}

async function suscribir(uid: string, email: string) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120) return json({ error: "email" }, 400);
  const { data: tr, error } = await db.from("entrenadores").select("id,mp_suscripcion,mp_estado").eq("usuario", uid).maybeSingle();
  if (error) throw error;
  if (!tr) return json({ error: "sin_perfil" }, 404);
  if (tr.mp_suscripcion && tr.mp_estado === "authorized") return json({ error: "ya_activa" }, 409);
  const sus = await mp("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      reason: "Mapa Calistenia · Perfil de entrenador",
      external_reference: tr.id,
      payer_email: email,
      back_url: `${SITIO}/#entrenador`,
      status: "pending",
      auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: PRECIO, currency_id: "CLP" },
    }),
  });
  const g = await db.rpc("mp_guardar_suscripcion", {
    p_entrenador: tr.id, p_suscripcion: String(sus.id), p_estado: String(sus.status ?? "pending"),
  });
  if (g.error) throw g.error;
  return json({ url: sus.init_point });
}

async function revisar(uid: string) {
  const { data: esAdmin } = await db.from("admins").select("user_id").eq("user_id", uid).maybeSingle();
  let q = db.from("entrenadores").select("mp_suscripcion").not("mp_suscripcion", "is", null);
  if (!esAdmin) q = q.eq("usuario", uid);
  const { data, error } = await q.limit(1000);
  if (error) throw error;
  let nuevos = 0;
  for (const r of data ?? []) nuevos += await revisarSuscripcion(r.mp_suscripcion);
  return json({ ok: true, nuevos });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!TOKEN) return json({ error: "Falta el secreto MP_ACCESS_TOKEN" }, 500);
  const url = new URL(req.url);
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  // Los avisos de Mercado Pago traen type/topic; las llamadas de la web traen accion.
  if (!body?.accion) return aviso(req, url, body);
  try {
    const u = await usuario(req);
    if (!u) return json({ error: "sesion" }, 401);
    if (body.accion === "suscribir") return await suscribir(u.id, String(body.email ?? "").trim());
    if (body.accion === "revisar") return await revisar(u.id);
    return json({ error: "accion" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "mp", detalle: String((e as Error)?.message ?? e).slice(0, 300) }, 502);
  }
});

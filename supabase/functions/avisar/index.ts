// Mapa Calistenia: Edge Function "avisar".
// La llama la base de datos (supabase/avisos.sql) con { tabla, id } y manda un correo con Resend.
// Secrets que necesita (Edge Functions → Secrets): RESEND_API_KEY y AVISO_EMAIL.
// Opcional: AVISO_DESDE (por defecto "Mapa Calistenia <onboarding@resend.dev>").
// Al crearla, desactiva "Verify JWT": la función se protege sola (solo avisa una vez por registro real).
import { createClient } from "npm:@supabase/supabase-js@2";

const SITIO = "https://mapacalistenia.cl";
const supa = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const fila = (k: string, v: unknown) =>
  v === "" || v == null ? "" : `<tr><td style="padding:4px 12px 4px 0;color:#666">${esc(k)}</td><td style="padding:4px 0">${v}</td></tr>`;
const resp = (status: number, msg: string) => new Response(msg, { status });

async function correoParque(id: string) {
  const { data: p } = await supa.from("parques").select("*").eq("id", id).maybeSingle();
  if (!p || p.estado !== "pendiente") return null;
  const mapa = `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=18/${p.lat}/${p.lng}`;
  return {
    asunto: `Parque nuevo por revisar: ${p.nombre}`,
    html: `<h2>Parque nuevo pendiente de revisar</h2><table>` +
      fila("Nombre", esc(p.nombre)) +
      fila("Lugar", esc([p.ciudad, p.pais].filter(Boolean).join(", "))) +
      fila("Equipamiento", esc((p.equipamiento || []).join(", "))) +
      fila("Extras", esc((p.extras || []).join(", "))) +
      fila("Descripción", esc(p.descripcion)) +
      fila("Fotos", String((p.fotos || []).length)) +
      fila("Ubicación", `<a href="${mapa}">ver en el mapa</a>`) +
      `</table><p><a href="${SITIO}/#admin">Abrir la administración para aprobarlo</a></p>`,
  };
}

async function correoEntrenador(id: string) {
  const { data: e } = await supa.from("entrenadores").select("*").eq("id", id).maybeSingle();
  if (!e) return null;
  const { data: ps } = await supa.from("parques").select("nombre, ciudad").in("id", e.parques || []);
  const parques = (ps || []).map((p) => [p.nombre, p.ciudad].filter(Boolean).join(" (") + (p.ciudad ? ")" : "")).join(", ");
  const wa = e.whatsapp ? `<a href="https://wa.me/${esc(e.whatsapp)}">+${esc(e.whatsapp)}</a>` : "";
  const ig = e.instagram ? `<a href="https://instagram.com/${esc(e.instagram)}">@${esc(e.instagram)}</a>` : "";
  return {
    asunto: `Entrenador nuevo: ${e.nombre}`,
    html: `<h2>Se inscribió un entrenador</h2><table>` +
      fila("Nombre", esc(e.nombre)) +
      fila("Email", `<a href="mailto:${esc(e.email)}">${esc(e.email)}</a>`) +
      fila("WhatsApp", wa) +
      fila("Instagram", ig) +
      fila("Precio", esc(e.precio)) +
      fila("Especialidades", esc((e.especialidades || []).join(", "))) +
      fila("Parques", esc(parques)) +
      fila("Bio", esc(e.bio)) +
      fila("Mes de regalo", e.regalo ? "sí" : "no") +
      `</table><p>Cuando pague, actívalo en <a href="${SITIO}/#admin">la administración</a>.</p>`,
  };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return resp(405, "solo POST");
  let tabla = "", id = "";
  try { ({ tabla, id } = await req.json()); } catch { return resp(400, "json"); }
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return resp(400, "id");

  const correo = tabla === "parques" ? await correoParque(id)
    : tabla === "entrenadores" ? await correoEntrenador(id)
    : undefined;
  if (correo === undefined) return resp(400, "tabla");
  if (!correo) return resp(200, "nada que avisar");

  // Una sola vez por registro: si ya existe en "avisos", no se repite.
  const { data: nuevo, error } = await supa.from("avisos")
    .upsert({ tabla, registro: id }, { onConflict: "tabla,registro", ignoreDuplicates: true }).select();
  if (error) return resp(500, error.message);
  if (!nuevo?.length) return resp(200, "ya avisado");

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("AVISO_DESDE") || "Mapa Calistenia <onboarding@resend.dev>",
      to: (Deno.env.get("AVISO_EMAIL") || "").split(",").map((s) => s.trim()).filter(Boolean),
      subject: correo.asunto,
      html: correo.html,
    }),
  });
  if (!r.ok) {
    await supa.from("avisos").delete().eq("tabla", tabla).eq("registro", id); // para poder reintentar
    return resp(502, `Resend: ${r.status} ${await r.text()}`);
  }
  return resp(200, "avisado");
});

// Configuración de la web. Rellena estos dos valores con los de tu proyecto de Supabase
// (Project Settings → API). Mientras estén vacíos, la web funciona en "modo demostración":
// los parques se guardan solo en el navegador de cada persona.
// La clave "anon / publishable" es pública por diseño: la seguridad la ponen las reglas (RLS) de supabase/schema.sql.
window.CONFIG = {
  supabaseUrl: "https://ktbhzclzjusxauouxzdu.supabase.co",
  supabaseAnonKey: "sb_publishable_9cjmHzOZiXHT6U4rTzs8qQ_B5BwnutH",
  // Entrenadores: lo que cuesta aparecer en el mapa y el enlace de pago (p. ej. un plan de suscripción de Mercado Pago).
  // Si pagoUrl está vacío, la web les dice que les escribirás por email para coordinar el pago.
  entrenadores: {
    precio: "$5.000 CLP al mes",
    pagoUrl: ""
  }
};

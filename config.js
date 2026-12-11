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
  },
  // Tienda (sección "Equípate"). Cambia cada url por tu enlace de afiliado de Mercado Libre
  // (https://www.mercadolibre.cl/l/afiliados → "Generar enlace" en cada producto o búsqueda).
  // icono: barras, anillas, liga, paralelas, pesa o mano. Borra un producto para quitarlo; deja la lista vacía para esconder la tienda.
  tienda: {
    productos: [
      { nombre: "Barra de dominadas para puerta", nota: "Para entrenar dominadas en casa, sin taladrar.", icono: "barras", url: "https://listado.mercadolibre.cl/barra-dominadas-puerta" },
      { nombre: "Anillas de gimnasia", nota: "Fondos, remo y muscle-ups colgadas de cualquier barra.", icono: "anillas", url: "https://listado.mercadolibre.cl/anillas-gimnasia-madera" },
      { nombre: "Bandas elásticas de asistencia", nota: "Para lograr tus primeras dominadas y muscle-ups.", icono: "liga", url: "https://listado.mercadolibre.cl/bandas-elasticas-dominadas" },
      { nombre: "Paralelas cortas (parallettes)", nota: "Flexiones, L-sit y parada de manos en casa.", icono: "paralelas", url: "https://listado.mercadolibre.cl/paralelas-calistenia" },
      { nombre: "Chaleco con peso", nota: "Para seguir progresando cuando ya te sobran repeticiones.", icono: "pesa", url: "https://listado.mercadolibre.cl/chaleco-lastrado" },
      { nombre: "Magnesio (tiza)", nota: "Mejor agarre en la barra, sobre todo con calor.", icono: "mano", url: "https://listado.mercadolibre.cl/magnesio-polvo-agarre" }
    ]
  }
};

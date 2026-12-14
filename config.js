// Configuración de la web. Rellena estos dos valores con los de tu proyecto de Supabase
// (Project Settings → API). Mientras estén vacíos, la web funciona en "modo demostración":
// los parques se guardan solo en el navegador de cada persona.
// La clave "anon / publishable" es pública por diseño: la seguridad la ponen las reglas (RLS) de supabase/schema.sql.
window.CONFIG = {
  supabaseUrl: "https://ktbhzclzjusxauouxzdu.supabase.co",
  supabaseAnonKey: "sb_publishable_9cjmHzOZiXHT6U4rTzs8qQ_B5BwnutH",
  // Estadísticas de visitas: token de Cloudflare → Web Analytics → mapacalistenia.cl → "Manage site" (el valor de "token" del código JS).
  // Vacío = sin estadísticas. El token es público por diseño (va dentro de la página).
  // Contacto que sale en letra pequeña al final de la lista (borra el bloque para quitarlo).
  contacto: { nombre: "Oscar Rojas", whatsapp: "56997828444", whatsappVisible: "+56 9 9782 8444" },
  cloudflareAnalytics: "3e69f158c8a5466296adab6d06ccbe19",
  // Entrenadores: lo que cuesta aparecer en el mapa y cómo pagan.
  // transferencia: datos que se muestran al entrenador para pagar por transferencia (borra el bloque para no mostrarlos).
  // mercadoPago: true muestra el botón "Pagar con Mercado Pago" (suscripción mensual automática). Actívalo solo después de
  //   crear la función "mercadopago" en Supabase con tu Access Token (README → Cobro automático con Mercado Pago).
  // pagoUrl: alternativa simple sin activación automática, un enlace de pago fijo (solo se usa si mercadoPago es false).
  // Si no hay ni transferencia ni Mercado Pago ni pagoUrl, la web les dice que les escribirás por email para coordinar el pago.
  entrenadores: {
    precio: "$5.000 CLP al mes",
    transferencia: {
      nombre: "Oscar Rojas Campos",
      rut: "15.601.111-8",
      banco: "Banco Falabella",
      tipo: "Cuenta Corriente",
      cuenta: "1-999-638769-5",
      email: "o.rojas.campos@gmail.com",
      monto: "$5.000"
    },
    mercadoPago: false,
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

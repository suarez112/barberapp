// Datos para buscadores y vista previa al compartir de cada ruta web.
// Módulo puro (sin imports): lo usan el layout raíz y las pruebas con node --test.
// Si agregas una ruta pública aquí, agrégala también a public/sitemap.xml.

export const SITIO = "https://agendality.com";

export type MetaPagina = {
  titulo: string;
  descripcion: string;
  // Dirección oficial (canonical); null si la página no debe salir en Google
  canonica: string | null;
};

const DESCRIPCION_GENERAL =
  "Agendality es el software de citas y gestión para negocios: reservas en línea 24/7, agenda por empleado, balance diario, semanal y mensual y reportes para hacer crecer tu establecimiento.";

const PUBLICAS: Record<string, { titulo: string; descripcion: string; canonica?: string }> = {
  "/": {
    titulo: "Agendality – Software de citas y gestión para negocios",
    descripcion: DESCRIPCION_GENERAL,
  },
  "/registro": {
    titulo: "Registra tu negocio – Agendality",
    descripcion:
      "Crea la cuenta de tu negocio en Agendality en pocos minutos. Recibe reservas en línea y organiza la agenda de tu equipo. Prueba gratis 15 días, sin tarjeta.",
  },
  "/legales": {
    titulo: "Centro legal – Agendality",
    descripcion:
      "Consulta en un solo lugar los términos y condiciones, el aviso de privacidad y la política de tratamiento de datos de Agendality.",
  },
  "/legales/terminos": {
    titulo: "Términos y condiciones – Agendality",
    descripcion: "Lee las reglas de uso de Agendality: qué ofrece el servicio, qué te pedimos y cómo funcionan las suscripciones.",
  },
  "/legales/aviso-privacidad": {
    titulo: "Aviso de privacidad – Agendality",
    descripcion: "Conoce qué datos personales recoge Agendality, para qué los usa y cómo puedes ejercer tus derechos.",
  },
  "/legales/politica-de-datos": {
    titulo: "Política de tratamiento de datos – Agendality",
    descripcion:
      "Revisa cómo Agendality guarda, usa y protege los datos personales, y cómo puedes consultarlos, corregirlos o pedir que se borren.",
  },
  "/pqrs": {
    titulo: "PQRS: peticiones, quejas y reclamos – Agendality",
    descripcion: "Envía una petición, queja, reclamo o sugerencia a Agendality y consulta el estado de tus solicitudes.",
  },
};

// Rutas cortas que redirigen a la del Centro legal: comparten sus datos y su dirección oficial
const ALIAS: Record<string, string> = {
  "/terminos": "/legales/terminos",
  "/aviso-privacidad": "/legales/aviso-privacidad",
  "/politica-de-datos": "/legales/politica-de-datos",
};

// Rutas de uso privado: no deben salir en Google (también bloqueadas en public/robots.txt)
const PRIVADAS: Record<string, string> = {
  "/login": "Iniciar sesión – Agendality",
  "/recuperar-clave": "Recuperar contraseña – Agendality",
  "/mis-negocios": "Mis negocios – Agendality",
  "/mis-citas": "Mis citas – Agendality",
  "/cuenta-cliente": "Mi cuenta – Agendality",
  "/pagar": "Suscripción y pagos – Agendality",
  "/admin": "Panel de administración – Agendality",
  "/panel": "Panel – Agendality",
  "/superadmin": "Superadmin – Agendality",
};

// Otras rutas que existen pero no van al mapa del sitio: se indexan con la descripción general
const OTRAS: Record<string, string> = {
  "/cliente": "Reservar cita – Agendality",
  "/acerca-de": "Acerca de – Agendality",
  "/ayuda": "Ayuda – Agendality",
};

// Quita la barra final ("/legales/" -> "/legales") salvo en la raíz
const normalizar = (ruta: string) => (ruta.length > 1 ? ruta.replace(/\/+$/, "") : ruta);

export function esRutaPrivada(ruta: string): boolean {
  const r = normalizar(ruta);
  return r in PRIVADAS || r.startsWith("/pagar/");
}

// Datos de la ruta, o null si no es conocida (página de un negocio /CODIGO o no encontrada):
// en ese caso el layout no toca el título que ponga la pantalla
// codigo: el ?codigo= de la dirección (solo cuenta en /cliente).
export function metaDeRuta(ruta: string, codigo?: string | null): MetaPagina | null {
  const r = normalizar(ruta);
  const oficial = ALIAS[r] ?? r;
  const publica = PUBLICAS[oficial];
  if (publica) {
    return {
      titulo: publica.titulo,
      descripcion: publica.descripcion,
      canonica: `${SITIO}${oficial === "/" ? "/" : oficial}`,
    };
  }
  if (esRutaPrivada(r)) {
    return { titulo: PRIVADAS[r] ?? PRIVADAS["/pagar"], descripcion: DESCRIPCION_GENERAL, canonica: null };
  }
  // /cliente sin ?codigo= es solo el buscador de negocios: no se indexa
  if (r === "/cliente" && !codigo?.trim()) {
    return { titulo: OTRAS[r], descripcion: DESCRIPCION_GENERAL, canonica: null };
  }
  if (r in OTRAS) {
    return { titulo: OTRAS[r], descripcion: DESCRIPCION_GENERAL, canonica: `${SITIO}${r}` };
  }
  return null;
}

// Rutas del sitemap (debe coincidir con public/sitemap.xml)
export const RUTAS_SITEMAP = Object.keys(PUBLICAS);

// Datos estructurados (JSON-LD) de la página de inicio. Solo datos estables: sin precios,
// valoraciones ni reseñas. Solo se generan para "/" (nunca para rutas privadas).
export function jsonLdDeRuta(ruta: string): string | null {
  if (normalizar(ruta) !== "/") return null;
  const organizacion = { "@type": "Organization", name: "Agendality", url: `${SITIO}/` };
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Agendality",
    url: `${SITIO}/`,
    description: DESCRIPCION_GENERAL,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "es",
    publisher: organizacion,
    creator: organizacion,
  });
}

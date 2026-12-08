import { Empresa } from "../types";

export type Tema = "OSCURO" | "CLARO";

export type Paleta = {
  bg: string;
  headerBg: string;
  cardBg: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  primary: string;
  // Color del negocio ajustado para leerse como texto sobre el fondo (contraste 4.5:1)
  primaryText: string;
  // Texto sobre un fondo del color del negocio (negro o blanco, el que más contraste)
  onPrimary: string;
  // Textos de estado y apagados que se leen (4.5:1) sobre el fondo y las tarjetas del tema
  peligroTexto: string;
  exitoTexto: string;
  avisoTexto: string;
  apagadoTexto: string;
  infoTexto: string;
  // Negocio cancelado por su administrador (violeta: distinto del rojo de vencido y del gris de suspendido)
  canceladoTexto: string;
  // Pestaña activa: fondo y texto (claro: amarillo con texto negro; oscuro: sin fondo, texto del negocio)
  seleccionBg: string;
  seleccionTexto: string;
  // Iniciales de quien no tiene foto: círculo y letra (claro: gris claro con letra oscura)
  inicialesBg: string;
  inicialesTexto: string;
  // Botón secundario (Cancelar, Usar mi ubicación…): fondo, borde y texto
  secundarioBg: string;
  secundarioBorde: string;
  secundarioTexto: string;
  // Borde de los campos (contraste 3:1 con el fondo)
  inputBorder: string;
  // Borde de la caja del campo mientras se escribe en él (contraste 3:1 con el fondo del campo)
  inputBorderFoco: string;
  // Mensajes de error bajo los campos
  error: string;
  cardSelectedBg: string;
  // Opción de una lista con el mouse encima: el fondo de la elegida, más tenue
  opcionHoverBg: string;
  inputBg: string;
  bottomBarBg: string;
  // Sección elegida del menú lateral: fondo y texto (el borde es COLORES.bordeDestacado)
  activoBg: string;
  activoTexto: string;
  // Zona para subir una foto: fondo, icono y texto (el borde es COLORES.bordeDestacado)
  zonaFotoBg: string;
  zonaFotoIcono: string;
  zonaFotoTexto: string;
};

// Colores fijos que no dependen del negocio ni del tema
export const COLORES = {
  primarioPorDefecto: "#EAB308",
  secundarioPorDefecto: "#0F172A",
  textoSobrePrimario: "#000",
  blanco: "#FFF",
  negro: "#111",
  // Colores de estado como relleno (etiquetas, botones, celdas). Los mismos en ambos temas:
  // el texto encima sale de textoSobre() y siempre cumple 4.5:1
  rojo: "#DC2626", // bloqueado, error, cancelado, vencido
  verde: "#15803D", // activo, completado, ok
  naranja: "#F97316", // advertencia
  azul: "#1D4ED8", // información, cita pendiente
  neutro: "#374151", // inactivo, cerrado, suspendido
  whatsapp: "#25D366",
  // Fondo atenuado detrás de toda ventana modal y sobre una foto que se está subiendo
  // (una sola opacidad en toda la app; sirve en ambos temas)
  velo: "rgba(0, 0, 0, 0.55)",
  // Sombra de los botones flotantes
  sombra: "#000",
  // Borde amarillo de lo destacado (sección elegida, zona para subir una foto)
  bordeDestacado: "#EAB308",
  // Botón de la cabecera sobre una franja siempre oscura
  botonSobreOscuroBg: "rgba(0, 0, 0, 0.35)",
  botonSobreOscuroBorde: "rgba(250, 204, 21, 0.45)",
  botonSobreOscuroIcono: "#FACC15",
  // Subtítulo sobre la franja oscura de la marca
  subtituloSobreOscuro: "#D1D5DB",
  // Bloque gris muy suave que se lee sobre cualquier fondo (resumen de la cita)
  bloqueSuave: "rgba(128, 128, 128, 0.08)",
  // Barras de las estadísticas: amarillo normal y amarillo oscuro para la destacada (se leen en ambos temas)
  barra: "#FACC15",
  barraDestacada: "#EAB308",
} as const;

// Celdas de la tabla de bloqueos (features/bloqueos), iguales en ambos temas salvo las libres
export const COLORES_BLOQUEOS = {
  soloEseDiaBorde: "#991B1B",
  cadaSemanaFondo: "#FFEDD5",
  cadaSemanaBorde: "#C2410C",
  conCitaBorde: "#14532D",
  libreOscuroFondo: "#1E293B",
  libreOscuroBorde: "#334155",
  libreClaroFondo: "#E5E7EB",
  libreClaroBorde: "#D1D5DB",
} as const;

// Animación de inicio (features/inicio): siempre oscura, sea cual sea el tema
export const COLORES_INICIO = {
  fondo: "#000000",
  oro: "#FFC107",
  oroClaro: "#FFE27A",
  oroOscuro: "#FF9800",
  brillo: "#FFFFFF",
  nubeClara: "#4A4D55",
  nubeOscura: "#1A1B1F",
} as const;

// Series de los gráficos del superadmin, una versión por tema. Tonos de fuerza parecida
// para que ninguno domine
export const COLORES_GRAFICOS = {
  claro: [
    "#2563EB",
    "#0D9488",
    "#D97706",
    "#7C3AED",
    "#DB2777",
    "#16A34A",
    "#0891B2",
    "#64748B",
  ],
  oscuro: [
    "#60A5FA",
    "#2DD4BF",
    "#FBBF24",
    "#A78BFA",
    "#F472B6",
    "#4ADE80",
    "#22D3EE",
    "#94A3B8",
  ],
} as const;

// Colores fijos de la página principal web (features/landing). Es un diseño claro propio,
// igual en ambos temas del sistema.
export const COLORES_LANDING = {
  amarillo: "#FACC15",
  amarilloOscuro: "#EAB308",
  amarilloClaro: "#FEF3C7",
  amarilloSuave: "#FFFBEB",
  oscuro: "#111827",
  oscuro2: "#1F2937",
  bordeOscuro: "#374151",
  bordeBoton: "#4B5563",
  texto: "#111827",
  textoSuave: "#374151",
  gris: "#6B7280",
  grisClaro: "#9CA3AF",
  grisMuyClaro: "#D1D5DB",
  fondoGris: "#F3F4F6",
  borde: "#E5E7EB",
  blanco: "#FFFFFF",
  etiqueta: "#A16207",
  verde: "#16A34A",
  verdeOscuro: "#15803D",
  verdeFondo: "#DCFCE7",
  azul: "#1D4ED8",
  azulFondo: "#DBEAFE",
  // Cabecera fija casi opaca, fondo al pasar el ratón por el botón de contorno
  // y etiqueta amarilla translúcida sobre la franja oscura
  cabeceraFondo: "rgba(255, 255, 255, 0.97)",
  contornoHover: "rgba(255, 255, 255, 0.08)",
  etiquetaAmarillaFondo: "rgba(250, 204, 21, 0.12)",
  etiquetaAmarillaBorde: "rgba(250, 204, 21, 0.35)",
} as const;

// Contraste WCAG entre dos colores "#RRGGBB" o "#RGB"
const aRgb = (hex: string): number[] | null => {
  const h = hex.replace("#", "");
  const completo = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  if (!/^[0-9a-f]{6}$/i.test(completo)) return null;
  return completo.match(/../g)!.map((x) => parseInt(x, 16));
};
const luminancia = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: number[], b: number[]) => {
  const [x, y] = [luminancia(a), luminancia(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const aHex = (rgb: number[]) =>
  `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

// Oscurece (fondo claro) o aclara (fondo oscuro) el color hasta leerse sobre el fondo
export const colorLegible = (color: string, fondo: string, minimo = 4.5) => {
  const c = aRgb(color);
  const f = aRgb(fondo);
  if (!c || !f) return color;
  const destino = luminancia(f) > 0.5 ? 0 : 255;
  for (let paso = 0; paso <= 20; paso++) {
    const mezcla = c.map((v) => v + (destino - v) * (paso / 20));
    if (contraste(mezcla, f) >= minimo) return aHex(mezcla);
  }
  return destino === 0 ? "#000000" : "#FFFFFF";
};

// Negro o blanco, el que más se lea sobre el color
export const textoSobre = (fondo: string) => {
  const f = aRgb(fondo);
  if (!f) return COLORES.textoSobrePrimario;
  return contraste([0, 0, 0], f) >= contraste([255, 255, 255], f)
    ? "#000000"
    : "#FFFFFF";
};

// Mezcla `color` con `fondo`: t = 0 deja el fondo, t = 1 deja el color
const mezclar = (color: string, fondo: string, t: number) => {
  const c = aRgb(color);
  const f = aRgb(fondo);
  if (!c || !f) return fondo;
  return aHex(f.map((v, i) => v + (c[i] - v) * t));
};

// Tema claro: fondo claro, tarjetas blancas, textos y enlaces en negro o gris oscuro;
// el color del negocio (amarillo) solo se usa como fondo de botones, pestañas y selección.
// Tema oscuro: el color del negocio también se usa como texto (ajustado a 4.5:1).
// Todos los colores del tema viven aquí: para cambiarlos, se edita solo esta función.
export const crearPaleta = (
  tema: Tema,
  empresa: Pick<Empresa, "colorPrimario" | "colorSecundario"> | null,
): Paleta => {
  const esOscuro = tema === "OSCURO";
  const primary = empresa?.colorPrimario ?? COLORES.primarioPorDefecto;
  const onPrimary = textoSobre(primary);
  const fondo = esOscuro ? COLORES.secundarioPorDefecto : "#F8FAFC";
  return {
    bg: fondo,
    headerBg: esOscuro ? "#0F172A" : "#FFFFFF",
    cardBg: esOscuro ? "#1E293B" : "#FFFFFF",
    cardBorder: esOscuro ? "#334155" : "#E2E8F0",
    textPrimary: esOscuro ? "#F8FAFC" : "#0F172A",
    textSecondary: esOscuro ? "#94A3B8" : "#475569",
    primary,
    primaryText: esOscuro ? colorLegible(primary, "#1E293B") : "#0F172A",
    onPrimary,
    peligroTexto: esOscuro ? "#F87171" : "#B91C1C",
    exitoTexto: esOscuro ? "#4ADE80" : "#15803D",
    avisoTexto: esOscuro ? "#FB923C" : "#B45309",
    infoTexto: esOscuro ? "#60A5FA" : "#1D4ED8",
    apagadoTexto: esOscuro ? "#94A3B8" : "#64748B",
    canceladoTexto: esOscuro ? "#A78BFA" : "#6D28D9",
    inputBorder: esOscuro ? "#94A3B8" : "#64748B",
    inputBorderFoco: esOscuro ? colorLegible(primary, "#1E293B") : "#0F172A",
    error: esOscuro ? "#F87171" : "#B91C1C",
    cardSelectedBg: esOscuro
      ? mezclar(primary, "#1E293B", 0.16)
      : mezclar(primary, "#FFFFFF", 0.25),
    opcionHoverBg: esOscuro
      ? mezclar(primary, "#1E293B", 0.07)
      : mezclar(primary, "#FFFFFF", 0.1),
    inicialesBg: esOscuro ? "#334155" : "#E2E8F0",
    inicialesTexto: esOscuro ? colorLegible(primary, "#334155") : "#0F172A",
    seleccionBg: esOscuro ? "rgba(234, 179, 8, 0.16)" : primary,
    seleccionTexto: esOscuro ? colorLegible(primary, "#111827") : onPrimary,
    secundarioBg: esOscuro ? "#1E293B" : "#FFFFFF",
    secundarioBorde: esOscuro ? "#475569" : "#CBD5E1",
    secundarioTexto: esOscuro ? "#F8FAFC" : "#0F172A",
    inputBg: esOscuro ? "#162033" : "#FFFFFF",
    bottomBarBg: esOscuro ? "#0F172A" : "#FFFFFF",
    activoBg: esOscuro ? "rgba(234, 179, 8, 0.16)" : "#FEF3C7",
    activoTexto: esOscuro ? "#F8FAFC" : "#0F172A",
    zonaFotoBg: esOscuro ? "rgba(234, 179, 8, 0.10)" : "#FFFBEB",
    zonaFotoIcono: esOscuro ? "#FACC15" : "#A16207",
    zonaFotoTexto: esOscuro ? "#F8FAFC" : "#713F12",
  };
};

// Colores de la página principal web (features/landing) que siguen al tema claro u oscuro.
// Se derivan de crearPaleta; solo el amarillo de la marca y las bandas oscuras (portada, pie,
// tarjetas de precio) son propios de la página. COLORES_LANDING queda para las pantallas de
// entrada de la app, que sí usan una franja siempre oscura.
export const crearColoresLanding = (tema: Tema) => {
  const p = crearPaleta(tema, null);
  const noche = crearPaleta("OSCURO", null);
  const dia = crearPaleta("CLARO", null);
  const claro = tema === "CLARO";
  return {
    // Superficies: página, secciones alternas y tarjetas
    fondo: claro ? p.cardBg : p.bg,
    fondoGris: claro ? p.bg : p.inputBg,
    tarjeta: p.cardBg,
    // Tarjetas dentro de un marco oscuro o de la maqueta de la portada
    panel: claro ? p.cardBg : noche.bg,
    borde: p.cardBorder,
    // Textos sobre esas superficies (4.5:1)
    texto: p.textPrimary,
    textoSuave: p.textSecondary,
    gris: p.apagadoTexto,
    etiqueta: p.zonaFotoIcono,
    // Amarillo de la marca: relleno de botones y detalles; `tinta` es el texto que va encima
    amarillo: COLORES.barra,
    amarilloOscuro: COLORES.barraDestacada,
    amarilloClaro: p.activoBg,
    amarilloSuave: p.zonaFotoBg,
    tinta: dia.textPrimary,
    // Bandas oscuras: fondo, fondo de lo que va dentro, borde y textos encima
    oscuro: claro ? noche.bg : noche.cardBg,
    oscuro2: claro ? noche.cardBg : noche.bg,
    bordeOscuro: noche.cardBorder,
    bordeBoton: noche.inputBorder,
    sobreOscuro: noche.textPrimary,
    grisClaro: noche.textSecondary,
    grisMuyClaro: dia.secundarioBorde,
    // Estados
    verde: p.exitoTexto,
    verdeFondo: claro ? "#DCFCE7" : "rgba(74, 222, 128, 0.16)",
    azul: p.infoTexto,
    azulFondo: claro ? "#DBEAFE" : "rgba(96, 165, 250, 0.16)",
    // Cabecera fija casi opaca y fondos translúcidos sobre la portada
    cabeceraFondo: claro ? "rgba(255, 255, 255, 0.97)" : "rgba(15, 23, 42, 0.97)",
    contornoHover: "rgba(255, 255, 255, 0.08)",
    etiquetaAmarillaFondo: "rgba(250, 204, 21, 0.12)",
    etiquetaAmarillaBorde: "rgba(250, 204, 21, 0.35)",
    // Anillo del foco con teclado: sobre la superficie y sobre una banda oscura
    foco: p.inputBorderFoco,
    focoSobreOscuro: COLORES.barra,
  } as const;
};

export type ColoresLanding = ReturnType<typeof crearColoresLanding>;

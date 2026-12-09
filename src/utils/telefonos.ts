import ejemplosMoviles from "libphonenumber-js/examples.mobile.json";
import {
  AsYouType,
  CountryCode,
  getCountryCallingCode,
  getExampleNumber,
  isSupportedCountry,
  parsePhoneNumberFromString,
} from "libphonenumber-js/max";

// Teléfonos con libphonenumber-js (metadatos completos), con las mismas reglas del
// backend (src/shared/telefonos.ts): se envían en E.164 ("+573001234567").

// Solo cuando no hay negocio de contexto (cuenta de cliente, plataforma): Colombia
export const PAIS_POR_DEFECTO: CountryCode = "CO";

// País del teléfono a partir del país del negocio ("VE"); uno desconocido o vacío: Colombia
export const paisTelefono = (pais?: string | null): CountryCode =>
  pais && isSupportedCountry(pais) ? pais : PAIS_POR_DEFECTO;

export const TELEFONO_INVALIDO =
  "El número no es válido para el país elegido. Revisa los dígitos o cambia la bandera.";

const MAXIMO_DIGITOS = 15;

export const soloDigitos = (texto: string) => texto.replace(/\D/g, "");

// Bandera como imagen pequeña (los emoji de bandera no se dibujan en Windows ni en la web:
// salen como letras, ej. "co"). Imágenes de flagcdn.com por código ISO, a doble tamaño
// para pantallas nítidas; el componente <Bandera> las muestra.
export const urlBandera = (pais: string) =>
  `https://flagcdn.com/w80/${pais.toLowerCase()}.png`;

export const indicativoDe = (pais: CountryCode) => getCountryCallingCode(pais);

// Igual que normalizarTelefono() del backend: con "+" se usa su propio código de país;
// sin "+", el indicativo recibido (Colombia por defecto), y también se acepta el
// número con el indicativo pegado ("573001234567"). null = inválido.
export const normalizarTelefono = (
  telefono: string,
  indicativo: string = indicativoDe(PAIS_POR_DEFECTO),
): { telefono: string; indicativo: string } | null => {
  const texto = telefono.trim();
  const digitos = soloDigitos(texto);
  if (!digitos || digitos.length > MAXIMO_DIGITOS) return null;

  const candidatos = texto.startsWith("+")
    ? [`+${digitos}`]
    : [`+${indicativo}${digitos}`, ...(digitos.startsWith(indicativo) ? [`+${digitos}`] : [])];

  for (const candidato of candidatos) {
    const numero = parsePhoneNumberFromString(candidato);
    if (numero?.isValid()) return { telefono: numero.number, indicativo: numero.countryCallingCode };
  }
  return null;
};

// Colombia y Venezuela se agrupan 3-3-4 ("300 123 4567"); libphonenumber deja "300 1234567"
const grupos334 = (digitos: string) =>
  [digitos.slice(0, 3), digitos.slice(3, 6), digitos.slice(6)].filter(Boolean).join(" ");

// Venezuela mientras se escribe: con el 0 inicial "0414 123 4567"; sin él "414 123 4567"
const mascaraVenezuela = (d: string) =>
  d.startsWith("0")
    ? [d.slice(0, 4), d.slice(4, 7), d.slice(7)].filter(Boolean).join(" ")
    : grupos334(d);

// Máscara de Colombia mientras se escribe: "3001234567" -> "(300) 123-4567".
// El paréntesis se cierra al escribir el cuarto dígito, para que borrar se sienta natural.
const mascaraColombia = (d: string) => {
  const area = d.slice(0, 3);
  if (d.length <= 3) return `(${area}`;
  const resto = d.slice(3);
  return `(${area}) ${resto.slice(0, 3)}${resto.length > 3 ? `-${resto.slice(3)}` : ""}`;
};

// Número nacional mientras se escribe: "3001234567" -> "(300) 123-4567" en Colombia;
// "04141234567" -> "0414 123 4567" en Venezuela; en los demás países, su formato nacional
export const formatearMientrasEscribe = (pais: CountryCode, digitos: string) => {
  const d = digitos.slice(0, MAXIMO_DIGITOS);
  if (!d) return "";
  if (pais === "CO" && d.length <= 10) return mascaraColombia(d);
  if (pais === "VE" && d.length <= (d.startsWith("0") ? 11 : 10)) return mascaraVenezuela(d);
  return new AsYouType(pais).input(d);
};

// Número inventado de ejemplo para el placeholder: los de Colombia y Venezuela fijos y, para
// los demás países, el ejemplo de móvil de libphonenumber en su formato nacional
export const ejemploTelefono = (pais: CountryCode) => {
  if (pais === "CO") return "ej: (300) 123-4567";
  if (pais === "VE") return "ej: 0414 123 4567";
  const ejemplo = getExampleNumber(pais, ejemplosMoviles)?.formatNational();
  return ejemplo ? `ej: ${ejemplo}` : "ej: número de celular";
};

// Si el texto trae el código del país ("+52 55 1234 5678" o "0052…"), devuelve el
// país y el número nacional. null si no empieza así o no se reconoce el país.
export const separarPais = (
  texto: string,
): { pais: CountryCode; digitos: string } | null => {
  const t = texto.trim();
  if (!t.startsWith("+") && !t.startsWith("00")) return null;
  const digitos = t.startsWith("+") ? soloDigitos(t) : soloDigitos(t).slice(2);
  const formateador = new AsYouType();
  formateador.input(`+${digitos}`);
  const pais = formateador.getCountry();
  if (!pais) return null;
  return { pais, digitos: digitos.slice(formateador.getCallingCode()?.length ?? 0) };
};

// Teléfono guardado para mostrar: "+573001234567" -> { pais: "CO", texto: "+57 300 123 4567" }.
// Los antiguos (solo dígitos) se arman con su indicativo; si no se entienden, tal cual (sin país).
export const telefonoMostrado = (
  telefono?: string | null,
  indicativo?: string | null,
): { pais: CountryCode | null; texto: string } => {
  const tel = (telefono ?? "").trim();
  if (!tel) return { pais: null, texto: "" };
  const digitos = soloDigitos(tel);
  const e164 = tel.startsWith("+") ? `+${digitos}` : indicativo ? `+${indicativo}${digitos}` : null;
  const numero = e164 ? parsePhoneNumberFromString(e164) : undefined;
  if (!numero?.isValid()) {
    return { pais: null, texto: indicativo && !tel.startsWith("+") ? `+${indicativo} ${tel}` : tel };
  }
  const nacional =
    numero.country === "CO" || numero.country === "VE"
      ? grupos334(numero.nationalNumber)
      : numero.formatNational();
  return { pais: numero.country ?? null, texto: `+${numero.countryCallingCode} ${nacional}` };
};

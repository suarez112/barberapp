// Número internacional para WhatsApp (sin imports de la app: se prueba con `npm test`).

// Arma el número internacional (solo dígitos). El backend guarda los teléfonos en
// E.164 ("+573001234567"), que ya traen el indicativo. Los antiguos sin "+" usan el
// indicativo guardado en la cita; sin él: 10 dígitos -> indicativo del negocio
// (indicativoNegocio, ej. "58"); 11 a 15 dígitos -> ya traen indicativo.
export const numeroParaWhatsApp = (
  telefono: string | null | undefined,
  indicativo: string | null | undefined,
  indicativoNegocio: string,
): string | null => {
  const digitos = (telefono ?? "").replace(/\D/g, "");
  if (!digitos) return null;
  const ind = (indicativo ?? "").replace(/\D/g, "");
  let numero: string;
  if ((telefono ?? "").trim().startsWith("+")) numero = digitos;
  else if (ind) numero = `${ind}${digitos}`;
  else if (digitos.length === 10) numero = `${indicativoNegocio.replace(/\D/g, "")}${digitos}`;
  else numero = digitos;
  return numero.length >= 8 && numero.length <= 15 ? numero : null;
};

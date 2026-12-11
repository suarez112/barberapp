import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";
import { useState } from "react";
import {
  PAIS_POR_DEFECTO,
  TELEFONO_INVALIDO,
  formatearMientrasEscribe,
  indicativoDe,
  normalizarTelefono,
  paisTelefono,
  separarPais,
  soloDigitos,
} from "@/utils/telefonos";

// Estado de un campo de teléfono: país y número formateado mientras se escribe. El país por
// defecto es el del negocio (paisNegocio, ej. "VE"); sin negocio, Colombia. Pegar o escribir
// "+52 …" o tocar la bandera elige otro; cargar() y limpiar() vuelven al del negocio.
export function useTelefono(paisNegocio: string = PAIS_POR_DEFECTO) {
  // null = el del negocio (si llega después, el campo lo toma)
  const [paisElegido, setPais] = useState<CountryCode | null>(null);
  const pais = paisElegido ?? paisTelefono(paisNegocio);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  // true once the user typed or picked a country since the last cargar/limpiar
  const [tocado, setTocado] = useState(false);

  const indicativo = indicativoDe(pais);

  const cambiarTexto = (valor: string) => {
    setError(null);
    setTocado(true);
    const separado = separarPais(valor);
    if (separado) {
      setPais(separado.pais);
      setTexto(formatearMientrasEscribe(separado.pais, separado.digitos));
      return;
    }
    let digitos = soloDigitos(valor);
    // Borró un espacio del formato: se borra el dígito anterior
    if (valor.length < texto.length && digitos === soloDigitos(texto)) {
      digitos = digitos.slice(0, -1);
    }
    setTexto(formatearMientrasEscribe(pais, digitos));
  };

  const elegirPais = (nuevo: CountryCode) => {
    setError(null);
    setTocado(true);
    setPais(nuevo);
    setTexto(formatearMientrasEscribe(nuevo, soloDigitos(texto)));
  };

  // Número en E.164 listo para enviar, o null (y deja el error bajo el campo)
  const validar = (): { telefono: string; indicativo: string } | null => {
    if (!soloDigitos(texto)) {
      setError("Escribe tu número de celular.");
      return null;
    }
    const normalizado = normalizarTelefono(texto, indicativo);
    if (!normalizado) setError(TELEFONO_INVALIDO);
    return normalizado;
  };

  // Igual que validar(), pero el campo puede quedar vacío: "vacio" = no se escribió nada
  const validarOpcional = (): { telefono: string; indicativo: string } | "vacio" | null => {
    if (!soloDigitos(texto)) {
      setError(null);
      return "vacio";
    }
    return validar();
  };

  // Pone un número guardado en E.164 ("+573001234567") con su país y su máscara; null lo vacía
  const cargar = (e164: string | null | undefined) => {
    setError(null);
    setTocado(false);
    const numero = e164 ? parsePhoneNumberFromString(e164) : undefined;
    if (!numero?.country) {
      setPais(null);
      setTexto("");
      return;
    }
    setPais(numero.country);
    setTexto(formatearMientrasEscribe(numero.country, numero.nationalNumber));
  };

  const limpiar = () => {
    setPais(null);
    setTexto("");
    setError(null);
    setTocado(false);
  };

  return { pais, texto, indicativo, error, tocado, setError, cambiarTexto, elegirPais, validar, validarOpcional, cargar, limpiar };
}

export type EstadoTelefono = ReturnType<typeof useTelefono>;

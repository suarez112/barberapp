import Boton from "@/components/ui/Boton";
import BotonIcono from "@/components/ui/BotonIcono";
import Selector from "@/components/ui/Selector";
import TextoInfo from "@/components/ui/TextoInfo";
import {
  colorIconoPagina,
  estiloBotonPagina,
} from "@/components/ui/estiloBotonPagina";
import { useNegocio } from "@/features/negocio/NegocioProvider";
import { describirError, registrarCausa } from "@/services/api/errores";
import { ApiError, esFuncionNoIncluida } from "@/services/api/http";
import { useAppTheme } from "@/theme/ThemeProvider";
import { COLORES, COLORES_BLOQUEOS } from "@/theme/paleta";
import { Barbero, DiaHorario } from "@/types";
import { avisar, confirmar } from "@/utils/dialogos";
import {
  diaSemanaDe,
  horario24AMinutos,
  minutosAHora,
} from "@/utils/disponibilidad";
import { fechaISO, MESES_CORTOS } from "@/utils/fechas";
import { filasDeBloqueos, tramoAlTocar } from "@/utils/horasReserva";
import { hoyEn } from "@/utils/zonaHoraria";
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAgenda } from "../agenda/AgendaProvider";
import { useRefrescoPanel } from "../panel/RefrescoPanel";
import { useAvisarError } from "../sesion/useAvisarError";
import FormularioHoras, { DiaHoras } from "./FormularioHoras";
import {
  Bloqueo,
  CitaCalendario,
  crearBloqueo,
  eliminarBloqueo,
  NuevoBloqueo,
  obtenerCalendarioBloqueos,
} from "./api";
import { lunesDeFecha } from "./semana";
import { decidirToqueCelda } from "./toqueCelda";
import {
  datosPorDia,
  marcaOpciones,
  OpcionesBloqueo,
  ResultadoDia,
} from "./variosDias";

// Casillas de al menos 44 x 44 px (mínimo táctil), separadas MARGEN_CASILLA por lado
const LADO_CASILLA = 44;
const MARGEN_CASILLA = 1.5;

const NOMBRES_DIA = ["DOM", "LUN", "MAR", "MIE", "JUE", "VIE", "SÁB"];
// Botones de días de "Bloquear horas"
const NOMBRE_CORTO = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const DIAS_LARGOS = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];
const PASO_POR_DEFECTO = 30; // hasta que llega el intervalo del negocio
const DIA_COMPLETO = { ini: 0, fin: 24 * 60 };

type Modo = "fecha" | "semanal";
const MODOS = [
  { id: "fecha", label: "Solo ese día" },
  { id: "semanal", label: "Cada semana" },
] as const;

// Colores de la tabla (iguales en tema claro y oscuro): los bloqueos de un día van en rojo intenso,
// sólido; el símbolo (X, ↻, ✓) los distingue entre sí. Íconos dibujados: los caracteres
// de texto se ven de tamaños distintos
type Icono = ComponentProps<typeof Ionicons>["name"];
type EstiloCelda = {
  fondo: string;
  borde: string;
  texto: string;
  simbolo: Icono;
};
type ParteCelda = { desde: number; hasta: number; estilo: EstiloCelda };

const SOLO_ESE_DIA: EstiloCelda = {
  fondo: COLORES.rojo,
  borde: COLORES_BLOQUEOS.soloEseDiaBorde,
  texto: COLORES.blanco,
  simbolo: "close",
};
// El bloqueo semanal va en naranja suave con borde y símbolo oscuros (se lee en ambos temas)
const CADA_SEMANA: EstiloCelda = {
  fondo: COLORES_BLOQUEOS.cadaSemanaFondo,
  borde: COLORES_BLOQUEOS.cadaSemanaBorde,
  texto: COLORES_BLOQUEOS.cadaSemanaBorde,
  simbolo: "refresh",
};
const CON_CITA: EstiloCelda = {
  fondo: COLORES.verde,
  borde: COLORES_BLOQUEOS.conCitaBorde,
  texto: COLORES.blanco,
  simbolo: "checkmark",
};
const LIBRE_OSCURO = {
  fondo: COLORES_BLOQUEOS.libreOscuroFondo,
  borde: COLORES_BLOQUEOS.libreOscuroBorde,
};
const LIBRE_CLARO = {
  fondo: COLORES_BLOQUEOS.libreClaroFondo,
  borde: COLORES_BLOQUEOS.libreClaroBorde,
};

// 750 -> "12:30" (formato 24 horas que pide el backend)
const minutosA24 = (total: number) =>
  `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

// Bloqueo provisional: ya se ve en la tabla, pero el servidor todavía no responde
const PREFIJO_TEMPORAL = "guardando-";
const esTemporal = (b: Bloqueo) => b.id.startsWith(PREFIJO_TEMPORAL);
let contadorTemporal = 0;

const bloqueoTemporal = (datos: NuevoBloqueo, nombre: string): Bloqueo => ({
  id: `${PREFIJO_TEMPORAL}${++contadorTemporal}`,
  barberoId: datos.barberoId,
  barberoNombre: nombre,
  tipo: datos.fecha ? "fecha" : "semanal",
  diaSemana: datos.diaSemana ?? null,
  fecha: datos.fecha ?? null,
  todoElDia: !!datos.todoElDia,
  horaInicio: datos.todoElDia ? "00:00" : datos.horaInicio,
  horaFin: datos.todoElDia ? "24:00" : datos.horaFin,
  motivo: datos.motivo ?? null,
  ofertaDesdeFin: !!datos.ofertaDesdeFin,
  permiteCruce: !!datos.permiteCruce,
});

const mesDe = (fecha: string) => MESES_CORTOS[Number(fecha.slice(5, 7)) - 1];

// "2026-10-21" -> "miércoles 21 oct"
const fechaCorta = (fecha: string) => {
  const [y, m, d] = fecha.split("-").map(Number);
  return `${DIAS_LARGOS[new Date(y, m - 1, d).getDay()]} ${d} ${mesDe(fecha).toLowerCase()}`;
};

const tramo = (b: Bloqueo) =>
  b.todoElDia
    ? DIA_COMPLETO
    : {
        ini: horario24AMinutos(b.horaInicio),
        fin: horario24AMinutos(b.horaFin),
      };

const textoHoras = (b: Bloqueo) =>
  b.todoElDia
    ? "todo el día"
    : `${minutosAHora(horario24AMinutos(b.horaInicio))} a ${minutosAHora(horario24AMinutos(b.horaFin))}`;

type Props = {
  token: string;
  esAdmin: boolean;
  profesional: Barbero;
  apertura: string; // "09:00", apertura más temprana de la semana
  cierre: string; // "20:00", cierre más tardío de la semana
  // Horario de cada día; los días cerrados se ven apagados
  horario?: DiaHorario[];
};

type DiaTabla = {
  diaSemana: number;
  diaNom: string;
  num: number;
  fecha: string;
};

// Horario de un profesional por semanas reales. Solo la administradora bloquea:
// "Solo ese día" bloquea esa fecha; "Cada semana" se repite ese día todas las semanas.
// Un integrante solo ve sus bloqueos y sus citas.
export default function BloqueoSemanal({
  token,
  esAdmin,
  profesional,
  apertura,
  cierre,
  horario,
}: Props) {
  const { colors, esOscuro } = useAppTheme();
  const LIBRE = esOscuro ? LIBRE_OSCURO : LIBRE_CLARO;
  const { citas: citasAgenda } = useAgenda();
  const avisarError = useAvisarError();
  const [modo, setModo] = useState<Modo>("fecha");
  const [semanas, setSemanas] = useState(0); // 0 = esta semana
  // Alto de la fila de días, para alinear la columna de horas con las filas de casillas
  const [altoCabecera, setAltoCabecera] = useState(0);
  const [bloqueos, setBloqueos] = useState<Bloqueo[] | null>(null);
  // Citas de la semana mostrada, con su inicio y fin reales, y el intervalo del negocio
  const [citasSemana, setCitasSemana] = useState<CitaCalendario[]>([]);
  const [paso, setPaso] = useState(PASO_POR_DEFECTO);
  // Bloqueos que se están liberando: se muestran libres mientras responde el servidor
  const [liberando, setLiberando] = useState<Set<string>>(new Set());
  const [horasAbierto, setHorasAbierto] = useState(false);
  const versionBloqueos = useRef(0);

  const zonaNegocio = useNegocio().empresa?.zonaHoraria;
  // La semana se ancla a la fecha del negocio, no a la del dispositivo
  const hoy = hoyEn(zonaNegocio);
  const lunes = lunesDeFecha(hoy);
  const dias: DiaTabla[] = Array.from({ length: 7 }, (_, i) => {
    const f = new Date(
      lunes.getFullYear(),
      lunes.getMonth(),
      lunes.getDate() + semanas * 7 + i,
    );
    return {
      diaSemana: f.getDay(),
      diaNom: NOMBRES_DIA[f.getDay()],
      num: f.getDate(),
      fecha: fechaISO(f),
    };
  });
  const primero = dias[0];
  const ultimo = dias[6];
  const desdeSemana = primero.fecha;
  const hastaSemana = ultimo.fecha;

  const reemplazarProvisional = (id: string, real: Bloqueo) => {
    versionBloqueos.current += 1;
    setBloqueos((prev) => {
      const lista = prev ?? [];
      const sinDuplicado = lista.filter((b) => b.id !== real.id);
      return sinDuplicado.some((b) => b.id === id)
        ? sinDuplicado.map((b) => (b.id === id ? real : b))
        : [...sinDuplicado, real];
    });
  };

  // Bloqueos y citas de la semana mostrada. quitarTemporal: los bloqueos provisionales que ya
  // respondió el servidor. Los demás provisionales (aún guardándose) se conservan para que
  // no parpadeen. Las respuestas anteriores a un cambio o lectura más reciente se ignoran.
  const traer = (quitarTemporal?: string | string[]) => {
    const version = ++versionBloqueos.current;
    return obtenerCalendarioBloqueos(
      token,
      desdeSemana,
      hastaSemana,
      profesional.id,
    ).then((r) => {
      if (version !== versionBloqueos.current) return;
      setPaso(r.intervaloMinutos || PASO_POR_DEFECTO);
      setCitasSemana(r.citas.filter((c) => c.barberoId === profesional.id));
      setBloqueos((prev) => [
        ...r.bloqueos.filter((b) => b.barberoId === profesional.id),
        ...(prev ?? []).filter(
          (b) => esTemporal(b) && ![quitarTemporal ?? []].flat().includes(b.id),
        ),
      ]);
    });
  };

  // Con aviso si falla; lo que ya se veía se queda
  const cargar = (quitarTemporal?: string | string[]) =>
    traer(quitarTemporal).catch((e) => {
      setBloqueos((prev) => prev ?? []);
      avisarError(e, { titulo: "No se pudieron cargar los bloqueos" });
    });

  useEffect(() => {
    // avisarError cambia en cada render
    cargar();
    // Solo cambia la semana, el profesional o la sesión
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, desdeSemana, hastaSemana, profesional.id]);

  // Se actualiza al deslizar, al volver a la app, cada 30 s y al llegar una notificación
  useRefrescoPanel(() => traer());

  const inicioNegocio = horario24AMinutos(apertura);
  const finNegocio = horario24AMinutos(cierre);

  const etiquetaSemana =
    mesDe(primero.fecha) === mesDe(ultimo.fecha)
      ? `${primero.num} – ${ultimo.num} ${mesDe(ultimo.fecha)}`
      : `${primero.num} ${mesDe(primero.fecha)} – ${ultimo.num} ${mesDe(ultimo.fecha)}`;

  // Horario de ese día de la semana (sin horario guardado: el general de la semana).
  // El backend rechaza bloqueos en días cerrados o fuera de la apertura y el cierre.
  const horarioDe = (diaSemana: number) => {
    if (!horario?.length) return { ini: inicioNegocio, fin: finNegocio };
    const h = horario.find((x) => x.dia === diaSemana);
    return h?.abierto && h.apertura && h.cierre
      ? { ini: horario24AMinutos(h.apertura), fin: horario24AMinutos(h.cierre) }
      : null;
  };
  const abreEseDia = (diaSemana: number) => horarioDe(diaSemana) !== null;

  // Las filas siguen las horas de reserva: el intervalo del negocio contado desde la apertura de cada
  // día (apertura 9:00 y 40 min: 9:00, 9:40, 10:20…), como lo calcula el backend (utils/horasReserva)
  const horariosAbiertos = [0, 1, 2, 3, 4, 5, 6].flatMap((d) => {
    const h = horarioDe(d);
    return h ? [{ inicio: h.ini, fin: h.fin }] : [];
  });
  const filas = filasDeBloqueos(horariosAbiertos, paso).map((f) => ({
    ini: f.inicio,
    fin: f.fin,
  }));
  // La casilla debe empezar dentro del horario de ese día (si el cierre cae a mitad de
  // una casilla, el bloqueo llega hasta el cierre: ver finDe)
  const abiertoEn = (diaSemana: number, ini: number) => {
    const h = horarioDe(diaSemana);
    return !!h && ini >= h.ini && ini < h.fin;
  };
  const finDe = (diaSemana: number, fila: { ini: number; fin: number }) =>
    Math.min(fila.fin, horarioDe(diaSemana)?.fin ?? fila.fin);

  // Lo que se está liberando ya se ve libre
  const visibles = (bloqueos ?? []).filter((b) => !liberando.has(b.id));
  const guardandoBloqueos = (bloqueos ?? []).filter(
    (b) => esTemporal(b) || liberando.has(b.id),
  );

  const delDia = (dia: DiaTabla, tipo: Modo) =>
    visibles.filter((b) =>
      b.tipo === "fecha"
        ? tipo === "fecha" && b.fecha === dia.fecha
        : tipo === "semanal" && b.diaSemana === dia.diaSemana,
    );

  // Bloqueo de ese tipo que toca este rango de tiempo ese día
  const buscarBloqueo = (dia: DiaTabla, tipo: Modo, ini: number, fin: number) =>
    delDia(dia, tipo).find((b) => {
      const t = tramo(b);
      return ini < t.fin && t.ini < fin;
    });

  const buscarDiaCompleto = (dia: DiaTabla, tipo: Modo) =>
    delDia(dia, tipo).find((b) => {
      const t = tramo(b);
      return b.todoElDia || (t.ini <= inicioNegocio && t.fin >= finNegocio);
    });

  // Parte de la casilla [ini, fin) que ocupan unos tramos (citas o bloqueos): de 0 a 1, con dónde
  // empieza y dónde termina. null si ninguno la toca.
  const cobertura = (
    tramos: { ini: number; fin: number }[],
    ini: number,
    fin: number,
  ) => {
    let desde = fin;
    let hasta = ini;
    for (const { ini: ci, fin: cf } of tramos) {
      if (ini >= cf || ci >= fin) continue;
      desde = Math.min(desde, Math.max(ci, ini));
      hasta = Math.max(hasta, Math.min(cf, fin));
    }
    if (hasta <= desde) return null;
    return {
      desde: (desde - ini) / (fin - ini),
      hasta: (hasta - ini) / (fin - ini),
    };
  };
  // Parte de la casilla que ocupa una cita, según su duración real
  const coberturaCita = (fecha: string, ini: number, fin: number) =>
    cobertura(
      citasSemana
        .filter((c) => c.fecha === fecha)
        .map((c) => ({
          ini: horario24AMinutos(c.horaInicio),
          fin: horario24AMinutos(c.horaFin),
        })),
      ini,
      fin,
    );
  const llena = (c: { desde: number; hasta: number }) =>
    c.desde <= 0.01 && c.hasta >= 0.99;
  const hayCita = (fecha: string, ini: number, fin: number) =>
    coberturaCita(fecha, ini, fin) !== null;

  // ¿Algún bloqueo de ese día espera la respuesta del servidor? (en el rango, si se da; o solo los de día completo)
  const guardandoEn = (
    dia: DiaTabla,
    ini = 0,
    fin = 24 * 60,
    soloDiaCompleto = false,
  ) =>
    guardandoBloqueos.some((b) => {
      if (soloDiaCompleto && !b.todoElDia) return false;
      if (
        b.tipo === "fecha"
          ? b.fecha !== dia.fecha
          : b.diaSemana !== dia.diaSemana
      )
        return false;
      const t = tramo(b);
      return ini < t.fin && t.ini < fin;
    });

  // Se marca al instante y se confirma con el servidor; si falla, se revierte y se muestra el
  // mensaje del servidor. true si se guardó.
  const crear = async (datos: NuevoBloqueo) => {
    const provisional = bloqueoTemporal(datos, profesional.nombre);
    setBloqueos((prev) => [...(prev ?? []), provisional]);
    try {
      const creado = await crearBloqueo(token, datos);
      reemplazarProvisional(provisional.id, creado);
    } catch (e) {
      setBloqueos((prev) =>
        (prev ?? []).filter((b) => b.id !== provisional.id),
      );
      avisarError(e, { titulo: "No se pudo bloquear" });
      return false;
    }
    await cargar();
    return true;
  };

  const quitar = async (b: Bloqueo) => {
    setLiberando((prev) => new Set(prev).add(b.id));
    try {
      await eliminarBloqueo(token, b.id);
      await cargar();
    } catch (e) {
      avisarError(e, { titulo: "No se pudo liberar" });
    } finally {
      // Si falló, el bloqueo vuelve a verse como estaba
      setLiberando((prev) => {
        const siguiente = new Set(prev);
        siguiente.delete(b.id);
        return siguiente;
      });
    }
  };

  const describir = (b: Bloqueo) =>
    b.tipo === "fecha"
      ? `el ${fechaCorta(b.fecha ?? "")}, ${textoHoras(b)}`
      : `todos los ${DIAS_LARGOS[b.diaSemana ?? 0]}, ${textoHoras(b)}`;

  // Un bloqueo de una sola casilla se libera directo; uno más grande pide confirmación
  const liberar = async (b: Bloqueo, soloEstaCasilla: boolean) => {
    if (!soloEstaCasilla) {
      const ok = await confirmar({
        titulo: "Liberar horario",
        mensaje: `¿Liberar el bloqueo de ${describir(b)}?`,
        textoAceptar: "LIBERAR HORARIO",
      });
      if (!ok) return;
    }
    quitar(b);
  };

  const avisarOtroModo = (tipo: Modo) =>
    avisar(
      tipo === "semanal" ? "Bloqueado cada semana" : "Bloqueado solo ese día",
      `Este horario tiene un bloqueo "${tipo === "semanal" ? "Cada semana" : "Solo ese día"}". Cambia a ese modo arriba para liberarlo.`,
    );

  const tocarCelda = (dia: DiaTabla, fila: { ini: number; fin: number }) => {
    const ini = fila.ini;
    const fin = finDe(dia.diaSemana, fila);
    const horarioDia = horarioDe(dia.diaSemana);
    const diaTramo = horarioDia && {
      inicio: horarioDia.ini,
      fin: horarioDia.fin,
    };
    // "Solo ese día" puede quedar pegado a una cita (empieza cuando termina o termina cuando empieza);
    // "Cada semana" no, porque las citas cambian de una semana a otra
    const citasDia =
      modo === "fecha"
        ? citasSemana
            .filter((c) => c.fecha === dia.fecha)
            .map((c) => ({
              inicio: horario24AMinutos(c.horaInicio),
              fin: horario24AMinutos(c.horaFin),
            }))
        : [];
    const toque = decidirToqueCelda<Bloqueo>({
      fila: { ini, fin },
      modo,
      abierto: !!diaTramo,
      // La casilla de las horas de reserva de ese día que contiene la fila, y lo libre de ella
      casilla: diaTramo ? tramoAlTocar(diaTramo, paso, ini, []) : null,
      libre: diaTramo ? tramoAlTocar(diaTramo, paso, ini, citasDia) : null,
      pasado: modo === "fecha" && dia.fecha < hoy,
      guardandoEn: (a, b) => guardandoEn(dia, a, b),
      buscarBloqueo: (tipo, a, b) => buscarBloqueo(dia, tipo, a, b),
      tramoDe: tramo,
      hayCita: (a, b) => hayCita(dia.fecha, a, b),
    });
    switch (toque.accion) {
      case "liberar":
        liberar(toque.bloqueo, toque.soloEstaCasilla);
        return;
      case "otroModo":
        avisarOtroModo(toque.modo);
        return;
      case "cita":
        avisar(
          "Hay una cita en ese horario",
          "Elige un horario libre para bloquear.",
          "aviso",
        );
        return;
      case "pasado":
        avisar("Ese día ya pasó", "Solo puedes bloquear desde hoy en adelante.");
        return;
      case "crear": {
        const horas = {
          horaInicio: minutosA24(toque.inicio),
          horaFin: minutosA24(toque.fin),
        };
        crear(
          modo === "fecha"
            ? { barberoId: profesional.id, fecha: dia.fecha, ...horas }
            : { barberoId: profesional.id, diaSemana: dia.diaSemana, ...horas },
        );
        return;
      }
    }
  };

  const tocarDia = async (dia: DiaTabla) => {
    if (guardandoEn(dia)) return;
    const existente = buscarDiaCompleto(dia, modo);
    if (existente) {
      liberar(existente, false);
      return;
    }
    if (modo === "fecha" && dia.fecha < hoy) {
      avisar("Ese día ya pasó", "Solo puedes bloquear desde hoy en adelante.");
      return;
    }
    const conCitas =
      modo === "fecha"
        ? citasSemana.some((c) => c.fecha === dia.fecha)
        : citasAgenda.some(
            (c) =>
              c.barberoId === profesional.id &&
              c.estado === "CONFIRMADA" &&
              c.fecha >= hoy &&
              diaSemanaDe(c.fecha) === dia.diaSemana,
          );
    if (conCitas) {
      avisar(
        "Ese día tiene citas",
        "Hay citas agendadas ese día. Bloquea solo los espacios libres.",
      );
      return;
    }
    const ok = await confirmar({
      titulo: "Bloquear día completo",
      mensaje:
        modo === "fecha"
          ? `¿Bloquear el ${fechaCorta(dia.fecha)} completo? Los clientes no podrán reservar ese día con ${profesional.nombre}.`
          : `¿Bloquear todos los ${DIAS_LARGOS[dia.diaSemana]}? Los clientes no podrán reservar ningún ${DIAS_LARGOS[dia.diaSemana]} con ${profesional.nombre}.`,
      textoAceptar: "BLOQUEAR DÍA",
    });
    if (!ok) return;
    crear(
      modo === "fecha"
        ? { barberoId: profesional.id, fecha: dia.fecha, todoElDia: true }
        : {
            barberoId: profesional.id,
            diaSemana: dia.diaSemana,
            todoElDia: true,
          },
    );
  };

  // Días del formulario "Bloquear horas", según el modo elegido arriba: en "Solo ese día", las
  // fechas abiertas de la semana mostrada desde hoy; en "Cada semana", los días de la semana que abren
  const diasHoras: DiaHoras[] = dias.flatMap((d) => {
    const h = horarioDe(d.diaSemana);
    if (!h || (modo === "fecha" && d.fecha < hoy)) return [];
    return [
      modo === "fecha"
        ? {
            clave: d.fecha,
            diaSemana: d.diaSemana,
            etiqueta: fechaCorta(d.fecha),
            corta: `${NOMBRE_CORTO[d.diaSemana]} ${d.num}`,
            horario: h,
          }
        : {
            clave: String(d.diaSemana),
            diaSemana: d.diaSemana,
            etiqueta: `Todos los ${DIAS_LARGOS[d.diaSemana]}`,
            corta: NOMBRE_CORTO[d.diaSemana],
            horario: h,
          },
    ];
  });

  // Bloquea las mismas horas en varios días, uno tras otro (el backend recibe un día por llamada).
  // Cada día se ve al instante; el que falla se quita y su mensaje del servidor va en el resultado.
  // Los que se bloquearon no se deshacen. Con la sesión vencida o el plan sin la función se avisa
  // como siempre y no se intentan los demás.
  const guardarHoras = async (
    claves: string[],
    desde: number,
    hasta: number,
    opciones: OpcionesBloqueo,
  ) => {
    const lista = datosPorDia(
      {
        barberoId: profesional.id,
        modo,
        dias: diasHoras,
        claves,
        horaInicio: minutosA24(desde),
        horaFin: minutosA24(hasta),
      },
      opciones,
    ).map((l) => ({ dia: l.dia, datos: l.datos as NuevoBloqueo }));
    const provisionales = lista.map((l) =>
      bloqueoTemporal(l.datos, profesional.nombre),
    );
    setBloqueos((prev) => [...(prev ?? []), ...provisionales]);
    const quitarProvisional = (id: string) =>
      setBloqueos((prev) => (prev ?? []).filter((b) => b.id !== id));
    const resultados: ResultadoDia[] = [];
    for (let i = 0; i < lista.length; i++) {
      const { dia, datos } = lista[i];
      try {
        const creado = await crearBloqueo(token, datos);
        reemplazarProvisional(provisionales[i].id, creado);
        resultados.push({ clave: dia.clave, etiqueta: dia.etiqueta, ok: true });
      } catch (e) {
        quitarProvisional(provisionales[i].id);
        registrarCausa("No se pudo bloquear", e);
        const { mensaje } = describirError(e, {
          titulo: "No se pudo bloquear",
          porDefecto: "Intenta de nuevo.",
        });
        resultados.push({
          clave: dia.clave,
          etiqueta: dia.etiqueta,
          ok: false,
          mensaje,
        });
        if (
          e instanceof ApiError &&
          (e.status === 401 || esFuncionNoIncluida(e))
        ) {
          avisarError(e, { titulo: "No se pudo bloquear" });
          for (let j = i + 1; j < lista.length; j++) {
            quitarProvisional(provisionales[j].id);
            const resto = lista[j].dia;
            resultados.push({
              clave: resto.clave,
              etiqueta: resto.etiqueta,
              ok: false,
              mensaje: "No se intentó.",
            });
          }
          break;
        }
      }
    }
    await cargar();
    return resultados;
  };

  // Primero los de una fecha (por fecha), luego los semanales de lunes a domingo
  const ordenados = visibles
    .filter((b) => !esTemporal(b))
    .sort((a, b) => {
      if (a.tipo !== b.tipo) return a.tipo === "fecha" ? -1 : 1;
      const orden =
        a.tipo === "fecha"
          ? (a.fecha ?? "").localeCompare(b.fecha ?? "")
          : (((a.diaSemana ?? 0) + 6) % 7) - (((b.diaSemana ?? 0) + 6) % 7);
      return orden || a.horaInicio.localeCompare(b.horaInicio);
    });

  // Recorta tramos a [ini, fin) y fusiona solo los que se solapan o se tocan
  const intervalosEn = (
    tramos: { ini: number; fin: number }[],
    ini: number,
    fin: number,
  ) => {
    const recortados = tramos
      .map((t) => ({ ini: Math.max(t.ini, ini), fin: Math.min(t.fin, fin) }))
      .filter((t) => t.fin > t.ini)
      .sort((a, b) => a.ini - b.ini || a.fin - b.fin);
    const unidos: { ini: number; fin: number }[] = [];
    for (const t of recortados) {
      const ult = unidos[unidos.length - 1];
      if (ult && t.ini <= ult.fin) ult.fin = Math.max(ult.fin, t.fin);
      else unidos.push({ ...t });
    }
    return unidos;
  };

  const restarIntervalos = (
    base: { ini: number; fin: number }[],
    encima: { ini: number; fin: number }[],
  ) => {
    let resto = base;
    for (const e of encima) {
      resto = resto.flatMap((b) => {
        if (e.fin <= b.ini || e.ini >= b.fin) return [b];
        const partes: { ini: number; fin: number }[] = [];
        if (e.ini > b.ini) partes.push({ ini: b.ini, fin: e.ini });
        if (e.fin < b.fin) partes.push({ ini: e.fin, fin: b.fin });
        return partes;
      });
    }
    return resto;
  };

  // Estado de una casilla: cada tramo se pinta por separado; el de fecha solo reemplaza al
  // semanal donde se solapan. La cita se dibuja encima, solo en la parte que ocupa.
  const partesCelda = (
    dia: DiaTabla,
    ini: number,
    fin: number,
  ): ParteCelda[] => {
    const fecha = intervalosEn(delDia(dia, "fecha").map(tramo), ini, fin);
    const semanal = restarIntervalos(
      intervalosEn(delDia(dia, "semanal").map(tramo), ini, fin),
      fecha,
    );
    const largo = fin - ini;
    return [
      ...semanal.map((t) => ({
        desde: (t.ini - ini) / largo,
        hasta: (t.fin - ini) / largo,
        estilo: CADA_SEMANA,
      })),
      ...fecha.map((t) => ({
        desde: (t.ini - ini) / largo,
        hasta: (t.fin - ini) / largo,
        estilo: SOLO_ESE_DIA,
      })),
    ].sort((a, b) => a.desde - b.desde);
  };

  const estadoDia = (dia: DiaTabla) =>
    buscarDiaCompleto(dia, "fecha")
      ? SOLO_ESE_DIA
      : buscarDiaCompleto(dia, "semanal")
        ? CADA_SEMANA
        : null;

  return (
    <View style={s.contenedor}>
      <Text style={[s.titulo, { color: colors.primaryText }]}>
        HORARIO DE {profesional.nombre.toUpperCase()}
      </Text>

      {esAdmin ? (
        <>
          <Selector opciones={MODOS} valor={modo} onCambiar={setModo} />
          <Text style={[s.ayuda, { color: colors.textSecondary }]}>
            {modo === "fecha"
              ? "Solo ese día: aplica únicamente a esa fecha."
              : "Cada semana: se repite todas las semanas ese día."}{" "}
            Toca una casilla (o un día) para bloquearla o liberarla. Para horas
            exactas, usa &quot;Bloquear horas&quot;. Pintada a medias: bloqueo
            parcial. &quot;—&quot; y &quot;Cerrado&quot;: fuera del horario.
          </Text>
          <Boton
            titulo="BLOQUEAR HORAS"
            ayuda={
              modo === "fecha"
                ? "Abre un formulario para bloquear unas horas exactas de un día"
                : "Abre un formulario para bloquear unas horas exactas cada semana"
            }
            variante="secundario"
            onPress={() => setHorasAbierto(true)}
            style={s.botonHoras}
          />
          <FormularioHoras
            visible={horasAbierto}
            descripcion={
              modo === "fecha"
                ? "Solo ese día: el bloqueo aplica únicamente a esa fecha."
                : "Cada semana: el bloqueo se repite todas las semanas ese mismo día."
            }
            dias={diasHoras}
            onCerrar={() => setHorasAbierto(false)}
            onGuardar={guardarHoras}
          />
        </>
      ) : (
        <Text style={[s.ayuda, { color: colors.textSecondary }]}>
          Estos son tus horarios bloqueados y tus citas. Solo la administradora
          del negocio puede bloquear o liberar horarios.
        </Text>
      )}

      {!bloqueos ? (
        <ActivityIndicator color={colors.primaryText} style={s.cargando} />
      ) : (
        <View
          style={[
            s.tarjeta,
            { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
          ]}
        >
          <View style={s.navSemana}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Semana anterior"
              accessibilityHint="Muestra la semana anterior"
              accessibilityState={{ disabled: semanas <= 0 }}
              disabled={semanas <= 0}
              onPress={() => setSemanas(semanas - 1)}
              style={[s.flecha, estiloBotonPagina(colors, semanas > 0)]}
            >
              <Ionicons
                name="chevron-back"
                size={22}
                color={colorIconoPagina(colors, semanas > 0)}
              />
            </TouchableOpacity>
            <View style={s.centro}>
              <Text style={[s.textoSemana, { color: colors.textPrimary }]}>
                {etiquetaSemana}
              </Text>
              {guardandoBloqueos.length > 0 ? (
                <ActivityIndicator size="small" color={colors.primaryText} />
              ) : null}
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Semana siguiente"
              accessibilityHint="Muestra la semana siguiente"
              onPress={() => setSemanas(semanas + 1)}
              style={[s.flecha, estiloBotonPagina(colors, true)]}
            >
              <Ionicons
                name="chevron-forward"
                size={22}
                color={colorIconoPagina(colors, true)}
              />
            </TouchableOpacity>
          </View>

          {/* Horas fijas a la izquierda; los días se desplazan en horizontal si no caben con
              casillas de LADO_CASILLA (celular angosto). En pantallas anchas no hay desplazamiento. */}
          <View style={s.rejilla}>
            <View style={s.colHora}>
              <View style={{ height: altoCabecera }} />
              {filas.map((fila) => (
                <View key={fila.ini} style={s.horaFila}>
                  <Text style={[s.hora, { color: colors.textSecondary }]}>
                    {minutosAHora(fila.ini)}
                  </Text>
                </View>
              ))}
            </View>
            <ScrollView
              horizontal
              style={s.desplazable}
              contentContainerStyle={s.contenidoDias}
            >
              <View style={s.dias}>
                <View
                  style={s.fila}
                  onLayout={(e) => setAltoCabecera(e.nativeEvent.layout.height)}
                >
                  {dias.map((d) => {
                    const estilo = estadoDia(d);
                    const cerrado = !abreEseDia(d.diaSemana);
                    // En "Solo ese día" un día pasado no se puede tocar (en "Cada semana" vale el día de la semana)
                    const pasado = modo === "fecha" && d.fecha < hoy;
                    const deshabilitado =
                      !esAdmin || pasado || (cerrado && !estilo);
                    return (
                      <TouchableOpacity
                        key={d.fecha}
                        // Un bloqueo que ya existía en un día cerrado se puede liberar
                        disabled={deshabilitado}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: deshabilitado }}
                        accessibilityLabel={`${DIAS_LARGOS[d.diaSemana]} ${d.num}${cerrado ? ", cerrado" : estilo ? ", bloqueado" : ""}${pasado ? ", ya pasó" : ""}`}
                        accessibilityHint="Bloquea o libera el día completo"
                        onPress={() => tocarDia(d)}
                        style={[
                          s.cabDia,
                          {
                            backgroundColor: estilo?.fondo ?? LIBRE.fondo,
                            borderColor: estilo?.borde ?? LIBRE.borde,
                          },
                          (cerrado || d.fecha < hoy) && s.apagado,
                        ]}
                      >
                        <Text
                          style={[
                            s.diaNom,
                            { color: estilo?.texto ?? colors.textSecondary },
                          ]}
                        >
                          {d.diaNom}
                        </Text>
                        {guardandoEn(d, 0, 24 * 60, true) ? (
                          <ActivityIndicator
                            size="small"
                            color={estilo?.texto ?? colors.primaryText}
                            style={s.iconoDia}
                          />
                        ) : estilo ? (
                          <Ionicons
                            name={estilo.simbolo}
                            size={20}
                            color={estilo.texto}
                            style={s.iconoDia}
                          />
                        ) : (
                          <Text
                            style={[s.diaNum, { color: colors.textPrimary }]}
                          >
                            {d.num}
                          </Text>
                        )}
                        {cerrado ? (
                          // "—" como en las casillas y la leyenda: "Cerrado" a 12 px no cabe en la columna
                          <Text
                            style={[s.cerrado, { color: colors.textSecondary }]}
                          >
                            —
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {filas.map((fila) => {
                  const ini = fila.ini;
                  return (
                    <View key={ini} style={s.fila}>
                      {dias.map((d) => {
                        const fin = finDe(d.diaSemana, fila);
                        const partes = partesCelda(d, ini, fin);
                        const primeraParte =
                          partes.find((p) => p.estilo === SOLO_ESE_DIA) ??
                          partes[0] ??
                          null;
                        const bloqueo = primeraParte?.estilo ?? null;
                        const bloqueoEnParte =
                          partes.length > 0 &&
                          !(partes.length === 1 && llena(partes[0]));
                        const cita = coberturaCita(d.fecha, ini, fin);
                        const completa = !!cita && llena(cita);
                        // Una cita o un bloqueo que llena la casilla la pinta toda; si no, solo su parte
                        const estilo = completa
                          ? CON_CITA
                          : bloqueoEnParte
                            ? null
                            : bloqueo;
                        const abierto = abiertoEn(d.diaSemana, ini);
                        const guardando = guardandoEn(d, ini, fin);
                        const pasado = modo === "fecha" && d.fecha < hoy;
                        const deshabilitado =
                          !esAdmin || pasado || (!abierto && !bloqueo && !cita);
                        return (
                          <TouchableOpacity
                            key={d.fecha + ini}
                            disabled={deshabilitado}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: deshabilitado }}
                            accessibilityLabel={`${DIAS_LARGOS[d.diaSemana]} ${d.num}, ${minutosAHora(ini)}${guardando ? ", guardando" : cita ? ", con cita" : bloqueoEnParte ? ", bloqueado en parte" : bloqueo ? ", bloqueado" : abierto ? ", libre" : ", cerrado"}${pasado ? ", ya pasó" : ""}`}
                            accessibilityHint="Bloquea o libera esta hora"
                            onPress={() => tocarCelda(d, fila)}
                            style={[
                              s.celda,
                              {
                                backgroundColor: estilo?.fondo ?? LIBRE.fondo,
                                // Bloqueada a medias: el borde del bloqueo avisa que tiene uno
                                borderColor:
                                  estilo?.borde ??
                                  bloqueo?.borde ??
                                  LIBRE.borde,
                              },
                              (!abierto || d.fecha < hoy) && s.apagado,
                              !abierto &&
                                !estilo &&
                                !bloqueo &&
                                !cita && { backgroundColor: "transparent" },
                            ]}
                          >
                            {bloqueoEnParte && !completa
                              ? partes.map((p, idx) => (
                                  <View
                                    key={`${p.estilo.simbolo}-${idx}`}
                                    pointerEvents="none"
                                    style={[
                                      s.parteCita,
                                      {
                                        top: `${p.desde * 100}%`,
                                        height: `${(p.hasta - p.desde) * 100}%`,
                                        backgroundColor: p.estilo.fondo,
                                      },
                                    ]}
                                  />
                                ))
                              : null}
                            {cita && !completa ? (
                              <View
                                pointerEvents="none"
                                style={[
                                  s.parteCita,
                                  {
                                    top: `${cita.desde * 100}%`,
                                    height: `${(cita.hasta - cita.desde) * 100}%`,
                                    backgroundColor: CON_CITA.fondo,
                                  },
                                ]}
                              />
                            ) : null}
                            {guardando ? (
                              <ActivityIndicator
                                size="small"
                                color={estilo?.texto ?? colors.primaryText}
                              />
                            ) : cita ? (
                              <Ionicons
                                name={CON_CITA.simbolo}
                                size={16}
                                color={CON_CITA.texto}
                              />
                            ) : estilo ? (
                              <Ionicons
                                name={estilo.simbolo}
                                size={16}
                                color={estilo.texto}
                              />
                            ) : bloqueo ? (
                              // A medias: el símbolo va con el color del borde, que se lee sobre lo libre
                              <Ionicons
                                name={bloqueo.simbolo}
                                size={16}
                                color={bloqueo.borde}
                              />
                            ) : !abierto ? (
                              <Text
                                style={[
                                  s.cerradoCelda,
                                  { color: colors.textSecondary },
                                ]}
                              >
                                —
                              </Text>
                            ) : null}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      )}

      <View style={s.leyenda}>
        <ItemLeyenda color={LIBRE.fondo} borde={LIBRE.borde} texto="Libre" />
        <ItemLeyenda
          color="transparent"
          borde={LIBRE.borde}
          texto="— Cerrado"
        />
        {[
          { estilo: SOLO_ESE_DIA, texto: "Solo ese día" },
          { estilo: CADA_SEMANA, texto: "Cada semana" },
          { estilo: CON_CITA, texto: "Con cita" },
        ].map(({ estilo, texto }) => (
          <ItemLeyenda
            key={texto}
            color={estilo.fondo}
            borde={estilo.borde}
            simbolo={estilo.simbolo}
            colorSimbolo={estilo.texto}
            texto={texto}
          />
        ))}
      </View>

      <Text style={[s.titulo, s.tituloLista, { color: colors.primaryText }]}>
        BLOQUEOS ACTIVOS ({ordenados.length})
      </Text>
      {bloqueos && ordenados.length === 0 ? (
        <TextoInfo>No hay horarios bloqueados.</TextoInfo>
      ) : null}
      {ordenados.map((b) => (
        <View
          key={b.id}
          style={[
            s.itemLista,
            { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
          ]}
        >
          <View
            style={[
              s.marca,
              {
                backgroundColor:
                  b.tipo === "fecha" ? SOLO_ESE_DIA.fondo : CADA_SEMANA.borde,
              },
            ]}
          />
          <Text style={[s.textoLista, { color: colors.textPrimary }]}>
            {b.tipo === "fecha"
              ? `Solo el ${fechaCorta(b.fecha ?? "")}`
              : `Cada ${DIAS_LARGOS[b.diaSemana ?? 0]}`}{" "}
            · {textoHoras(b)}
            {b.motivo ? ` · ${b.motivo}` : ""}
            {marcaOpciones(b) ? (
              <Text style={{ color: colors.textSecondary }}>
                {" "}
                · {marcaOpciones(b)}
              </Text>
            ) : null}
          </Text>
          {esAdmin ? (
            <BotonIcono
              icono="trash-outline"
              color={colors.peligroTexto}
              etiqueta="Liberar este horario"
              onPress={() => liberar(b, false)}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

type Leyenda = {
  color: string;
  borde: string;
  texto: string;
  simbolo?: Icono;
  colorSimbolo?: string;
};

function ItemLeyenda({
  color,
  borde,
  texto,
  simbolo,
  colorSimbolo = COLORES.blanco,
}: Leyenda) {
  const { colors } = useAppTheme();
  return (
    <View style={s.itemLeyenda}>
      <View style={[s.cuadro, { backgroundColor: color, borderColor: borde }]}>
        {simbolo ? (
          <Ionicons name={simbolo} size={11} color={colorSimbolo} />
        ) : null}
      </View>
      <Text style={[s.textoLeyenda, { color: colors.textSecondary }]}>
        {texto}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  contenedor: { marginTop: 10 },
  titulo: {
    fontSize: 12,
    fontWeight: "bold",
    letterSpacing: 1,
    marginBottom: 10,
  },
  tituloLista: { marginTop: 16 },
  ayuda: { fontSize: 12, lineHeight: 16, marginVertical: 10 },
  botonHoras: { marginBottom: 10 },
  cargando: { marginVertical: 20 },
  tarjeta: { borderRadius: 10, borderWidth: 1, padding: 8 },
  flecha: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  navSemana: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  centro: { flexDirection: "row", alignItems: "center", gap: 8 },
  textoSemana: { fontSize: 14, fontWeight: "bold", letterSpacing: 1 },
  fila: { flexDirection: "row", alignItems: "center" },
  rejilla: { flexDirection: "row" },
  // 60 px: "08:00 AM" cabe en una línea a 12 px
  colHora: { width: 60 },
  // Mismo alto que una fila de casillas (casilla + margen arriba y abajo)
  horaFila: {
    height: LADO_CASILLA + 2 * MARGEN_CASILLA,
    justifyContent: "center",
  },
  desplazable: { flex: 1 },
  contenidoDias: { flexGrow: 1 },
  // Siete días que nunca bajan de LADO_CASILLA: si no caben, se desplazan
  dias: { flex: 1, minWidth: 7 * (LADO_CASILLA + 2 * MARGEN_CASILLA) },
  hora: { fontSize: 12 },
  cabDia: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: LADO_CASILLA,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    marginHorizontal: MARGEN_CASILLA,
    marginBottom: 4,
  },
  diaNom: { fontSize: 12, fontWeight: "bold" },
  diaNum: { fontSize: 14, fontWeight: "bold" },
  cerrado: { fontSize: 12, fontWeight: "bold" },
  cerradoCelda: { fontSize: 12 },
  celda: {
    overflow: "hidden",
    flex: 1,
    height: LADO_CASILLA,
    borderRadius: 4,
    borderWidth: 1,
    marginHorizontal: MARGEN_CASILLA,
    marginVertical: MARGEN_CASILLA,
    alignItems: "center",
    justifyContent: "center",
  },
  apagado: { opacity: 0.4 },
  parteCita: { position: "absolute", left: 0, right: 0 },
  iconoDia: { marginVertical: 1 },
  leyenda: { flexDirection: "row", flexWrap: "wrap", marginTop: 12 },
  itemLeyenda: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginRight: 14,
    marginBottom: 6,
  },
  cuadro: {
    width: 16,
    height: 16,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  textoLeyenda: { fontSize: 12 },
  itemLista: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
  },
  marca: { width: 4, alignSelf: "stretch", borderRadius: 2 },
  textoLista: { fontSize: 12, flex: 1 },
});

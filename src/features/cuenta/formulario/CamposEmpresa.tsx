import { Ionicons } from "@expo/vector-icons";
import { ComponentRef, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import Boton from "@/components/ui/Boton";
import CampoTelefono from "@/components/ui/CampoTelefono";
import CampoTexto, { PropsCampo, RefCampo } from "@/components/ui/CampoTexto";
import Desplegable from "@/components/ui/Desplegable";
import Tocable from "@/components/ui/Tocable";
import TituloSeccion from "@/components/ui/TituloSeccion";
import { useRegistroError } from "@/hooks/useFocoError";
import type { EstadoTelefono } from "@/hooks/useTelefono";
import { useAppTheme } from "@/theme/ThemeProvider";
import { COLORES } from "@/theme/paleta";
import {
  etiquetasUbicacion,
  nombrePaisNegocio,
  PAISES_NEGOCIO,
  usaListaOficial,
} from "@/utils/paisNegocio";
import { horario24AMinutos, minutosAHora } from "@/utils/disponibilidad";
import { useCategorias } from "../../categorias/useCategorias";
import { EstadoCodigo, useCodigoDisponible } from "./useCodigoDisponible";
import { useUbicaciones } from "./useUbicaciones";
import {
  CampoEmpresa,
  copiarLunes,
  DiaFormulario,
  Errores,
  horarioUniforme,
  limpiarCodigo,
  unificarHorario,
  ValoresEmpresa,
} from "./validarEmpresa";

// 0 = domingo … 6 = sábado (como en el backend), mostrados de lunes a domingo
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];
const DIAS_LARGOS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

const EMPLEADOS = Array.from({ length: 10 }, (_, i) => ({
  valor: i + 1,
  etiqueta: i === 0 ? "1 empleado" : `${i + 1} empleados`,
}));

const a24 = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

// Horas cada 30 minutos de 5:00 AM a 11:30 PM (más la guardada, si es otra)
const HORAS = Array.from({ length: 38 }, (_, i) => a24(5 * 60 + i * 30));
const opcionesHora = (actual: string) =>
  [...new Set([...HORAS, actual])]
    .sort()
    .map((h) => ({ valor: h, etiqueta: minutosAHora(horario24AMinutos(h)) }));

const TEXTO_CODIGO: Record<EstadoCodigo, string> = {
  vacio: "Letras y números, sin espacios, máximo 10.",
  actual: "Es el código actual de tu negocio.",
  verificando: "Verificando…",
  disponible: "Disponible",
  "en-uso": "Ya está en uso",
  "sin-verificar": "No se pudo verificar ahora; se revisará al guardar.",
};

type Props = {
  valores: ValoresEmpresa;
  onCambiar: (cambios: Partial<ValoresEmpresa>) => void;
  // En "Mi negocio": el código que ya tiene el negocio
  codigoActual?: string;
  // Qué corregir en cada campo (se muestra debajo)
  errores?: Errores<CampoEmpresa>;
  // WhatsApp de contacto (opcional): su estado lo lleva quien usa el formulario
  whatsapp: EstadoTelefono;
  // Qué secciones se ven (el registro por pasos): "negocio" = datos y código del negocio;
  // "operacion" = ubicación, contacto y horario. Por defecto ("todas") se ve todo junto.
  secciones?: SeccionesEmpresa;
  // Referencia al campo "Nombre del negocio" (para enfocarlo)
  refNombre?: RefCampo;
  // Enter en "Código del negocio" (ej. pasar al siguiente paso)
  alEnviarCodigo?: () => void;
  // Referencia al campo "Código del negocio" (para enfocarlo)
  refCodigo?: RefCampo;
  // Solo el registro: al salir del nombre, si el código está vacío, se sugiere uno a partir del nombre
  sugerirCodigo?: boolean;
  // Solo el registro: se elige el país del negocio (en "Mi negocio" el país ya no cambia)
  elegirPais?: boolean;
};

const sinTildes = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toUpperCase();
const mismoNombre = (oficial: string, elegido: string | null) =>
  !!elegido && sinTildes(oficial) === sinTildes(elegido);

const OPCIONES_PAIS =PAISES_NEGOCIO.map((p) => ({ valor: p.codigo, etiqueta: p.nombre }));

export type SeccionesEmpresa = "negocio" | "operacion" | "todas";

// Campos de la empresa: los usan el registro y la edición de "Mi negocio"
export default function CamposEmpresa({
  valores,
  onCambiar,
  codigoActual,
  errores = {},
  whatsapp,
  secciones = "todas",
  refNombre,
  alEnviarCodigo,
  refCodigo,
  sugerirCodigo = false,
  elegirPais = false,
}: Props) {
  const { colors } = useAppTheme();
  const { departamentos, error: errorUbicaciones, reintentar } = useUbicaciones(valores.pais);
  const estadoCodigo = useCodigoDisponible(valores.codigoAcceso, codigoActual);
  const { categorias, error: errorCategorias, reintentar: reintentarCategorias } = useCategorias();
  // El error del horario no es un campo: al enviar, el foco va a su mensaje (hooks/useFocoError)
  const refErrorHorario = useRef<ComponentRef<typeof Text>>(null);
  useRegistroError(refErrorHorario, errores.horario);
  // La categoría actual siempre se ofrece, aunque ya no esté activa
  const opcionesCategoria = (categorias ?? []).map((c) => ({ valor: c.nombre, etiqueta: c.nombre }));
  if (valores.categoria && !opcionesCategoria.some((o) => o.valor === valores.categoria)) {
    opcionesCategoria.push({ valor: valores.categoria, etiqueta: valores.categoria });
  }

  const campo = (
    clave: "nombre" | "nombreAdministradora" | "direccion",
    texto: string,
    props: Omit<PropsCampo, "etiqueta">,
  ) => (
    <CampoTexto
      etiqueta={texto}
      obligatorio
      error={errores[clave]}
      value={valores[clave]}
      onChangeText={(t) => onCambiar({ [clave]: t })}
      {...props}
    />
  );

  // Nunca pisa un código ya escrito; si el nombre no deja letras ni números, no hace nada
  const sugerirCodigoDelNombre = () => {
    if (valores.codigoAcceso) return;
    const sugerido = limpiarCodigo(valores.nombre);
    if (sugerido) onCambiar({ codigoAcceso: sugerido });
  };

  // Sin distinguir mayúsculas ni tildes: un negocio de Venezuela guardado antes de la lista
  // oficial pudo escribir "Miranda" y la lista dice "MIRANDA"
  const departamento = departamentos?.find((d) => mismoNombre(d.nombre, valores.departamento));
  const municipio = departamento?.municipios.find((m) => mismoNombre(m.nombre, valores.ciudad));
  const etiquetas = etiquetasUbicacion(valores.pais);
  const regionMinuscula = etiquetas.region.toLowerCase();
  const regionPlural = valores.pais === "VE" ? "estados" : "departamentos";
  const colorCodigo =
    estadoCodigo === "disponible"
      ? colors.exitoTexto
      : estadoCodigo === "en-uso"
        ? colors.peligroTexto
        : colors.textSecondary;

  const cambiarDia = (dia: number, cambios: Partial<DiaFormulario>) =>
    onCambiar({ dias: valores.dias.map((d) => (d.dia === dia ? { ...d, ...cambios } : d)) });

  // Por defecto un solo horario para todos los días. Si el negocio ya guardó horarios distintos,
  // arranca desmarcada para no esconderlos; al marcar o desmarcar manualmente manda la elección.
  const [eligioMismo, setEligioMismo] = useState<boolean | null>(null);
  const mismoHorario = eligioMismo ?? horarioUniforme(valores.dias);
  const diaBase = valores.dias.find((d) => d.abierto) ?? valores.dias[0];

  const cambiarMismoHorario = () => {
    const nuevo = !mismoHorario;
    setEligioMismo(nuevo);
    if (nuevo) onCambiar({ dias: unificarHorario(valores.dias) });
  };

  const cambiarHorarioComun = (c: { apertura?: string; cierre?: string }) =>
    onCambiar({ dias: valores.dias.map((d) => ({ ...d, ...c })) });

  const copiarHorarioDelLunes = () => {
    onCambiar({ dias: copiarLunes(valores.dias) });
    AccessibilityInfo.announceForAccessibility("Se copió el horario del lunes a todos los días");
  };

  const horas = (
    apertura: string,
    cierre: string,
    onCambio: (c: { apertura?: string; cierre?: string }) => void,
    nombre = "",
  ) => (
    <View style={styles.fila}>
      <Desplegable
        etiqueta="Abre"
        titulo={`Hora de apertura${nombre}`}
        ayuda={`Elige la hora de apertura${nombre}`}
        placeholder="Abre"
        opciones={opcionesHora(apertura)}
        valor={apertura}
        onCambiar={(h) => onCambio({ apertura: h })}
        style={styles.columna}
      />
      <Desplegable
        etiqueta="Cierra"
        titulo={`Hora de cierre${nombre}`}
        ayuda={`Elige la hora de cierre${nombre}`}
        placeholder="Cierra"
        opciones={opcionesHora(cierre)}
        valor={cierre}
        onCambiar={(h) => onCambio({ cierre: h })}
        style={styles.columna}
      />
    </View>
  );

  // Las dos partes siempre quedan montadas (la oculta con display: "none"): así las listas,
  // la revisión del código y la elección del horario no se reinician al ir y volver entre pasos
  return (
    <View>
      <View style={secciones === "operacion" ? styles.oculta : null}>
      <TituloSeccion>DATOS DEL NEGOCIO</TituloSeccion>
      {campo("nombre", "Nombre del negocio", {
        inputRef: refNombre,
        maxLength: 100,
        placeholder: "ej: Barbería Central",
        ayuda: "Así verán tu negocio los clientes",
        autoCapitalize: "words",
        autoComplete: "organization",
        textContentType: "organizationName",
        ...(sugerirCodigo ? { onBlur: sugerirCodigoDelNombre } : {}),
      })}
      {errorCategorias ? (
        <View>
          <Text style={[styles.ayuda, { color: colors.error }]}>{errorCategorias}</Text>
          <Boton
            titulo="REINTENTAR"
            ayuda="Vuelve a cargar las categorías"
            variante="secundario"
            onPress={reintentarCategorias}
          />
        </View>
      ) : !categorias ? (
        <ActivityIndicator color={colors.primaryText} style={styles.cargando} />
      ) : (
        <Desplegable
          etiqueta="Categoría"
          obligatorio
          error={errores.categoria}
          ayuda="Elige qué tipo de negocio es"
          placeholder="Elige la categoría"
          opciones={opcionesCategoria}
          valor={valores.categoria || null}
          onCambiar={(nombre) => onCambiar({ categoria: nombre })}
        />
      )}
      {campo("nombreAdministradora", "Nombre de quien administra", {
        maxLength: 120,
        placeholder: "ej: Ana Pérez",
        ayuda: "Nombre de la persona a cargo del negocio",
        autoCapitalize: "words",
        autoComplete: "name",
        textContentType: "name",
      })}
      <Desplegable
        etiqueta="Número de empleados"
        obligatorio
        error={errores.numeroEmpleados}
        ayuda="Elige cuántas personas trabajan en el negocio"
        placeholder="Elige el número de empleados"
        opciones={EMPLEADOS}
        valor={valores.numeroEmpleados}
        onCambiar={(n) => onCambiar({ numeroEmpleados: n })}
      />

      <TituloSeccion>CÓDIGO DEL NEGOCIO</TituloSeccion>
      <Text style={[styles.ayuda, { color: colors.textSecondary }]}>
        Tus clientes lo escriben en &quot;Soy cliente&quot; para ver tu negocio y reservar.
      </Text>
      <CampoTexto
        etiqueta="Código del negocio"
        inputRef={refCodigo}
        obligatorio
        error={errores.codigoAcceso}
        ayuda="Letras y números, sin espacios, máximo 10. Debajo se indica si está disponible"
        placeholder="ej: CENTRAL10"
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={10}
        value={valores.codigoAcceso}
        onChangeText={(t) => onCambiar({ codigoAcceso: limpiarCodigo(t) })}
        {...(alEnviarCodigo ? { onSubmitEditing: alEnviarCodigo, returnKeyType: "next" as const } : {})}
        estiloTexto={styles.codigo}
        style={styles.campoCodigo}
        centrado
      />
      <View style={styles.estadoCodigo}>
        {estadoCodigo === "verificando" ? (
          <ActivityIndicator size="small" color={colors.textSecondary} />
        ) : estadoCodigo === "disponible" || estadoCodigo === "en-uso" ? (
          <Ionicons
            name={estadoCodigo === "disponible" ? "checkmark-circle" : "close-circle"}
            size={16}
            color={colorCodigo}
          />
        ) : null}
        <Text
          accessibilityLiveRegion="polite"
          style={[
            styles.textoCodigo,
            { color: colorCodigo },
            (estadoCodigo === "disponible" || estadoCodigo === "en-uso") && styles.negrita,
          ]}
        >
          {TEXTO_CODIGO[estadoCodigo]}
        </Text>
      </View>
      </View>

      <View style={secciones === "negocio" ? styles.oculta : null}>
      <TituloSeccion>UBICACIÓN</TituloSeccion>
      {elegirPais ? (
        <Desplegable
          etiqueta="País"
          obligatorio
          ayuda="Elige el país donde está el negocio"
          placeholder="Elige el país"
          opciones={OPCIONES_PAIS}
          valor={valores.pais}
          onCambiar={(pais) =>
            // Otro país: la ubicación elegida o escrita ya no aplica
            pais !== valores.pais && onCambiar({ pais, departamento: null, ciudad: null })
          }
        />
      ) : null}
      {!usaListaOficial(valores.pais) ? (
        // Sin lista oficial (ni Colombia ni Venezuela): el estado y la ciudad se escriben
        <>
          <CampoTexto
            etiqueta="Estado"
            obligatorio
            error={errores.departamento}
            ayuda="Estado donde está el negocio"
            placeholder="ej: Miranda"
            maxLength={60}
            autoCapitalize="words"
            value={valores.departamento ?? ""}
            onChangeText={(t) => onCambiar({ departamento: t })}
          />
          <CampoTexto
            etiqueta="Ciudad o municipio"
            obligatorio
            error={errores.ciudad}
            ayuda="Ciudad o municipio donde está el negocio"
            placeholder="ej: Caracas"
            maxLength={100}
            autoCapitalize="words"
            textContentType="addressCity"
            value={valores.ciudad ?? ""}
            onChangeText={(t) => onCambiar({ ciudad: t })}
          />
        </>
      ) : errorUbicaciones ? (
        <View>
          <Text style={[styles.ayuda, { color: colors.error }]}>{errorUbicaciones}</Text>
          <Boton
            titulo="REINTENTAR"
            ayuda={`Vuelve a cargar los ${regionPlural} y municipios`}
            variante="secundario"
            onPress={reintentar}
          />
        </View>
      ) : !departamentos ? (
        <ActivityIndicator color={colors.primaryText} style={styles.cargando} />
      ) : (
        <>
          <Desplegable
            etiqueta={etiquetas.region}
            buscable
            obligatorio
            error={errores.departamento}
            ayuda={`Abre la lista de ${regionPlural} de ${nombrePaisNegocio(valores.pais)}`}
            placeholder={`Elige el ${regionMinuscula}`}
            opciones={departamentos.map((d) => ({ valor: d.nombre, etiqueta: d.nombre }))}
            valor={departamento?.nombre ?? null}
            onCambiar={(nombre) =>
              // Otro departamento o estado: el municipio elegido ya no aplica
              nombre !== departamento?.nombre &&
              onCambiar({ departamento: nombre, ciudad: null })
            }
          />
          <Desplegable
            etiqueta="Municipio"
            buscable
            obligatorio
            error={errores.ciudad}
            ayuda={departamento ? "Abre la lista de municipios" : `Primero elige el ${regionMinuscula}`}
            placeholder={departamento ? "Elige el municipio" : `Primero elige el ${regionMinuscula}`}
            deshabilitado={!departamento}
            opciones={(departamento?.municipios ?? []).map((m) => ({
              valor: m.nombre,
              etiqueta: m.nombre,
            }))}
            valor={municipio?.nombre ?? null}
            onCambiar={(nombre) => onCambiar({ ciudad: nombre })}
          />
          {valores.pais === "VE" ? (
            <Text style={[styles.ayuda, { color: colors.textSecondary }]}>
              Caracas: estado Distrito Capital, municipio Libertador (o el municipio de Miranda donde
              esté tu negocio)
            </Text>
          ) : null}
        </>
      )}
      {campo("direccion", "Dirección", {
        maxLength: 200,
        placeholder: "ej: Calle 10 # 20-30",
        ayuda: `Dirección del local, ${etiquetasUbicacion(valores.pais).sinCiudad}`,
        autoComplete: "street-address",
        textContentType: "fullStreetAddress",
      })}

      <TituloSeccion>CONTACTO</TituloSeccion>
      <CampoTelefono
        telefono={whatsapp}
        etiqueta="WhatsApp de contacto del negocio (Opcional)"
        ayuda="Tus clientes lo ven cuando ya no pueden cancelar o reprogramar solos. Para otro país, toca la bandera."
      />

      <TituloSeccion>HORARIO DE ATENCIÓN</TituloSeccion>
      {errores.horario ? (
        <Text
          ref={refErrorHorario}
          accessibilityLiveRegion="polite"
          style={[styles.ayuda, { color: colors.error }]}
        >
          {errores.horario}
        </Text>
      ) : null}
      <Tocable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: mismoHorario }}
        accessibilityLabel="Mismo horario todos los días"
        accessibilityHint="Marcada, usas un solo horario de apertura y cierre. Desmarcada, eliges el horario de cada día"
        onPress={cambiarMismoHorario}
        style={styles.casilla}
      >
        <Ionicons
          name={mismoHorario ? "checkbox" : "square-outline"}
          size={26}
          color={colors.primaryText}
        />
        <Text style={[styles.textoCasilla, { color: colors.textPrimary }]}>
          Mismo horario todos los días
        </Text>
      </Tocable>
      {mismoHorario && diaBase ? (
        <View>
          {horas(diaBase.apertura, diaBase.cierre, cambiarHorarioComun)}
          <Text style={[styles.etiquetaDias, { color: colors.textPrimary }]}>Días que abre</Text>
          <View style={styles.diasElegibles}>
            {ORDEN_DIAS.map((dia) => {
              const abierto = valores.dias.find((x) => x.dia === dia)?.abierto ?? false;
              return (
                <Tocable
                  key={dia}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: abierto }}
                  accessibilityLabel={DIAS_LARGOS[dia]}
                  accessibilityHint={abierto ? "Marcado: el negocio abre este día" : "Sin marcar: el negocio cierra este día"}
                  onPress={() => cambiarDia(dia, { abierto: !abierto })}
                  style={[
                    styles.diaElegible,
                    abierto
                      ? { backgroundColor: colors.seleccionBg, borderColor: colors.primary }
                      : { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
                  ]}
                >
                  <Text
                    style={[
                      styles.textoDiaElegible,
                      { color: abierto ? colors.seleccionTexto : colors.textPrimary },
                    ]}
                  >
                    {DIAS_CORTOS[dia]}
                  </Text>
                </Tocable>
              );
            })}
          </View>
        </View>
      ) : (
        <>
      {ORDEN_DIAS.map((dia) => {
          const d = valores.dias.find((x) => x.dia === dia);
          if (!d) return null;
          return (
            <View key={dia}>
              <View
                style={[
                  styles.tarjetaDia,
                  { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
                ]}
              >
                <View style={styles.cabeceraDia}>
                  <Text style={[styles.nombreDia, { color: colors.textPrimary }]}>
                    {DIAS_LARGOS[dia]}
                  </Text>
                  <Text style={[styles.estadoDia, { color: colors.textSecondary }]}>
                    {d.abierto ? "Abierto" : "Cerrado"}
                  </Text>
                  <Switch
                    accessibilityLabel={`${DIAS_LARGOS[dia]}: ${d.abierto ? "abierto" : "cerrado"}`}
                    accessibilityHint="Abre o cierra el negocio este día"
                    value={d.abierto}
                    onValueChange={(abierto) => cambiarDia(dia, { abierto })}
                    trackColor={{ true: colors.primary, false: colors.inputBorder }}
                    thumbColor={COLORES.blanco}
                    {...({ activeThumbColor: COLORES.blanco } as any)}
                  />
                </View>
                {d.abierto
                  ? horas(
                      d.apertura,
                      d.cierre,
                      (c) => cambiarDia(dia, c),
                      ` del ${DIAS_LARGOS[dia].toLowerCase()}`,
                    )
                  : null}
              </View>
              {dia === 1 ? (
                <Boton
                  titulo="Copiar el horario del lunes a todos los días"
                  ayuda="Pone en los siete días el mismo horario del lunes, abierto o cerrado"
                  variante="secundario"
                  onPress={copiarHorarioDelLunes}
                  style={styles.copiar}
                />
              ) : null}
            </View>
          );
        })}
        </>
      )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  oculta: { display: "none" },
  ayuda: { fontSize: 12, marginBottom: 8 },
  cargando: { marginVertical: 12 },
  codigo: { fontSize: 18, fontWeight: "bold", letterSpacing: 3 },
  campoCodigo: { marginBottom: 4 },
  estadoCodigo: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 22, marginBottom: 6 },
  textoCodigo: { fontSize: 12 },
  negrita: { fontWeight: "bold", fontSize: 13 },
  fila: { flexDirection: "row", gap: 8 },
  // minWidth 0: en pantallas angostas las dos horas se reparten el ancho
  columna: { flex: 1, minWidth: 0, marginBottom: 8 },
  tarjetaDia: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, marginBottom: 8 },
  cabeceraDia: { flexDirection: "row", alignItems: "center", minHeight: 48, gap: 8 },
  nombreDia: { flex: 1, fontSize: 14, fontWeight: "bold" },
  estadoDia: { fontSize: 12 },
  copiar: { marginBottom: 12 },
  casilla: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, marginBottom: 6 },
  textoCasilla: { flex: 1, fontSize: 14, fontWeight: "bold" },
  etiquetaDias: { fontSize: 14, fontWeight: "bold", marginBottom: 6 },
  diasElegibles: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 },
  diaElegible: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  textoDiaElegible: { fontSize: 13, fontWeight: "bold" },
});

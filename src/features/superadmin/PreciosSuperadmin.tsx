import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Boton from "@/components/ui/Boton";
import CampoPrecio from "@/components/ui/CampoPrecio";
import CampoTexto from "@/components/ui/CampoTexto";
import Desplegable from "@/components/ui/Desplegable";
import Selector from "@/components/ui/Selector";
import SelectorDias from "@/components/ui/SelectorDias";
import { FocoErrorProvider, useFocoError } from "@/hooks/useFocoError";
import { ApiError } from "@/services/api/http";
import { useAppTheme } from "@/theme/ThemeProvider";
import { avisar } from "@/utils/dialogos";
import { crearDia } from "@/utils/fechas";
import { formatearPrecioEscrito } from "@/utils/formato";
import { crearTarifa, listarTarifas, Tarifa } from "./api";
import Encabezado from "./components/Encabezado";
import EstadoCarga from "./components/EstadoCarga";
import Ficha from "./components/Ficha";
import FilaDato from "./components/FilaDato";
import InsigniaEstado from "./components/InsigniaEstado";
import ModalAccion from "./components/ModalAccion";
import Tabla, { Columna } from "./components/Tabla";
import TarjetaLista, { ListaTarjetas } from "./components/TarjetaLista";
import { HORAS_DEL_DIA, hoyEnZona, sumarDiasAFecha } from "./fechasFiltro";
import { formatearNumero, formatearPesos } from "./formato";
import { useSuperadmin } from "./SuperadminContext";
import {
  CamposTarifa,
  descuentoAPorcentaje,
  ErroresTarifa,
  esTarifaInicial,
  formatearFechaEnZona,
  textoRigeDesde,
  validarTarifa,
} from "./tarifas";
import { useCargar } from "./useCargar";
import { useCelular } from "./useCelular";

const OPCIONES_DESDE = [
  { id: "ahora", label: "Ahora" },
  { id: "fecha", label: "Fecha y hora" },
] as const;

// Nombre corto de la zona para los textos (la de Colombia es la usual)
const nombreZona = (zona: string) => (zona === "America/Bogota" ? "hora de Colombia" : `zona ${zona}`);

const AVISO_PAGADOS =
  "Los negocios que ya pagaron no cambian hasta que renueven. Las órdenes de pago pendientes se cobran con el precio que tenían.";

// El formulario empieza con los valores de la tarifa vigente: se cambia solo lo que haga falta
const camposDesde = (t: Tarifa | null): CamposTarifa => ({
  primer: t ? formatearPrecioEscrito(String(t.precioPrimerProfesional)) : "",
  adicional: t ? formatearPrecioEscrito(String(t.precioProfesionalAdicional)) : "",
  descuento: t ? descuentoAPorcentaje(t.descuentoAnual) : "",
  cargoMinimo: t ? formatearPrecioEscrito(String(t.cargoMinimo)) : "",
  maximo: t ? String(t.maxProfesionales) : "",
  desde: "ahora",
  fecha: "",
  hora: "",
  motivo: "",
});

// Precios de la plataforma: la tarifa vigente, las programadas y el historial. Las tarifas nunca
// se editan ni se borran: un cambio de precio es una tarifa nueva (con fecha de inicio y motivo).
export default function PreciosSuperadmin() {
  const { colors } = useAppTheme();
  const celular = useCelular();
  const { token, avisarError } = useSuperadmin();
  const { datos, cargando, error, recargar } = useCargar((t, signal) => listarTarifas(t, signal), "tarifas");
  const zona = datos?.zonaHoraria ?? "America/Bogota";
  const fecha = (valor: string) => formatearFechaEnZona(valor, zona);
  const rigeDesde = (valor: string) => textoRigeDesde(valor, zona);
  const hoyZona = hoyEnZona(zona);

  const [campos, setCampos] = useState<CamposTarifa | null>(null);
  const [errores, setErrores] = useState<ErroresTarifa>({});
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [paso, setPaso] = useState<"formulario" | "confirmar">("formulario");
  const [enviando, setEnviando] = useState(false);
  // Al revisar con errores, el foco (y la vista) van al primer campo con error
  const [foco] = useFocoError();

  const abrir = () => {
    setCampos(camposDesde(datos?.vigente ?? null));
    setErrores({});
    setErrorServidor(null);
    setPaso("formulario");
  };
  const cerrar = () => {
    if (enviando) return;
    setCampos(null);
  };

  const cambiar = (clave: keyof CamposTarifa, valor: string) => {
    if (!campos) return;
    setCampos({ ...campos, [clave]: valor });
    setErrores((e) => ({ ...e, [clave]: undefined }));
    setErrorServidor(null);
  };

  const validado = campos ? validarTarifa(campos, zona) : null;

  const revisar = () => {
    if (!validado) return;
    setErrores(validado.errores);
    if (validado.datos) setPaso("confirmar");
    else foco.enfocarPrimero();
  };

  const crear = async () => {
    if (!validado?.datos || enviando) return;
    setEnviando(true);
    try {
      const respuesta = await crearTarifa(token, validado.datos);
      setCampos(null);
      avisar("Listo", respuesta.mensaje, "exito");
      recargar();
    } catch (e) {
      // El backend explica qué valor no sirve: se muestra tal cual, en el formulario
      if (e instanceof ApiError && e.status === 400) {
        setErrorServidor(e.message || "El servidor rechazó la tarifa. Revisa los valores.");
        setPaso("formulario");
      } else {
        avisarError("Crear tarifa", e, "No se pudo crear la tarifa");
      }
    } finally {
      setEnviando(false);
    }
  };

  // Filas "dato: valor" de una tarifa (tarjetas del celular y resumen)
  const filasTarifa = (t: {
    precioPrimerProfesional: number;
    precioProfesionalAdicional: number;
    descuentoAnual: number;
    cargoMinimo: number;
    maxProfesionales: number;
  }): [string, string][] => [
    ["Primer profesional", `${formatearPesos(t.precioPrimerProfesional)} al mes`],
    ["Cada profesional adicional", `${formatearPesos(t.precioProfesionalAdicional)} al mes`],
    ["Descuento anual", `${descuentoAPorcentaje(t.descuentoAnual)} %`],
    ["Cargo mínimo", formatearPesos(t.cargoMinimo)],
    ["Máximo de profesionales", formatearNumero(t.maxProfesionales)],
  ];

  const columnas: Columna<Tarifa>[] = [
    {
      clave: "desde",
      titulo: "Rige desde",
      ancho: 3,
      minimo: 150,
      render: (t) => <Text style={[styles.principal, { color: colors.textPrimary }]}>{rigeDesde(t.vigenteDesde)}</Text>,
    },
    {
      clave: "primer",
      titulo: "Primer prof.",
      ancho: 2,
      numerica: true,
      render: (t) => <Text style={[styles.celda, { color: colors.textPrimary }]}>{formatearPesos(t.precioPrimerProfesional)}</Text>,
    },
    {
      clave: "adicional",
      titulo: "Adicional",
      ancho: 2,
      numerica: true,
      render: (t) => <Text style={[styles.celda, { color: colors.textPrimary }]}>{formatearPesos(t.precioProfesionalAdicional)}</Text>,
    },
    {
      clave: "descuento",
      titulo: "Desc. anual",
      ancho: 2,
      numerica: true,
      render: (t) => <Text style={[styles.celda, { color: colors.textPrimary }]}>{descuentoAPorcentaje(t.descuentoAnual)} %</Text>,
    },
    {
      clave: "cargo",
      titulo: "Cargo mín.",
      ancho: 2,
      numerica: true,
      render: (t) => <Text style={[styles.celda, { color: colors.textPrimary }]}>{formatearPesos(t.cargoMinimo)}</Text>,
    },
    {
      clave: "maximo",
      titulo: "Máx.",
      ancho: 1,
      numerica: true,
      render: (t) => <Text style={[styles.celda, { color: colors.textPrimary }]}>{t.maxProfesionales}</Text>,
    },
    {
      clave: "creada",
      titulo: "Creada por",
      ancho: 3,
      render: (t) => (
        <View>
          <Text selectable style={[styles.celda, styles.partir, { color: colors.textPrimary }]}>
            {t.creadaPor}
          </Text>
          <Text style={[styles.secundario, { color: colors.textSecondary }]}>{fecha(t.creadaEn)}</Text>
        </View>
      ),
    },
    {
      clave: "motivo",
      titulo: "Motivo",
      ancho: 4,
      render: (t) => <Text style={[styles.celda, { color: colors.textPrimary }]}>{t.motivo}</Text>,
    },
  ];

  const tarjeta = (t: Tarifa) => (
    <TarjetaLista
      key={t.id}
      titulo={esTarifaInicial(t.vigenteDesde) ? rigeDesde(t.vigenteDesde) : `Desde ${fecha(t.vigenteDesde)}`}
      subtitulo={`Creada por ${t.creadaPor} · ${fecha(t.creadaEn)}`}
      insignia={
        t.estado === "programada" ? <InsigniaEstado texto="Programada" tono="info" /> : <InsigniaEstado texto="Anterior" tono="apagado" />
      }
      cuerpo={<Text style={[styles.motivo, { color: colors.textSecondary }]}>Motivo: {t.motivo}</Text>}
      datos={filasTarifa(t).map(([dato, valor]) => ({ dato, valor }))}
    />
  );

  const lista = (titulo: string, filas: Tarifa[], vacio: string) => (
    <View style={styles.bloque}>
      <Text accessibilityRole="header" style={[styles.tituloBloque, { color: colors.textPrimary }]}>
        {titulo}
      </Text>
      {celular ? (
        <ListaTarjetas vacio={vacio}>{filas.map(tarjeta)}</ListaTarjetas>
      ) : (
        <Tabla titulo={titulo} columnas={columnas} filas={filas} clave={(t) => t.id} vacio={vacio} />
      )}
    </View>
  );

  const nueva = (
    <Boton
      titulo="NUEVA TARIFA"
      ayuda="Abre el formulario para crear una tarifa con precios nuevos"
      onPress={abrir}
      deshabilitado={!datos}
      style={celular ? styles.nuevaCelular : styles.nueva}
    />
  );

  const vigente = datos?.vigente ?? null;
  const anteriores = datos?.historial.filter((t) => t.estado === "anterior") ?? [];
  const resumen = validado?.datos ?? null;

  return (
    <FocoErrorProvider valor={foco}>
      <Encabezado
        titulo="Precios"
        subtitulo={`Lo que paga cada negocio por profesional. Las tarifas no se editan: se crea una nueva. Fechas en ${nombreZona(zona)}.`}
        derecha={celular ? undefined : nueva}
      />
      {celular ? nueva : null}
      <EstadoCarga cargando={cargando} error={error} hayDatos={datos !== null} onReintentar={recargar}>
        {datos ? (
          <View>
            {vigente ? (
              <View style={styles.vigente}>
                <Ficha
                  titulo="Tarifa vigente"
                  filas={[
                    ...filasTarifa(vigente),
                    ["Rige desde", rigeDesde(vigente.vigenteDesde)],
                    ["Creada por", vigente.creadaPor],
                    ["Motivo", vigente.motivo],
                  ]}
                />
              </View>
            ) : (
              <ListaTarjetas vacio="No hay una tarifa vigente.">{[]}</ListaTarjetas>
            )}
            {datos.programadas.length > 0
              ? lista("Programadas", datos.programadas, "No hay tarifas programadas.")
              : null}
            {lista("Historial", anteriores, "Aún no hay tarifas anteriores.")}
          </View>
        ) : null}
      </EstadoCarga>

      {campos ? (
        paso === "confirmar" && resumen ? (
          // key: cada paso abre su ventana desde arriba (con el foco en su primer elemento)
          <ModalAccion
            key="confirmar"
            titulo="Confirma la tarifa nueva"
            textoConfirmar="CREAR TARIFA"
            ayudaConfirmar="Crea la tarifa con estos precios"
            enviando={enviando}
            onConfirmar={crear}
            onCerrar={cerrar}
            textoCancelar="VOLVER"
            ayudaCancelar="Vuelve al formulario para cambiar los valores"
            onCancelar={() => setPaso("formulario")}
          >
            <View style={[styles.resumen, { borderColor: colors.cardBorder, backgroundColor: colors.cardBg }]}>
              {filasTarifa(resumen).map(([dato, valor]) => (
                <FilaDato key={dato} dato={dato} valor={valor} />
              ))}
              <FilaDato
                dato="Rige desde"
                valor={resumen.vigenteDesde ? fecha(resumen.vigenteDesde) : "Ahora mismo"}
              />
            </View>
            <Text style={[styles.motivo, styles.espacio, { color: colors.textSecondary }]}>Motivo: {campos.motivo.trim()}</Text>
            <View accessibilityRole="alert" style={[styles.aviso, { borderColor: colors.avisoTexto }]}>
              {resumen.vigenteDesde ? (
                <Text style={[styles.textoAviso, { color: colors.textPrimary }]}>
                  Empieza a regir el {fecha(resumen.vigenteDesde)} ({nombreZona(zona)}). Hasta entonces sigue la tarifa
                  vigente.
                </Text>
              ) : (
                <Text style={[styles.textoAviso, styles.fuerte, { color: colors.avisoTexto }]}>
                  Rige ya: apenas la crees, los pagos nuevos usan estos precios.
                </Text>
              )}
              <Text style={[styles.textoAviso, { color: colors.textPrimary }]}>{AVISO_PAGADOS}</Text>
            </View>
          </ModalAccion>
        ) : (
          <ModalAccion
            key="formulario"
            titulo="Nueva tarifa"
            descripcion="Precios en pesos, sin decimales. La tarifa anterior queda en el historial."
            textoConfirmar="REVISAR"
            ayudaConfirmar="Muestra un resumen antes de crear la tarifa"
            enviando={enviando}
            onConfirmar={revisar}
            onCerrar={cerrar}
          >
            {/* Arriba del formulario: en el celular, abajo quedaba fuera de la vista */}
            {errorServidor ? (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
                style={[styles.errorServidor, { borderColor: colors.error, backgroundColor: colors.inputBg }]}
              >
                <Text style={[styles.textoAviso, styles.fuerte, { color: colors.error }]}>No se creó la tarifa</Text>
                <Text style={[styles.textoAviso, { color: colors.error }]}>{errorServidor}</Text>
              </View>
            ) : null}
            <CampoPrecio
              etiqueta="Primer profesional (al mes)"
              obligatorio
              error={errores.primer}
              ayuda="Precio mensual del primer profesional, en pesos"
              placeholder="ej: 35.000"
              value={campos.primer}
              onChangeText={(v) => cambiar("primer", v)}
            />
            <CampoPrecio
              etiqueta="Cada profesional adicional (al mes)"
              obligatorio
              error={errores.adicional}
              ayuda="Precio mensual de cada profesional después del primero, en pesos"
              placeholder="ej: 15.000"
              value={campos.adicional}
              onChangeText={(v) => cambiar("adicional", v)}
            />
            <CampoTexto
              etiqueta="Descuento anual (%)"
              obligatorio
              error={errores.descuento}
              ayuda="Porcentaje menos que se paga eligiendo el plan anual. Ej: 10 o 12,5"
              placeholder="ej: 10"
              keyboardType="decimal-pad"
              maxLength={6}
              value={campos.descuento}
              onChangeText={(v) => cambiar("descuento", v)}
              derecha={<Text style={[styles.sufijo, { color: colors.textSecondary }]}>%</Text>}
            />
            <CampoPrecio
              etiqueta="Cargo mínimo"
              obligatorio
              error={errores.cargoMinimo}
              ayuda="Lo mínimo que se cobra al sumar un profesional a mitad de periodo. No puede ser mayor que el precio adicional"
              placeholder="ej: 10.000"
              value={campos.cargoMinimo}
              onChangeText={(v) => cambiar("cargoMinimo", v)}
            />
            <CampoTexto
              etiqueta="Máximo de profesionales"
              obligatorio
              error={errores.maximo}
              ayuda="Cuántos profesionales que atienden puede tener un negocio"
              placeholder="ej: 10"
              keyboardType="number-pad"
              maxLength={2}
              value={campos.maximo}
              onChangeText={(v) => cambiar("maximo", v.replace(/\D/g, ""))}
            />
            <Text style={[styles.etiqueta, { color: colors.textPrimary }]}>Desde</Text>
            <Selector
              opciones={OPCIONES_DESDE}
              valor={campos.desde}
              onCambiar={(v) => {
                // Al elegir "Fecha y hora" ya queda marcado hoy (en la zona de la pantalla)
                setCampos({ ...campos, desde: v, fecha: v === "fecha" && !campos.fecha ? hoyZona : campos.fecha });
              }}
              style={styles.selector}
            />
            {campos.desde === "fecha" ? (
              <View>
                <Text style={[styles.etiqueta, { color: colors.textPrimary }]}>Fecha</Text>
                <SelectorDias
                  seleccionado={crearDia(campos.fecha || hoyZona)}
                  onSeleccionar={(d) => cambiar("fecha", d.fechaFull)}
                  desde={hoyZona}
                  hasta={sumarDiasAFecha(hoyZona, 730)}
                />
                {errores.fecha ? (
                  <Text accessibilityRole="alert" style={[styles.errorFecha, { color: colors.error }]}>
                    {errores.fecha}
                  </Text>
                ) : null}
                <Desplegable
                  etiqueta="Hora (24 h)"
                  ayuda={`Hora de inicio de la tarifa, en ${nombreZona(zona)}`}
                  placeholder="Elige la hora"
                  opciones={HORAS_DEL_DIA.map((h) => ({ valor: h, etiqueta: h }))}
                  valor={campos.hora || null}
                  onCambiar={(v) => cambiar("hora", v)}
                  error={errores.hora}
                />
                <Text style={[styles.ayudaDesde, { color: colors.textSecondary }]}>
                  Fechas y horas en {nombreZona(zona)}.
                </Text>
              </View>
            ) : (
              <Text style={[styles.ayudaDesde, { color: colors.textSecondary }]}>Rige apenas la crees.</Text>
            )}
            <CampoTexto
              etiqueta="Motivo"
              obligatorio
              error={errores.motivo}
              ayuda="Por qué cambian los precios. Máximo 300 caracteres"
              placeholder="ej: Ajuste por inflación 2027"
              maxLength={300}
              multiline
              autoCapitalize="sentences"
              value={campos.motivo}
              onChangeText={(v) => cambiar("motivo", v)}
            />
          </ModalAccion>
        )
      ) : null}
    </FocoErrorProvider>
  );
}

const styles = StyleSheet.create({
  principal: { fontSize: 14, fontWeight: "bold" },
  celda: { fontSize: 14, fontVariant: ["tabular-nums"] },
  secundario: { fontSize: 12, marginTop: 2 },
  partir: { overflowWrap: "anywhere" } as object,
  motivo: { fontSize: 14, lineHeight: 20 },
  vigente: { marginBottom: 8 },
  bloque: { marginTop: 24, gap: 12 },
  tituloBloque: { fontSize: 18, fontWeight: "bold" },
  nueva: { minWidth: 0, paddingHorizontal: 16 },
  // Celular: a todo el ancho, debajo del título
  nuevaCelular: { marginTop: -8, marginBottom: 16 },
  sufijo: { paddingRight: 14, fontSize: 15 },
  etiqueta: { fontSize: 14, fontWeight: "600", marginTop: 4, marginBottom: 6 },
  selector: { marginBottom: 8 },
  errorFecha: { fontSize: 13, marginTop: 4, marginBottom: 8 },
  ayudaDesde: { fontSize: 13, marginBottom: 12 },
  resumen: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 4 },
  espacio: { marginTop: 12 },
  aviso: { borderWidth: 1, borderLeftWidth: 4, borderRadius: 10, padding: 12, marginTop: 12, gap: 8 },
  textoAviso: { fontSize: 14, lineHeight: 20 },
  fuerte: { fontWeight: "bold" },
  errorServidor: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12, gap: 4 },
});

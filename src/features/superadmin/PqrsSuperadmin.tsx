import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Chips from "@/components/ui/Chips";
import { useAppTheme } from "@/theme/ThemeProvider";
import { EstadoPqrs, listarPqrs, PqrsAdmin } from "./api";
import Encabezado from "./components/Encabezado";
import EstadoCarga from "./components/EstadoCarga";
import InsigniaEstado from "./components/InsigniaEstado";
import Paginacion from "./components/Paginacion";
import Tabla, { Columna } from "./components/Tabla";
import TarjetaLista, { ListaTarjetas } from "./components/TarjetaLista";
import { ESTADOS_PQRS, FILTROS_PQRS, formatearFecha, TIPOS_PQRS } from "./formato";
import DetallePqrs from "./DetallePqrs";
import { useCargar } from "./useCargar";
import { MARGEN_CELULAR, useCelular } from "./useCelular";

const POR_PAGINA = 25;

type Filtro = EstadoPqrs | "todas";

// PQRS: lista de todas las solicitudes (las sin resolver primero) y su detalle
// estadoInicial: la lista ya filtrada (viene de "Requiere atención", en Inicio)
export default function PqrsSuperadmin({ estadoInicial = null }: { estadoInicial?: EstadoPqrs | null }) {
  const [abierta, setAbierta] = useState<string | null>(null);

  if (abierta) return <DetallePqrs radicado={abierta} onVolver={() => setAbierta(null)} />;
  return <ListaPqrs onAbrir={setAbierta} estadoInicial={estadoInicial} />;
}

function ListaPqrs({ onAbrir, estadoInicial }: { onAbrir: (radicado: string) => void; estadoInicial: EstadoPqrs | null }) {
  const { colors } = useAppTheme();
  const celular = useCelular();
  const [estado, setEstado] = useState<Filtro>(estadoInicial ?? "todas");
  const [pagina, setPagina] = useState(1);

  const { datos, cargando, error, recargar } = useCargar(
    (token, signal) =>
      listarPqrs(token, { estado: estado === "todas" ? "" : estado, pagina, limite: POR_PAGINA }, signal),
    `${estado}|${pagina}`,
  );

  const columnas: Columna<PqrsAdmin>[] = [
    {
      clave: "radicado",
      titulo: "Radicado",
      ancho: 2,
      render: (p) => <Text style={[styles.principal, { color: colors.textPrimary }]}>{p.radicado}</Text>,
    },
    {
      clave: "tipo",
      titulo: "Tipo",
      ancho: 1.4,
      render: (p) => <Text style={[styles.texto, { color: colors.textPrimary }]}>{TIPOS_PQRS[p.tipo] ?? p.tipo}</Text>,
    },
    {
      clave: "estado",
      titulo: "Estado",
      ancho: 1.8,
      render: (p) => (
        <View style={styles.insignia}>
          <InsigniaEstado {...ESTADOS_PQRS[p.estado]} />
        </View>
      ),
    },
    {
      clave: "mensaje",
      titulo: "Mensaje",
      ancho: 4,
      render: (p) => (
        <Text numberOfLines={2} style={[styles.texto, { color: colors.textSecondary }]}>
          {p.mensaje}
        </Text>
      ),
    },
    {
      clave: "de",
      titulo: "De",
      ancho: 2,
      render: (p) => (
        <Text numberOfLines={1} style={[styles.texto, { color: colors.textPrimary }]}>
          {p.nombre}
        </Text>
      ),
    },
    {
      clave: "fecha",
      titulo: "Recibida",
      ancho: 1.6,
      minimo: 112,
      render: (p) => <Text style={[styles.texto, { color: colors.textSecondary }]}>{formatearFecha(p.creadaEn)}</Text>,
    },
  ];

  const etiquetaPqrs = (p: PqrsAdmin) => `PQRS ${p.radicado}, ${ESTADOS_PQRS[p.estado].texto.toLowerCase()}`;

  // Celular: radicado y estado arriba, el mensaje en dos líneas y quién la envió; abre el detalle
  const tarjeta = (p: PqrsAdmin) => (
    <TarjetaLista
      key={p.radicado}
      titulo={p.radicado}
      subtitulo={`${TIPOS_PQRS[p.tipo] ?? p.tipo} · recibida ${formatearFecha(p.creadaEn)}`}
      insignia={<InsigniaEstado {...ESTADOS_PQRS[p.estado]} />}
      cuerpo={
        <Text numberOfLines={2} style={[styles.texto, { color: colors.textSecondary }]}>
          {p.mensaje}
        </Text>
      }
      datos={[{ dato: "De", valor: p.nombre }]}
      onPress={() => onAbrir(p.radicado)}
      etiqueta={etiquetaPqrs(p)}
      ayuda="Abre la PQRS para responderla"
    />
  );

  return (
    <View>
      <Encabezado
        titulo="PQRS"
        subtitulo={`Peticiones, quejas, reclamos y sugerencias. ${celular ? "Toca una para responder." : "Toca una fila para responder."}`}
      />
      <Chips
        // En el celular la fila se desplaza de borde a borde de la pantalla
        margenLateral={celular ? MARGEN_CELULAR : undefined}
        opciones={FILTROS_PQRS}
        valor={estado}
        onCambiar={(id) => {
          setEstado(id);
          setPagina(1);
        }}
      />
      <View style={styles.tabla}>
        <EstadoCarga cargando={cargando} error={error} hayDatos={datos !== null} onReintentar={recargar}>
          {datos ? (
            <>
              {celular ? (
                <ListaTarjetas vacio="No hay PQRS con ese filtro.">{datos.datos.map(tarjeta)}</ListaTarjetas>
              ) : (
                <Tabla
                  titulo="PQRS"
                  columnas={columnas}
                  filas={datos.datos}
                  clave={(p) => p.radicado}
                  etiquetaFila={etiquetaPqrs}
                  onFila={(p) => onAbrir(p.radicado)}
                  vacio="No hay PQRS con ese filtro."
                />
              )}
              <Paginacion total={datos.total} pagina={datos.pagina} limite={datos.limite} onCambiar={setPagina} />
            </>
          ) : null}
        </EstadoCarga>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabla: { marginTop: 16 },
  principal: { fontSize: 14, fontWeight: "bold" },
  texto: { fontSize: 14 },
  insignia: { alignSelf: "flex-start" },
});

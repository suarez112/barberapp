import { ComponentRef, ReactNode, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Tocable from "@/components/ui/Tocable";
import { useAppTheme } from "@/theme/ThemeProvider";

export type Columna<T> = {
  clave: string;
  titulo: string;
  // Ancho relativo de la columna
  ancho: number;
  // Ancho mínimo propio (ej. una fecha que no debe partirse); si no, sale del título
  minimo?: number;
  // Cifras: alineadas a la derecha, en encabezado y celdas
  numerica?: boolean;
  render: (fila: T) => ReactNode;
};

type Props<T> = {
  // Nombre de la tabla para lectores de pantalla (ej. "Negocios")
  titulo: string;
  columnas: Columna<T>[];
  filas: T[];
  clave: (fila: T) => string;
  // Qué se lee al llegar a una fila (para el lector de pantalla)
  etiquetaFila?: (fila: T) => string;
  onFila?: (fila: T) => void;
  // Si devuelve false, esa fila no se abre (ni con clic ni con Enter); por defecto todas se abren
  puedeAbrir?: (fila: T) => boolean;
  // Qué hace Enter en la fila, para el lector de pantalla (por defecto "Abre el detalle")
  ayudaFila?: string;
  vacio: string;
};

// Ancho mínimo de la tabla: por debajo se desplaza de lado dentro de su marco
const ANCHO_MINIMO = 860;
const RELLENO_FILA = 16;
const RELLENO_CELDA = 12;
// Ancho aproximado del título en mayúsculas (12 px, negrita, con espaciado): así nunca se parte
const anchoTitulo = (titulo: string) => Math.ceil(titulo.length * 9) + RELLENO_CELDA;

type Elemento = ComponentRef<typeof View>;

// Tabla de escritorio con roles de tabla. Es UNA sola parada de Tab: las flechas arriba/abajo
// (e Inicio/Fin) mueven el foco entre filas y Enter abre la fila (tabindex itinerante).
// Crece hasta llenar la columna; 860 px es solo el mínimo.
export default function Tabla<T>({
  titulo,
  columnas,
  filas,
  clave,
  etiquetaFila,
  onFila,
  puedeAbrir,
  ayudaFila = "Abre el detalle",
  vacio,
}: Props<T>) {
  const { colors } = useAppTheme();
  const [activa, setActiva] = useState(0);
  const refFilas = useRef<(Elemento | null)[]>([]);
  // Si la lista cambia (otra página o filtro), la fila activa vuelve a quedar dentro
  const indiceActivo = Math.min(activa, Math.max(0, filas.length - 1));

  const minimos = columnas.map((c) => Math.max(c.minimo ?? 0, anchoTitulo(c.titulo)));
  const anchoTabla = Math.max(ANCHO_MINIMO, minimos.reduce((s, m) => s + m, 0) + RELLENO_FILA * 2);
  const estiloCelda = (c: Columna<T>, i: number) => [
    styles.celda,
    { flex: c.ancho, minWidth: minimos[i] },
    c.numerica && styles.derecha,
  ];

  const mover = (destino: number) => {
    const i = Math.max(0, Math.min(filas.length - 1, destino));
    setActiva(i);
    (refFilas.current[i] as unknown as HTMLElement | null)?.focus();
  };

  const alTeclear = (e: { key: string; target: unknown; preventDefault: () => void }) => {
    // Solo cuando el foco está en una fila (no en un botón o interruptor dentro de ella)
    if (!refFilas.current.includes(e.target as Elemento)) return;
    const destino =
      e.key === "ArrowDown"
        ? indiceActivo + 1
        : e.key === "ArrowUp"
          ? indiceActivo - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? filas.length - 1
              : null;
    if (destino === null) return;
    e.preventDefault();
    mover(destino);
  };

  const celdas = (fila: T) =>
    columnas.map((c, i) => (
      <View key={c.clave} role="cell" style={estiloCelda(c, i)}>
        {c.render(fila)}
      </View>
    ));

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.contenedor}>
      <View
        role="table"
        aria-label={titulo}
        aria-rowcount={filas.length + 1}
        {...({ onKeyDown: alTeclear } as object)}
        style={[styles.tabla, { minWidth: anchoTabla, borderColor: colors.cardBorder, backgroundColor: colors.cardBg }]}
      >
        <View role="row" style={[styles.fila, styles.encabezado]}>
          {columnas.map((c, i) => (
            <View key={c.clave} role="columnheader" style={estiloCelda(c, i)}>
              <Text numberOfLines={1} style={[styles.titulo, c.numerica && styles.textoDerecha, { color: colors.textSecondary }]}>
                {c.titulo.toUpperCase()}
              </Text>
            </View>
          ))}
        </View>
        {filas.length === 0 ? (
          <View role="row" style={[styles.vacio, { borderColor: colors.cardBorder }]}>
            <Text role="cell" style={[styles.textoVacio, { color: colors.textSecondary }]}>
              {vacio}
            </Text>
          </View>
        ) : (
          filas.map((fila, i) => {
            const comun = {
              ref: (r: Elemento | null) => {
                refFilas.current[i] = r;
              },
              role: "row" as const,
              "aria-label": etiquetaFila?.(fila),
              // Tabindex itinerante: solo la fila activa entra al orden del Tab
              tabIndex: (i === indiceActivo ? 0 : -1) as 0 | -1,
              onFocus: () => setActiva(i),
            };
            return onFila && (puedeAbrir?.(fila) ?? true) ? (
              // Enter (o clic) en la fila abre su detalle
              <Tocable
                key={clave(fila)}
                {...comun}
                accessibilityHint={ayudaFila}
                onPress={() => onFila(fila)}
                style={[styles.fila, { borderColor: colors.cardBorder }]}
              >
                {celdas(fila)}
              </Tocable>
            ) : (
              <View key={clave(fila)} {...comun} style={[styles.fila, { borderColor: colors.cardBorder }]}>
                {celdas(fila)}
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // La tabla llena la columna; en ventanas angostas se desplaza dentro de su marco
  contenedor: { flexGrow: 1, minWidth: "100%" },
  tabla: { flexGrow: 1, borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  fila: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    paddingHorizontal: RELLENO_FILA,
    borderTopWidth: 1,
  },
  encabezado: { minHeight: 44, borderTopWidth: 0 },
  celda: { paddingRight: RELLENO_CELDA, justifyContent: "center" },
  derecha: { alignItems: "flex-end" },
  titulo: { fontSize: 12, fontWeight: "bold", letterSpacing: 0.8 },
  textoDerecha: { textAlign: "right" },
  vacio: { borderTopWidth: 1 },
  textoVacio: { padding: 24, textAlign: "center", fontSize: 14 },
});

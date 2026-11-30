import { PointerEvent, useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { formatearNumero, formatearPesos, formatearPesosCorto } from "../formato";
import { useColoresGrafico } from "./colores";
import { escalaLinda } from "./escala";
import { anchoTexto, ESTILO_SVG, TAM_ETIQUETA } from "./tipografia";

export type ColumnaDato = { etiqueta: string; valor: number; destacada?: boolean };

type Props = {
  datos: ColumnaDato[];
  // Resumen para lectores de pantalla; se le agregan los valores de cada columna
  descripcion: string;
  // "pesos": eje y valores abreviados ($2 M); "conteo": solo enteros
  formato?: "pesos" | "conteo";
  alto?: number;
};

const MARGEN = { der: 8, arriba: 22, abajo: 28 };

// Columnas dibujadas con SVG (el panel es solo web), todas del mismo color del tema. Si hay
// columna destacada (mejor mes o año) va en otro color y la tarjeta lo explica con su leyenda.
// Cada columna lleva su valor escrito encima; al pasar el ratón sale el valor exacto.
export default function GraficoColumnas({ datos, descripcion, formato = "pesos", alto = 240 }: Props) {
  const { colors } = useAppTheme();
  const { paleta } = useColoresGrafico();
  const [ancho, setAncho] = useState(0);
  const [activo, setActivo] = useState<number | null>(null);

  const alMedir = (e: LayoutChangeEvent) => setAncho(Math.floor(e.nativeEvent.layout.width));

  const enPesos = formato === "pesos";
  const corto = (v: number) => (enPesos ? formatearPesosCorto(v) : formatearNumero(v));
  const exacto = (v: number) => (enPesos ? formatearPesos(v) : formatearNumero(v));
  const { tope, marcas } = escalaLinda(Math.max(0, ...datos.map((d) => d.valor)), { enteros: !enPesos });
  // El margen izquierdo sale de la etiqueta más larga, para que ningún número se corte
  const izq = Math.max(...marcas.map((v) => anchoTexto(corto(v)))) + 14;
  const areaAncho = Math.max(0, ancho - izq - MARGEN.der);
  const areaAlto = alto - MARGEN.arriba - MARGEN.abajo;
  const base = MARGEN.arriba + areaAlto;
  const paso = datos.length ? areaAncho / datos.length : 0;
  const anchoColumna = Math.min(48, paso * 0.6);
  const y = (v: number) => base - (v / tope) * areaAlto;
  // El valor encima de cada columna solo si cabe sin pisar al vecino
  const caben = datos.every((d) => d.valor === 0 || anchoTexto(corto(d.valor)) <= paso - 4);

  const alMover = (e: PointerEvent<SVGSVGElement>) => {
    if (!datos.length || paso <= 0) return;
    const cuadro = e.currentTarget.getBoundingClientRect();
    const indice = Math.floor((e.clientX - cuadro.left - izq) / paso);
    setActivo(indice >= 0 && indice < datos.length ? indice : null);
  };

  const seleccion = activo !== null ? datos[activo] : null;
  const centro = (i: number) => izq + paso * i + paso / 2;
  const aLaIzquierda = activo !== null && centro(activo) > ancho / 2;
  // Con muchas columnas se escriben las etiquetas alternadas para que no se pisen
  const cadaCuantas = Math.max(1, Math.ceil(anchoTexto("sep 26") / Math.max(paso, 1) + 0.2));
  const valores = datos.map((d) => `${d.etiqueta}: ${exacto(d.valor)}`).join("; ");

  return (
    <View
      role="img"
      aria-label={`${descripcion}. ${valores}.`}
      onLayout={alMedir}
      style={{ height: alto }}
    >
      {ancho > 0 ? (
        <svg
          width={ancho}
          height={alto}
          aria-hidden
          onPointerMove={alMover}
          onPointerLeave={() => setActivo(null)}
          style={ESTILO_SVG}
        >
          {marcas.map((v) => (
            <g key={v}>
              <line x1={izq} x2={ancho - MARGEN.der} y1={y(v)} y2={y(v)} stroke={colors.cardBorder} strokeWidth={1} />
              <text
                x={izq - 6}
                y={y(v) + 4}
                textAnchor="end"
                fontSize={TAM_ETIQUETA}
                fontFamily="inherit"
                fill={colors.textSecondary}
              >
                {corto(v)}
              </text>
            </g>
          ))}
          {datos.map((d, i) => (
            <g key={`${d.etiqueta}-${i}`}>
              {d.valor > 0 ? (
                <>
                  <rect
                    x={centro(i) - anchoColumna / 2}
                    y={y(d.valor)}
                    width={anchoColumna}
                    height={base - y(d.valor)}
                    rx={3}
                    fill={d.destacada ? paleta[5] : paleta[0]}
                    opacity={activo === i ? 0.75 : 1}
                  />
                  {caben ? (
                    <text
                      x={centro(i)}
                      y={y(d.valor) - 6}
                      textAnchor="middle"
                      fontSize={TAM_ETIQUETA - 1}
                      fontFamily="inherit"
                      fontWeight={600}
                      fill={colors.textPrimary}
                    >
                      {corto(d.valor)}
                    </text>
                  ) : null}
                </>
              ) : null}
              {i % cadaCuantas === 0 ? (
                <text
                  x={centro(i)}
                  y={alto - 8}
                  textAnchor="middle"
                  fontSize={TAM_ETIQUETA}
                  fontFamily="inherit"
                  fontWeight={d.destacada ? "bold" : "normal"}
                  fill={d.destacada ? colors.textPrimary : colors.textSecondary}
                >
                  {d.etiqueta}
                </text>
              ) : null}
            </g>
          ))}
        </svg>
      ) : null}
      {seleccion && activo !== null ? (
        <View
          pointerEvents="none"
          style={[
            styles.globo,
            { backgroundColor: colors.headerBg, borderColor: colors.cardBorder },
            aLaIzquierda ? { right: ancho - centro(activo) + 10 } : { left: centro(activo) + 10 },
          ]}
        >
          <Text style={[styles.globoEtiqueta, { color: colors.textSecondary }]}>{seleccion.etiqueta}</Text>
          <Text style={[styles.globoValor, { color: colors.textPrimary }]}>{exacto(seleccion.valor)}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  globo: { position: "absolute", top: 8, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  globoEtiqueta: { fontSize: 12 },
  globoValor: { fontSize: 15, fontWeight: "bold", fontVariant: ["tabular-nums"] },
});

import { useAppTheme } from "@/theme/ThemeProvider";
import { COLORES_GRAFICOS } from "@/theme/paleta";

// Colores de los gráficos del superadmin (definidos en la paleta). Las series usan paleta[0];
// otro color solo cuando significa algo (ej. la columna destacada, explicada con su leyenda).

export function useColoresGrafico() {
  const { esOscuro } = useAppTheme();
  const paleta: readonly string[] = esOscuro ? COLORES_GRAFICOS.oscuro : COLORES_GRAFICOS.claro;
  return { paleta };
}

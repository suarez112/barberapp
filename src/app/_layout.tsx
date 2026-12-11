import ContenedorWeb from "@/components/layout/ContenedorWeb";
import AppProviders from "@/providers/AppProviders";
import { useMetaPagina } from "@/features/seo/useMetaPagina";
import { Stack, useGlobalSearchParams, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { Platform } from "react-native";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const ruta = usePathname();
  const { codigo } = useGlobalSearchParams<{ codigo?: string }>();

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.lang = "es";
    }
  }, []);

  // Título, descripción, dirección oficial y vista previa de cada ruta (solo web)
  useMetaPagina(ruta, typeof codigo === "string" ? codigo : null);

  // Ninguna pantalla usa la familia PlusJakartaSans_* (el texto sale con la fuente del sistema), así que
  // no se descargan sus 4 TTF (~380 KB) ni se bloquea el primer dibujo esperándolas.
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <AppProviders>
      <ContenedorWeb>
        <Stack screenOptions={{ headerShown: false }} />
      </ContenedorWeb>
    </AppProviders>
  );
}

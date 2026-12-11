import ContenedorWeb from "@/components/layout/ContenedorWeb";
import AppProviders from "@/providers/AppProviders";
import { useMetaPagina } from "@/features/seo/useMetaPagina";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts,
} from "@expo-google-fonts/plus-jakarta-sans";
import { Stack, useGlobalSearchParams, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { Platform } from "react-native";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const ruta = usePathname();
  const { codigo } = useGlobalSearchParams<{ codigo?: string }>();
  const [fuentesCargadas, errorFuentes] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.lang = "es";
    }
  }, []);

  // Título, descripción, dirección oficial y vista previa de cada ruta (solo web)
  useMetaPagina(ruta, typeof codigo === "string" ? codigo : null);

  useEffect(() => {
    if (fuentesCargadas || errorFuentes) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fuentesCargadas, errorFuentes]);

  if (!fuentesCargadas && !errorFuentes) {
    return null;
  }

  return (
    <AppProviders>
      <ContenedorWeb>
        <Stack screenOptions={{ headerShown: false }} />
      </ContenedorWeb>
    </AppProviders>
  );
}

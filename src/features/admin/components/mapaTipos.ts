import type { CentroMapa } from "@/utils/paisNegocio";

export type Punto = { latitude: number; longitude: number };

export type PropsMapa = {
  punto: Punto | null;
  // Vista inicial sin pin: el país del negocio (utils/paisNegocio.ts centroMapa)
  centroInicial: CentroMapa;
  // Sube cada vez que el pin llega desde el GPS
  centrar: number;
  onMover: (p: Punto) => void;
};

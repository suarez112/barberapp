import { useState } from "react";
import { retirarColchon } from "../panel/atrasDelSistema";
import LoginSuperadmin from "./LoginSuperadmin";
import PanelSuperadmin from "./PanelSuperadmin";
import { SesionSuperadmin } from "./api";
import { SuperadminProvider } from "./SuperadminContext";

// Panel del dueño de la plataforma (solo web, ruta /superadmin). La sesión vive en
// memoria: al cerrarla o recargar la página se vuelve al inicio de sesión.
export default function SuperadminScreen() {
  const [sesion, setSesion] = useState<SesionSuperadmin | null>(null);

  if (!sesion) return <LoginSuperadmin onEntrar={setSesion} />;
  return (
    // Al cerrar sesión (a mano, por inactividad o vencida) se quita la entrada extra del
    // historial que deja el panel para el botón atrás
    <SuperadminProvider
      token={sesion.token}
      correo={sesion.superadmin.correo}
      onSalir={() => {
        void retirarColchon();
        setSesion(null);
      }}
    >
      <PanelSuperadmin />
    </SuperadminProvider>
  );
}

# Panel superadmin (solo web, `/superadmin`)

## Cómo está aislado de móvil

`src/app/superadmin.tsx` importa el panel protegido con `process.env.EXPO_OS === "web"`, que Metro resuelve al compilar: los bundles de Android/iOS no contienen el panel (comprobado exportando ambos y buscando el texto) y `/superadmin` allí redirige a `/`. Un `superadmin.web.tsx` NO serviría: Expo Router incluye todo archivo de `src/app` en todas las plataformas.

## Estructura (`features/superadmin/`)

- `SuperadminScreen` (login o panel), `LoginSuperadmin` (correo, contraseña y código de 6 dígitos del autenticador, `POST /api/v1/superadmin/login`).
- `PanelSuperadmin`: menú lateral en escritorio (Inicio, Negocios, PQRS, Actividad, cambio de tema, "Cerrar sesión"; solo íconos bajo 900 px).
- Un archivo por sección: `InicioSuperadmin`, `NegociosSuperadmin` + `DetalleNegocio`, `PqrsSuperadmin` + `DetallePqrs`, `ActividadSuperadmin`.
- `api.ts` (todas las llamadas bajo `/api/v1/superadmin`), `useCargar.ts` (carga una lista con el token y conserva los datos previos mientras llega la siguiente página) y `components/` (`Tabla`, `Paginacion`, `ModalAccion`, `AccionNegocioModal`, `Ficha`, `EstadoCarga`, `Encabezado`).

## Sesión

El token del superadmin (1 hora) vive **solo en memoria** (`SuperadminProvider`): nunca se guarda con SecureStore ni en el almacenamiento del navegador, así que recargar la página pide el login de nuevo. Un 401 cierra la sesión (`cerrarSiVencio` / `avisarError`).

## Ingresos estimados

## Inicio

Orden: "Requiere atención" (`components/RequiereAtencion`: negocios que vencen en 7 días, PQRS recibidas + en proceso y cargos proporcionales pendientes, con acceso directo a Negocios o PQRS ya filtrados), la franja de cifras (`components/FranjaCifras`: sin cajas internas, color solo en Vencidos y Por vencer cuando no son cero), los ingresos y los gráficos. `InicioSuperadmin` carga resumen, estadísticas e ingresos una sola vez y se los pasa a cada sección.

Gráficos (`graficos/`): sin vista "Ver tabla"; cada uno tiene `role="img"` y un `aria-label` con todos sus valores, y los valores van escritos en el gráfico. Un solo color del tema (`paleta[0]`); otro color solo cuando significa algo (estado del negocio en "Negocios por estado", mejor mes/año con su leyenda). Las marcas del eje salen de `escala.ts` (paso 1, 2, 2,5 o 5 por potencia de 10; conteos en enteros; pesos abreviados). El `<svg>` fija la fuente de los `<Text>` y sus textos usan `fontFamily="inherit"`.

## Ingresos estimados

`IngresosSuperadmin` (`GET /api/v1/superadmin/ingresos`): la insignia "ESTIMADO" y la `nota` del backend van una sola vez, en el título de la sección (son la suma de precios de plan en cada activación, no pagos reales). Columnas por mes; "por año" se muestra como cifras mientras haya menos de 3 años. "Por número de profesionales" junta los ceros del final en una barra ("4 a 10 profesionales").

## Tablas y actividad

`components/Tabla`: roles `table`/`row`/`columnheader`/`cell`, una sola parada de Tab con flechas arriba/abajo, Inicio/Fin y Enter (tabindex itinerante), crece hasta llenar la columna (860 px es el mínimo) y los encabezados no se parten. Estados con `components/InsigniaEstado` (punto de color, fondo suave). Fechas: un solo formato, `formatearFecha` ("10 nov 2026 · 11:37"). `formato.ts` traduce acciones (`nombreAccion`, con respaldo legible para claves desconocidas), su detalle (`resumirDetalle`) y los actores del sistema (`nombreActor`: "pasarela:wompi" → "Pasarela de pagos (Wompi)").

## Acciones sobre negocios

Activar plan (período + motivo opcional; antes de confirmar muestra precio y nueva fecha de fin estimados con `vistaPreviaPlan.ts`, la misma regla del backend y los precios públicos de `GET /api/v1/planes`), Extender prueba (1-365 días, atajos +7/+15/+30; solo visible mientras `suscripcion.estadoGuardado` es `trial`), Suspender / Reactivar (motivo obligatorio más un `confirmar` final). El ejemplo del motivo cambia según la acción y al abrir la ventana el foco va al primer campo de texto. El backend registra cada una en el log de auditoría.

En el detalle, todo campo vacío se muestra "—" y el correo del administrador abre `mailto:` (`components/EnlaceContacto`, que también arma enlaces `wa.me` cuando haya teléfono: hoy el backend no lo envía).

## Reglas de datos

- Nunca mostrar nombres ni teléfonos de clientes aquí: el backend solo devuelve conteos por negocio.
- El panel no crea cuentas: el superadmin se crea en el backend con `npm run dev:crear-superadmin -- <correo>`.

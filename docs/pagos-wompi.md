# Pagos del plan con Wompi (solo web)

En Android e iOS no hay precios ni pagos: las pantallas de esta página redirigen a `/` fuera de la web. Los pagos manuales (Nequi, Bre-B, QR y comprobante por WhatsApp) ya no existen en la app ni en el backend.

## Flujo

1. `/pagar` (`features/pagos/PagarScreen.tsx` → `PagoPasarela.tsx`). Desde Planes ("PAGAR MI PLAN" cierra la ventana de planes y navega) llega `/pagar?profesionales=<n>&periodo=<mensual|anual>`: si ambos son válidos, la pantalla solo confirma (resumen + PAGAR). Entrando directo (correo, "INTENTAR OTRA VEZ", aviso antiguo) o con parámetros inválidos, el administrador elige profesionales (1 a 10) y periodo con los valores por defecto. En los dos casos el mínimo son los que ya atienden (`profesionalesCobrados`) y el máximo `maximoProfesionales`. El precio sale de `GET /api/v1/planes`.
2. `POST /api/v1/pagos/ordenes` con `{ profesionales, periodo }`. La respuesta 201 trae `urlPago` y la app abre esa dirección (checkout de Wompi). Errores que se muestran con el mensaje del servidor: 409 (menos profesionales de los que atienden, o negocio cancelado), 403 (negocio suspendido) y 503 (pagos sin configurar).
3. Wompi vuelve a `<URL_PAGOS>/<referencia>?id=<transacción>`. En la app esa ruta es `src/app/pagar/[referencia].tsx` → `ConfirmarPagoScreen.tsx`, así que `URL_PAGOS` del backend es **`https://agendality.com/pagar`**.
4. La pantalla llama `GET /api/v1/pagos/ordenes/:referencia/estado?id=...` (público, sin sesión). Responde `aprobado`, `pendiente` o `rechazado`. Si está pendiente reintenta sola con esperas crecientes (unos 50 s en total) y luego deja un botón para consultar a mano.
5. Aprobado: "IR A MI PANEL" abre el panel, que vuelve a pedir la suscripción. Rechazado: "INTENTAR OTRA VEZ" vuelve a `/pagar` y crea una orden nueva (el backend no limita las órdenes de Wompi por negocio).

## Pagar en otra pestaña (sin perder la sesión)

En web la sesión vive solo en memoria (no se guarda en `localStorage` ni `sessionStorage`, por seguridad). Para no perderla, "PAGAR" del plan, "SUMAR Y PAGAR", y "PAGAR"/"REINTENTAR" de Equipo abren la pasarela en **otra pestaña**:

- La pestaña se abre en blanco dentro del toque (`features/pagos/pestanaPago.ts`, antes de esperar al backend, para que el navegador no la bloquee) y recibe `urlPago` cuando llega. Si al final no hay pago (error, sin cargo, URL no `https://`) se cierra. Si el navegador la bloquea, se usa el flujo de siempre en la misma pestaña (al volver se pide iniciar sesión).
- La pestaña original muestra `PanelEsperaPago` ("Se abrió Wompi en otra pestaña. Esperando tu pago…", "YA PAGUÉ, VERIFICAR", "CANCELAR ESPERA") y consulta `GET /pagos/ordenes/:referencia/estado` de forma **escalonada** (`features/pagos/esperaPago.ts`): cada 4 s el primer medio minuto, cada 15 s hasta los 2 min y cada 45 s hasta los 10 min (unas 24 consultas). Motivo: el backend permite 30 consultas públicas del estado por IP cada 15 min (`limitadores.estadoPago`). Un 429 pausa la consulta automática; a los 10 min queda "agotado". Ambos dejan "YA PAGUÉ, VERIFICAR": consulta una vez y, si sigue pendiente o falla la red, se queda así (no reanuda la consulta automática). La consulta se detiene al cancelar, cerrar el panel o salir de la pantalla.
- Aprobado: Equipo se recarga y muestra el éxito (en el plan, "LISTO" abre el panel). Rechazado: "REINTENTAR" abre otra pestaña con un pago nuevo.
- La pestaña a la que vuelve Wompi (`/pagar/<referencia>`) avisa a la original por `BroadcastChannel` (`features/pagos/canalPago.ts`): solo la referencia y el id de la transacción, nada de sesión; la original vuelve a preguntar al backend. Si la original responde, la de regreso muestra "Ya puedes cerrar esta pestaña y volver a la app." y "CERRAR ESTA PESTAÑA" (`window.close()`, posible porque la abrió la app). Si no responde (se cerró), queda "IR A EQUIPO"/"IR A MI PANEL" con inicio de sesión.
- En la pestaña nueva no se guarda la marca de Equipo (`pagoProfesional:<referencia>`): la de regreso muestra el texto general del profesional y el nombre lo muestra el panel de la original. La marca solo se guarda en el respaldo de la misma pestaña.
- Pruebas: `features/pagos/esperaPago.test.mjs` (consulta periódica, parada, tiempo máximo, pausa por 429, verificar a mano en pausa y el aviso entre pestañas).

## Cargo de un profesional nuevo (Equipo)

Si agregar a alguien genera cargo proporcional, `POST /api/v1/equipo` responde `estado: "pendiente_pago"` y `pago` con `urlPago`; sin cargo, `estado: "activo"` y `pago: null`.

- La confirmación antes de crear dice el cargo y que el profesional "quedará activo cuando se confirme el pago" (botón "SUMAR Y PAGAR").
- Con `pago` y sin otra pestaña (ventana bloqueada), Equipo guarda en `localStorage` `pagoProfesional:<referencia>` = `{"tipo":"profesional"|"atencion","nombre":...}` (las marcas viejas eran solo el nombre) (`features/equipo/retornoPago.ts`) y abre `urlPago` (solo `https://`). Wompi vuelve al mismo `/pagar/<referencia>`: con esa marca, `ConfirmarPagoScreen` muestra el resultado del profesional (aprobado, pendiente o rechazado) y "IR A EQUIPO". Sin la marca (otro navegador) se ve el resultado general.
- En web la sesión vive en memoria: "IR A EQUIPO" pasa por `/login?volverA=equipo`, que al entrar abre `/admin?pestana=equipo` (o `/panel`). Equipo vuelve a pedir `GET /api/v1/equipo`.
- Los pendientes llegan al final de `GET /api/v1/equipo` (`pago` sin `urlPago`) y se guardan aparte de los barberos del negocio: no se editan ni aparecen en la agenda. Botones: "PAGAR"/"REINTENTAR" (`POST /equipo/:id/pago`, 404 y 409 recargan la lista) y "CANCELAR INVITACIÓN" (`DELETE /equipo/:id/invitacion`, con confirmación).
- Los errores muestran el mensaje del servidor; el 503 (pasarela sin configurar) también, y no crea nada: la ventana del formulario queda abierta.
- En Android e iOS no se habla de dinero: el pendiente dice "Pendiente de activación", sin monto ni botón de pago (solo cancelar).

## Empezar a atender clientes con cargo (atención pendiente de pago)

Si alguien del equipo pasa a atender clientes y eso tiene cargo, `PATCH /api/v1/equipo/:id` con `atiendeClientes: true` y `PUT /api/v1/equipo/yo-atiendo` responden `estado: "atencion_pendiente_pago"`, `atiendeClientes: false` y `pago` con `urlPago` (en "Yo también atiendo", dentro de `perfil`). Sigue activo en el equipo (entra y administra) pero no atiende ni aparece a los clientes.

- La confirmación dice el cargo y que "empezará a atender clientes cuando se confirme el pago" (botón "SUMAR Y PAGAR"). Después se sigue a la pasarela con la marca `tipo: "atencion"`.
- `GET /api/v1/equipo` y `GET /api/v1/equipo/yo-atiendo` traen la orden sin `urlPago`. Su tarjeta muestra "Atención pendiente de pago" (o "Pago rechazado"), el monto, "PAGAR"/"REINTENTAR" (`POST /equipo/:id/pago`) y "CANCELAR" (`DELETE /equipo/:id/invitacion`, con confirmación: sigue en el equipo sin atender). En el celular: "Pendiente de activación" y solo cancelar.
- Pasar a empleado a quien no atiende, si empezar a atender tiene cargo, responde 400 y se muestra su mensaje tal cual.
- `ConfirmarPagoScreen` decide los textos con `tipo` del estado público de la orden (`"plan"` | `"cargo_profesional"`) cuando venga; la marca del navegador queda de respaldo y da el nombre. Con `cargo_profesional` y sin marca se ve un texto general del profesional. Lógica en `features/equipo/pendientes.ts` (pruebas en `atencion.test.mjs`).

Estados de una orden: `pendiente`, `aprobada`, `rechazada` y `anulada`. Ya no hay "Pendiente de verificación" ni `motivoRevision`. Los avisos `pago_aprobado` y `pago_rechazado` ya no llegan, pero los antiguos se siguen mostrando en la campana.

## Probar en local con el sandbox de Wompi

Lo que cambia es la configuración del backend (sus variables van solo en su `.env`, nunca en este repo):

- `PROVEEDOR_PAGO=wompi`, las cuatro llaves `WOMPI_*` de **pruebas** (`pub_test_…`, `prv_test_…`, `test_events_…`, `test_integrity_…`) y `NODE_ENV=development`.
- `URL_PAGOS` con la dirección donde abres la web en tu PC más `/pagar`, por ejemplo `http://localhost:8081/pagar`.
- El webhook de Wompi es opcional para probar: al volver, la pantalla ya le pregunta el estado al backend, que lo confirma con Wompi. Para probarlo hace falta una URL pública hacia `/api/v1/pagos/webhook`.

# Pagos del plan con Wompi (solo web)

En Android e iOS no hay precios ni pagos: las pantallas de esta página redirigen a `/` fuera de la web. Los pagos manuales (Nequi, Bre-B, QR y comprobante por WhatsApp) ya no existen en la app ni en el backend.

## Flujo

1. `/pagar` (`features/pagos/PagarScreen.tsx` → `PagoPasarela.tsx`). Desde Planes ("PAGAR MI PLAN" cierra la ventana de planes y navega) llega `/pagar?profesionales=<n>&periodo=<mensual|anual>`: si ambos son válidos, la pantalla solo confirma (resumen + PAGAR). Entrando directo (correo, "INTENTAR OTRA VEZ", aviso antiguo) o con parámetros inválidos, el administrador elige profesionales (1 a 10) y periodo con los valores por defecto. En los dos casos el mínimo son los que ya atienden (`profesionalesCobrados`) y el máximo `maximoProfesionales`. El precio sale de `GET /api/v1/planes`.
2. `POST /api/v1/pagos/ordenes` con `{ profesionales, periodo }`. La respuesta 201 trae `urlPago` y la app abre esa dirección (checkout de Wompi). Errores que se muestran con el mensaje del servidor: 409 (menos profesionales de los que atienden, o negocio cancelado), 403 (negocio suspendido) y 503 (pagos sin configurar).
3. Wompi vuelve a `<URL_PAGOS>/<referencia>?id=<transacción>`. En la app esa ruta es `src/app/pagar/[referencia].tsx` → `ConfirmarPagoScreen.tsx`, así que `URL_PAGOS` del backend es **`https://agendality.com/pagar`**.
4. La pantalla llama `GET /api/v1/pagos/ordenes/:referencia/estado?id=...` (público, sin sesión). Responde `aprobado`, `pendiente` o `rechazado`. Si está pendiente reintenta sola con esperas crecientes (unos 50 s en total) y luego deja un botón para consultar a mano.
5. Aprobado: "IR A MI PANEL" abre el panel, que vuelve a pedir la suscripción. Rechazado: "INTENTAR OTRA VEZ" vuelve a `/pagar` y crea una orden nueva (el backend no limita las órdenes de Wompi por negocio).

## Cargo de un profesional nuevo (Equipo)

Si agregar a alguien genera cargo proporcional, `POST /api/v1/equipo` responde `estado: "pendiente_pago"` y `pago` con `urlPago`; sin cargo, `estado: "activo"` y `pago: null`.

- La confirmación antes de crear dice el cargo y que el profesional "quedará activo cuando se confirme el pago" (botón "SUMAR Y PAGAR").
- Con `pago`, Equipo guarda en `localStorage` `pagoProfesional:<referencia>` = nombre (`features/equipo/retornoPago.ts`) y abre `urlPago` (solo `https://`). Wompi vuelve al mismo `/pagar/<referencia>`: con esa marca, `ConfirmarPagoScreen` muestra el resultado del profesional (aprobado, pendiente o rechazado) y "IR A EQUIPO". Sin la marca (otro navegador) se ve el resultado general.
- En web la sesión vive en memoria: "IR A EQUIPO" pasa por `/login?volverA=equipo`, que al entrar abre `/admin?pestana=equipo` (o `/panel`). Equipo vuelve a pedir `GET /api/v1/equipo`.
- Los pendientes llegan al final de `GET /api/v1/equipo` (`pago` sin `urlPago`) y se guardan aparte de los barberos del negocio: no se editan ni aparecen en la agenda. Botones: "PAGAR"/"REINTENTAR" (`POST /equipo/:id/pago`, 404 y 409 recargan la lista) y "CANCELAR INVITACIÓN" (`DELETE /equipo/:id/invitacion`, con confirmación).
- Los errores muestran el mensaje del servidor; el 503 (pasarela sin configurar) también, y no crea nada: la ventana del formulario queda abierta.
- En Android e iOS no se habla de dinero: el pendiente dice "Pendiente de activación", sin monto ni botón de pago (solo cancelar).

Estados de una orden: `pendiente`, `aprobada`, `rechazada` y `anulada`. Ya no hay "Pendiente de verificación" ni `motivoRevision`. Los avisos `pago_aprobado` y `pago_rechazado` ya no llegan, pero los antiguos se siguen mostrando en la campana.

## Probar en local con el sandbox de Wompi

Lo que cambia es la configuración del backend (sus variables van solo en su `.env`, nunca en este repo):

- `PROVEEDOR_PAGO=wompi`, las cuatro llaves `WOMPI_*` de **pruebas** (`pub_test_…`, `prv_test_…`, `test_events_…`, `test_integrity_…`) y `NODE_ENV=development`.
- `URL_PAGOS` con la dirección donde abres la web en tu PC más `/pagar`, por ejemplo `http://localhost:8081/pagar`.
- El webhook de Wompi es opcional para probar: al volver, la pantalla ya le pregunta el estado al backend, que lo confirma con Wompi. Para probarlo hace falta una URL pública hacia `/api/v1/pagos/webhook`.

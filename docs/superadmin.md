# Panel superadmin (solo web, `/superadmin`)

## Cómo está aislado de móvil

`src/app/superadmin.tsx` importa el panel protegido con `process.env.EXPO_OS === "web"`, que Metro resuelve al compilar: los bundles de Android/iOS no contienen el panel (comprobado exportando ambos y buscando el texto) y `/superadmin` allí redirige a `/`. Un `superadmin.web.tsx` NO serviría: Expo Router incluye todo archivo de `src/app` en todas las plataformas.

## Estructura (`features/superadmin/`)

- `SuperadminScreen` (login o panel), `LoginSuperadmin` (correo, contraseña y código de 6 dígitos del autenticador, `POST /api/v1/superadmin/login`).
- `PanelSuperadmin`: desde 980 px (`ANCHO_PANEL_ANCHO`, el mismo corte del panel de Admin) menú lateral (Inicio, Negocios, Pagos, Precios, PQRS, Categorías, Actividad, cambio de tema, "Cerrar sesión"). Ingresos y Estadísticas no son secciones: van dentro de Inicio.
- Un archivo por sección: `InicioSuperadmin`, `NegociosSuperadmin` + `DetalleNegocio`, `PagosSuperadmin`, `PreciosSuperadmin`, `PqrsSuperadmin` + `DetallePqrs`, `ActividadSuperadmin`.
- `api.ts` (todas las llamadas bajo `/api/v1/superadmin`), `useCargar.ts` (carga una lista con el token y conserva los datos previos mientras llega la siguiente página) y `components/` (`Tabla`, `Paginacion`, `ModalAccion`, `AccionNegocioModal`, `Ficha`, `EstadoCarga`, `Encabezado`).

## Modo celular (menos de 980 px)

`useCelular()` (ventana < `ANCHO_PANEL_ANCHO`) decide el modo; desde 980 px todo se ve como en el computador.

- Cabecera de 56 px como la de Admin: ☰ "Menú del panel" (`BotonCabecera`), el nombre de la app y la sección actual, y `BotonTema`.
- `components/MenuSecciones`: hoja desde abajo (mismo estilo que `MenuCabecera`) con las secciones, la actual resaltada como en el menú lateral de Admin (`activoBg` + borde amarillo, ✓ y `aria-current`), el correo y "Cerrar sesión". Respeta el área segura de abajo, se cierra con Escape, tocando fuera o al elegir una sección; al abrir, el foco va a su título.
- El contenido usa 16 px de margen y deja libre el área segura de abajo.
- Listas (Negocios, Pagos, PQRS, Categorías, Actividad): en vez de `Tabla`, tarjetas apiladas a todo el ancho (`components/TarjetaLista` + `ListaTarjetas`, con su texto de lista vacía). Título y código arriba, insignia a la derecha y los mismos datos de la tabla en filas etiquetadas (`components/FilaDato`: si dato y valor no caben en una línea, el valor pasa abajo alineado a la derecha; correos y referencias largas se parten). En Negocios y PQRS toda la tarjeta es un botón (Enter o Espacio abren el detalle, con el foco unificado). En Categorías, "Editar" y "Desactivar/Reactivar" son botones de 44 px (en vez del interruptor) con la misma confirmación; "Nueva categoría" va a todo el ancho bajo el título. Pagos: filtros uno debajo del otro y "Re-sincronizar" al pie de la tarjeta.
- Detalle de negocio: nombre, código e insignia uno debajo del otro; Activar plan, Extender prueba y Suspender/Reactivar (o el aviso de cancelado) a todo el ancho, separados y de 44 px; las fichas en una columna. `Ficha` usa `FilaDato` en el celular (a 320 px "Administrador(a): Cuenta eliminada" ya no se sale) y con `apilada` muestra la Actividad reciente con fecha y acción arriba y el detalle debajo. El correo y el WhatsApp (`EnlaceContacto partir`) se pueden cortar después de "@" y de cada punto.
- Inicio: la franja de cifras va en 2 columnas parejas (los nombres de dos líneas reservan su alto para que los números queden alineados). `GraficoBarras` en el celular pone la etiqueta y el valor encima de la barra, que ocupa todo el ancho (antes la etiqueta tomaba hasta el 40 % y se cortaba con "…").
- Detalle de PQRS: radicado e insignia uno debajo del otro, "Quién la envió", el mensaje y el formulario en una columna a todo el ancho, y "Guardar" a todo el ancho.
- Ventanas (`ModalAccion`: Activar plan, Extender prueba, Suspender, Reactivar, Re-sincronizar y Nueva/Editar categoría): en el celular son hoja desde abajo con `VentanaFormulario` (como en Admin): alto según el contenido hasta el 70 % con scroll interno, área segura, X de 44 px, foco en el primer campo y sobre el teclado (`sobreTecladoWeb`); el fondo no la cierra. Desde 980 px siguen centradas. En los dos tamaños Escape la cierra al primer intento aunque el foco esté en un campo (`hooks/useEscapeCierra`: el campo de react-native-web detiene la tecla y el Modal a veces pierde la primera pulsación, así que se escucha en captura) y no la cierra si hay otra ventana abierta, como la lista de un `Desplegable`. `MenuSecciones` usa lo mismo.
- Login: en el celular el botón de tema va arriba en su fila, la tarjeta usa 20 px de relleno y el contenido se puede desplazar por encima del teclado (`useTecladoWeb`), así "Entrar" no queda tapado. El código de 6 dígitos ya abre el teclado numérico (`inputmode="numeric"`, `autocomplete="one-time-code"`).
- Los filtros en pastillas (`Chips` con `margenLateral`) se desplazan con el dedo de borde a borde de la pantalla; el buscador de Negocios ocupa todo el ancho. La paginación (`Paginacion`, botones de 44 px) no cambia.

## Sesión

El token del superadmin (1 hora) vive **solo en memoria** (`SuperadminProvider`): nunca se guarda con SecureStore ni en el almacenamiento del navegador, así que recargar la página pide el login de nuevo. Un 401 cierra la sesión (`cerrarSiVencio` / `avisarError`).

## Inicio

Orden: "Requiere atención" (`components/RequiereAtencion`: negocios que vencen en 7 días, PQRS recibidas + en proceso y "Cargos antiguos sin pagar del mes", con acceso directo a Negocios o PQRS ya filtrados), la franja de cifras (`components/FranjaCifras`: sin cajas internas, color solo en Vencidos y Por vencer cuando no son cero; si la última fila queda incompleta, sus cifras reparten todo el ancho, así a 360 px "Citas de hoy" ocupa la fila entera). "Cargos antiguos sin pagar del mes" es `cargosProporcionalesDelMes.pendientes` de `GET /superadmin/ingresos`: los cargos con estado `pendiente` creados en el mes actual. Con el cobro por la pasarela, un profesional nuevo se paga al agregarlo y su cargo nace `pagado`; los pendientes son del cobro anterior, no se cobran y se marcan pagados al activar o renovar el plan. Con cero no se muestra, los ingresos y los gráficos. `InicioSuperadmin` carga resumen, estadísticas e ingresos una sola vez y se los pasa a cada sección.

Gráficos (`graficos/`): sin vista "Ver tabla"; cada uno tiene `role="img"` y un `aria-label` con todos sus valores, y los valores van escritos en el gráfico. Un solo color del tema (`paleta[0]`); otro color solo cuando significa algo (estado del negocio en "Negocios por estado", mejor mes/año con su leyenda). Las marcas del eje salen de `escala.ts` (paso 1, 2, 2,5 o 5 por potencia de 10; conteos en enteros; pesos abreviados). El `<svg>` fija la fuente de los `<Text>` y sus textos usan `fontFamily="inherit"`.

## Ingresos

`IngresosSuperadmin` (`GET /api/v1/superadmin/ingresos`) muestra lo que manda el backend, sin recalcular montos. Con `estimado: false` son pagos reales (pasarela, transferencia y efectivo) y no lleva insignia; si el campo falta o es `true` (backend anterior) conserva la insignia "ESTIMADO". La `nota` del backend va una vez, bajo el título.

- "Cómo se pagó": barras con el monto de Pasarela, Transferencia y Efectivo (`porMetodo`, con cuántos pagos) y Cortesía escrita aparte, solo con la cantidad (no es ingreso).
- "Sin clasificar (estimado)": bloque aparte con borde punteado e insignia "NO SUMA AL TOTAL" (`sinClasificar`: ingresos antiguos sin método, al precio de lista). Nunca se suma al total real; no aparece si está en cero.
- Columnas por mes; "por año" se muestra como cifras mientras haya menos de 3 años. "Por número de profesionales" junta los ceros del final en una barra ("4 a 10 profesionales").

## Tablas y actividad

`components/Tabla`: roles `table`/`row`/`columnheader`/`cell`, una sola parada de Tab con flechas arriba/abajo, Inicio/Fin y Enter (tabindex itinerante), crece hasta llenar la columna (860 px es el mínimo) y los encabezados no se parten. Estados con `components/InsigniaEstado` (punto de color, fondo suave). Fechas: un solo formato, `formatearFecha` ("10 nov 2026 · 11:37"). `formato.ts` traduce acciones (`nombreAccion`, con respaldo legible para claves desconocidas), su detalle (`resumirDetalle`) y los actores del sistema (`nombreActor`: "pasarela:wompi" → "Pasarela de pagos (Wompi)").

## Acciones sobre negocios

Activar plan (período, "Cómo se pagó" y motivo opcional; antes de confirmar muestra precio y nueva fecha de fin estimados con `vistaPreviaPlan.ts`, la misma regla del backend y los precios públicos de `GET /api/v1/planes`). "Cómo se pagó" (`Desplegable` sin opción elegida) envía `metodoPago`: Transferencia y Efectivo piden "Monto cobrado" (`monto`, trae el precio de lista y se puede cambiar; debe ser mayor que 0) y "Referencia (opcional)" (`referenciaPago`, máximo 100); Cortesía no envía monto, muestra "$0" y "No cuenta como ingreso". El botón sigue apagado hasta elegir el método y un monto válido; la confirmación resume en una línea plan, periodo, negocio, método y monto. Los 400/409 del backend se muestran dentro de la ventana (`ModalAccion` prop `error`), Extender prueba (1-365 días, atajos +7/+15/+30; solo visible mientras `suscripcion.estadoGuardado` es `trial`), Suspender / Reactivar (motivo obligatorio más un `confirmar` final). El ejemplo del motivo cambia según la acción y al abrir la ventana el foco va al primer campo de texto. El backend registra cada una en el log de auditoría.

En el detalle, todo campo vacío se muestra "—" y el correo del administrador abre `mailto:` (`components/EnlaceContacto`). El WhatsApp del negocio usa `contacto.whatsappUrl` del backend tal cual (pestaña nueva, 44 px de alto); sin él, "—".

## Estados y vencimiento

Estados de un negocio (`estado` del backend), cada uno con nombre y color propios en `ESTADOS_NEGOCIO` (`formato.ts`; `estadoNegocio()` muestra uno desconocido con su nombre, en gris, nunca como "Vencido"): En prueba (azul), Activo (verde), Vencido (rojo), Suspendido (gris) y Cancelado (violeta, `colors.canceladoTexto` en `theme/paleta.ts`). Cancelado = el administrador eliminó su cuenta: el negocio está bloqueado aunque su fecha de fin sea futura. Suspendido manda sobre Cancelado. Los filtros de Negocios incluyen "Cancelados" (`estado=cancelado`); Vencidos y Por vencer ya no traen cancelados. El Inicio muestra `resumen.cancelados` en la franja de cifras (filas parejas: 5 + 4) y la barra "Cancelados" en "Negocios por estado"; las cifras por estado suman `totalNegocios`.

Lista y detalle traen `fechaFin` y `diasDesdeFin` (fecha de fin menos hoy). `vencimientoNegocio` (en `formato.ts`) decide el texto según el estado; solo En prueba y Activo llevan cuenta regresiva (`textoVencimiento`: negativo "Venció hace N días", 0 "Vence hoy", positivo "Vence en N días"; sin `diasDesdeFin` usa `diasRestantes`):

- Vencido: "Venció hace N días" (o solo "Vencido"), nunca "Vence en…".
- Cancelado: "Cancelado · pagado hasta 14 nov 2027" si la fecha de fin es hoy o futura, "Cancelado · terminó el 11 nov 2026" si ya pasó y solo "Cancelado" sin fecha. En la tabla, como la insignia ya dice Cancelado, la columna muestra "Pagado hasta" / "Terminó el" con la fecha debajo.
- Suspendido: "Suspendido", sin cuenta regresiva.

Se usa en la columna "Vencimiento" de Negocios, en la insignia del detalle (`detalle`, sin repetir el estado; hasta 2 líneas en celular), en la fila "Vencimiento" de la ficha Suscripción y en "Requiere atención".

En el detalle de un negocio con `suscripcion.estadoGuardado` "cancelada" (también si está suspendido) no aparecen Activar plan ni Extender prueba (el backend responde 409) y en su lugar se lee "Este negocio fue cancelado por su administrador". Suspender y Reactivar siguen: el backend los permite en un cancelado. "Administrador(a): Cuenta eliminada" va en gris, como dato y no como error.

## Actividad de pagos

`activar_plan` muestra su `detalle.pago` en una línea ("Transferencia · $60.000 · ref. 123456" o "Cortesía"). `resincronizar_pago` se lee "Re-sincronización de pago" con su `detalle.resultado` (ej. "Resultado: Error al consultar la pasarela"); `error_pasarela` tiene etiqueta propia por si llega como acción.

## Pagos

`PagosSuperadmin` (`GET /api/v1/superadmin/pagos?estado=&mes=&pagina=&limite=`): órdenes de la pasarela, de la más reciente a la más antigua. Filtros: Estado (`Desplegable`: Todos, Pendiente, Aprobada, Rechazada, Anulada) y Mes (`Desplegable` con "Todos los meses" y los últimos 24 meses, de `opcionesDeMes` en `fechasFiltro.ts`; envía `AAAA-MM`, y "Todos" no envía `mes`). Total "N pagos" y `Paginacion`.

- Desde 980 px de ventana: `Tabla` (Fecha, Negocio, Periodo, Monto, Estado, Referencia). Sigue siendo una sola parada de Tab: Enter en una fila no aprobada abre la re-sincronización (`puedeAbrir` / `ayudaFila` de `Tabla`); el botón "Re-sincronizar" de la fila es solo para el mouse (`focusable={false}`).
- Menos de 980 px: tarjetas (`TarjetaLista`) con los mismos datos y el botón al pie.
- "Re-sincronizar" (solo pagos no aprobados) abre `ModalAccion` con la explicación y llama `POST /pagos/:referencia/resincronizar`. El `mensaje` del backend se muestra arriba de la lista con su color (`activada` éxito; `ya_aprobada`, `pendiente`, `sin_registro` informativo; `rechazada`, `anulada` aviso) y la fila se reemplaza por el `pago` que devuelve. 404, 409, 502 y 503 muestran el mensaje del backend dentro de la ventana.

## Precios

`PreciosSuperadmin` (`GET /api/v1/superadmin/tarifas` → `{ vigente, programadas, historial, zonaHoraria }`). Las tarifas nunca se editan ni se borran: un cambio es una tarifa nueva (`POST /api/v1/superadmin/tarifas`).

- Arriba `Ficha` "Tarifa vigente"; debajo "Programadas" (solo si hay) e "Historial" (solo las `anterior`, la más reciente primero). Desde 980 px son `Tabla`; en el celular, `TarjetaLista`. Fechas con `formatearFechaEnZona` en la `zonaHoraria` del backend.
- "Nueva tarifa" abre `ModalAccion` con los valores de la vigente ya escritos. Precios con `CampoPrecio`; descuento escrito en % (`porcentajeADescuento`: 10 → 0.1, máximo 2 decimales en % = 4 en la fracción); "Desde": Ahora (sin `vigenteDesde`) o fecha (`SelectorDias`, desde hoy en la zona del backend, `hoyEnZona`) + hora (`Desplegable` cada 15 min), leídas en esa zona (`fechaHoraAIso`). `validarTarifa` rechaza un "Desde" anterior a ahora.
- "REVISAR" valida lo básico (`validarTarifa`: vacíos, formatos, cargo mínimo ≤ adicional) y lleva el foco al primer error. Luego un paso de confirmación con el resumen, el aviso de pagados/órdenes pendientes y, si rige ya, el aviso en naranja; "CREAR TARIFA" o "VOLVER".
- Un 400 vuelve al formulario y muestra el mensaje del backend tal cual arriba de los campos. Otros errores, con `avisarError`.
- En Actividad, `crear_tarifa` se llama "Crear tarifa" y su detalle resume la tarifa nueva (precios, descuento, mínimo, máximo y desde cuándo rige).
- Las cuentas puras están en `tarifas.ts` y se prueban con `npm test` (`tarifas.test.mjs`).

## Reglas de datos

- Nunca mostrar nombres ni teléfonos de clientes aquí: el backend solo devuelve conteos por negocio.
- El panel no crea cuentas: el superadmin se crea en el backend con `npm run dev:crear-superadmin -- <correo>`.

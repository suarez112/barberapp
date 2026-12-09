# Negocios de otros países (Colombia y Venezuela)

Un negocio es de Colombia (por defecto) o de Venezuela. Pagos, planes, precios y moneda siguen siendo solo de Colombia.

## País del negocio

- `utils/paisNegocio.ts` (sin imports, se prueba con `npm test`): `PAISES_NEGOCIO` (código, nombre y zona horaria que asigna el backend), `paisDeNegocio(negocio)` y `usaListaOficial(pais)`.
- `paisDeNegocio` usa `pais` cuando el backend lo envía (`GET /admin/empresa`, `GET /empresas/perfil/:codigo`). `/empresas/validar`, `/empresas/actual` y el superadmin solo traen `zonaHoraria`: ahí el país sale de la zona (`America/Caracas` → VE). Sin datos: Colombia.

## Registro

- Paso 2, sección Ubicación: desplegable "País" (Colombia o Venezuela; `CamposEmpresa` con `elegirPais`, solo en el registro). Cambiar de país borra la ubicación elegida.
- Colombia: departamento y municipio de la lista oficial (`GET /api/v1/ubicaciones`), como siempre.
- Venezuela (y cualquier país sin lista): dos campos de texto obligatorios, "Estado" (máx. 60) y "Ciudad o municipio" (máx. 100). Se envían en `departamento` y `ciudad`; el backend los guarda tal cual.
- `POST /cuentas/registro/empresa` lleva `pais` ("CO" o "VE"). La app no envía `zonaHoraria`: el backend la asigna según el país (VE → `America/Caracas`).
- En "Mi negocio" el país no se cambia; un negocio de Venezuela edita su estado y ciudad como texto.

## Etiquetas de ubicación

- `etiquetasUbicacion(pais)`: Colombia "Departamento" / "Municipio"; otro país "Estado" / "Ciudad". Las usan "Mi negocio" (`DatosNegocio`: filas y aviso de ubicación incompleta) y la ayuda de "Dirección" en `CamposEmpresa`.
- `textoUbicacion(partes, pais)`: une la ubicación con comas y, fuera de Colombia, agrega el país ("Caracas, Distrito Capital, Venezuela"). Lo usan la información del negocio en la reserva (`InfoNegocio`) y el superadmin (lista y detalle de negocios, país deducido de la zona). La gráfica del superadmin se llama "Top 5 departamentos o estados".

## Teléfonos

- `useTelefono(paisNegocio)`: la bandera arranca en el país del negocio (si llega después, el campo lo toma) y vuelve a él con `cargar(null)` y `limpiar()`. Sin negocio (cuenta de cliente) es Colombia, como el backend.
- Lo usan con el país del negocio: la reserva pública (`useReserva`), la nueva cita de la agenda (`NuevaCitaHoja`), el WhatsApp de "Mi negocio" (`DatosNegocio`) y el del registro (sigue al país elegido).
- La reserva pública ya tenía el selector de indicativo (la bandera de `CampoTelefono`, lista de `data/paises.ts`); ahora arranca en el país del negocio y se envía el `indicativo` del número validado.
- Venezuela: máscara `0414 123 4567` (sin el 0: `414 123 4567`) y placeholder "ej: 0414 123 4567"; el backend acepta el 0 inicial. Al mostrar: "+58 414 123 4567".
- `numeroParaWhatsApp` / `abrirWhatsApp` reciben el indicativo del negocio (agenda: `TarjetaCita`); el superadmin pasa "57" (plataforma).
- `TELEFONO_INVALIDO` ya no menciona Colombia.

## Mapa

- `centroMapa(pais)` (en `PAISES_NEGOCIO`): donde arranca el mapa de "Ubicación" (`MapaUbicacion.native.tsx`, prop `centroInicial`) cuando el negocio aún no tiene pin. Colombia: 4.6, -74.1, zoom 5 (como antes); Venezuela: Caracas, 10.48, -66.90, zoom 6. Con pin guardado se acerca al pin, igual que siempre. En la web no hay mapa (solo coordenadas).

## "Hoy" en la zona del negocio

- `utils/zonaHoraria.ts` (sin imports, prueba en `zonaHoraria.test.mjs`): `hoyEn(zona)` y `fechaEn(ms, zona)` dan "YYYY-MM-DD" en la zona IANA del negocio con `Intl`; si el motor no entiende la zona usan el desfase fijo (Bogotá -5, Caracas -4). Sin zona o con una inválida: `ZONA_PLATAFORMA` (America/Bogota).
- Reemplazan a `fechaColombiaISO` / `hoyColombiaISO` (restaban 5 horas fijas). Zona usada: `empresa.zonaHoraria` de `useNegocio()` (reserva pública, nueva cita, bloqueos, cartera, clientes), `cita.zonaHoraria` (reprogramar en "Mis citas") y `perfil.zonaHoraria` (`useRefrescoDiario` del panel del administrador).
- Se quedan en Bogotá: el Centro legal (`fechaEn(ms, ZONA_PLATAFORMA)`) y el superadmin (su propio `hoyEnZona`).
- Con la fórmula vieja un negocio de Caracas veía "ayer" entre las 00:00 y las 00:59 (hora de Caracas). Entre las 8 p. m. y medianoche la fórmula vieja acertaba; ahí fallaría usar la fecha UTC. La prueba cubre las dos ventanas y Bogotá.

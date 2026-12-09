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

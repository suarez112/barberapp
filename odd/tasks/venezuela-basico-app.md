# Venezuela básico (app)

Objective: a business from Venezuela can register and use bookings, agenda and team. Branch `feat/venezuela-basico-app` (from master), local commits only, one per point. Runner: `npm test` (node --test), `npx tsc --noEmit`, `npx expo lint`.

## Specs

- S1 REGISTRO: "agrega un selector de país (Colombia por defecto y Venezuela). Con Colombia, todo igual que hoy (lista oficial). Con Venezuela, en vez de las listas oficiales, dos campos de texto libre: "Estado" y "Ciudad o municipio" (máximo 60 y 100 caracteres, obligatorios). Envía el país al backend (comprueba cómo se manda hoy). Que la zona horaria del negocio quede en America/Caracas al elegir Venezuela, o confirma que el backend la asigna solo." — superseded for Venezuela by S6 (L4); the free text remains for countries other than CO and VE.
- S6 DESPLEGABLES VENEZUELA (L4): "reemplaza las cajas de texto "Estado" y "Ciudad o municipio" de Venezuela por DESPLEGABLES oficiales en cascada, igual que ya se hace para Colombia." Labels "Estado" and "Municipio"; Caracas help "Caracas: estado Distrito Capital, municipio Libertador (o el municipio de Miranda donde esté tu negocio)"; `useUbicaciones` per country (CO or VE) with separate cache; other countries keep free text; "Estado" and "Municipio" where a Venezuelan business location is shown; backend 400 messages under the field.
- S2 ETIQUETAS: "donde se muestre "Departamento" y "Municipio" (DatosNegocio, InfoNegocio, panel superadmin y los demás sitios ...), mostrar "Estado" y "Ciudad" si el negocio es de otro país. Sin romper Colombia."
- S3 TELÉFONOS: "el indicativo por defecto debe salir del país del negocio, no de PAIS_POR_DEFECTO fijo (hooks/useTelefono.ts, reservas/hooks/useReserva.ts, agenda, Mi negocio y WhatsApp). Máscara y ejemplo de número según el país (Colombia como hoy; Venezuela con ejemplo 0414 123 4567). Mensajes de error sin la palabra "Colombia". En whatsapp.ts no asumir 57: usar el del negocio. En la RESERVA PÚBLICA agrega un selector de indicativo (usa la lista de src/data/paises.ts) con el del negocio por defecto, y envía siempre el indicativo elegido para que un cliente de otro país pueda reservar."
- S4 MAPA: "que el mapa se centre según el país del negocio (Venezuela: Caracas, lat 10.48, lon -66.90). Colombia igual que hoy."
- S5 "HOY" POR ZONA: "fechaColombiaISO, hoyColombiaISO y sus 23 usos restan 5 horas fijas. Cámbialos para que usen la zona horaria del negocio (hoyEn(zona)), con America/Bogota solo cuando no haya negocio o zona. Lo de la plataforma y el superadmin se queda en Bogotá. Agrega una prueba que cubra Caracas entre las 8 p. m. y medianoche (donde hoy fallaría) y verifica Bogotá."
- Out of scope: payments, plans, prices, currency format, legal texts, Boton.tsx. No push.

## Tasks

- T1 S1 inline — registration country selector — done (commit 1)
- T2 S2 inline — location labels by country — done (commit 2)
- T3 S3 inline — phone default country, mask, WhatsApp, public booking — done (commit 3)
- T4 S4 inline — map center by country — done (commit 4)
- T5 S5 inline — today by business time zone + test — done (commit 5)
- T6 S6 inline — Venezuela official state/municipality dropdowns — done (b35ddfc)

## Log

- L1 (2026-12-09) User request: Venezuela basic support in the app, points 1-5 above, one local commit per point, verify at 360x672 and 1536 light/dark, full suite and web build.
- L2 Backend (feat/venezuela-basico 24d7560): registration accepts `pais` (default CO) and assigns `zonaHoraria` from `ZONA_POR_PAIS` (VE → America/Caracas) when not sent. `/empresas/validar` and `/empresas/actual` return `zonaHoraria` but not `pais`; `/admin/empresa` and `/empresas/perfil/:codigo` return both; superadmin returns only `zonaHoraria`. Where `pais` is missing the app infers it from the zone (America/Caracas → VE).
- L3 Evidence for S5: the old fixed -5h formula is correct for Caracas between 20:00 and 23:59 (it fails 00:00-00:59 Caracas time); taking the UTC date would fail 20:00-23:59. Test covers both windows and Bogotá.
- L4 (2026-12-10) User request: "reemplaza las cajas de texto "Estado" y "Ciudad o municipio" de Venezuela por DESPLEGABLES oficiales en cascada, igual que ya se hace para Colombia." Backend feat/venezuela-basico 7eb20a7 serves `GET /ubicaciones?pais=VE` (24 entities, 335 municipalities, uppercase names) and returns 400 "El estado no está en la lista oficial" / "La ciudad no es un municipio de ese estado" (first error only, no field path; the app maps the message to the field).
- L5 Verification T6: 97/97 tests, tsc and lint clean; browser at 360x672 and 1536, light and dark: registration CO unchanged, VE cascade (Distrito Capital → Libertador; Miranda clears the municipality), real VE registration and Mi negocio save accepted, public booking shows "LIBERTADOR, DISTRITO CAPITAL, Venezuela", 400 shown under the field (simulated in the page). PRUEBA account deleted; the closed business row remains (API cannot delete it). Native review lineage review-4d04230726563974 approved and acknowledged (reliability lens, 4 advisory findings).

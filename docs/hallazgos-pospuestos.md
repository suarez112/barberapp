# Hallazgos de revisión pospuestos

Comentarios de la revisión automática (CodeRabbit) del PR #40 que se dejaron para después. La línea es la de
ese PR y puede haberse movido. Donde dice "por confirmar", el problema exacto está en el comentario del PR:
aquí solo se anota qué hace ese código.

- `src/features/equipo/EquipoAdmin.tsx` ~469: al abrir la pasarela de un cargo (`llevarAPasarela`) y empezar la espera del pago (por confirmar).
- `src/features/equipo/usePendientes.ts`: consulta de pendientes de pago de GET /equipo (por confirmar).
- `src/features/pagos/esperaPago.ts` ~85: inicio de cada consulta del estado de la orden (por confirmar).
- Filtros de Negocios y PQRS del superadmin (por confirmar).
- `src/features/superadmin/PagosSuperadmin.tsx` ~77: lista de pagos por estado, mes y página (por confirmar).
- `src/features/superadmin/InicioSuperadmin.tsx` ~52: "Requiere atención" con vencimientos, PQRS y cargos del mes (por confirmar).
- `src/features/superadmin/IngresosSuperadmin.tsx` ~242: cifra "Ingreso promedio por negocio" (por confirmar).
- `src/features/superadmin/EstadisticasSuperadmin.tsx` ~95: gráfico "Citas por día" (por confirmar).
- `src/features/superadmin/PreciosSuperadmin.tsx` ~399: selector de fecha de una tarifa programada (por confirmar).
- `src/hooks/useEscapeCierra.ts` ~33: espera de 1 s para soltar la tecla Escape fuera de la página (por confirmar).
- `src/features/superadmin/tarifas.ts` ~57: el desfase de zona se recalcula por cambios de horario. No aplica: Colombia no tiene horario de verano.

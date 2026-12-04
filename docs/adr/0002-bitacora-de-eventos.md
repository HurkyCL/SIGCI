# ADR 0002: La bitácora de eventos es la fuente de verdad

- Estado: aceptada
- Fecha: 2026-12-04

## Contexto

En una emergencia de varias horas registran información al mismo tiempo varias personas (el CI, el
control de ERA, el encargado de recursos) desde distintas tablets, a veces sin conexión. Además, al
terminar hay que poder reconstruir quién decidió qué y a qué hora.

## Decisión

Cada acción se guarda como un **evento inmutable** (`ERA_INGRESO`, `MANDO_ASUMIDO`,
`FACTOR_REGISTRADO`…) con hora, autor y datos. El estado del incidente se obtiene aplicando los
eventos en orden (`proyectar(eventos, catalogo, hasta?)`). Nada se edita ni se borra: una corrección
es un evento nuevo.

En la base de datos, la tabla `eventos` tiene un trigger que rechaza `UPDATE` y `DELETE`, y las
tablas de consulta (`incidentes.fase`, `sectores`) se mantienen con triggers a partir de los
eventos.

## Por qué

- **Auditoría completa.** La bitácora del informe final es literalmente la lista de eventos.
- **Funciona sin conexión.** Cada tablet genera los ids de sus eventos; al reconectar los envía y el
  servidor los inserta con `on conflict do nothing`. Reenviar no duplica.
- **Viaje en el tiempo.** `proyectar(..., hasta)` reconstruye el estado en cualquier minuto: así
  funciona la barra de la demo y así se podrán revisar incidentes reales.
- **Tolerante a conflictos.** Si dos personas registran cosas incompatibles (dos salidas del mismo
  ingreso), la proyección no se cae: aplica lo que puede y lo informa en `inconsistencias`.

## Consecuencias

- Leer el estado exige proyectar. Con cientos de eventos por incidente es instantáneo; si llegara a
  pesar, se pueden guardar instantáneas cada cierto número de eventos.
- Los cambios de esquema de un evento deben ser compatibles hacia atrás o versionarse.

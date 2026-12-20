# Versiones

Cada versión cierra un sprint.

## v0.1.0 (2026-12-20): el tablero del CI

Primera versión publicada. El tablero funciona completo en modo demo, sin base de datos conectada.

### Qué trae

- **Tablero**: la escena por sectores, las cifras principales y las alertas de lo más urgente a lo
  menos urgente. Al tocar una alerta, SIGCI lleva a la vista donde se resuelve.
- **Mando**: traspaso de mando, periodos operacionales con objetivos, sectores y fase del incidente.
- **Control de ERA**: ingresos, reportes, salidas y emergencias, con el cilindro de cada integrante
  (4500 psi de 45 o 60 minutos). La hora de retorno se estima con un consumo supuesto de 60 L/min
  hasta el primer reporte y con el consumo real desde ahí.
- **Recursos**: carros por sector y personal con sus cilindros seguidos y horas continuas, con
  avisos de descanso y relevo.
- **Factores** externos e internos, con severidad y resolución.
- **Bitácora** que no se edita ni se borra, con hora, autor y la clave radial de cada registro según
  las claves del Cuerpo de Bomberos de Concepción. Sale como informe impreso.
- **Demo** de un 10-0-4 de seis horas (593 eventos) con un Cuerpo ficticio basado en la estructura
  de Concepción: 10 compañías, 28 carros con su nomenclatura y 143 voluntarios. Se puede pausar,
  adelantar, saltar a momentos clave y registrar acciones propias.
- **Manual de uso** con capturas comentadas de cada vista, y una bienvenida en la primera visita.
- **Esquema de base de datos** en Postgres con PostGIS: bitácora de solo inserción, estado
  calculado por disparadores y seguridad por filas según el rol de cada usuario.

### Calidad

- 30 pruebas del núcleo, 14 del simulador, pruebas SQL del esquema y 15 pruebas de punta a punta en
  un navegador real, en escritorio y en celular.
- Integración continua en GitHub Actions y publicación automática en Vercel.

### Próximos sprints

- Sprint 2: mapa táctico con sectores dibujados, posición de los carros y grifos con su estado.
- Sprint 3: base de datos conectada, cuentas por rol y sincronización en tiempo real entre tablets.

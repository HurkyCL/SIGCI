# Versiones

Cada versión cierra un sprint.

## v0.2.0 (2026-12-20): el mapa táctico

El CI ve la escena en planta: dónde está cada carro, de qué grifo saca agua, cómo se reparten los
sectores y dónde están las instalaciones del incidente.

### Qué trae

- **Vista Mapa**: sectores dibujados con el color y el borde de su zona, carros ubicados en la
  escena, la manguera de cada carro a su grifo, el viento y una escala. Se arrastra, se acerca y se
  aleja con el mouse, el dedo o el teclado. Funciona sin conexión y sin servicios de mapas externos.
- **Grifos con su estado**: operativo, baja presión, sin agua, dañado o sin verificar. Si un carro
  usa un grifo con problemas aparece una alerta que lleva al mapa, crítica si el grifo está sin
  agua.
- **Instalaciones del Sistema de Comando de Incidentes** con los nombres y símbolos del curso SCI
  de Bomberos de Chile: Puesto de Comando (PC), Área de Espera (E), Base (B), helipuntos numerados
  (H1, H2…) y Área de Concentración de Víctimas (ACV), además de accesos y peligros. Los carros y el
  personal disponibles quedan «en espera».
- **Croquis de la escena** en el informe impreso.
- **Demo** en la Ciudad Demo, ficticia, con 8 grifos: el G-02 pierde presión a los 22 minutos, el
  CI marca el peligro del colapso y establece una Base para los relevos en el segundo periodo
  (613 eventos).

### Cambios

- «En concentración» pasa a «En espera» y el puesto de mando pasa a Puesto de Comando, como en el
  curso SCI. La migración de base de datos convierte los datos y los eventos ya registrados.

### Calidad

- 46 pruebas del núcleo, 16 del simulador, pruebas SQL del esquema y 21 pruebas de punta a punta.
- Decisión registrada en el [ADR 0004](docs/adr/0004-mapa-tactico-en-svg.md): mapa en SVG propio.

### Próximos sprints

- Sprint 3: base de datos conectada, cuentas por rol y sincronización en tiempo real entre tablets.
- Más adelante: mapa sobre las calles de OpenStreetMap e importación de los grifos del Cuerpo.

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

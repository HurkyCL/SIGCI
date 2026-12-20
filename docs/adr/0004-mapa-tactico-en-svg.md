# ADR 0004: Mapa táctico dibujado en SVG

- Estado: aceptada
- Fecha: 2026-12-20

## Decisión

El mapa táctico es un **SVG en metros** dibujado por SIGCI, con una proyección local centrada en el
incidente (`apps/web/components/mapa/proyeccion.ts`). No usa una biblioteca de mapas ni teselas
externas. Sectores, carros, grifos, mangueras y puntos se dibujan desde el estado del incidente; el
mapa base (calles y construcciones) es una capa opcional.

La posición de un carro, el grifo al que está conectado, el estado de un grifo y los puntos marcados
son eventos de la bitácora (`UNIDAD_UBICADA`, `GRIFO_ESTADO`, `PUNTO_MARCADO`), igual que todo lo
demás. El área de un sector es un polígono GeoJSON dentro de `SECTOR_DEFINIDO`, el formato que
PostGIS guarda sin conversiones.

## Por qué

- **Funciona sin conexión.** En una emergencia no siempre hay datos móviles; un mapa que depende de
  descargar teselas queda en blanco justo cuando se necesita.
- **Se imprime.** El mismo componente dibuja el croquis del informe impreso.
- **Se usa con teclado y lector de pantalla.** Cada carro, grifo, sector y punto es un elemento con
  nombre accesible; el mapa se mueve con las flechas.
- **Se prueba.** Las pruebas de punta a punta tocan elementos por su identificador, sin depender de
  WebGL en un navegador sin pantalla.
- **La escala es la de la escena.** Unos cientos de metros: a esa escala, la proyección local y la
  distancia haversine coinciden con PostGIS (`grifos_cercanos`) a menos de un metro.

## Lo que queda pendiente

- **Mapa real de fondo.** Para un Cuerpo real, el SVG irá sobre teselas de OpenStreetMap guardadas
  en el dispositivo. Como el mapa ya trabaja con coordenadas reales, es agregar una capa debajo.
- **Grifos del Cuerpo.** La tabla `grifos` ya acepta `osm_id` para importar los hidrantes de
  OpenStreetMap (`emergency=fire_hydrant`); falta el script de importación.

## Alternativas descartadas

- **MapLibre GL o Leaflet.** Excelentes para mapas de ciudad, pero suman peso, dependen de teselas
  y de WebGL (MapLibre), y el croquis impreso necesitaría otro camino.

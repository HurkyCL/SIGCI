# SIGCI

**Sistema Integral de Gestión del Comandante del Incidente.** Un tablero para emergencias de larga
duración: quién está dentro y cuánto aire le queda, qué unidades hay y dónde, y qué está cambiando en
la escena. Todo en una pantalla y todo registrado.

**Demo en vivo: [sigci-iota.vercel.app/demo](https://sigci-iota.vercel.app/demo)**. ¿Primera vez? Lee el
[manual de uso](docs/manual.md).

[![CI](https://github.com/HurkyCL/SIGCI/actions/workflows/ci.yml/badge.svg)](https://github.com/HurkyCL/SIGCI/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-estricto-1f4e8c)
![Licencia MIT](https://img.shields.io/badge/licencia-MIT-1b2836)

![Tablero del CI durante una emergencia en el interior](apps/web/public/manual/escena.png)

## El problema

En un incendio que dura horas, el Comandante del Incidente decide con información dispersa entre la
radio, pizarras físicas y papeles. Las plataformas que usan hoy los Cuerpos de Bomberos en Chile se
concentran en **alertar y despachar**. SIGCI empieza donde terminan ellas: **en la escena, cuando el
incidente ya lleva horas.**

La regla de diseño es simple: el CI no tiene tiempo para escribir. Otros roles alimentan el sistema
(control de ERA, recursos) y el CI ve todo en un tablero y decide.

## Qué hace

| Módulo             | Qué resuelve                                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Control de ERA** | Registra ingresos con presión y hora. Estima cuándo debe salir cada equipo, recalcula con el consumo real de cada reporte y alerta por falta de reporte, reserva, aire excedido o emergencia.                 |
| **Mapa**           | Sectores dibujados por zona, carros con el grifo que usa cada uno, instalaciones del SCI (Puesto de Comando, Área de Espera, Base, helipuntos, ACV) y peligros. Avisa si un carro usa un grifo con problemas. |
| **Recursos**       | Unidades por sector, personal disponible, cilindros seguidos y horas continuas en escena. Avisa cuando alguien necesita descanso (un cilindro de 45 o 60 min, o dos de 30) o relevo.                          |
| **Factores**       | Clima, agua, estructura, tránsito, lesionados, fallas de material: externos e internos, con severidad y resolución.                                                                                           |
| **Mando**          | El CI asume o traspasa el mando, inicia periodos operacionales con objetivos, define sectores y cambia la fase del incidente.                                                                                 |
| **Bitácora**       | Todo queda registrado con hora, autor y clave radial, sin posibilidad de editar ni borrar. Informe imprimible.                                                                                                |

La **demo** reproduce un incendio ficticio de 6 horas en una bodega de neumáticos (855 eventos, 144
ingresos con ERA con cilindros de 45 y 60 minutos, una emergencia en el interior, un colapso de techumbre y un relevo de mando). Se
puede pausar, adelantar, saltar a momentos clave y registrar acciones propias. Si intervienes (por
ejemplo, sacas antes a un equipo), el simulador deja de manejar a esa persona o unidad.

![Control de ERA con un binomio que ingresa con cilindros de 45 y 60 minutos](apps/web/public/manual/inicio-era.png)

Las capturas del manual y de esta página se generan con `pnpm --filter @sigci/web capturas`
(después de `pnpm build`), así se mantienen al día con la interfaz.

## Cómo está hecho

```
sigci/
├── apps/web/              Next.js 16 + React 19 + Tailwind 4: el tablero
├── packages/core/         Dominio puro: eventos, cálculo de aire, alertas (sin dependencias)
├── packages/simulador/    Incidentes ficticios y deterministas para la demo y las pruebas
├── supabase/migrations/   Postgres + PostGIS: esquema, seguridad por filas, tiempo real
├── supabase/tests/        Pruebas SQL del esquema
└── docs/                  Alcance, cálculo de aire y decisiones de arquitectura (ADR)
```

```mermaid
flowchart LR
  ERA[Tablet de control de ERA] -- ERA_INGRESO, ERA_REPORTE --> B[(Bitácora de eventos)]
  REC[Tablet de recursos] -- UNIDAD_LLEGO, PERSONAL_ESTADO --> B
  CI[Tablet del CI] -- MANDO_ASUMIDO, FACTOR_REGISTRADO --> B
  B -- proyectar --> E[Estado del incidente]
  E -- calcularAlertas --> T[Tablero del CI]
```

Decisiones principales:

- **TypeScript en todo el proyecto.** Las reglas de aire y alertas son una sola implementación que
  corre en la tablet, en el servidor y en las pruebas. [ADR 0001](docs/adr/0001-typescript-en-todo-el-proyecto.md)
- **La bitácora de eventos es la fuente de verdad.** El estado se reconstruye a partir de los eventos:
  auditoría completa, viaje en el tiempo y sincronización sin conexión sin duplicados.
  [ADR 0002](docs/adr/0002-bitacora-de-eventos.md)
- **Postgres con PostGIS sobre Supabase.** Geografía de la escena, seguridad por filas según el rol y
  tiempo real entre tablets. [ADR 0003](docs/adr/0003-postgres-postgis-supabase.md)
- **Mapa táctico en SVG, en metros.** Funciona sin conexión, se imprime en el informe y se usa con
  teclado; queda listo para ponerle debajo un mapa real. [ADR 0004](docs/adr/0004-mapa-tactico-en-svg.md)
- **Una sola fuente de reglas.** El núcleo decide y la base copia solo lo que necesita; una prueba de
  contrato pasa la misma bitácora por TypeScript y por SQL y exige el mismo resultado.
  [ADR 0005](docs/adr/0005-una-sola-fuente-de-reglas.md)
- **Cada evento lleva la versión de su formato.** Los antiguos se traducen al leerlos y la bitácora
  queda como se escribió. [ADR 0006](docs/adr/0006-version-en-los-eventos.md)
- **Un registro dañado no deja a nadie sin tablero.** Los datos se validan al leerlos y lo que no
  calza queda a la vista para revisarlo. [ADR 0007](docs/adr/0007-validar-al-leer.md)

El detalle del modelo de aire, con fórmulas y ejemplos, está en
[docs/calculo-de-aire.md](docs/calculo-de-aire.md).

## Correrlo localmente

Requisitos: Node 22 y pnpm 10.

```bash
pnpm install
pnpm dev          # http://localhost:3000 y la demo en /demo
pnpm test         # pruebas del dominio, del simulador y de la base de datos (sin instalar Postgres)
pnpm typecheck
pnpm build && pnpm --filter @sigci/web e2e   # pruebas de punta a punta con Playwright
```

El esquema también se puede probar en un Postgres completo, como en la integración continua (requiere
Docker):

```bash
docker run -d --name sigci-db -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgis/postgis:16-3.4
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres ./scripts/probar-esquema.sh
```

Para regenerar `supabase/seed.sql` desde el simulador: `pnpm --filter @sigci/simulador seed`.

## Hoja de ruta

- [x] Dominio con control de ERA, recursos, factores, mando y bitácora
- [x] Simulador de un incidente de 6 horas y demo interactiva
- [x] Esquema Postgres + PostGIS con seguridad por rol, probado en CI
- [x] Descanso según el cilindro, personal con su unidad y registros por revisar
- [ ] Supabase: autenticación por rol y tiempo real entre tablets
- [x] Mapa táctico con sectores dibujados, carros, grifos con su estado y puntos clave
- [ ] Mapa real de fondo (OpenStreetMap) e importación de los grifos del Cuerpo
- [ ] Capa forestal: focos satelitales (NASA FIRMS) y viento (Open-Meteo)
- [ ] App instalable que funcione sin conexión
- [ ] SAMU y Carabineros como recursos del incidente

Ver [docs/alcance.md](docs/alcance.md). Lo que trae cada versión está en [CHANGELOG.md](CHANGELOG.md).

## Avisos

- Proyecto independiente de portafolio, **sin relación con VIPER ni con Bomberos de Chile**.
- Todos los nombres, direcciones y datos de la demo son **ficticios**.
- La demo usa un Cuerpo de Bomberos ficticio. Su estructura (10 compañías y 28 carros) y la
  nomenclatura de material mayor están basadas en información pública del Cuerpo de Bomberos de
  Concepción, sin representarlo.
- Los parámetros del control de ERA son de referencia y **deben validarse con un instructor** antes de
  cualquier uso real.

## In English

SIGCI is an incident-command board for long-duration fire incidents, built for Chilean volunteer fire
departments. It tracks breathing-apparatus (SCBA) entries and estimates each firefighter's remaining
air, manages units and crew rotation, logs hazards, and keeps an append-only event log as the single
source of truth. Built with strict TypeScript end to end (Next.js, a pure domain package and a
deterministic simulator), with Postgres + PostGIS and row-level security on Supabase.

## Licencia

[MIT](LICENSE)

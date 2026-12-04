# ADR 0001: TypeScript en todo el proyecto

- Estado: aceptada
- Fecha: 2026-12-04

## Contexto

SIGCI corre en varios lugares: la tablet del Comandante del Incidente, la del encargado del control
de ERA, el servidor y, más adelante, una app instalable que funcione sin conexión. Las reglas que
calculan el aire y deciden cuándo alertar son críticas para la seguridad: un error en una de ellas
puede dejar a alguien sin aviso dentro de una estructura.

## Decisión

Todo el proyecto se escribe en **TypeScript estricto** (`strict`, `noUncheckedIndexedAccess`), en un
monorepo con pnpm:

- `packages/core`: el dominio puro (eventos, cálculo de aire, alertas). No depende de React ni de
  la base de datos.
- `packages/simulador`: incidentes ficticios y deterministas para la demo y las pruebas.
- `apps/web`: Next.js (React) para el tablero.
- `supabase/`: esquema SQL de Postgres.

## Por qué

- **Una sola fuente de reglas.** El mismo `evaluarIngreso` calcula el aire en la tablet, en el
  servidor y en las pruebas. No hay dos implementaciones que puedan contradecirse.
- **El compilador atrapa errores de dominio.** Los eventos son una unión discriminada: si se agrega
  un tipo de evento y se olvida manejarlo, el código no compila (`never` en el `switch`).
- **Camino a móvil y sin conexión.** El núcleo se puede reutilizar tal cual en una PWA o en React
  Native, que es lo que necesita una emergencia donde se cae la red.
- **Ecosistema y empleabilidad.** Es el lenguaje más usado en desarrollo web y el que más se pide en
  ofertas de trabajo en Chile.

## Alternativas consideradas

- **Python** (FastAPI): excelente para simulación y análisis, pero obliga a escribir el frontend en
  otro lenguaje y a duplicar las reglas de aire en el cliente para funcionar sin conexión.
- **Go o Rust en el servidor**: más rendimiento del que este problema necesita, a cambio de mantener
  dos lenguajes y dos versiones del dominio.
- **Kotlin Multiplatform**: buena opción para apps nativas, pero con menos alcance en la web, que es
  por donde se muestra el proyecto.

## Consecuencias

- Los paquetes del monorepo se publican como TypeScript fuente; Next.js los transpila
  (`transpilePackages`).
- Si en el futuro se necesita análisis pesado (por ejemplo, optimizar la ubicación de recursos), se
  puede sumar un servicio en Python que lea la bitácora sin tocar el núcleo.

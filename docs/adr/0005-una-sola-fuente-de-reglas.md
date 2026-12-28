# ADR 0005: El núcleo es la única fuente de reglas

- Estado: aceptada
- Fecha: 2026-12-26

## Contexto

El estado del incidente se calcula en dos lugares. La app lo obtiene en TypeScript aplicando la
bitácora (`proyectar`, en `packages/core`). La base de datos mantiene además algunas tablas con un
trigger en SQL (`proyectar_evento`): la fase del incidente, los sectores, los carros y puntos del
mapa, y el estado de los grifos.

Son dos implementaciones de las mismas reglas, y nada comprobaba que coincidieran. Al compararlas
aparecieron 11 casos en que decían cosas distintas. Casi todos tenían la misma causa: el trigger
aplicaba los eventos según su orden de llegada. Si una tablet sin señal enviaba tarde un cambio de
fase, la base volvía a la fase anterior.

## Decisión

1. **Las reglas se definen en el núcleo.** Una regla nueva se escribe y se prueba primero en
   `packages/core`. El tablero siempre se calcula desde los eventos, nunca desde las tablas.
2. **La base guarda la bitácora y una copia mínima.** Solo mantiene tablas para lo que ella misma
   necesita: permisos (la fase decide si un incidente acepta eventos), búsquedas geográficas y el
   estado de los grifos, que sirve al próximo incidente.
3. **Manda la hora del evento, no la de llegada.** En un empate decide el orden de llegada
   (`secuencia`).
4. **Una prueba de contrato compara ambos cálculos.** `contrato-sql.test.ts` toma la misma bitácora,
   la pasa por el núcleo y por la base, y exige el mismo resultado. Lo hace con la demo cortada en
   varios minutos, con la demo recibida en desorden y con casos borde.
5. **Copiar nunca impide guardar.** Si un evento nombra un carro o un grifo desconocido, la base lo
   guarda igual en la bitácora y no lo muestra en el mapa.

## Por qué

- **El CI y la base no pueden decir cosas distintas.** Si alguien cambia una regla en un solo lado,
  la prueba falla antes de unir el cambio.
- **Se prueba en cualquier computador.** La base corre dentro de Node con PGlite, sin instalar
  Postgres ni Docker. Es parte de `pnpm test`. La integración continua prueba además el esquema en un
  Postgres 16 completo.

## Alternativas descartadas

- **Calcular todo en SQL.** El tablero dejaría de funcionar sin conexión.
- **Quitar las tablas derivadas.** Es lo más simple hoy, porque la app no las lee, pero la fase se
  necesita para los permisos y PostGIS para buscar por ubicación.

## Consecuencias

- Una regla que la base también copia se escribe dos veces. La prueba de contrato lo hace seguro,
  pero conviene agregar pocas.
- Al ubicar un carro, la base repasa todos sus eventos. Son pocas decenas por carro en un incidente
  de seis horas.

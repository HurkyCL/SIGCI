# ADR 0007: Los eventos se validan al leerlos

- Estado: aceptada
- Fecha: 2026-12-26

## Contexto

TypeScript protege solo el código propio. Los datos de un evento pueden llegar dañados desde otra
tablet, una versión con errores o una carga manual, y la base acepta cualquier JSON. Al dañar a
propósito un dato de cada tipo de evento, los 20 tipos podían detener el cálculo y dejar sin tablero
a todos los que miran el incidente.

## Decisión

1. **El núcleo revisa los datos antes de aplicarlos.** `formato.ts` define qué debe traer cada tipo.
   Lo que no cumple no se aplica y genera un aviso.
2. **La base guarda el evento igual, pero no lo copia.** `datos_validos()` repite las reglas de los
   siete tipos que la base copia a otras tablas (ADR 0005).
3. **Los avisos se ven.** Cada uno dice qué se quiso registrar, quién, a qué hora y por qué no calza,
   con nombres y no con identificadores. La pestaña Bitácora muestra cuántos hay.
4. **Se revisa la forma, no el criterio.** Una presión negativa es un dato dañado. Que un equipo
   salga con poco aire es información para el CI, y se aplica siempre.

## Por qué no rechazarlos al guardar

La tablet que envía el evento quedaría trabada reintentando, o lo perdería. En una emergencia es peor
perder un registro que guardarlo dañado: guardado, alguien se entera y puede corregirlo.

## Por qué no una librería como Zod

El núcleo no tiene dependencias y las reglas ocupan un archivo corto. Además, `objeto<T>()` exige una
regla por cada campo del tipo: si un evento gana un campo, el proyecto no compila hasta agregarla.

## Pruebas

- `datos-danados.test.ts` daña cada dato de cada tipo de evento, de ocho formas, y exige que el
  tablero siga calculándose y que haya un aviso.
- `contrato-sql.test.ts` hace lo mismo con los siete tipos que la base copia y exige que el núcleo y
  la base decidan igual.

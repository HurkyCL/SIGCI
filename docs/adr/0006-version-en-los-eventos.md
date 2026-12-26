# ADR 0006: Cada evento lleva la versión de su formato

- Estado: aceptada
- Fecha: 2026-12-26

## Contexto

La bitácora es de solo inserción (ADR 0002), pero el formato de los eventos cambia con el proyecto.
En la v0.2.0, «En concentración» pasó a «En espera» y las instalaciones del mapa tomaron los nombres
del curso SCI. Para que lo ya guardado siguiera sirviendo, una migración reescribió los eventos
antiguos: justo lo que la bitácora promete no hacer. Además, una tablet que vuelve a tener señal
puede enviar eventos escritos por una versión anterior de la app.

## Decisión

1. **Cada evento guarda su versión.** `VERSION_FORMATO` (`packages/core/src/eventos.ts`) indica la
   vigente de cada tipo. Un evento sin versión es del formato original, el 1.
2. **Se traduce al leer.** `leerEvento` (`packages/core/src/versiones.ts`) lleva los datos al formato
   vigente, un paso por versión. El resto del núcleo solo conoce el formato vigente.
3. **Lo guardado no se toca.** Ninguna migración vuelve a modificar la tabla `eventos` para cambiar
   datos.
4. **Un evento más nuevo que la app se informa y no se aplica.** Queda en la bitácora y aparecerá
   cuando la app se actualice. Interpretarlo a medias sería peor que avisar.

## Cómo cambiar un formato

1. Sube el número del tipo en `VERSION_FORMATO` y ajusta sus reglas en `formato.ts` (ADR 0007).
2. Agrega en `TRADUCTORES` el paso desde la versión anterior. Los pasos existentes no se borran.
3. Repite ambos en la base con una migración nueva: `version_formato()` y, si la base lee ese tipo,
   `datos_vigentes()` y `datos_validos()`.
4. Regenera el seed con `pnpm --filter @sigci/simulador seed`.

Las pruebas fallan si falta un traductor o si la versión de la base no coincide con la del núcleo.

## Alternativas descartadas

- **Seguir reescribiendo los eventos.** Rompe la promesa de la bitácora y no sirve para los eventos
  que llegan después de la migración.
- **Una sola versión para toda la app.** Obligaría a subir la versión de los 20 tipos cada vez que
  cambia uno.

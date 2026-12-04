# Cálculo de aire en el control de ERA

Este documento explica cómo SIGCI estima el aire de cada bombero bajo ERA y cuándo alerta. El código
está en [`packages/core/src/era.ts`](../packages/core/src/era.ts) y sus pruebas en
[`packages/core/test/era.test.ts`](../packages/core/test/era.test.ts).

> **Importante.** Los parámetros por defecto son de referencia. Antes de usar SIGCI en una emergencia
> real, un instructor del Cuerpo debe validarlos con los equipos y procedimientos que se usan allí.

## Modelo

Se aproxima el aire como gas ideal, lo que basta para estimar tiempos en la escena:

```
volumen de agua (L)  = aire libre del cilindro (L) / presión nominal (bar)
aire útil (L)        = (presión actual − presión de reserva) × volumen de agua
minutos hasta reserva = aire útil / consumo (L/min)
```

**Presión de retorno.** Es la presión a la que el equipo debe iniciar la salida. Por defecto se
guarda la mitad del aire útil para salir:

```
presión de retorno = reserva + (presión de ingreso − reserva) × 0,5
```

Con un cilindro NFPA cuya alarma de reserva está en el 33 % de la presión nominal, esto equivale a la
regla de los tercios: un tercio para entrar, un tercio para salir y un tercio de reserva.

**Consumo.** Hasta el primer reporte se usa un consumo supuesto (40 L/min). Desde el primer reporte
se usa el consumo real del bombero, medido entre su ingreso y su última lectura, y se recalculan las
horas de retorno y de reserva.

## Ejemplo

Cilindro EN de 6,8 L a 300 bar, reserva 55 bar, ingreso con 300 bar, sin reportes:

| Dato               | Cálculo                  | Resultado |
| ------------------ | ------------------------ | --------- |
| Aire útil          | (300 − 55) × 6,8         | 1.666 L   |
| Hasta la reserva   | 1.666 / 40               | 41,6 min  |
| Presión de retorno | 55 + 245 × 0,5           | 177,5 bar |
| Hasta el retorno   | (300 − 177,5) × 6,8 / 40 | 20,8 min  |

Si a los 10 minutos reporta 230 bar, su consumo real es 70 × 6,8 / 10 = 47,6 L/min y la hora de
reserva se adelanta al minuto 35.

## Niveles y alertas

| Nivel         | Cuándo                                                | Alerta                                                      |
| ------------- | ----------------------------------------------------- | ----------------------------------------------------------- |
| Trabajando    | Antes del aviso de retorno                            | Ninguna                                                     |
| Sale pronto   | Faltan 3 min o menos para el retorno                  | Información, agrupada por equipo                            |
| Debe salir    | Pasó la hora de retorno                               | Atención, una por equipo                                    |
| En reserva    | Pasó la hora estimada de reserva                      | Crítica, por persona                                        |
| Aire excedido | 3 min después de la reserva y sigue dentro            | Crítica, por persona: evaluar equipo de intervención rápida |
| Emergencia    | Declarada por el control de ERA                       | Crítica, por persona                                        |
| Sin reporte   | Más de 10 min sin informar presión (crítica al doble) | Por equipo                                                  |

Lo crítico se informa por persona porque cada vida cuenta por separado. Lo operativo se informa por
equipo porque el binomio entra, reporta y sale junto: así el CI no recibe dos alertas por cada
binomio.

## Parámetros configurables

Definidos en [`packages/core/src/config.ts`](../packages/core/src/config.ts):

| Parámetro                               | Valor por defecto |
| --------------------------------------- | ----------------- |
| Consumo supuesto                        | 40 L/min          |
| Fracción del aire útil para salir       | 0,5               |
| Intervalo de reporte                    | 10 min            |
| Margen antes de "aire excedido"         | 3 min             |
| Aviso previo al retorno                 | 3 min             |
| Cilindros seguidos antes de descanso    | 2                 |
| Horas continuas antes de sugerir relevo | 4 h               |

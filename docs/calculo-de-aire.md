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

**Consumo.** Hasta el primer reporte se usa un consumo supuesto de **60 L/min**. Desde el primer
reporte se usa el consumo real del bombero, medido entre su ingreso y su última lectura, y se
recalculan las horas de retorno y de reserva.

¿Por qué 60 L/min? Los minutos que aparecen en un cilindro ("30 minutos") se calculan con 40 L/min,
el ritmo de trabajo moderado de la norma NIOSH. En un incendio se respira bastante más: en una
simulación del Illinois Fire Service Institute (subir escaleras, avanzar con línea, búsqueda y
remoción en una cámara a 47 °C), el peak de ventilación promedio fue de unos 79 L/min, y a ese
ritmo un cilindro de 30 minutos dura entre 14 y 17. Como el valor supuesto solo se usa antes del
primer reporte, conviene que peque de conservador: avisa antes y nunca después. 60 L/min queda entre
ambas referencias. Cada Cuerpo puede ajustarlo.

## Cilindros de 4500 psi

Valores de las fichas técnicas de los fabricantes (3M Scott y MSA):

| Cilindro         | Aire libre       | Hasta la reserva a 60 L/min\* |
| ---------------- | ---------------- | ----------------------------- |
| 4500 psi, 30 min | 45 pie³ (1274 L) | 14 min                        |
| 4500 psi, 45 min | 65 pie³ (1841 L) | 21 min                        |
| 4500 psi, 60 min | 87 pie³ (2464 L) | 28 min                        |

\* Desde el cilindro lleno, con la alarma de reserva al 33 % de la presión (NFPA 1981, edición
2013). La norma NFPA 1970 de 2025, que reemplaza a la 1981, ajusta ese punto según el volumen del
cilindro: conviene revisarlo con el fabricante del equipo.

En el Cuerpo conviven los de 45 y 60 minutos, y SIGCI los ofrece primero al registrar un ingreso. La
demo mezcla ambos: una misma pareja puede entrar con cilindros distintos, y cada integrante tiene su
propia hora de retorno.

SIGCI parte del aire libre que declara el fabricante, no del volumen físico del cilindro: a 4500 psi
el aire no se comprime como un gas ideal, y el aire libre ya lo considera.

## Ejemplo

Para que las cuentas sean fáciles de seguir, el ejemplo usa 40 L/min (el ritmo de la norma NIOSH).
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

## Descanso

La regla suma los minutos nominales de los cilindros usados (aire libre dividido por 40 L/min, el
consumo con que se define su duración) desde el último descanso completo. Al llegar a 45 pide
descansar: se cumple con un cilindro de 45 o de 60, o con dos de 30, como en NFPA 1584.

- El descanso cuenta si dura al menos 20 minutos. Uno más corto no reinicia los conteos.
- SIGCI avisa, pero no impide volver a entrar: decide el CI.
- La norma también pide descansar tras 40 minutos de trabajo intenso sin ERA. SIGCI no lo mide.

## Parámetros configurables

Definidos en [`packages/core/src/config.ts`](../packages/core/src/config.ts):

| Parámetro                               | Valor por defecto |
| --------------------------------------- | ----------------- |
| Consumo supuesto                        | 60 L/min          |
| Fracción del aire útil para salir       | 0,5               |
| Intervalo de reporte                    | 10 min            |
| Margen antes de "aire excedido"         | 3 min             |
| Aviso previo al retorno                 | 3 min             |
| Minutos de cilindro antes de descanso   | 45 min            |
| Descanso mínimo para que cuente         | 20 min            |
| Horas continuas antes de sugerir relevo | 4 h               |

## Fuentes

- 3M Scott, folleto de cilindros de carbono: volúmenes de 45, 65 y 87 pie³ (1274, 1841 y 2464 L) para
  4500 psi, con duración nominal calculada a 40 L/min.
- MSA, especificaciones de cilindros G1 para 4500 psi.
- Kesler, Horn y Smith, "Physiological Response to Firefighting: Air Consumption and Work Output",
  Fire Engineering, abril de 2024.
- NIOSH, regla final de 2013 sobre el indicador de fin de servicio (42 CFR 84.83), que cita el
  cambio de NFPA 1981 a una alarma al 33 %.

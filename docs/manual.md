# Manual de uso de SIGCI

SIGCI es el tablero del Comandante del Incidente (CI) para emergencias de larga duración. Muestra en
una pantalla quién está dentro y cuánto aire le queda, qué carros hay y dónde, quién necesita
descanso y qué está cambiando en la escena. Todo lo que se registra queda en una bitácora con hora y
autor.

Este manual explica qué hay en cada parte de la pantalla y cómo hacer las tareas más comunes. Si
es tu primera vez, lee primero [Cómo está organizada la pantalla](#cómo-está-organizada-la-pantalla).

## La demo

La demo reproduce un incendio ficticio de seis horas en una bodega de neumáticos (clave 10-0-5).
Las personas, la dirección y el Cuerpo de Bomberos son inventados; la estructura de compañías y la
nomenclatura de los carros están basadas en las del Cuerpo de Bomberos de Concepción.

La barra oscura de arriba controla la demo y no existe en el uso real:

- **Pausar o reanudar** con el botón de la izquierda.
- **Cambiar la velocidad**: ×1 es tiempo real; ×60 avanza un minuto por segundo.
- **Mover la barra** para ir a cualquier minuto.
- **Ir a un momento clave**: la emergencia en el interior, el colapso de techumbre, un equipo sin
  reporte, el relevo de mando o el fin del incendio.

Puedes registrar tus propias acciones: quedan en la bitácora como cualquier otro registro. Si
intervienes algo (por ejemplo, sacas antes a un equipo), la demo deja de manejar a esa persona o
carro. Si retrocedes a un momento anterior a tu acción, vuelves a ver la demo original.

## Cómo está organizada la pantalla

La pantalla tiene tres partes que siempre están a la vista:

- **El encabezado del incidente**, arriba: la clave y el nombre del incidente, la dirección, quién
  es el CI, el periodo operacional vigente, el tiempo desde la alarma, la hora y la fase (activo,
  controlado, extinguido o cerrado).
- **El panel de alertas**, a la izquierda: lo que requiere atención, de lo más urgente a lo menos
  urgente. Al tocar una alerta, SIGCI te lleva a la vista donde se resuelve. En el celular, las
  alertas aparecen arriba del contenido.
- **Las pestañas**: cada una corresponde a una tarea. Debajo de las pestañas hay una línea que dice
  para qué sirve la vista en la que estás.

Los colores siempre van acompañados de un ícono y un texto:

| Color    | Significa                                                   |
| -------- | ----------------------------------------------------------- |
| Rojo     | Crítico: hay una vida en riesgo o algo que no puede esperar |
| Naranjo  | Hay que actuar ahora, por ejemplo, un equipo que debe salir |
| Amarillo | Atención: algo se acerca a un límite                        |
| Verde    | Normal                                                      |
| Gris     | Información o fuera de servicio                             |

## Quién usa cada vista

SIGCI está pensado para que el CI no tenga que escribir: otros roles alimentan el sistema y el CI
mira y decide.

| Rol                      | Qué registra                                                 | Vistas que usa                     |
| ------------------------ | ------------------------------------------------------------ | ---------------------------------- |
| Comandante del Incidente | Mando, periodos, objetivos, sectores, fase, factores y notas | Tablero, Mando, Factores, Bitácora |
| Control de ERA           | Ingresos, reportes de presión, salidas y emergencias         | Control de ERA                     |
| Recursos                 | Llegadas, estados de carros y personal, descansos y relevos  | Recursos, Factores                 |

## Tablero

La escena completa de un vistazo. Es la vista del CI.

- **Cifras de arriba**: personas bajo ERA, personas disponibles para ingresar (en concentración y
  sin descanso pendiente), personal en escena, carros en escena y cilindros consumidos.
- **Una columna por sector**, ordenadas de la zona caliente a la fría. Cada columna muestra los
  carros asignados con su tarea y las tarjetas de los equipos que están dentro.
- **Reserva**: los carros en el área de concentración o fuera de servicio y cuántas personas están
  descansando.

Cada **tarjeta de equipo** muestra el código del equipo (por ejemplo, E-18), cuánto tiempo lleva
dentro, el estado del equipo, la hora de retorno y, por cada integrante, la presión estimada, una
barra con el aire útil que le queda y su consumo. El borde izquierdo toma el color del integrante
en peor situación. Una emergencia activa hace pulsar la tarjeta.

## Mando

Todo lo que define cómo se conduce la emergencia. La usa el CI.

**Traspasar el mando.** Elige a quién queda a cargo (primero aparecen comandantes, capitanes y
tenientes), escribe el motivo si quieres y toca _Registrar traspaso_. El encabezado cambia de
inmediato y el historial de mando queda abajo, con la hora de cada traspaso.

**Iniciar un periodo operacional.**

1. Elige la duración: 1, 2, 4 o 12 horas.
2. Escribe los objetivos, uno por línea, en orden de prioridad.
3. Toca _Iniciar el periodo_.

El periodo anterior se cierra solo. Quince minutos antes de que termine, SIGCI avisa para preparar
el siguiente.

**Definir un sector.** Escribe el nombre, elige la zona (caliente, tibia o fría) y toca _Agregar
sector_. El sector aparece como columna en el Tablero y se puede elegir al registrar ingresos.

**Cambiar la fase del incidente**: activo, controlado, extinguido o cerrado. Cerrar pide
confirmación: con el incidente cerrado se apagan las alertas y, con la base de datos conectada,
nadie puede agregar registros.

## Control de ERA

Ingresos, reportes y salidas de cada equipo, con el aire estimado de cada bombero. La usa el
encargado del control de ERA en el acceso a la zona caliente.

**Registrar un ingreso.**

1. Elige al integrante 1 y anota su presión de ingreso en bar y su cilindro (de 45 o 60 minutos).
   En la lista aparece cuántos cilindros seguidos lleva cada persona.
2. Si entra un binomio, elige al integrante 2 y anota su presión. Su cilindro parte igual al del
   integrante 1; cámbialo si lleva otro.
3. Revisa el código del equipo (SIGCI sugiere el siguiente), el sector y la tarea.
4. Toca _Registrar ingreso_.

**Durante el trabajo**, cada integrante tiene tres acciones:

- _Reporte_: anota la presión que informó por radio. SIGCI recalcula su aire con el consumo real.
- _Salida_: anota la presión con la que salió.
- _Emergencia_: declara que está en problemas. Se resuelve con _Resolver emergencia_.

Los equipos se ordenan por urgencia. Debajo aparecen las últimas salidas, con el tiempo dentro, la
presión de salida y el consumo real de cada persona.

**Cómo se estima el aire.** Con la presión y el tipo de cilindro, SIGCI calcula cuánto aire útil
queda sobre la reserva y cuánto dura con el consumo del bombero. Hasta el primer reporte usa un
consumo supuesto de 60 L/min; desde el primer reporte, el consumo real. La salida debe iniciarse al
gastar la mitad del aire útil con que se ingresó. El detalle, con fórmulas y fuentes, está en
[Cálculo de aire](calculo-de-aire.md).

| Estado del equipo | Cuándo                                              |
| ----------------- | --------------------------------------------------- |
| Trabajando        | Todavía no llega la hora de retorno                 |
| Sale pronto       | Faltan 3 minutos o menos para la hora de retorno    |
| Debe salir        | Pasó la hora de retorno                             |
| En reserva        | Se estima que alguien llegó a la presión de reserva |
| Aire excedido     | Pasaron 3 minutos desde la reserva y sigue dentro   |
| Emergencia        | El control de ERA declaró una emergencia            |

## Recursos

Carros y personal en la escena. La usa el encargado de recursos.

**Carros en escena.** Cada fila muestra el código, el tipo, la compañía, el estado, el sector y la
tarea, la hora de llegada y el tiempo en escena. Cambia el estado para asignar un carro a un sector,
dejarlo en reserva (en concentración), marcarlo fuera de servicio o retirarlo. Para registrar un
carro que llega, elígelo en _Registrar llegada_: llega con su dotación.

**Personal.** Cada fila muestra el tiempo continuo en escena, los cilindros seguidos sobre el total
y el tiempo total bajo ERA. Un triángulo marca a quien necesita descanso (2 cilindros seguidos) o
relevo (4 horas continuas). Enviar a alguien a descanso reinicia ambos conteos. Los filtros de
arriba muestran solo a los disponibles, a los que están descansando o a los que requieren descanso
o relevo.

## Factores

Lo que cambia la emergencia. Cualquier rol puede registrarlos.

- **Externos**: clima, agua, estructura, materiales peligrosos, tránsito, evacuación.
- **Internos**: dotación, fallas de material mayor, lesionados, comunicaciones.

Para registrar uno, elige la categoría, el origen, la severidad y, si corresponde, el sector, y
describe qué está pasando. Los factores activos aparecen en el panel de alertas con su severidad.
Al resolver uno puedes anotar cómo se resolvió; queda en la lista de resueltos con su duración.

## Bitácora

Todo lo registrado, con hora y autor. Nada se borra ni se edita: una corrección es un registro
nuevo.

- **Agregar una nota**: una orden, una comunicación o una decisión que deba quedar escrita.
- **Filtrar** por mando, recursos, ERA, factores o notas.
- **Imprimir informe**: genera un informe con el mando, los periodos y sus objetivos, los recursos,
  los factores y la bitácora completa. Desde el diálogo de impresión se puede guardar como PDF.

Los ingresos, reportes y salidas de un mismo equipo registrados juntos aparecen en una sola línea.
Si dos registros son incompatibles (por ejemplo, la salida de alguien que ya había salido), SIGCI
los conserva y los informa arriba de la lista en vez de descartarlos.

## Alertas

| Alerta                       | Severidad                                | Qué hacer                                                |
| ---------------------------- | ---------------------------------------- | -------------------------------------------------------- |
| Emergencia de un bombero     | Crítica                                  | Activar el procedimiento de rescate de bomberos          |
| Aire excedido                | Crítica                                  | Evaluar activar al equipo de intervención rápida         |
| En reserva                   | Crítica                                  | Confirmar que el equipo está saliendo                    |
| Sin Comandante del Incidente | Crítica                                  | Registrar quién asume el mando                           |
| Equipo sin reporte           | Atención; crítica al doble del intervalo | Pedir presión por radio                                  |
| Equipo debe salir            | Atención                                 | Ordenar la salida                                        |
| Factor                       | La del factor                            | Revisar el factor en la vista Factores                   |
| Equipos salen pronto         | Información                              | Preparar el relevo                                       |
| Descanso                     | Atención                                 | Enviar a descanso a quienes llevan 2 cilindros seguidos  |
| Relevo                       | Atención                                 | Planificar el relevo de quienes llevan 4 horas continuas |
| Sin carros de reserva        | Atención                                 | Evaluar pedir refuerzos                                  |
| Fin del periodo operacional  | Información; atención si venció          | Preparar o iniciar el siguiente periodo                  |

## Valores por defecto

Todos se pueden configurar por Cuerpo y deben validarse con un instructor antes de cualquier uso
real.

| Parámetro                                | Valor                                                                                                          |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Consumo supuesto hasta el primer reporte | 60 L/min                                                                                                       |
| Aire útil que se guarda para salir       | La mitad                                                                                                       |
| Intervalo de reporte                     | 10 minutos                                                                                                     |
| Margen antes de "aire excedido"          | 3 minutos                                                                                                      |
| Aviso antes del retorno                  | 3 minutos                                                                                                      |
| Cilindros seguidos antes de descanso     | 2                                                                                                              |
| Horas continuas antes de sugerir relevo  | 4                                                                                                              |
| Aviso antes del fin del periodo          | 15 minutos                                                                                                     |
| Cilindros de la demo                     | 4500 psi de 45 minutos (1841 L) y de 60 minutos (2464 L), reserva al 33 %. La 3ª, la 4ª y la 7ª usan los de 60 |

## Nomenclatura de material mayor

El código de un carro es la letra de su tipo seguida del número de su compañía: B-1 es el carro
bomba de la Primera Compañía. La demo usa las letras del Cuerpo de Bomberos de Concepción.

| Letra | Tipo de carro                                                          |
| ----- | ---------------------------------------------------------------------- |
| B     | Carro bomba                                                            |
| BX    | Carro bomba de apoyo (segundo socorro)                                 |
| Q     | Carro portaescalas y salvamento                                        |
| M     | Carro con escala telescópica                                           |
| R     | Carro de rescate vehicular                                             |
| RX    | Carro de rescate de apoyo (segundo socorro)                            |
| RH    | Carro de rescate especializado                                         |
| H     | Carro de materiales peligrosos                                         |
| Z     | Carro cisterna                                                         |
| F     | Vehículo forestal 4x4                                                  |
| K     | Camioneta de comandancia                                               |
| X     | Carro de comando y comunicaciones                                      |
| UT    | Unidad utilitaria, para cerros y zonas de difícil acceso para un carro |

## Glosario

- **CI**: Comandante del Incidente, quien conduce la emergencia.
- **ERA**: equipo de respiración autónoma.
- **Binomio**: dos bomberos que ingresan, trabajan y salen juntos.
- **Presión de retorno**: la presión a la que un equipo debe iniciar la salida.
- **Reserva**: la presión a la que suena la alarma de fin de servicio del equipo.
- **Periodo operacional**: el tramo de tiempo para el que se fijan objetivos y asignaciones.
- **Zona caliente, tibia y fría**: de mayor a menor riesgo; en la caliente se trabaja con ERA.
- **Área de concentración**: donde esperan los carros y el personal disponibles.
- **Clave**: el código del tipo de emergencia, por ejemplo 10-0-5, fuego en industrias o recintos
  con alta carga combustible.

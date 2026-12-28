# Manual de uso de SIGCI

SIGCI es el tablero del Comandante del Incidente (CI) para emergencias de larga duración. Muestra en
una pantalla quién está dentro y cuánto aire le queda, qué carros hay y dónde, quién necesita
descanso y qué está cambiando en la escena. Todo lo que se registra queda en una bitácora con hora y
autor.

Este manual muestra cada vista con una captura de la demo. Los números de cada imagen corresponden a
la lista que la sigue. Si es tu primera vez, empieza por
[Cómo está organizada la pantalla](#cómo-está-organizada-la-pantalla).

## La demo

La demo reproduce un incendio ficticio de seis horas en una bodega de neumáticos (clave 10-0-4).
Las personas, la dirección y el Cuerpo de Bomberos son inventados; la estructura de compañías, la
nomenclatura de los carros y las claves están basadas en las del Cuerpo de Bomberos de Concepción.

La barra oscura de arriba controla la demo y no existe en el uso real:

- **Pausar o reanudar** con el botón de la izquierda.
- **Cambiar la velocidad**: ×1 es tiempo real; ×60 avanza un minuto por segundo.
- **Mover la barra** para ir a cualquier minuto.
- **Ir a un momento clave** desde la lista de la derecha.

Puedes registrar tus propias acciones: quedan en la bitácora como cualquier otro registro. Si
intervienes algo (por ejemplo, sacas antes a un equipo), la demo deja de manejar a esa persona o
carro. Si retrocedes a un momento anterior a tu acción, vuelves a ver la demo original.

Momentos para recorrer, cada uno abre la demo en ese minuto:

| Minuto | Hora  | Qué pasa                                                                                                                                    |
| ------ | ----- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 3      | 14:43 | [Nadie ha asumido el mando todavía](https://sigci-iota.vercel.app/demo?minuto=3&vista=mando): SIGCI lo pide como alerta crítica             |
| 23     | 15:03 | [Grifo con baja presión](https://sigci-iota.vercel.app/demo?minuto=23&vista=mapa): el B-1 usa el G-02 y aparece una alerta                  |
| 58     | 15:38 | [Emergencia en el interior](https://sigci-iota.vercel.app/demo?minuto=58.5&vista=tablero): un bombero desorientado                          |
| 70     | 15:50 | [Colapso de techumbre](https://sigci-iota.vercel.app/demo?minuto=70.5&vista=mapa): todos fuera del interior (7-8)                           |
| 101    | 16:21 | [Descanso interrumpido](https://sigci-iota.vercel.app/demo?minuto=101.5&vista=recursos): alguien vuelve tras descansar 14 de los 20 minutos |
| 132    | 16:52 | [Equipo sin reporte](https://sigci-iota.vercel.app/demo?minuto=132&vista=era): diez minutos sin informar su presión                         |
| 150    | 17:10 | [Incendio controlado](https://sigci-iota.vercel.app/demo?minuto=150.5&vista=bitacora) (6-7): empieza el enfriamiento y la remoción          |
| 240    | 18:40 | [Relevo de mando](https://sigci-iota.vercel.app/demo?minuto=240.5&vista=mando) al empezar el tercer periodo                                 |
| 322    | 20:02 | [Incendio extinguido](https://sigci-iota.vercel.app/demo?minuto=322&vista=bitacora): retiro de carros e informe                             |

## Cómo está organizada la pantalla

![La demo en el minuto 58, durante la emergencia en el interior, con las seis partes de la pantalla marcadas](../apps/web/public/manual/pantalla.png)

1. **Barra de la demo.** Solo existe en la demo: pausa, velocidad, avance y momentos clave.
2. **Encabezado del incidente.** La clave y el nombre del incidente, la dirección, quién es el CI,
   el periodo operacional vigente, el tiempo desde la alarma, la hora y la fase.
3. **Alertas.** Lo que requiere atención, de lo más urgente a lo menos urgente. Al tocar una alerta,
   SIGCI te lleva a la vista donde se resuelve. En el celular, las alertas aparecen arriba.
4. **Pestañas.** Una por tarea. El número junto a algunas es lo que hay en curso: equipos dentro,
   carros en escena o factores activos.
5. **Para qué sirve la vista.** Una línea que dice qué hay en la vista en la que estás, con un
   enlace a su sección de este manual.
6. **Contenido de la vista.**

Si una parte de la pantalla falla, SIGCI muestra un aviso en su lugar y el resto sigue funcionando:
por ejemplo, si no se puede dibujar el mapa, las alertas y el control de ERA siguen a la vista. Toca
**Reintentar** para volver a mostrarla.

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

| Rol                      | Qué registra                                                                  | Vistas que usa                           |
| ------------------------ | ----------------------------------------------------------------------------- | ---------------------------------------- |
| Comandante del Incidente | Mando, periodos, objetivos, sectores, fase, factores y notas                  | Tablero, Mapa, Mando, Factores, Bitácora |
| Control de ERA           | Ingresos, reportes de presión, salidas y emergencias                          | Control de ERA                           |
| Recursos                 | Llegadas, estados y posición de carros, grifos, personal, descansos y relevos | Mapa, Recursos, Factores                 |

## Tablero

La escena completa de un vistazo. Es la vista del CI.

![El tablero en el minuto 58: el equipo E-20 del interior está en emergencia](../apps/web/public/manual/tablero.png)

1. **Cifras de la escena**: personas bajo ERA, personas disponibles para ingresar (en espera y
   sin descanso pendiente) y cuántas más hay con su unidad, personal en escena, carros en escena y
   cilindros consumidos.
2. **Un sector por columna**, de la zona caliente a la fría, con los carros asignados y su tarea.
   Al final está la reserva: los carros en espera o fuera de servicio.
3. **Tarjeta de equipo**: el código (por ejemplo, E-22), el tiempo dentro, el estado del equipo, la
   hora de retorno y, por cada integrante, la presión estimada, una barra con el aire útil que le
   queda, su cilindro y su consumo.

El borde izquierdo de la tarjeta toma el color del integrante en peor situación, y una emergencia
activa hace pulsar la tarjeta, como la del E-20 en la imagen.
[Ábrelo en la demo](https://sigci-iota.vercel.app/demo?minuto=58.5&vista=tablero).

## Mapa

La escena en planta: sectores, carros, grifos y puntos clave. La usan el CI y el encargado de
recursos.

![El mapa en el minuto 72, recién colapsada la techumbre](../apps/web/public/manual/mapa.png)

1. **Viento**: de dónde viene y a qué velocidad, según el último factor de clima. La flecha
   apunta hacia donde va el humo.
2. **Sectores**, con el color de su zona y un borde distinto para cada una: continuo en la
   caliente, a trazos en la tibia y punteado en la fría. Cada sector dice cuántos equipos tiene
   bajo ERA; si hay una emergencia, su borde se pone rojo y parpadea.
3. **Carros**: oscuros si están asignados a un sector, blancos si están en espera y rayados si
   están fuera de servicio.
4. **Grifos y mangueras**: la línea a trazos une cada carro con el grifo que usa. El símbolo del
   grifo cambia con su estado; bajo el mapa, _Qué significa cada símbolo_ los explica todos.
5. **Instalaciones y puntos**: las instalaciones del Sistema de Comando de Incidentes (SCI) con
   los símbolos del curso de Bomberos de Chile, más los accesos y los peligros (ver la tabla de
   abajo).
6. **Acercar, alejar y ver toda la escena.** También se puede arrastrar el mapa o, con el
   teclado, usar las flechas y las teclas + y −.
7. **Detalle**: sin nada elegido, muestra los carros sin ubicar y los grifos cercanos; al tocar
   algo en el mapa, sus datos y lo que se puede hacer.

Cómo se hace cada cosa:

- **Ubicar o mover un carro**: tócalo (o toca _Ubicar_ en la lista de carros sin ubicar), toca
  _Mover en el mapa_ y luego el lugar donde queda.
- **Conectar un carro a un grifo**: con el carro elegido, elige un grifo en _Conectar a un
  grifo_ y toca _Conectar_. La lista muestra los grifos a menos de 250 m, del más cercano al más
  lejano, con su estado.
- **Informar el estado de un grifo**: toca el grifo, elige su estado (operativo, baja presión,
  sin agua, dañado o sin verificar), agrega una nota si quieres y toca _Registrar estado_. Si un
  carro usa un grifo con problemas aparece una alerta, crítica si el grifo está sin agua. Con la
  base de datos conectada, el estado queda guardado para los próximos incidentes.
- **Dibujar el área de un sector**: toca el sector, toca _Dibujar el área_, marca cada esquina en
  el mapa y toca _Terminar el área_.
- **Marcar un punto**: en _Marcar un punto_ elige qué marcar, escribe una nota si quieres, toca
  _Marcar en el mapa_ y luego el lugar. El Puesto de Comando, el Área de Espera, el ACV y la Base
  son únicos por incidente: si ya están en el mapa, el botón dice _Mover en el mapa_ y los lleva al
  nuevo lugar. Los helipuntos pueden ser varios y se numeran H1, H2 y así.

Las instalaciones y puntos que se pueden marcar:

| Símbolo                          | Instalación                             | Para qué sirve                                                         |
| -------------------------------- | --------------------------------------- | ---------------------------------------------------------------------- |
| Rectángulo naranja con «PC»      | Puesto de Comando (PC)                  | Desde donde el CI conduce la emergencia, fuera del humo y del peligro  |
| Círculo amarillo con «E»         | Área de Espera (E)                      | Donde esperan los carros y el personal disponibles hasta su asignación |
| Círculo amarillo con «B»         | Base (B)                                | Logística: hidratación, alimentación, relevos. Una por incidente       |
| Círculo amarillo con «H1», «H2»… | Helipunto                               | Aterrizaje y despegue temporal de helicópteros                         |
| Óvalo amarillo con «ACV»         | Área de Concentración de Víctimas (ACV) | Clasificar, estabilizar y trasladar víctimas                           |
| Rombo gris con «A»               | Acceso                                  | Entrada a la escena o al edificio                                      |
| Triángulo rojo con «!»           | Peligro                                 | Un riesgo para el personal, con una nota que lo describe               |

El curso SCI no define un símbolo para el ACV; SIGCI usa el estilo amarillo de las demás
instalaciones con sus siglas.

El mapa de la demo es la Ciudad Demo, ficticia. Para un Cuerpo real, el plan es ponerlo sobre las
calles de OpenStreetMap y cargar los grifos del Cuerpo.
[Ábrelo en la demo](https://sigci-iota.vercel.app/demo?minuto=72.5&vista=mapa).

## Mando

Todo lo que define cómo se conduce la emergencia. La usa el CI.

![La vista Mando en el minuto 125, durante el segundo periodo operacional](../apps/web/public/manual/mando.png)

1. **Mando.** Quién está a cargo y desde cuándo. Para traspasarlo, elige a quién queda a cargo
   (primero aparecen comandantes, capitanes y tenientes), escribe el motivo si quieres y toca
   _Registrar traspaso_. Abajo queda el historial, con la hora de cada traspaso.
2. **Periodo operacional.** El periodo vigente con sus objetivos. Para iniciar el siguiente, elige
   la duración (1, 2, 4 o 12 horas), escribe los objetivos uno por línea en orden de prioridad y toca
   _Iniciar el periodo_. El anterior se cierra solo, y quince minutos antes de que termine SIGCI
   avisa para preparar el siguiente.
3. **Sectores.** Para agregar uno, escribe el nombre, elige la zona (caliente, tibia o fría) y toca
   _Agregar sector_. Aparece como columna en el Tablero y se puede elegir al registrar ingresos.
4. **Fase del incidente**: activo, controlado, extinguido o cerrado. Cerrar pide confirmación: con
   el incidente cerrado se apagan las alertas y, con la base de datos conectada, nadie puede agregar
   registros.

## Control de ERA

Ingresos, reportes y salidas de cada equipo, con el aire estimado de cada bombero. La usa el
encargado del control de ERA en el acceso a la zona caliente.

![La vista Control de ERA en el minuto 95, con un binomio por ingresar con cilindros de 45 y 60 minutos](../apps/web/public/manual/control-era.png)

1. **El equipo**: código, sector, tiempo dentro, estado y hora de retorno. Los equipos se ordenan
   por urgencia.
2. **Cada integrante**: presión estimada, aire útil que le queda, cilindro y consumo. Hasta el primer
   reporte se usa un consumo supuesto; desde ahí, el real.
3. **Acciones de cada integrante**:
   - _Reporte_: anota la presión que informó por radio. SIGCI recalcula su aire con el consumo real.
   - _Salida_: anota la presión con la que salió.
   - _Emergencia_: declara que está en problemas. Se resuelve con _Resolver emergencia_.
     Si llega la emergencia de alguien que ya figura fuera, aparece arriba de los equipos y como
     alerta crítica: su salida pudo registrarse por error. Confirma por radio dónde está. Si sigue
     dentro, registra su ingreso de nuevo; cuando esté a salvo, resuélvela.
4. **Registrar ingreso.**
   1. Elige al integrante 1 y anota su presión de ingreso en bar y su cilindro (de 45 o 60
      minutos). En la lista aparece cuántos cilindros seguidos lleva cada persona.
   2. Si entra un binomio, elige al integrante 2 y anota su presión. Su cilindro parte igual al del
      integrante 1; cámbialo si lleva otro.
   3. Revisa el código del equipo (SIGCI sugiere el siguiente), el sector y la tarea.
   4. Toca _Registrar ingreso_.

Debajo de los equipos aparecen las últimas salidas, con el tiempo dentro, la presión de salida y el
consumo real de cada persona.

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

En el celular, la vista es la misma en una sola columna: el control de ERA puede llevarla en la mano
en el acceso.

![La vista Control de ERA en un celular](../apps/web/public/manual/celular.png)

## Recursos

Carros y personal en la escena. La usa el encargado de recursos.

![La vista Recursos en el minuto 100](../apps/web/public/manual/recursos.png)

1. **Carros en escena**: código, tipo, compañía, estado, sector y tarea, hora de llegada y tiempo en
   escena. Cambia el estado para asignar un carro a un sector, dejarlo en reserva (en espera),
   marcarlo fuera de servicio o retirarlo.
2. **Registrar llegada**: elige el carro que llega; llega con su dotación.
3. **Personal**: el tiempo continuo en escena, los cilindros seguidos sobre el total y el tiempo
   total bajo ERA. Un triángulo marca a quien necesita descanso (un cilindro de 45 o de 60
   minutos, o dos de 30) o relevo (4 horas continuas). Un descanso de 20 minutos reinicia ambos
   conteos, y bajo el estado se ve cuánto falta para cumplirlo. Si alguien vuelve antes, SIGCI lo
   avisa y los conteos siguen, pero no impide que entre: decide el CI. Los filtros muestran solo a
   los que están en espera, con su unidad, en descanso o requieren descanso o relevo.

El estado de cada persona sigue al de su carro, sin que nadie lo registre:

| Estado        | Quién                                                                           |
| ------------- | ------------------------------------------------------------------------------- |
| Con su unidad | Su carro está asignado: trabaja con él. Quien sale del ERA vuelve aquí          |
| En espera     | Está disponible: su carro espera, quedó fuera de servicio o llegó por su cuenta |
| Bajo ERA      | Tiene un ingreso abierto en Control de ERA                                      |
| En descanso   | Recursos lo envió a descansar                                                   |
| Retirado      | Ya dejó la escena                                                               |

## Factores

Lo que cambia la emergencia. Cualquier rol puede registrarlos.

![La vista Factores en el minuto 72, recién colapsada la techumbre](../apps/web/public/manual/factores.png)

1. **Factores activos**, con su categoría, origen, severidad y sector. Al resolver uno puedes anotar
   cómo se resolvió; pasa a la lista de resueltos con su duración.
2. **Registrar factor**: elige la categoría, el origen, la severidad y, si corresponde, el sector, y
   describe qué está pasando.

Los factores pueden ser **externos** (clima, agua, estructura, materiales peligrosos, tránsito,
evacuación) o **internos** (dotación, fallas de material mayor, lesionados, comunicaciones). Los
activos también aparecen en el panel de alertas con su severidad.
[Ábrelo en la demo](https://sigci-iota.vercel.app/demo?minuto=70.5&vista=mapa).

## Bitácora

Todo lo registrado, con hora y autor. Nada se borra ni se edita: una corrección es un registro
nuevo.

![La bitácora en el minuto 100](../apps/web/public/manual/bitacora.png)

1. **Agregar una nota**: una orden, una comunicación o una decisión que deba quedar escrita.
2. **Filtrar** por mando, recursos, ERA, factores o notas.
3. **Clave radial** del registro, cuando tiene una: por ejemplo, 6-3 cuando llega un carro. Al pasar
   el puntero aparece su significado. Están todas en [Claves](#claves).
4. **Imprimir informe**: el mando, los periodos y sus objetivos, los recursos, un croquis de la
   escena, los factores y la bitácora completa con sus claves. Desde el diálogo de impresión se puede guardar como PDF.

Los ingresos, reportes y salidas de un mismo equipo registrados juntos aparecen en una sola línea.

**Registros por revisar.** Si un registro no calza con los demás (por ejemplo, la salida de alguien
que ya había salido) o llega con datos dañados, SIGCI lo conserva y lo muestra arriba de la bitácora,
con su hora, quién lo hizo y por qué no calza. La pestaña **Bitácora** indica cuántos hay. Confirma
qué pasó y, si hace falta, registra la corrección: el original no se borra.

## Alertas

![El panel de alertas en el minuto 58, con la emergencia primero](../apps/web/public/manual/alertas.png)

| Alerta                           | Severidad                                   | Qué hacer                                                |
| -------------------------------- | ------------------------------------------- | -------------------------------------------------------- |
| Emergencia de un bombero         | Crítica                                     | Activar el procedimiento de rescate de bomberos          |
| Emergencia de quien figura fuera | Crítica                                     | Confirmar por radio dónde está                           |
| Aire excedido                    | Crítica                                     | Evaluar activar al equipo de intervención rápida         |
| En reserva                       | Crítica                                     | Confirmar que el equipo está saliendo                    |
| Sin Comandante del Incidente     | Crítica                                     | Registrar quién asume el mando                           |
| Equipo sin reporte               | Atención; crítica al doble del intervalo    | Pedir presión por radio                                  |
| Equipo debe salir                | Atención                                    | Ordenar la salida                                        |
| Factor                           | La del factor                               | Revisar el factor en la vista Factores                   |
| Equipos salen pronto             | Información                                 | Preparar el relevo                                       |
| Descanso                         | Atención                                    | Enviar a descansar 20 minutos a las personas que nombra  |
| Relevo                           | Atención                                    | Planificar el relevo de quienes llevan 4 horas continuas |
| Sin carros de reserva            | Atención                                    | Evaluar pedir refuerzos                                  |
| Carro en un grifo con problemas  | Atención; crítica si el grifo está sin agua | Conectar el carro a otro grifo en el Mapa                |
| Fin del periodo operacional      | Información; atención si venció             | Preparar o iniciar el siguiente periodo                  |

## Claves

SIGCI usa las claves del Cuerpo de Bomberos de Concepción. La clave 10 del incidente aparece en el
encabezado: la demo es un 10-0-4, fuego en bodegas o depósitos con materiales peligrosos.

En la bitácora, cada registro muestra la clave radial con que se comunicaría:

| Clave | Significado                                           | Cuándo la pone SIGCI                        |
| ----- | ----------------------------------------------------- | ------------------------------------------- |
| 7-0   | Establece puesto de mando e indica voluntario a cargo | El primer oficial asume el mando            |
| 0-12  | Oficial o voluntario al mando                         | Cada traspaso de mando                      |
| 6-3   | Material mayor en el lugar                            | Llega un carro                              |
| 0-13  | En el lugar                                           | Llega un oficial o voluntario por su cuenta |
| 6-11  | Material mayor en panne                               | Un carro queda fuera de servicio            |
| 6-9   | Material mayor se retira                              | Se retira un carro                          |
| 0-14  | Se retira del lugar                                   | Se retira un voluntario                     |
| 7-9   | Proceda a evacuar a los moradores del inmueble        | Se registra una evacuación                  |
| 6-7   | Situación controlada                                  | El incidente pasa a controlado              |

Las comunicaciones de la demo que se anotan como notas también llevan su clave: 2-4 (carro
cisterna), 1-0 (Carabineros), 7-8 (detener el trabajo y evacuar la estructura), 1-2 (ambulancia),
2-0 (carro bomba) y 1-8 (investigación de incendios). El catálogo completo está en el código, en
`packages/core/src/claves.ts`.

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
| Minutos de cilindro antes de descanso    | 45: un cilindro de 45 o de 60, o dos de 30                                                                     |
| Descanso mínimo                          | 20 minutos                                                                                                     |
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
| M     | Mecánica telescópica (escala telescópica)                              |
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
- **SCI**: Sistema de Comando de Incidentes, el modelo de gestión de emergencias que enseña
  Bomberos de Chile. SIGCI usa sus nombres para las instalaciones del mapa.
- **Área de Espera (E)**: donde esperan los carros y el personal disponibles hasta su asignación.
- **Base (B)**: donde se coordina la logística del incidente. Hay una por incidente.
- **Grifo**: toma de agua de la red pública. En el mapa se nombran G-01, G-02 y así.
- **Puesto de Comando (PC)**: desde donde el CI conduce la emergencia, fuera del humo y del
  peligro. La clave 7-0 de Concepción lo llama «puesto de mando».
- **Clave 10**: el código del tipo de emergencia, por ejemplo 10-0-4.
- **Clave radial**: el código con que se comunica algo por radio, por ejemplo 6-3, material mayor
  en el lugar.

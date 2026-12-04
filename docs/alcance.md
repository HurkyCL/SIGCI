# Alcance de SIGCI

## Problema

En emergencias de larga duración (incendios estructurales de varias horas o incendios forestales), el
Comandante del Incidente (CI) toma decisiones con información dispersa: radio, pizarras físicas,
papeles en el puesto de comando. Le cuesta saber de un vistazo quién está dentro, cuánto aire le
queda, qué unidades tiene disponibles, quién necesita descanso y qué cambió en la escena.

Las plataformas existentes en Chile se concentran en alertar y despachar. SIGCI empieza donde
terminan ellas: **en la escena, cuando el incidente ya lleva horas.**

## Principio de diseño

El CI no tiene tiempo para escribir. La app la alimentan otros roles y el CI ve todo en un tablero y
decide.

| Rol                      | Qué hace en SIGCI                                                                   |
| ------------------------ | ----------------------------------------------------------------------------------- |
| Comandante del Incidente | Asume el mando, define sectores y periodos operacionales, registra factores y notas |
| Control de ERA           | Registra ingresos, reportes de presión, salidas y emergencias                       |
| Recursos                 | Registra llegadas, cambia estados de unidades y personal, descansos y relevos       |

## Versión actual (MVP)

- **Incidente y mando:** clave oficial del acto de servicio, traspasos de mando registrados,
  periodos operacionales con objetivos.
- **Control de ERA:** estimación de aire por persona, hora de retorno, alertas por falta de reporte,
  reserva, aire excedido y emergencia.
- **Recursos:** unidades por sector, personal con tiempo continuo en escena y cilindros seguidos,
  alertas de descanso y relevo.
- **Factores:** externos e internos, con severidad, sector y resolución.
- **Bitácora e informe:** registro inmutable de todo, informe imprimible.
- **Modo demo:** un incendio ficticio de 6 horas que se puede reproducir, adelantar y modificar.

## Próximas fases

1. **Datos reales y multiusuario:** Supabase con autenticación por rol, tiempo real entre tablets.
2. **Mapa táctico:** sectores dibujados, unidades, grifos de OpenStreetMap con su estado.
3. **Capa forestal:** focos satelitales (NASA FIRMS), viento y humedad (Open-Meteo), brigadas y
   aeronaves.
4. **Sin conexión:** app instalable que guarda eventos localmente y los sincroniza al reconectar.
5. **Otras instituciones:** SAMU y Carabineros como recursos del incidente.
6. **Análisis posterior:** tiempos de respuesta, consumo de aire por tarea, simulación de escenarios.

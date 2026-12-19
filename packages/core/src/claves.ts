/**
 * Claves del Cuerpo de Bomberos de Concepción: las claves 10 nombran el tipo de emergencia y las
 * claves radiales se usan en las comunicaciones durante el servicio. Fuente: documento "Claves
 * radiales" del Cuerpo. Otros Cuerpos usan variantes: este catálogo se puede reemplazar sin tocar
 * el resto del dominio.
 */

export interface ClaveServicio {
  clave: string;
  nombre: string;
}

/** Claves 10: tipo de emergencia. */
export const CLAVES_SERVICIO: readonly ClaveServicio[] = [
  { clave: '10-0', nombre: 'Inflamación de ducto de chimenea' },
  { clave: '10-0-1', nombre: 'Fuego o humo en casa o estructura de hasta 3 pisos' },
  { clave: '10-0-2', nombre: 'Fuego o humo en edificio desde 4 pisos' },
  { clave: '10-0-3', nombre: 'Fuego o humo en centro de alta concurrencia' },
  { clave: '10-0-4', nombre: 'Fuego o humo en bodegas o depósitos con materiales peligrosos' },
  { clave: '10-1-1', nombre: 'Fuego en vehículo liviano' },
  { clave: '10-1-2', nombre: 'Fuego en vehículo pesado o maquinaria pesada' },
  { clave: '10-1-3', nombre: 'Fuego en vehículo liviano a gas o con materiales peligrosos' },
  {
    clave: '10-1-4',
    nombre: 'Fuego en vehículo pesado o maquinaria a gas o con materiales peligrosos',
  },
  { clave: '10-2-1', nombre: 'Fuego en vegetación, basura y escombros en zona urbana' },
  { clave: '10-2-2', nombre: 'Fuego en vegetación o basura en sector rural' },
  { clave: '10-2-3', nombre: 'Fuego en área forestal' },
  {
    clave: '10-3-1',
    nombre: 'Rescate por encierro, PCR, atropello, traslado o inmovilización de pacientes',
  },
  { clave: '10-3-2', nombre: 'Rescate por accidente en ascensor o en ladera de cerro' },
  { clave: '10-3-3', nombre: 'Rescate por empalamiento, atrapamiento o riesgo eléctrico' },
  { clave: '10-3-4', nombre: 'Rescate de personas caídas en aguas abiertas' },
  { clave: '10-3-5', nombre: 'Rescate acuático' },
  { clave: '10-3-6', nombre: 'Rescate en pozos, zanjas o espacios confinados' },
  {
    clave: '10-3-7',
    nombre: 'Rescate de persona en intento de suicidio desde altura o en riesgo de caída',
  },
  { clave: '10-3-8', nombre: 'Rescate de persona en intento de suicidio a lo bonzo' },
  { clave: '10-3-9', nombre: 'Rescate animal' },
  { clave: '10-4-1', nombre: 'Colisión o choque con motocicleta o bicicleta' },
  { clave: '10-4-2', nombre: 'Colisión o choque de vehículos menores, hasta 3 lesionados' },
  {
    clave: '10-4-3',
    nombre: 'Colisión o choque de transporte escolar o público, o con más de 4 lesionados',
  },
  { clave: '10-4-4', nombre: 'Colisión o choque de vehículos pesados' },
  { clave: '10-4-5', nombre: 'Desbarrancamiento de vehículo' },
  {
    clave: '10-5-1',
    nombre: 'Ruptura de termómetro o ampolleta de mercurio, o derrame de combustible',
  },
  {
    clave: '10-5-2',
    nombre: 'Emanación o derrame de materiales peligrosos de menor o mediana extensión',
  },
  {
    clave: '10-5-3',
    nombre: 'Intento de suicidio con sustancias químicas o persona fallecida',
  },
  { clave: '10-5-4', nombre: 'Colisión o choque de vehículo con materiales peligrosos' },
  { clave: '10-6-1', nombre: 'Emanación de gas inflamable en casa (hasta 3 pisos)' },
  { clave: '10-6-2', nombre: 'Emanación de gas inflamable en edificio (desde 4 pisos)' },
  { clave: '10-6-3', nombre: 'Emanación de gas inflamable en centro de alta concurrencia' },
  { clave: '10-6-4', nombre: 'Emanación de gas inflamable con personas intoxicadas' },
  { clave: '10-7', nombre: 'Accidente eléctrico en la vía pública o en estructuras' },
  { clave: '10-8-1', nombre: 'Activación de alarma de incendio o humo de origen desconocido' },
  { clave: '10-8-2', nombre: 'Humo o fuego en quiosco, letrero, paradero u otro mobiliario' },
  { clave: '10-8-3', nombre: 'Emergencia no clasificada' },
  { clave: '10-9', nombre: 'Otros servicios' },
  { clave: '10-10', nombre: 'Rebrote de incendio' },
  { clave: '10-11-1', nombre: 'Emergencia con avión mayor' },
  { clave: '10-11-2', nombre: 'Emergencia con avión menor' },
  { clave: '10-12', nombre: 'Apoyo a otro Cuerpo de Bomberos' },
  { clave: '10-13', nombre: 'Presencia de artefacto explosivo' },
  { clave: '10-15', nombre: 'Simulacro' },
  { clave: '10-16-1', nombre: 'Colapso de estructura o aluvión sin personas atrapadas' },
  { clave: '10-16-2', nombre: 'Colapso de estructura o aluvión con personas atrapadas' },
  { clave: '10-17', nombre: 'Inundación menor (vía pública o casa)' },
];

export function nombreClave(clave: string): string {
  return CLAVES_SERVICIO.find((c) => c.clave === clave)?.nombre ?? 'Clave no catalogada';
}

export interface ClaveRadial {
  clave: string;
  significado: string;
}

/** Claves radiales de operación (grupos 0, 1, 2, 6 y 7). */
export const CLAVES_RADIALES: readonly ClaveRadial[] = [
  { clave: '0-0', significado: 'Silenciar transmisiones' },
  { clave: '0-1', significado: 'Dé o amplíe el preinforme' },
  { clave: '0-2', significado: 'Se consulta y se informa' },
  { clave: '0-3', significado: 'Repita fuerte y pausado' },
  { clave: '0-4', significado: 'Indique de qué se trata' },
  { clave: '0-5', significado: 'Indique su ubicación' },
  { clave: '0-6', significado: 'Diríjase al lugar con alarmas' },
  { clave: '0-7', significado: 'Diríjase al lugar sin alarmas' },
  { clave: '0-8', significado: 'Fuera de servicio' },
  { clave: '0-9', significado: 'En servicio' },
  { clave: '0-10', significado: 'Regrese al cuartel' },
  { clave: '0-11', significado: 'Guardia preventiva' },
  { clave: '0-12', significado: 'Oficial o voluntario al mando' },
  { clave: '0-13', significado: 'En el lugar' },
  { clave: '0-14', significado: 'Se retira del lugar' },
  { clave: '0-15', significado: 'En dirección a' },
  { clave: '1-0', significado: 'Carabineros' },
  { clave: '1-1', significado: 'Apoyo aéreo' },
  { clave: '1-2', significado: 'Ambulancia' },
  { clave: '1-3', significado: 'Solicite el servicio de emergencia que se indica' },
  { clave: '1-4', significado: 'Solicite la empresa que se indica' },
  { clave: '1-5', significado: 'Brigada forestal' },
  { clave: '1-6', significado: 'Solicite la presencia del Comandante de guardia' },
  { clave: '1-7', significado: 'Solicite la presencia del Capitán de guardia' },
  { clave: '1-8', significado: 'Solicite el departamento de investigación de incendios' },
  { clave: '1-9', significado: 'Solicite la fuerza de tarea de rescate urbano' },
  { clave: '1-10', significado: 'Solicite el departamento de materiales peligrosos' },
  { clave: '1-11', significado: 'Solicite el grupo canino' },
  { clave: '1-12', significado: 'Solicite el apoyo externo que se indica' },
  { clave: '2-0', significado: 'Despache al lugar un carro bomba' },
  { clave: '2-1', significado: 'Despache al lugar un carro portaescalas' },
  { clave: '2-2', significado: 'Despache al lugar un carro de rescate' },
  { clave: '2-3', significado: 'Despache al lugar una ambulancia' },
  { clave: '2-4', significado: 'Despache al lugar un carro cisterna' },
  { clave: '2-5', significado: 'Despache al lugar un carro de materiales peligrosos' },
  { clave: '2-6', significado: 'Despache al lugar el carro que se indica' },
  { clave: '2-7', significado: 'Despache al lugar una mecánica telescópica' },
  { clave: '2-8', significado: 'Despache al lugar un carro de transporte' },
  { clave: '2-9', significado: 'Despache al lugar un brazo articulado hidráulico' },
  { clave: '2-10', significado: 'Despache material mayor con motobomba' },
  { clave: '2-11', significado: 'Despache material mayor con grupo electrógeno' },
  { clave: '2-12', significado: 'Despache material mayor con cascada de aire' },
  { clave: '2-13', significado: 'Despache al lugar un carro de rescate pesado' },
  { clave: '2-14', significado: 'Despache al lugar un carro de apoyo de rescate' },
  {
    clave: '6-0',
    significado: 'Indique conforme, voluntario a cargo, personal y si va personal calificado',
  },
  { clave: '6-1', significado: 'Material mayor se dirige sin personal' },
  { clave: '6-2', significado: 'Indique la dirección exacta' },
  { clave: '6-3', significado: 'Material mayor en el lugar' },
  { clave: '6-4', significado: 'Se solicitan instrucciones' },
  { clave: '6-5', significado: 'Indique los grifos próximos al lugar' },
  { clave: '6-6', significado: 'Se solicita más personal al lugar' },
  { clave: '6-7', significado: 'Situación controlada' },
  { clave: '6-8', significado: 'Material mayor disponible' },
  { clave: '6-9', significado: 'Material mayor se retira' },
  { clave: '6-10', significado: 'Material mayor en su cuartel' },
  { clave: '6-11', significado: 'Material mayor en panne' },
  { clave: '6-12', significado: 'Material mayor sufrió una colisión' },
  { clave: '6-13', significado: 'Material mayor se dirige a' },
  { clave: '6-14', significado: 'Material mayor se dirige a cargar combustible' },
  { clave: '6-15', significado: 'Material mayor se dirige a recuperar material' },
  { clave: '6-16', significado: 'Falsa alarma' },
  { clave: '6-17', significado: 'Ejercicio' },
  { clave: '6-18', significado: 'Práctica de conductor' },
  { clave: '6-19', significado: 'Reabastecimiento de agua' },
  { clave: '6-20', significado: 'Unidad con conductor' },
  { clave: '6-21', significado: 'Unidad sin conductor' },
  { clave: '6-22', significado: 'Unidad saliendo de la jurisdicción' },
  { clave: '6-23', significado: 'Unidad entrando a la jurisdicción' },
  { clave: '7-0', significado: 'Establece puesto de mando e indica voluntario a cargo' },
  { clave: '7-1', significado: 'Indique horas de llamado y alarma, y material concurrente' },
  { clave: '7-2', significado: 'Indique voluntario a cargo, ubicación, labor y si está a grifo' },
  { clave: '7-3', significado: 'Cadáver en el lugar' },
  { clave: '7-4', significado: 'Artefacto explosivo o incendiario' },
  { clave: '7-5', significado: 'Se sufre agresión' },
  { clave: '7-6', significado: 'Solicite apoyo logístico' },
  { clave: '7-7', significado: 'Informar a la prensa' },
  { clave: '7-8', significado: 'Detenga el trabajo y evacúe la estructura siniestrada' },
  { clave: '7-9', significado: 'Proceda a evacuar a los moradores del inmueble' },
];

export function buscarClaveRadial(clave: string): ClaveRadial | undefined {
  return CLAVES_RADIALES.find((c) => c.clave === clave);
}

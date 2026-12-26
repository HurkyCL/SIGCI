import { ETIQUETA_ESTADO_RECURSO } from './catalogos';
import type { EstadoIncidente } from './estado';
import type { EstadoRecurso, Id, Instante, PersonalEnIncidente } from './tipos';

/**
 * Situación de una persona en la escena. Es su estado, salvo en un caso: si está «en espera» pero su
 * carro está asignado, está «con su unidad». No se registra: se calcula desde el estado del carro,
 * así nadie tiene que actualizar a toda la dotación cuando el carro empieza o termina de trabajar.
 */
export type SituacionPersonal = EstadoRecurso | 'con_su_unidad';

export const ETIQUETA_SITUACION: Record<SituacionPersonal, string> = {
  ...ETIQUETA_ESTADO_RECURSO,
  con_su_unidad: 'Con su unidad',
};

/** Estado de un carro en un momento dado, o `undefined` si no estaba en la escena. */
function estadoDelCarro(
  estado: EstadoIncidente,
  unidadId: Id,
  en: Instante,
): EstadoRecurso | undefined {
  const estadia = estado.unidades.findLast((u) => u.unidadId === unidadId && u.llegada <= en);
  return estadia?.historial.findLast((c) => c.en <= en)?.estado;
}

/** `en`: momento por el que se pregunta. Por defecto, el último que conoce el estado. */
export function situacionPersonal(
  estado: EstadoIncidente,
  p: Pick<PersonalEnIncidente, 'estado' | 'unidadId'>,
  en: Instante = Infinity,
): SituacionPersonal {
  if (p.estado !== 'en_espera' || p.unidadId === undefined) return p.estado;
  return estadoDelCarro(estado, p.unidadId, en) === 'asignado' ? 'con_su_unidad' : 'en_espera';
}

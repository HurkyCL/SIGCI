import type { RolUsuario } from '@sigci/core';

/** Quién hizo un registro, según su función en la escena. */
export const ETIQUETA_AUTOR: Record<RolUsuario, string> = {
  comandante: 'Comandante',
  control_era: 'Control de ERA',
  recursos: 'Recursos',
  sistema: 'Sistema',
};

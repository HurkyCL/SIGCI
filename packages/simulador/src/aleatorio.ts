/**
 * Generador pseudoaleatorio con semilla (mulberry32).
 * Misma semilla = mismo incidente: la demo y los tests son reproducibles.
 */
export class Aleatorio {
  private estado: number;

  constructor(semilla: number) {
    this.estado = semilla >>> 0;
  }

  siguiente(): number {
    this.estado = (this.estado + 0x6d2b79f5) >>> 0;
    let t = this.estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  entre(min: number, max: number): number {
    return min + (max - min) * this.siguiente();
  }

  entero(min: number, max: number): number {
    return Math.floor(this.entre(min, max + 1));
  }

  probabilidad(p: number): boolean {
    return this.siguiente() < p;
  }

  elegir<T>(lista: readonly T[]): T {
    const elemento = lista[Math.floor(this.siguiente() * lista.length)];
    if (elemento === undefined) throw new Error('No se puede elegir de una lista vacía');
    return elemento;
  }

  mezclar<T>(lista: readonly T[]): T[] {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(this.siguiente() * (i + 1));
      [copia[i], copia[j]] = [copia[j]!, copia[i]!];
    }
    return copia;
  }
}

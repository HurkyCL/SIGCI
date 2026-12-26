'use client';

import Link from 'next/link';
import { Boton } from '@/components/ui/controles';

/** Última red antes de una pantalla en blanco: una falla que ningún límite más chico contuvo. */
export default function ErrorDePagina({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[60ch] flex-col items-start justify-center gap-4 px-4 py-10">
      <h1 className="rotulo text-[2.25rem] font-bold">Esta página no se pudo mostrar</h1>
      <p className="text-tinta-2">
        Reintenta. Si vuelve a pasar, sigue el control por radio y en papel mientras se resuelve.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Boton variante="primario" onClick={() => retry()} className="min-h-12">
          Reintentar
        </Boton>
        <Link href="/" className="font-semibold text-marcador hover:underline">
          Ir al inicio
        </Link>
      </div>
    </main>
  );
}

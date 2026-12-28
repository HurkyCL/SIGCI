'use client';

import './globals.css';

/** Reemplaza a toda la página si falla hasta el armazón de la app: por eso trae su propio <html>. */
export default function ErrorGlobal({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es-CL">
      <body className="min-h-dvh">
        <title>SIGCI no se pudo mostrar</title>
        <main className="mx-auto flex min-h-dvh max-w-[60ch] flex-col items-start justify-center gap-4 px-4 py-10">
          <h1 className="text-[2rem] font-bold">SIGCI no se pudo mostrar</h1>
          <p className="text-tinta-2">
            Reintenta. Si vuelve a pasar, sigue el control por radio y en papel mientras se
            resuelve.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            className="min-h-12 rounded-md bg-marcador px-4 font-semibold text-white"
          >
            Reintentar
          </button>
        </main>
      </body>
    </html>
  );
}

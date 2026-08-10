/**
 * Logotipo de CalcuNota: "Calcu" en ciruela, "Nota" en casi-negro y el visto
 * encima, siguiendo la marca.
 *
 * POR QUÉ ES MARCADO Y NO EL PNG. `public/logo.png` es la versión vieja, azul y
 * negra, de antes del sistema ciruela: usarlo en el encabezado metía un azul que
 * no existe en ninguna otra parte de la app. Dibujarlo aquí, además:
 *   - se ve nítido en cualquier pantalla y a cualquier tamaño, sin @2x;
 *   - el nombre es TEXTO, así que un lector de pantalla lee "CalcuNota" y no
 *     depende de un `alt`;
 *   - usa los tokens, así que si cambia la paleta cambia con ella;
 *   - no es una petición más en el primer render.
 *
 * Si en algún momento se prefiere el archivo, basta cambiar el interior de este
 * componente por un <Image>: todos los encabezados lo usan a través de aquí.
 */
export default function Logotipo({
  /** Tamaño de la tipografía en píxeles. Todo lo demás se deriva de él. */
  alto = 22,
  className = "",
}: {
  alto?: number;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-start font-extrabold leading-none tracking-[-0.03em] select-none ${className}`}
      style={{ fontSize: alto }}
    >
      <span className="text-primary">Calcu</span>
      <span className="text-tinta">Nota</span>
      {/* El visto: decorativo. El nombre ya lo leen los dos <span> de arriba. */}
      <svg
        viewBox="0 0 24 16"
        width={alto * 0.6}
        height={alto * 0.4}
        fill="none"
        aria-hidden
        className="text-tinta shrink-0 -ml-[0.14em] -mt-[0.34em]"
      >
        <path
          d="M2 8.6 L8.6 14 L22 2"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

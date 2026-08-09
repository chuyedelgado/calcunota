"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Aparición suave al entrar en pantalla: opacidad y unos píxeles, 220 ms.
 *
 * Dos decisiones de seguridad, en este orden:
 *
 *  1. Si el usuario pidió menos movimiento, el CSS ni siquiera define el estado
 *     inicial oculto (ver .aparece en globals.css), así que el contenido se ve
 *     aunque este componente no llegue a montarse.
 *  2. El observador solo se instala si hay soporte; si no, se marca visible de
 *     entrada. Una landing que se queda en blanco porque falló una API del
 *     navegador es mucho peor que una sin animación.
 */
export default function Aparece({
  children,
  className = "",
  retrasoMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  /** Escalona la entrada de elementos hermanos. Corto: 60–120 ms. */
  retrasoMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const nodo = ref.current;
    if (!nodo || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    // Si ya está en pantalla al cargar (el encabezado), se muestra sin esperar.
    const obs = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          setVisible(true);
          obs.disconnect(); // una sola vez: no reaparece al volver a subir
        }
      },
      // Un poco antes de que asome del todo, para que no se vea "llegar".
      { rootMargin: "0px 0px -10% 0px", threshold: 0.05 },
    );
    obs.observe(nodo);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`aparece ${visible ? "aparece--visible" : ""} ${className}`}
      style={retrasoMs ? { transitionDelay: `${retrasoMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

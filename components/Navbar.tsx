"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CalendarDays, GraduationCap, Home, LogOut, UserRound } from "lucide-react";
import { cerrarSesion, iniciarSesion } from "@/app/(root)/nav-actions";
import Logotipo from "./Logotipo";

export type UsuarioNav = { nombre: string | null; imagen: string | null };

const SECCIONES = [
  { href: "/", label: "Inicio", icono: Home },
  { href: "/semestre", label: "Mi semestre", icono: CalendarDays },
  { href: "/carrera", label: "Mi carrera", icono: GraduationCap },
];

function esActiva(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * ENCABEZADO ÚNICO DE TODA LA APP.
 *
 * Antes había dos: la landing dibujaba el suyo dentro de page.tsx (cuadradito
 * ciruela + el nombre en texto) y el resto de la app usaba este, con el PNG azul
 * de la marca vieja. Se veían distintos y usaban colores distintos.
 *
 * Ahora es uno solo con tres variantes, y la única diferencia entre ellas es
 * CUÁNTO enseña, no cómo se ve:
 *
 *   landing ..... logotipo + "Iniciar sesión". Sin secciones: todavía no hay
 *                 nada que navegar, y la acción de la página es el botón grande.
 *   onboarding .. solo el logotipo. El asistente no debe ofrecer salidas.
 *   app ......... logotipo + secciones + menú de sesión, y abajo la barra de
 *                 pestañas en móvil.
 */
export default function Navbar({ usuario }: { usuario: UsuarioNav | null }) {
  const pathname = usePathname();
  const [menuAbierto, setMenuAbierto] = useState(false);

  const enLanding = pathname === "/";
  const enOnboarding = pathname.startsWith("/onboarding");
  const conNavegacion = !enLanding && !enOnboarding;

  return (
    <>
      {/* `bg-superficie/80` + desenfoque: sobre el encabezado oscuro de la
          landing hace de lámina de papel, y en la app deja entrever el contenido
          al desplazarse en vez de cortarlo en seco. */}
      <header className="sticky top-0 z-40 bg-superficie/80 backdrop-blur-md border-b border-hairline">
        <nav className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          {/* Con sesión el logotipo lleva al semestre; sin ella, a la landing.
              Mandarlo siempre a /semestre dejaba a quien usa /calcular sin
              cuenta con un logotipo que rebota al login. */}
          <Link
            href={usuario ? "/semestre" : "/"}
            aria-label="Inicio"
            className="shrink-0 transition-transform duration-200 hover:-translate-y-px"
          >
            <Logotipo alto={22} />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Secciones: solo escritorio; en móvil las lleva la barra de abajo.
                Y solo con sesión: sin ella, "Mi semestre" y "Mi carrera" llevan
                al login, así que ofrecerlas en /privacidad o /terminos —a donde
                se llega desde el pie de la landing— es prometer algo que rebota. */}
            {conNavegacion && usuario && (
              <div className="hidden md:flex items-center gap-1">
                {SECCIONES.map((s) => {
                  const activa = esActiva(s.href, pathname);
                  return (
                    <Link
                      key={s.href}
                      href={s.href}
                      aria-current={activa ? "page" : undefined}
                      className={`text-16-medium rounded-full px-3.5 py-1.5 transition-colors ${
                        activa
                          ? "bg-primary-100 !text-primary-ink font-bold"
                          : "!text-black-300 hover:!text-tinta hover:bg-crema"
                      }`}
                    >
                      {s.label}
                    </Link>
                  );
                })}
              </div>
            )}

            {!enOnboarding &&
              (usuario ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMenuAbierto((v) => !v)}
                    className="flex items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    aria-label="Menú de sesión"
                    aria-expanded={menuAbierto}
                  >
                    {usuario.imagen ? (
                      <Image
                        src={usuario.imagen}
                        alt=""
                        // Directo de Google, sin pasar por el optimizador (ver next.config.ts).
                        unoptimized
                        width={36}
                        height={36}
                        className="rounded-full border-2 border-borde"
                      />
                    ) : (
                      <span className="w-9 h-9 rounded-full border-2 border-borde bg-primary-100 flex items-center justify-center font-bold !text-primary-ink">
                        {usuario.nombre?.[0]?.toUpperCase() ?? "?"}
                      </span>
                    )}
                  </button>
                  {menuAbierto && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setMenuAbierto(false)} />
                      <div className="absolute right-0 top-full mt-2 w-56 bg-superficie border border-hairline rounded-xl shadow-suave p-3 z-50">
                        {usuario.nombre && (
                          <p className="text-16-medium font-semibold px-1 pb-2 truncate">
                            {usuario.nombre}
                          </p>
                        )}
                        {/* Única entrada a /perfil desde la interfaz: sin esto la
                            pantalla solo se alcanza escribiendo la URL. */}
                        <Link
                          href="/perfil"
                          onClick={() => setMenuAbierto(false)}
                          className="w-full flex items-center gap-2 text-16-medium py-2 px-2 rounded-lg hover:bg-primary-100 hover:!text-primary-ink transition-colors"
                        >
                          <UserRound size={18} /> Mi perfil
                        </Link>
                        <form action={cerrarSesion}>
                          <button
                            type="submit"
                            className="w-full flex items-center gap-2 text-16-medium py-2 px-2 rounded-lg hover:bg-primary-100 hover:!text-primary-ink transition-colors"
                          >
                            <LogOut size={18} /> Cerrar sesión
                          </button>
                        </form>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <form action={iniciarSesion}>
                  {/* Ciruela lleno: es lo interactivo, que es justo para lo que
                      el sistema reserva el acento. Igual en la landing y en la
                      app; antes eran dos botones distintos. */}
                  <button
                    type="submit"
                    className="text-16-medium font-semibold !text-white bg-primary rounded-full px-4 py-2 shadow-suave transition-transform duration-200 hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    Iniciar sesión
                  </button>
                </form>
              ))}
          </div>
        </nav>
      </header>

      {/* Barra inferior de pestañas: solo móvil, dentro de la app y con sesión,
          por el mismo motivo que los enlaces de arriba. */}
      {conNavegacion && usuario && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-superficie border-t border-hairline flex">
          {SECCIONES.map((s) => {
            const activa = esActiva(s.href, pathname);
            const Icono = s.icono;
            return (
              <Link
                key={s.href}
                href={s.href}
                aria-current={activa ? "page" : undefined}
                className={`flex-1 flex flex-col items-center py-2 gap-0.5 transition-colors ${
                  activa ? "!text-primary-ink" : "!text-black-300"
                }`}
              >
                <Icono size={22} strokeWidth={activa ? 2.5 : 2} />
                <span className="text-[11px] font-medium">{s.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Calculadora from "@/components/calculadora/Calculadora";
import { crearAutoguardado } from "@/lib/autoguardado";
import type { BorradorSeccion, NotaUI, SeccionUI } from "@/components/calculadora/tipos";
import { actualizarNota, guardarEsquema } from "./actions";
import AlertaGraduacion from "./AlertaGraduacion";
import type { SeccionData } from "./tipos";

// Busca una nota por id en el árbol (secciones y subsecciones de laboratorio).
function buscarNota(secciones: SeccionUI[], notaId: string): NotaUI | undefined {
  for (const s of secciones) {
    const propia = s.notas.find((n) => n.id === notaId);
    if (propia) return propia;
    for (const sub of s.subsecciones ?? []) {
      const f = sub.notas.find((n) => n.id === notaId);
      if (f) return f;
    }
  }
  return undefined;
}

// Envoltura interna: dueña del estado y de la PERSISTENCIA (por Curso). La UI de
// captura vive en el componente compartido <Calculadora> (mismo que la pública).
export default function CalculadoraMateria({
  cursoId,
  fundamental,
  seccionesIniciales,
}: {
  cursoId: string;
  fundamental: boolean;
  seccionesIniciales: SeccionData[];
}) {
  const [secciones, setSecciones] = useState<SeccionUI[]>(seccionesIniciales);
  // Estado del indicador: cuántos guardados hay en vuelo, el error vigente de
  // cada nota (se limpia cuando esa nota se guarda bien) y si ya se guardó algo.
  const [enVuelo, setEnVuelo] = useState(0);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [huboGuardado, setHuboGuardado] = useState(false);

  // Copia síncrona del árbol: la cola de autoguardado lee de aquí el valor a
  // guardar, y tiene que ver la última tecla aunque React no haya re-renderizado.
  const seccionesRef = useRef(secciones);
  useEffect(() => {
    seccionesRef.current = secciones;
  }, [secciones]);

  function marcarError(notaId: string, mensaje: string | null) {
    setErrores((prev) => {
      if (mensaje === null) {
        if (!(notaId in prev)) return prev;
        const resto = { ...prev };
        delete resto[notaId];
        return resto;
      }
      return { ...prev, [notaId]: mensaje };
    });
  }

  async function persistir(notaId: string) {
    const nota = buscarNota(seccionesRef.current, notaId);
    if (!nota) {
      // La nota ya no existe (el esquema se recreó): su error no tiene arreglo.
      marcarError(notaId, null);
      return;
    }
    const { puntaje, puntajeMax, descripcion } = nota;
    if (!(puntajeMax > 0) || (puntaje !== null && (puntaje < 0 || puntaje > puntajeMax))) {
      marcarError(notaId, "El puntaje debe estar entre 0 y el máximo.");
      return;
    }
    setEnVuelo((n) => n + 1);
    try {
      const r = await actualizarNota({ notaId, puntaje, puntajeMax, descripcion });
      if (r.ok) {
        marcarError(notaId, null);
        setHuboGuardado(true);
      } else {
        marcarError(notaId, r.error ?? "No se pudo guardar.");
      }
    } catch {
      // Sin red (o el servidor no respondió): la nota sigue en pantalla y
      // "Reintentar" la vuelve a mandar.
      marcarError(notaId, "No pudimos conectar con el servidor.");
    } finally {
      setEnVuelo((n) => n - 1);
    }
  }

  // Una sola cola por montaje. `persistir` solo usa refs y setters estables,
  // así que la primera versión capturada sirve durante toda la vida del componente.
  const [autoguardado] = useState(() => crearAutoguardado((id) => persistir(id), 600));

  // Lo pendiente no se descarta nunca: al desmontar (navegar a otra pantalla),
  // al ocultar la pestaña (el móvil cambia de app) y en pagehide se ADELANTA.
  // Antes el desmontaje solo hacía clearTimeout y la nota anotada en los
  // últimos 600 ms se perdía.
  useEffect(() => {
    const vaciar = () => void autoguardado.vaciar();
    const alOcultar = () => {
      if (document.visibilityState === "hidden") vaciar();
    };
    // Recargar o cerrar la pestaña puede cortar la petición en vuelo: si queda
    // algo por escribir, el navegador pide confirmación antes de salir.
    const antesDeSalir = (e: BeforeUnloadEvent) => {
      if (!autoguardado.hayPendientes()) return;
      vaciar();
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("pagehide", vaciar);
    window.addEventListener("beforeunload", antesDeSalir);
    document.addEventListener("visibilitychange", alOcultar);
    return () => {
      window.removeEventListener("pagehide", vaciar);
      window.removeEventListener("beforeunload", antesDeSalir);
      document.removeEventListener("visibilitychange", alOcultar);
      vaciar();
    };
  }, [autoguardado]);

  function editarNota(
    seccionId: string,
    notaId: string,
    cambio: Partial<NotaUI>,
    opciones?: { inmediato?: boolean },
  ) {
    // El id de sección puede ser de una subsección (laboratorio): se busca en
    // ambos niveles.
    const actualizar = (s: SeccionUI): SeccionUI =>
      s.id === seccionId
        ? { ...s, notas: s.notas.map((n) => (n.id === notaId ? { ...n, ...cambio } : n)) }
        : s.subsecciones
          ? {
              ...s,
              subsecciones: s.subsecciones.map((sub) =>
                sub.id === seccionId
                  ? { ...sub, notas: sub.notas.map((n) => (n.id === notaId ? { ...n, ...cambio } : n)) }
                  : sub,
              ),
            }
          : s;
    // La ref se actualiza ANTES de programar el guardado: si se guarda ya (hoja
    // de nota) o se desmonta antes del próximo render, tiene que llevar este cambio.
    const nuevas = seccionesRef.current.map(actualizar);
    seccionesRef.current = nuevas;
    setSecciones(nuevas);
    if (opciones?.inmediato) void autoguardado.ahora(notaId);
    else autoguardado.programar(notaId);
  }

  function reintentar() {
    for (const id of Object.keys(errores)) void autoguardado.ahora(id);
  }

  async function onGuardarEsquema(borrador: BorradorSeccion[]) {
    const r = await guardarEsquema(cursoId, borrador);
    if (r.ok && r.secciones) {
      const nuevas = r.secciones;
      seccionesRef.current = nuevas;
      setSecciones(nuevas);
      // guardarEsquema puede recrear las notas con otros ids: los errores de
      // las que ya no existen quedarían fijos en el indicador.
      setErrores((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([id]) => buscarNota(nuevas, id))),
      );
    }
    return { ok: r.ok, error: r.error };
  }

  // Prioridad: lo que está en vuelo, luego un error sin resolver y, al final,
  // la confirmación. Nunca null cuando hubo actividad: el contenedor del
  // indicador es una región aria-live y tiene que existir antes del aviso.
  const primerError = Object.values(errores)[0];
  const indicador =
    enVuelo > 0 ? (
      <span className="text-14-normal !text-black-300">Guardando…</span>
    ) : primerError ? (
      <span className="text-14-normal !text-rojo-fuerte">
        No se pudo guardar: {primerError}{" "}
        <button type="button" onClick={reintentar} className="!text-primary-ink underline font-semibold">
          Reintentar
        </button>
      </span>
    ) : huboGuardado ? (
      <span className="text-14-normal !text-verde-fuerte">Guardado ✓</span>
    ) : null;

  return (
    <Calculadora
      secciones={secciones}
      fundamental={fundamental}
      onEditarNota={editarNota}
      onGuardarEsquema={onGuardarEsquema}
      antesDeGuardarEsquema={() => autoguardado.vaciar()}
      indicador={indicador}
      alertaGraduacion={<AlertaGraduacion secciones={secciones} fundamental={fundamental} />}
    />
  );
}

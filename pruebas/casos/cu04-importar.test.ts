// CU-04 · Importar historial académico desde documento
//
// CP-04 exitoso · CP-05 (D-12) y CP-06 (D-13) no satisfactorios.
//
// CP-04 usa el EXPEDIENTE REAL: el texto que unpdf extrae del historial de un
// integrante, contra el plan M-2024 real (pruebas/expedienteReal.ts). Es la
// prueba más cercana a lo que hace el estudiante, sin base de datos.

import { describe, it, expect } from "vitest";
import {
  parsearHistorial,
  emparejarHistorial,
  calcularIndiceDesdeCursos,
  modoInicialImportacion,
  CURSOS_IMPORTADOS,
  planificarFusion,
} from "../sistema";
import {
  textoHistorialReal,
  planDelEstudianteM2024,
  catalogoUniversidad,
  cursoDesdeEmparejamiento,
} from "../expedienteReal";
import { guardarImportacion } from "../importacion";
import { expedientePlanEquivocado, reimportacionPlanCorrecto, semestreEnCursoManual } from "../datos";

describe("CU-04 · Importar historial académico desde documento", () => {
  it("CP-04 · Importa el historial real y reproduce el índice oficial (3.00)", () => {
    const r = parsearHistorial(textoHistorialReal());
    expect(r.periodosDetectados, "Periodos, en orden de calendario").toEqual([
      "2024 V", "2024 I", "2024 II", "2025 V", "2025 I", "2025 II", "2026 I",
    ]);
    expect(r.filas, "Materias extraídas del documento").toHaveLength(34);
    expect(r.lineasSinReconocer, "Líneas del documento sin reconocer").toEqual([]);

    const emparejadas = emparejarHistorial(r.filas, planDelEstudianteM2024(), catalogoUniversidad());
    const porOrigen = emparejadas.reduce<Record<string, number>>((a, e) => ({ ...a, [e.origen]: (a[e.origen] ?? 0) + 1 }), {});
    // 30 contra el plan del estudiante y 4 fuera de él: el seminario (P) y las
    // tres materias originales que se convalidaron. Ninguna dudosa ni perdida.
    expect(porOrigen, "Emparejamiento: plan / catálogo, sin dudosas ni sin resolver").toEqual({ plan: 30, catalogo: 4 });

    const indice = calcularIndiceDesdeCursos(emparejadas.map(cursoDesdeEmparejamiento));
    expect(indice.puntos, "Puntos (oficial: 360)").toBe(360);
    expect(indice.creditos, "Créditos (oficial: 120)").toBe(120);
    expect(indice.indice.toFixed(2), "Índice como lo muestra la pantalla (oficial: 3.00)").toBe("3.00");
  });

  it("CP-05 · Al reimportar tras corregir el plan, no preselecciona el modo", () => {
    // El estudiante importó con el plan equivocado, corrigió su plan y vuelve a
    // subir el mismo PDF. Su índice oficial es 2.68 = 319/119.
    const existentes = expedientePlanEquivocado;
    expect(existentes, "Precondición: cursos ya cargados por la primera importación").toHaveLength(9);

    // Si el sistema no preselecciona, el estudiante elige; quien corrige su plan
    // elige reemplazar. Si preselecciona, se guarda con lo que venga marcado.
    const modo = modoInicialImportacion(existentes.length);
    const { expediente } = guardarImportacion(
      existentes,
      reimportacionPlanCorrecto,
      modo ?? "reemplazar",
      CURSOS_IMPORTADOS,
      planificarFusion,
    );
    const indice = calcularIndiceDesdeCursos(expediente);

    expect(indice.puntos, "Puntos del índice tras reimportar (oficial: 319)").toBe(319);
    expect(indice.creditos, "Créditos del índice tras reimportar (oficial: 119)").toBe(119);
    expect(indice.indice.toFixed(2), "Índice tras reimportar (oficial: 2.68)").toBe("2.68");
    expect(modo, "Modo preseleccionado con cursos ya cargados (ninguno)").toBeNull();
  });

  it("CP-06 · Reemplazar conserva las asignaturas armadas a mano y sus notas", () => {
    // 34 cursos importados del historial real + 6 asignaturas del semestre en
    // curso, creadas en la app con 16 calificaciones capturadas.
    const r = parsearHistorial(textoHistorialReal());
    const importados = emparejarHistorial(r.filas, planDelEstudianteM2024(), catalogoUniversidad()).map(
      cursoDesdeEmparejamiento,
    );
    const existentes = [...importados, ...semestreEnCursoManual];
    const capturadasAntes = existentes.reduce((a, c) => a + c.notasCapturadas, 0);
    expect(capturadasAntes, "Precondición: calificaciones capturadas a mano").toBe(16);

    const { expediente, borrados } = guardarImportacion(existentes, importados, "reemplazar", CURSOS_IMPORTADOS, planificarFusion);

    expect(borrados.length, "Cursos que borra «reemplazar» (solo los importados)").toBe(34);
    expect(
      expediente.filter((c) => c.secciones > 0).length,
      "Asignaturas del semestre en curso que se conservan",
    ).toBe(6);
    expect(
      expediente.reduce((a, c) => a + c.notasCapturadas, 0),
      "Calificaciones capturadas a mano que se conservan",
    ).toBe(16);
  });
});

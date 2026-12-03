// Orden de ejecución: por caso de uso (cu01, cu04, cu07, cu08, cu11, cu13).
//
// Vitest ordena los archivos por la duración de la corrida anterior, así que la
// salida cambiaba de orden de una ejecución a otra. En la sustentación se lee en
// voz alta: tiene que salir siempre igual, CU por CU.

import { BaseSequencer, type TestSpecification } from "vitest/node";

export default class PorCasoDeUso extends BaseSequencer {
  async sort(archivos: TestSpecification[]): Promise<TestSpecification[]> {
    return [...archivos].sort((a, b) => a.moduleId.localeCompare(b.moduleId));
  }
}

# -*- coding: utf-8 -*-
"""Extracción del listado de docentes de la UTP desde los PDF del portal.

DIAGNÓSTICO, no carga: lee, extrae y reporta. No toca la base.

POR QUÉ POR COLUMNAS. El portal maqueta las fichas en DOS columnas, y
`extract_text()` las lee por líneas de izquierda a derecha, así que mezcla dos
docentes en una misma línea ("VARGAS LOMBARDO, MIGUEL VERGARA DOMINGUEZ,
DILSA"). Se recorta cada página por la mitad (página de 612pt, corte en 306) y
se extrae cada columna aparte.
"""
import re, sys, glob, json, warnings
import pdfplumber
warnings.filterwarnings("ignore")

NOMBRE = re.compile(r"^([A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ' .-]*?)\s*,\s*([A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ' .-]*)$")
CORREO = re.compile(r"([\w.]+@utp\.ac\.pa)", re.I)
RUIDO = re.compile(r"^(FACULTAD|EDIFICIO|PROFESOR|INSTRUCTOR|INVESTIGADOR|Lista de|Mostrar|Todos|Buscar|Docentes|Universidad|Unidad|Dirección|Teléfono|Correo|Copyright|https|Investigación|Publicaciones|Sala|Bolsa|Trabajo|Becas|Directorio|Telefónico|Mapa|Ubicación|Contáctenos|Centenario|Ciudadana|Resultado|\d)")

def lineas(ruta):
    """Líneas en orden de lectura real: columna izquierda, luego derecha."""
    out = []
    with pdfplumber.open(ruta) as pdf:
        for pag in pdf.pages:
            mitad = pag.width / 2
            for x0, x1 in ((0, mitad), (mitad, pag.width)):
                col = pag.crop((x0, 0, x1, pag.height))
                for l in (col.extract_text() or "").split("\n"):
                    # Quita el icono inicial (\uf0c7 etc.) que trae cada línea de dato.
                    out.append(re.sub(r"^[^\w¿¡]+", "", l).strip())
    return out

def extraer(rutas):
    fichas, sueltas = [], []
    for ruta in rutas:
        ls = lineas(ruta)
        i = 0
        while i < len(ls):
            l = ls[i]
            m = NOMBRE.match(l)
            # El portal parte el nombre largo en dos líneas:
            #   "ALMENGOR DOMINGUEZ DE" / "CHANIS, ANGELA"
            if not m and l and not RUIDO.match(l) and i + 1 < len(ls):
                m2 = NOMBRE.match((l + " " + ls[i + 1]).strip())
                if m2:
                    m, i = m2, i + 1
            if m:
                apellidos, nombres = m.group(1).strip(), m.group(2).strip()
                # Continuación del NOMBRE en la línea siguiente: "..., ANNA" / "MAGALY".
                k = i + 1
                while (k < len(ls) and ls[k] and ls[k].isupper() and not RUIDO.match(ls[k])
                       and "," not in ls[k] and "@" not in ls[k] and "|" not in ls[k]):
                    nombres += " " + ls[k].strip()
                    k += 1
                i = k - 1
                correo = None
                for j in range(i + 1, min(i + 8, len(ls))):
                    c = CORREO.search(ls[j])
                    if c:
                        correo = c.group(1).lower(); break
                    if NOMBRE.match(ls[j]):
                        break
                fichas.append({"apellidos": apellidos, "nombres": nombres,
                               "correo": correo, "fuente": ruta.split("/")[-1]})
            elif l and not RUIDO.match(l) and len(l) > 3 and l.isupper():
                sueltas.append(l)
            i += 1
    return fichas, sueltas

rutas = sorted(glob.glob(sys.argv[1]))
fichas, sueltas = extraer(rutas)

vistos, unicas = set(), []
for f in fichas:
    k = (f["apellidos"], f["nombres"])
    if k not in vistos:
        vistos.add(k); unicas.append(f)

print(f"PDFs .................. {len(rutas)}")
print(f"Fichas detectadas ..... {len(fichas)}  (el PDF repite cada ficha: capa de texto + render)")
print(f"Docentes ÚNICOS ....... {len(unicas)}")
print(f"Sin correo ............ {sum(1 for f in unicas if not f['correo'])}")
restantes = [s for s in dict.fromkeys(sueltas)]
if restantes:
    print(f"\nLíneas en mayúsculas sin clasificar ({len(restantes)}):")
    for s in restantes[:15]: print("   ", s[:70])

json.dump(unicas, open(sys.argv[2], "w"), ensure_ascii=False, indent=1)
print(f"\n→ {sys.argv[2]}")

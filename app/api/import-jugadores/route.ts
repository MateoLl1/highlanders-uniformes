import { NextRequest, NextResponse } from "next/server";
import { importarFilasJugadores, type FilaJugadorCruda } from "@/lib/importar-jugadores";
import { prisma } from "@/lib/prisma";

// Fila tal como la manda el nodo de Google Sheets de n8n: las columnas sin
// encabezado llegan como "col_N" y no se usan; las que si nos interesan
// vienen con el encabezado exacto de la hoja "Matriz".
type FilaN8n = {
  CÓDIGO?: unknown;
  "NOMBRE COMPLETO"?: unknown;
  "N°"?: unknown;
  CATEGORÍA?: unknown;
  ESTADO?: unknown;
  "SEDE DE ENTRENAMIENTO PRINCIPAL"?: unknown;
  [key: string]: unknown;
};

function mapearFila(fila: FilaN8n): FilaJugadorCruda {
  return {
    codigo: fila["CÓDIGO"],
    nombreCompleto: fila["NOMBRE COMPLETO"],
    numero: fila["N°"],
    categoria: fila["CATEGORÍA"],
    estado: fila["ESTADO"],
    sede: fila["SEDE DE ENTRENAMIENTO PRINCIPAL"],
  };
}

// POST /api/import-jugadores
//
// Pensado para ser llamado desde un nodo "HTTP Request" de n8n, despues de
// que un nodo de Google Sheets lea la hoja "Matriz" de BD Jugadores. El
// body puede ser un array de filas, { registros: [...] }, o una sola fila
// suelta (objeto) - esto ultimo cubre el caso en que el HTTP Request de n8n
// se ejecuta una vez por cada item que entrega el nodo de Google Sheets.
//
// Sin autenticacion a proposito (endpoint interno para la prueba tecnica).
// Si esto se despliega en un entorno real, agregar aqui algun tipo de
// verificacion (token compartido, IP allowlist, etc.) antes de escribir en
// la base de datos.
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON invalido." }, { status: 400 });
  }

  const crudo = Array.isArray(body) ? body : ((body as { registros?: unknown })?.registros ?? body);
  const filas = Array.isArray(crudo) ? crudo : crudo && typeof crudo === "object" ? [crudo] : null;

  if (!filas) {
    return NextResponse.json(
      { error: "El body debe ser un array de filas, { registros: [...] }, o una fila individual." },
      { status: 400 },
    );
  }

  const resultado = await importarFilasJugadores((filas as FilaN8n[]).map(mapearFila));

  await prisma.importLog.create({
    data: {
      archivo: "n8n:BD Jugadores.xlsx",
      registrosLeidos: resultado.registrosLeidos,
      registrosImportados: resultado.registrosImportados,
      registrosOmitidos: resultado.registrosOmitidos,
      errores: resultado.errores.length > 0 ? resultado.errores : undefined,
    },
  });

  return NextResponse.json(resultado, { status: 200 });
}

import path from "node:path";
import ExcelJS from "exceljs";
import { importarFilasJugadores, type FilaJugadorCruda } from "../lib/importar-jugadores";
import { prisma } from "../lib/prisma";

const SHEET_NAME = "Matriz";
const DATA_START_ROW = 3;

// Columnas de la hoja "Matriz" (indice de columna 1-based de ExcelJS).
const COL = {
  codigo: 3, // C - CODIGO
  nombre: 4, // D - NOMBRE COMPLETO
  numero: 7, // G - N° (numero de camiseta)
  categoria: 17, // Q - CATEGORIA (columna con formula, se lee el resultado)
  estado: 18, // R - ESTADO
  sede: 21, // U - SEDE DE ENTRENAMIENTO PRINCIPAL
} as const;

// Las celdas con formula (como CATEGORIA) llegan como
// { formula, result, ... } en vez del valor plano.
function extractValue(raw: unknown): unknown {
  if (raw && typeof raw === "object" && "result" in (raw as Record<string, unknown>)) {
    return (raw as Record<string, unknown>).result;
  }
  return raw;
}

async function leerFilas(filePath: string): Promise<FilaJugadorCruda[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const hoja = workbook.getWorksheet(SHEET_NAME);
  if (!hoja) {
    throw new Error(`No se encontro la hoja "${SHEET_NAME}" en el archivo.`);
  }

  const filas: FilaJugadorCruda[] = [];
  for (let rowNumber = DATA_START_ROW; rowNumber <= hoja.rowCount; rowNumber++) {
    const row = hoja.getRow(rowNumber);
    filas.push({
      codigo: extractValue(row.getCell(COL.codigo).value),
      nombreCompleto: extractValue(row.getCell(COL.nombre).value),
      numero: extractValue(row.getCell(COL.numero).value),
      categoria: extractValue(row.getCell(COL.categoria).value),
      estado: extractValue(row.getCell(COL.estado).value),
      sede: extractValue(row.getCell(COL.sede).value),
    });
  }
  return filas;
}

const DEFAULT_PATH = path.join(__dirname, "..", "data", "BD Jugadores.xlsx");

async function main() {
  const filePath = process.argv[2] ?? process.env.EXCEL_IMPORT_PATH ?? DEFAULT_PATH;

  const fs = await import("node:fs");
  if (!fs.existsSync(filePath)) {
    console.error(
      `No se encontro el archivo Excel en: ${filePath}\n\n` +
        'Coloca "BD Jugadores.xlsx" en la carpeta data/ del proyecto, o pasa la ruta manualmente:\n' +
        '  npm run import:jugadores -- "C:\\ruta\\BD Jugadores.xlsx"',
    );
    process.exit(1);
  }

  console.log(`Leyendo: ${filePath}`);
  const filas = await leerFilas(filePath);
  const resultado = await importarFilasJugadores(filas);

  await prisma.importLog.create({
    data: {
      archivo: path.basename(filePath),
      registrosLeidos: resultado.registrosLeidos,
      registrosImportados: resultado.registrosImportados,
      registrosOmitidos: resultado.registrosOmitidos,
      errores: resultado.errores.length > 0 ? resultado.errores : undefined,
    },
  });

  console.log("\nImportacion terminada:");
  console.log("  Registros leidos: ", resultado.registrosLeidos);
  console.log("  Importados:       ", resultado.registrosImportados);
  console.log("  Omitidos:         ", resultado.registrosOmitidos);
  if (resultado.errores.length > 0) {
    console.log("\nDetalle de omitidos:");
    resultado.errores.forEach((e) => console.log(`  - [${e.codigo}] ${e.motivo}`));
  }
}

main()
  .catch((error) => {
    console.error("Error al importar:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

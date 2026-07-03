import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { NUMERO_MAX, NUMERO_MIN } from "@/lib/uniforme";

// Forma normalizada de una fila, sin importar si vino de leer el .xlsx
// directamente (script CLI) o de un POST de n8n (que lee el Google Sheet).
export type FilaJugadorCruda = {
  codigo: unknown;
  nombreCompleto: unknown;
  numero: unknown;
  categoria: unknown;
  estado: unknown;
  sede: unknown;
};

export type ErrorImportacion = { codigo: string; motivo: string };

export type ResultadoImportacion = {
  registrosLeidos: number;
  registrosImportados: number;
  registrosOmitidos: number;
  errores: ErrorImportacion[];
};

// El Excel trae sedes como "A. La Pampa", "B. Carcelén", etc.
function normalizarSede(raw: string) {
  return raw.replace(/^[A-Z]\.\s*/, "").trim();
}

// El Excel trae categorias como "Sub-11"; el resto de la app usa "Sub 11".
function normalizarCategoria(raw: string) {
  return raw.replace(/-/g, " ").trim();
}

function normalizarEstado(raw: unknown) {
  return typeof raw === "string" && raw.trim() ? raw.trim().toLowerCase() : "activo";
}

type NumeroParseado = { ok: true; numero: number } | { ok: false; motivo: string };

// Algunos jugadores tienen dos numeros anotados en la misma celda
// (ej: "1-8", "33-19"): no hay forma automatica de saber cual es el
// correcto, asi que esos NO se registran.
function parseNumeroCamiseta(raw: unknown): NumeroParseado {
  if (raw === null || raw === undefined || raw === "") {
    return { ok: false, motivo: "Sin numero de camiseta asignado." };
  }

  if (typeof raw === "number") {
    if (Number.isInteger(raw) && raw >= NUMERO_MIN && raw <= NUMERO_MAX) {
      return { ok: true, numero: raw };
    }
    return { ok: false, motivo: `Numero de camiseta fuera de rango: ${raw}.` };
  }

  const texto = String(raw).trim();
  if (texto === "") {
    return { ok: false, motivo: "Sin numero de camiseta asignado." };
  }
  if (/[^0-9]/.test(texto)) {
    return {
      ok: false,
      motivo: `El jugador tiene mas de un numero anotado ("${texto}"); no se puede resolver automaticamente.`,
    };
  }

  const numero = Number(texto);
  if (!Number.isInteger(numero) || numero < NUMERO_MIN || numero > NUMERO_MAX) {
    return { ok: false, motivo: `Numero de camiseta invalido: "${texto}".` };
  }
  return { ok: true, numero };
}

async function obtenerId(
  cache: Map<string, number>,
  nombre: string,
  upsert: (nombre: string) => Promise<{ id: number }>,
) {
  const existente = cache.get(nombre);
  if (existente !== undefined) return existente;
  const registro = await upsert(nombre);
  cache.set(nombre, registro.id);
  return registro.id;
}

export async function importarFilasJugadores(
  filas: FilaJugadorCruda[],
): Promise<ResultadoImportacion> {
  const sedeCache = new Map<string, number>();
  const categoriaCache = new Map<string, number>();

  let registrosLeidos = 0;
  let registrosImportados = 0;
  const errores: ErrorImportacion[] = [];

  for (const fila of filas) {
    if (fila.codigo === null || fila.codigo === undefined || fila.codigo === "") continue;

    registrosLeidos++;
    const codigoJugador = String(fila.codigo).trim();
    const omitir = (motivo: string) => errores.push({ codigo: codigoJugador, motivo });

    if (!fila.nombreCompleto || typeof fila.nombreCompleto !== "string") {
      omitir("Sin nombre completo.");
      continue;
    }

    const numeroParseado = parseNumeroCamiseta(fila.numero);
    if (!numeroParseado.ok) {
      omitir(numeroParseado.motivo);
      continue;
    }

    if (!fila.categoria || typeof fila.categoria !== "string") {
      omitir("Sin categoria.");
      continue;
    }
    if (!fila.sede || typeof fila.sede !== "string") {
      omitir("Sin sede.");
      continue;
    }

    const nombreCompleto = fila.nombreCompleto.trim();
    const nombreCategoria = normalizarCategoria(fila.categoria);
    const nombreSede = normalizarSede(fila.sede);
    const estado = normalizarEstado(fila.estado);
    const numeroCamiseta = numeroParseado.numero;

    try {
      const sedeId = await obtenerId(sedeCache, nombreSede, (nombre) =>
        prisma.sede.upsert({ where: { nombre }, update: {}, create: { nombre } }),
      );
      const categoriaId = await obtenerId(categoriaCache, nombreCategoria, (nombre) =>
        prisma.categoria.upsert({ where: { nombre }, update: {}, create: { nombre } }),
      );

      await prisma.jugador.upsert({
        where: { codigoJugador },
        update: { nombreCompleto, numeroCamiseta, sedeId, categoriaId, estado },
        create: { codigoJugador, nombreCompleto, numeroCamiseta, sedeId, categoriaId, estado },
      });

      registrosImportados++;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        omitir(
          `Numero ${numeroCamiseta} ya esta tomado en ${nombreSede} / ${nombreCategoria} por otro jugador (duplicado en la fuente).`,
        );
      } else {
        omitir(`Error inesperado: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  return {
    registrosLeidos,
    registrosImportados,
    registrosOmitidos: errores.length,
    errores,
  };
}

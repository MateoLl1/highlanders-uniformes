import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const NUMERO_MIN = 1;
export const NUMERO_MAX = 99;
export const SUGERENCIAS_DEFAULT = 12;

type PrismaClientOrTx = typeof prisma | Prisma.TransactionClient;

export function numeroEsValido(numero: number) {
  return (
    Number.isInteger(numero) && numero >= NUMERO_MIN && numero <= NUMERO_MAX
  );
}

// Fuente de verdad de "numero ocupado": la tabla jugadores, protegida por el
// indice unico (sedeId, categoriaId, numeroCamiseta) definido en el schema.
export async function numeroEstaOcupado(
  db: PrismaClientOrTx,
  params: { sedeId: number; categoriaId: number; numeroCamiseta: number },
) {
  const existente = await db.jugador.findFirst({
    where: {
      sedeId: params.sedeId,
      categoriaId: params.categoriaId,
      numeroCamiseta: params.numeroCamiseta,
    },
    select: { id: true },
  });
  return existente !== null;
}

export async function numerosOcupados(
  db: PrismaClientOrTx,
  params: { sedeId: number; categoriaId: number },
) {
  const jugadores = await db.jugador.findMany({
    where: { sedeId: params.sedeId, categoriaId: params.categoriaId },
    select: { numeroCamiseta: true },
  });
  return new Set(jugadores.map((jugador) => jugador.numeroCamiseta));
}

export function sugerirNumerosLibres(
  ocupados: Set<number>,
  cantidad: number = SUGERENCIAS_DEFAULT,
) {
  const libres: number[] = [];
  for (let numero = NUMERO_MIN; numero <= NUMERO_MAX; numero++) {
    if (!ocupados.has(numero)) {
      libres.push(numero);
      if (libres.length >= cantidad) break;
    }
  }
  return libres;
}

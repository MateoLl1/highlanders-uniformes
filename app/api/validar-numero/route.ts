import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { NUMERO_MAX, NUMERO_MIN, numeroEsValido, numeroEstaOcupado } from "@/lib/uniforme";

function parseId(value: string | null) {
  if (!value) return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// GET /api/validar-numero?sedeId=1&categoriaId=3&numero=10
// Validacion en tiempo real que usa el formulario mientras el usuario escribe
// el numero de camiseta. Consulta directa a PostgreSQL via Prisma: la
// disponibilidad real depende de la tabla jugadores, no de datos simulados.
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const sedeId = parseId(searchParams.get("sedeId"));
  const categoriaId = parseId(searchParams.get("categoriaId"));
  const numero = Number(searchParams.get("numero"));

  if (!sedeId || !categoriaId) {
    return NextResponse.json(
      { error: "sedeId y categoriaId son requeridos y deben ser numericos." },
      { status: 400 },
    );
  }

  if (!numeroEsValido(numero)) {
    return NextResponse.json(
      {
        error: `numero es requerido y debe ser un entero entre ${NUMERO_MIN} y ${NUMERO_MAX}.`,
      },
      { status: 400 },
    );
  }

  const [sede, categoria] = await Promise.all([
    prisma.sede.findUnique({ where: { id: sedeId } }),
    prisma.categoria.findUnique({ where: { id: categoriaId } }),
  ]);

  if (!sede || !categoria) {
    return NextResponse.json(
      { error: "Sede o categoria no existen." },
      { status: 404 },
    );
  }

  const ocupado = await numeroEstaOcupado(prisma, {
    sedeId,
    categoriaId,
    numeroCamiseta: numero,
  });

  return NextResponse.json({
    disponible: !ocupado,
    numero,
    sedeId,
    categoriaId,
    sede: sede.nombre,
    categoria: categoria.nombre,
  });
}

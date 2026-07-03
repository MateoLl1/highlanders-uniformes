import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SUGERENCIAS_DEFAULT,
  numerosOcupados,
  sugerirNumerosLibres,
} from "@/lib/uniforme";

function parseId(value: string | null) {
  if (!value) return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// GET /api/numeros-disponibles?sedeId=1&categoriaId=3
// Devuelve los numeros ya tomados y una lista de sugerencias libres para esa
// combinacion de sede + categoria. Se llama cada vez que el usuario cambia
// sede o categoria en el formulario, antes de que escriba un numero.
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const sedeId = parseId(searchParams.get("sedeId"));
  const categoriaId = parseId(searchParams.get("categoriaId"));

  if (!sedeId || !categoriaId) {
    return NextResponse.json(
      { error: "sedeId y categoriaId son requeridos y deben ser numericos." },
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

  const ocupados = await numerosOcupados(prisma, { sedeId, categoriaId });
  const sugeridos = sugerirNumerosLibres(ocupados, SUGERENCIAS_DEFAULT);

  return NextResponse.json({
    sedeId,
    categoriaId,
    ocupados: Array.from(ocupados).sort((a, b) => a - b),
    sugeridos,
  });
}

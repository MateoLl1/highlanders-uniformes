import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Catalogo de sedes y categorias tal como estan en PostgreSQL.
// El formulario ya no usa listas hardcodeadas: Postgres es la fuente confiable.
export async function GET() {
  const [sedes, categorias] = await Promise.all([
    prisma.sede.findMany({
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
    prisma.categoria.findMany({
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
  ]);

  return NextResponse.json({ sedes, categorias });
}

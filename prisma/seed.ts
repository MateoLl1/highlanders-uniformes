import { prisma } from "../lib/prisma";

// Sedes y categorias son catalogos maestros del club: cambian muy poco y no
// dependen del Excel de jugadores, por eso se siembran aparte con este script
// en vez de esperar a la importacion (que es un paso 2 con n8n).
const SEDES = ["La Pampa", "Carcelén", "Pomasqui"];

const CATEGORIAS = [
  "Sub 5",
  "Sub 6",
  "Sub 7",
  "Sub 8",
  "Sub 9",
  "Sub 10",
  "Sub 11",
  "Sub 12",
  "Sub 13",
  "Sub 14",
];

async function main() {
  for (const nombre of SEDES) {
    await prisma.sede.upsert({
      where: { nombre },
      update: {},
      create: { nombre },
    });
  }

  for (const nombre of CATEGORIAS) {
    await prisma.categoria.upsert({
      where: { nombre },
      update: {},
      create: { nombre },
    });
  }

  console.log(`Seed listo: ${SEDES.length} sedes, ${CATEGORIAS.length} categorias.`);
}

main()
  .catch((error) => {
    console.error("Error al sembrar catalogos:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

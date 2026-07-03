import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { NUMERO_MAX, NUMERO_MIN, numeroEsValido, numeroEstaOcupado } from "@/lib/uniforme";

type SolicitudPayload = {
  nombreJugador: string;
  nombreCamiseta: string;
  contextoNombre: string;
  numeroCamiseta: number;
  sedeId: number;
  categoriaId: number;
  tipoUniforme: string;
  talla: string;
  celebracion: string;
  nota?: string;
};

const REQUIRED_STRING_FIELDS = [
  "nombreJugador",
  "nombreCamiseta",
  "contextoNombre",
  "tipoUniforme",
  "talla",
  "celebracion",
] as const;

function validarPayload(body: unknown) {
  const errores: string[] = [];

  if (typeof body !== "object" || body === null) {
    return { errores: ["Cuerpo de la solicitud invalido."], data: null };
  }

  const raw = body as Record<string, unknown>;

  for (const campo of REQUIRED_STRING_FIELDS) {
    const valor = raw[campo];
    if (typeof valor !== "string" || valor.trim().length === 0) {
      errores.push(`El campo "${campo}" es requerido.`);
    }
  }

  const sedeId = Number(raw.sedeId);
  if (!Number.isInteger(sedeId) || sedeId <= 0) {
    errores.push('El campo "sedeId" es requerido y debe ser un entero valido.');
  }

  const categoriaId = Number(raw.categoriaId);
  if (!Number.isInteger(categoriaId) || categoriaId <= 0) {
    errores.push('El campo "categoriaId" es requerido y debe ser un entero valido.');
  }

  const numeroCamiseta = Number(raw.numeroCamiseta);
  if (!numeroEsValido(numeroCamiseta)) {
    errores.push(
      `El campo "numeroCamiseta" debe ser un entero entre ${NUMERO_MIN} y ${NUMERO_MAX}.`,
    );
  }

  const nota = typeof raw.nota === "string" ? raw.nota.trim() : undefined;

  if (errores.length > 0) {
    return { errores, data: null };
  }

  const data: SolicitudPayload = {
    nombreJugador: (raw.nombreJugador as string).trim(),
    nombreCamiseta: (raw.nombreCamiseta as string).trim(),
    contextoNombre: (raw.contextoNombre as string).trim(),
    numeroCamiseta,
    sedeId,
    categoriaId,
    tipoUniforme: (raw.tipoUniforme as string).trim(),
    talla: (raw.talla as string).trim(),
    celebracion: (raw.celebracion as string).trim(),
    nota: nota && nota.length > 0 ? nota : undefined,
  };

  return { errores: [], data };
}

// POST /api/solicitud-uniforme
//
// 1. Vuelve a validar todo en el backend (nunca confiar solo en el frontend).
// 2. Vuelve a chequear disponibilidad del numero contra jugadores.
// 3. Dentro de una misma transaccion, crea el Jugador (esto es lo que
//    "reclama" el numero) y luego la SolicitudUniforme.
//
// El paso 3 es el que realmente evita duplicados en concurrencia: si dos
// solicitudes llegan casi al mismo tiempo, ambas pueden pasar el chequeo del
// paso 2, pero solo una de las dos inserciones en "jugadores" va a tener
// exito porque el indice unico (sedeId, categoriaId, numeroCamiseta) rechaza
// a la segunda con el error P2002. Esa es la garantia real de PostgreSQL que
// pide la prueba, el chequeo previo es solo para dar feedback rapido al
// usuario antes de llegar a ese punto.
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON invalido." }, { status: 400 });
  }

  const { errores, data } = validarPayload(body);
  if (!data) {
    return NextResponse.json({ error: "Datos invalidos.", detalles: errores }, { status: 400 });
  }

  const [sede, categoria] = await Promise.all([
    prisma.sede.findUnique({ where: { id: data.sedeId } }),
    prisma.categoria.findUnique({ where: { id: data.categoriaId } }),
  ]);

  if (!sede || !categoria) {
    return NextResponse.json({ error: "Sede o categoria no existen." }, { status: 404 });
  }

  const ocupadoAntesDeIntentar = await numeroEstaOcupado(prisma, {
    sedeId: data.sedeId,
    categoriaId: data.categoriaId,
    numeroCamiseta: data.numeroCamiseta,
  });

  if (ocupadoAntesDeIntentar) {
    return NextResponse.json(
      { error: "Ese numero ya esta ocupado para esta sede y categoria." },
      { status: 409 },
    );
  }

  try {
    const solicitud = await prisma.$transaction(async (tx) => {
      // Codigo temporal para jugadores que ingresan por el formulario y aun
      // no tienen el codigo oficial que asigna el club (ese llega luego via
      // el Excel/n8n y se puede reconciliar manualmente).
      const codigoJugador = `FORM-${randomUUID().split("-")[0].toUpperCase()}`;

      await tx.jugador.create({
        data: {
          codigoJugador,
          nombreCompleto: data.nombreJugador,
          numeroCamiseta: data.numeroCamiseta,
          sedeId: data.sedeId,
          categoriaId: data.categoriaId,
        },
      });

      return tx.solicitudUniforme.create({
        data: {
          nombreJugador: data.nombreJugador,
          nombreCamiseta: data.nombreCamiseta,
          contextoNombre: data.contextoNombre,
          numeroCamiseta: data.numeroCamiseta,
          sedeId: data.sedeId,
          categoriaId: data.categoriaId,
          tipoUniforme: data.tipoUniforme,
          talla: data.talla,
          celebracion: data.celebracion,
          nota: data.nota,
        },
      });
    });

    return NextResponse.json({ solicitud }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          error:
            "Ese numero acaba de ser tomado por otra solicitud. Elige otro numero.",
        },
        { status: 409 },
      );
    }

    console.error("Error al crear solicitud de uniforme:", error);
    return NextResponse.json(
      { error: "No se pudo guardar la solicitud. Intenta nuevamente." },
      { status: 500 },
    );
  }
}

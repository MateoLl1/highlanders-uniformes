-- CreateTable
CREATE TABLE "sedes" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sedes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categorias" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jugadores" (
    "id" SERIAL NOT NULL,
    "codigoJugador" TEXT NOT NULL,
    "nombreCompleto" TEXT NOT NULL,
    "numeroCamiseta" INTEGER NOT NULL,
    "sedeId" INTEGER NOT NULL,
    "categoriaId" INTEGER NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'activo',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jugadores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "solicitudes_uniforme" (
    "id" SERIAL NOT NULL,
    "nombreJugador" TEXT NOT NULL,
    "nombreCamiseta" TEXT NOT NULL,
    "contextoNombre" TEXT NOT NULL,
    "numeroCamiseta" INTEGER NOT NULL,
    "sedeId" INTEGER NOT NULL,
    "categoriaId" INTEGER NOT NULL,
    "tipoUniforme" TEXT NOT NULL,
    "talla" TEXT NOT NULL,
    "celebracion" TEXT NOT NULL,
    "nota" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'pendiente',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "solicitudes_uniforme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_logs" (
    "id" SERIAL NOT NULL,
    "archivo" TEXT NOT NULL,
    "registrosLeidos" INTEGER NOT NULL,
    "registrosImportados" INTEGER NOT NULL,
    "registrosOmitidos" INTEGER NOT NULL,
    "errores" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sedes_nombre_key" ON "sedes"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "categorias_nombre_key" ON "categorias"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "jugadores_codigoJugador_key" ON "jugadores"("codigoJugador");

-- CreateIndex
CREATE UNIQUE INDEX "jugadores_sedeId_categoriaId_numeroCamiseta_key" ON "jugadores"("sedeId", "categoriaId", "numeroCamiseta");

-- AddForeignKey
ALTER TABLE "jugadores" ADD CONSTRAINT "jugadores_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "sedes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jugadores" ADD CONSTRAINT "jugadores_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitudes_uniforme" ADD CONSTRAINT "solicitudes_uniforme_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "sedes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitudes_uniforme" ADD CONSTRAINT "solicitudes_uniforme_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

import Link from "next/link";
import { prisma } from "@/lib/prisma";
import styles from "./jugadoresList.module.css";

function parseId(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

export default async function JugadoresPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const sedeId = parseId(params.sedeId);
  const categoriaId = parseId(params.categoriaId);

  const [sedes, categorias, jugadores] = await Promise.all([
    prisma.sede.findMany({ orderBy: { nombre: "asc" } }),
    prisma.categoria.findMany({ orderBy: { nombre: "asc" } }),
    prisma.jugador.findMany({
      where: {
        sedeId,
        categoriaId,
      },
      include: { sede: true, categoria: true },
      orderBy: [{ sede: { nombre: "asc" } }, { categoria: { nombre: "asc" } }, { numeroCamiseta: "asc" }],
    }),
  ]);

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <header className={styles.header}>
          <span className={styles.badge}>QUITO HIGHLANDERS FC</span>
          <h1 className={styles.title}>📋 Jugadores registrados</h1>
          <p className={styles.description}>
            Listado de jugadores en PostgreSQL: los que vienen del Excel importado
            y los que se registraron por el formulario de pedido de uniforme.
          </p>
          <Link href="/formulario-uniforme" className={styles.navLink}>
            ← Ir al formulario de pedido
          </Link>
        </header>

        <div className={styles.body}>
          <form className={styles.filters} method="get">
            <div className={styles.field}>
              <label className={styles.label} htmlFor="sedeId">
                Sede
              </label>
              <select id="sedeId" name="sedeId" defaultValue={sedeId ?? ""} className={styles.select}>
                <option value="">Todas las sedes</option>
                {sedes.map((sede) => (
                  <option key={sede.id} value={sede.id}>
                    {sede.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="categoriaId">
                Categoría
              </label>
              <select
                id="categoriaId"
                name="categoriaId"
                defaultValue={categoriaId ?? ""}
                className={styles.select}
              >
                <option value="">Todas las categorías</option>
                {categorias.map((categoria) => (
                  <option key={categoria.id} value={categoria.id}>
                    {categoria.nombre}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className={styles.filterButton}>
              Filtrar
            </button>
          </form>

          <p className={styles.summary}>{jugadores.length} jugador(es) encontrados.</p>

          <div className={styles.tableWrap}>
            {jugadores.length === 0 ? (
              <p className={styles.empty}>No hay jugadores para este filtro.</p>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Nombre completo</th>
                    <th>Número</th>
                    <th>Sede</th>
                    <th>Categoría</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {jugadores.map((jugador) => (
                    <tr key={jugador.id}>
                      <td>{jugador.codigoJugador}</td>
                      <td>{jugador.nombreCompleto}</td>
                      <td>{jugador.numeroCamiseta}</td>
                      <td>{jugador.sede.nombre}</td>
                      <td>{jugador.categoria.nombre}</td>
                      <td className={jugador.estado === "activo" ? styles.estadoActivo : styles.estadoOtro}>
                        {jugador.estado}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

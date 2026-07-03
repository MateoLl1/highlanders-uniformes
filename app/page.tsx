import Link from "next/link";

export default function Home() {
  return (
    <main style={{ padding: "40px", fontFamily: "Arial, sans-serif" }}>
      <h1>🎽 Pedido Oficial de Uniformes</h1>

      <p>
        Sistema de validación para pedidos de uniformes de Quito Highlanders FC.
      </p>

      <p>
        En este formulario se validará que el número de camiseta no esté repetido
        dentro de la misma sede y categoría.
      </p>

      <h2>Regla principal</h2>

      <p>
        Número de camiseta + Categoría + Sede debe ser único.
      </p>

      <p>
        <Link href="/formulario-uniforme">Ir al formulario de pedido →</Link>
      </p>
    </main>
  );
}
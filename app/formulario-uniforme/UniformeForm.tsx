"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import styles from "./uniformeForm.module.css";

type Catalogo = { id: number; nombre: string };
type NumeroStatus = "idle" | "checking" | "disponible" | "ocupado" | "error";

const NUMERO_MIN = 1;
const NUMERO_MAX = 99;
const DEBOUNCE_MS = 400;

// Tallas de venta del club (ninos y adultos). No depende de la base de datos
// porque, igual que el tipo de uniforme, es un catalogo fijo del taller de
// confeccion y no cambia con el Excel de jugadores.
const TALLAS = ["6", "8", "10", "12", "14", "16", "XS", "S", "M", "L", "XL", "XXL"];

export default function UniformeForm() {
  const [sedes, setSedes] = useState<Catalogo[]>([]);
  const [categorias, setCategorias] = useState<Catalogo[]>([]);
  const [catalogosError, setCatalogosError] = useState<string | null>(null);

  const [nombreJugador, setNombreJugador] = useState("");
  const [nombreCamiseta, setNombreCamiseta] = useState("");
  const [contextoNombre, setContextoNombre] = useState("");
  const [numero, setNumero] = useState("");
  const [sedeId, setSedeId] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [tipoUniforme, setTipoUniforme] = useState("");
  const [talla, setTalla] = useState("");
  const [celebracion, setCelebracion] = useState("");
  const [nota, setNota] = useState("");

  // Ultima respuesta de /api/numeros-disponibles, junto con la sede/categoria
  // a la que corresponde (para saber si sigue vigente o quedo obsoleta).
  const [sugerenciasData, setSugerenciasData] = useState<{
    sedeId: string;
    categoriaId: string;
    sugeridos: number[];
    ocupados: number[];
  } | null>(null);

  // Resultado de la ultima llamada a /api/validar-numero que tuvo exito, mas
  // el estado de la llamada en curso. El status/mensaje que se muestra se
  // calcula durante el render (mas abajo) en vez de guardarse como estado
  // propio, para no tener que "resetearlo" desde un efecto.
  const [numeroChecked, setNumeroChecked] = useState<{
    numero: number;
    sedeId: string;
    categoriaId: string;
    disponible: boolean;
  } | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<
    { tipo: "success" | "error"; mensaje: string } | null
  >(null);

  useEffect(() => {
    let cancelado = false;
    fetch("/api/catalogos")
      .then((res) => res.json())
      .then((data) => {
        if (cancelado) return;
        setSedes(data.sedes ?? []);
        setCategorias(data.categorias ?? []);
      })
      .catch(() => {
        if (!cancelado) {
          setCatalogosError("No se pudieron cargar sedes y categorías.");
        }
      });
    return () => {
      cancelado = true;
    };
  }, []);

  // Si sede o categoria cambian, el numero que estaba escrito puede dejar de
  // aplicar. Este es un ajuste de estado derivado de un cambio de props, asi
  // que se hace durante el render (patron recomendado por React) en vez de
  // en un efecto, para evitar un ciclo extra de render.
  const [prevClave, setPrevClave] = useState(`${sedeId}|${categoriaId}`);
  const claveActual = `${sedeId}|${categoriaId}`;
  if (prevClave !== claveActual) {
    setPrevClave(claveActual);
    if (numero !== "") setNumero("");
  }

  useEffect(() => {
    if (!sedeId || !categoriaId) return;

    let cancelado = false;
    fetch(`/api/numeros-disponibles?sedeId=${sedeId}&categoriaId=${categoriaId}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelado) return;
        setSugerenciasData({
          sedeId,
          categoriaId,
          sugeridos: data.sugeridos ?? [],
          ocupados: data.ocupados ?? [],
        });
      })
      .catch(() => {
        if (cancelado) return;
        setSugerenciasData({ sedeId, categoriaId, sugeridos: [], ocupados: [] });
      });

    return () => {
      cancelado = true;
    };
  }, [sedeId, categoriaId]);

  const sugerenciasVigentes =
    sugerenciasData &&
    sugerenciasData.sedeId === sedeId &&
    sugerenciasData.categoriaId === categoriaId
      ? sugerenciasData
      : null;
  const cargandoSugerencias = Boolean(sedeId && categoriaId && !sugerenciasVigentes);
  const sugerencias = sugerenciasVigentes?.sugeridos ?? [];
  const ocupados = sugerenciasVigentes?.ocupados ?? [];

  const numeroInt = Number(numero);
  const formatoValido =
    numero.trim() !== "" &&
    Number.isInteger(numeroInt) &&
    numeroInt >= NUMERO_MIN &&
    numeroInt <= NUMERO_MAX;

  // requestId evita que una respuesta vieja (de un numero que el usuario ya
  // cambio) sobreescriba el estado de la peticion mas reciente.
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (!sedeId || !categoriaId || !formatoValido) return;

    const idActual = ++requestIdRef.current;
    const timeoutId = setTimeout(() => {
      setChecking(true);
      setCheckError(null);
      fetch(`/api/validar-numero?sedeId=${sedeId}&categoriaId=${categoriaId}&numero=${numeroInt}`)
        .then((res) => res.json())
        .then((data) => {
          if (idActual !== requestIdRef.current) return;
          setNumeroChecked({ numero: numeroInt, sedeId, categoriaId, disponible: Boolean(data.disponible) });
        })
        .catch(() => {
          if (idActual !== requestIdRef.current) return;
          setCheckError("No se pudo validar el número, intenta de nuevo.");
        })
        .finally(() => {
          if (idActual !== requestIdRef.current) return;
          setChecking(false);
        });
    }, DEBOUNCE_MS);

    return () => clearTimeout(timeoutId);
  }, [formatoValido, numeroInt, sedeId, categoriaId]);

  const coincideConUltimoCheck =
    numeroChecked !== null &&
    numeroChecked.numero === numeroInt &&
    numeroChecked.sedeId === sedeId &&
    numeroChecked.categoriaId === categoriaId;

  let numeroStatus: NumeroStatus = "idle";
  let numeroMensaje = "";

  if (numero.trim() === "") {
    numeroStatus = "idle";
  } else if (!formatoValido) {
    numeroStatus = "error";
    numeroMensaje = `El número debe ser un entero entre ${NUMERO_MIN} y ${NUMERO_MAX}.`;
  } else if (checking) {
    numeroStatus = "checking";
    numeroMensaje = "Verificando disponibilidad...";
  } else if (checkError) {
    numeroStatus = "error";
    numeroMensaje = checkError;
  } else if (coincideConUltimoCheck) {
    numeroStatus = numeroChecked!.disponible ? "disponible" : "ocupado";
    numeroMensaje = numeroChecked!.disponible
      ? `El número ${numeroInt} está disponible.`
      : `El número ${numeroInt} ya está ocupado para esta sede y categoría.`;
  }

  const puedeEnviar = numeroStatus === "disponible" && !enviando;

  function resetFormulario() {
    setNombreJugador("");
    setNombreCamiseta("");
    setContextoNombre("");
    setNumero("");
    setTipoUniforme("");
    setTalla("");
    setCelebracion("");
    setNota("");
    setNumeroChecked(null);
    setCheckError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResultado(null);

    if (numeroStatus !== "disponible") {
      setResultado({
        tipo: "error",
        mensaje: "Debes elegir un número validado y disponible antes de enviar.",
      });
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch("/api/solicitud-uniforme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombreJugador,
          nombreCamiseta,
          contextoNombre,
          numeroCamiseta: Number(numero),
          sedeId: Number(sedeId),
          categoriaId: Number(categoriaId),
          tipoUniforme,
          talla,
          celebracion,
          nota: nota.trim() ? nota : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setResultado({ tipo: "error", mensaje: data.error ?? "No se pudo enviar el pedido." });
        if (res.status === 409) {
          // Alguien mas tomo el numero justo antes: marcamos ese numero como
          // ocupado en vez de dejar el boton habilitado con un numero ya invalido.
          setNumeroChecked({ numero: numeroInt, sedeId, categoriaId, disponible: false });
        }
        return;
      }

      setResultado({ tipo: "success", mensaje: "Pedido de uniforme enviado correctamente." });
      resetFormulario();
    } catch {
      setResultado({ tipo: "error", mensaje: "Error de red al enviar el pedido." });
    } finally {
      setEnviando(false);
    }
  }

  const numeroMessageClass =
    numeroStatus === "disponible"
      ? styles.successMessage
      : numeroStatus === "ocupado" || numeroStatus === "error"
        ? styles.errorMessage
        : numeroStatus === "checking"
          ? styles.infoMessage
          : styles.neutralMessage;

  return (
    <section className={styles.card}>
      <header className={styles.header}>
        <span className={styles.badge}>QUITO HIGHLANDERS FC</span>

        <h1 className={styles.title}>🎽 Pedido Oficial de Uniformes</h1>

        <p className={styles.description}>
          Este formulario recopila la información necesaria para producir los
          uniformes personalizados de los jugadores. Antes de enviar, se validará
          que el número de camiseta esté disponible según sede y categoría.
        </p>

        <Link href="/jugadores" className={styles.navLink}>
          Ver jugadores registrados →
        </Link>
      </header>

      <form className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.notice}>
          <strong>Regla principal:</strong> la combinación número de camiseta +
          categoría + sede debe ser única.
        </div>

        {catalogosError && <p className={styles.errorMessage}>{catalogosError}</p>}

        <div className={styles.field}>
          <label className={styles.label}>Nombre completo del jugador *</label>
          <span className={styles.help}>
            Escriba los dos nombres seguidos de los dos apellidos tal como constan
            en la cédula.
          </span>
          <input
            className={styles.input}
            type="text"
            required
            placeholder="Ej: Juan Mateo Pérez López"
            value={nombreJugador}
            onChange={(e) => setNombreJugador(e.target.value)}
          />
        </div>

        <div className={styles.gridThree}>
          <div className={styles.field}>
            <label className={styles.label}>Sede *</label>
            <select
              className={styles.select}
              required
              value={sedeId}
              onChange={(e) => setSedeId(e.target.value)}
            >
              <option value="">Seleccione sede</option>
              {sedes.map((sede) => (
                <option key={sede.id} value={sede.id}>
                  {sede.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Categoría / Sub *</label>
            <select
              className={styles.select}
              required
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
            >
              <option value="">Seleccione categoría</option>
              {categorias.map((categoria) => (
                <option key={categoria.id} value={categoria.id}>
                  {categoria.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Talla *</label>
            <select
              className={styles.select}
              required
              value={talla}
              onChange={(e) => setTalla(e.target.value)}
            >
              <option value="">Seleccione talla</option>
              {TALLAS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={styles.gridTwo}>
          <div className={styles.field}>
            <label className={styles.label}>Nombre en la camiseta *</label>
            <span className={styles.help}>
              Puede ser nombre, apellido o nombre creativo.
            </span>
            <input
              className={styles.input}
              type="text"
              required
              placeholder="Ej: El Rayo"
              value={nombreCamiseta}
              onChange={(e) => setNombreCamiseta(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Número en la camiseta *</label>
            <span className={styles.help}>
              {sedeId && categoriaId
                ? "Se valida en tiempo real contra la sede y categoría elegidas."
                : "Elige primero sede y categoría."}
            </span>
            <input
              className={styles.input}
              type="number"
              min={NUMERO_MIN}
              max={NUMERO_MAX}
              required
              disabled={!sedeId || !categoriaId}
              placeholder="Ej: 10"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
            />
            {(sedeId && categoriaId) && numeroMensaje && (
              <p className={numeroMessageClass}>{numeroMensaje}</p>
            )}
          </div>
        </div>

        {sedeId && categoriaId && (
          <div className={styles.validationBox}>
            <p className={styles.validationTitle}>🔢 Números sugeridos disponibles</p>
            {cargandoSugerencias ? (
              <p className={styles.neutralMessage}>Cargando disponibilidad...</p>
            ) : sugerencias.length > 0 ? (
              <div className={styles.suggestionsRow}>
                {sugerencias.map((sugerido) => (
                  <button
                    key={sugerido}
                    type="button"
                    className={
                      numero === String(sugerido)
                        ? styles.suggestionChipActive
                        : styles.suggestionChip
                    }
                    onClick={() => setNumero(String(sugerido))}
                  >
                    {sugerido}
                  </button>
                ))}
              </div>
            ) : (
              <p className={styles.errorMessage}>
                No hay números libres en el rango 1-99 para esta sede y categoría.
              </p>
            )}
            <p className={styles.validationFooter}>
              {ocupados.length} número(s) ya ocupado(s) en esta combinación.
            </p>
          </div>
        )}

        <div className={styles.field}>
          <label className={styles.label}>
            Contexto o significado del nombre en la camiseta *
          </label>
          <textarea
            className={styles.textarea}
            required
            placeholder="Explique brevemente el origen, significado o inspiración del nombre elegido."
            value={contextoNombre}
            onChange={(e) => setContextoNombre(e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>Tipo de uniforme o prenda *</label>
          <select
            className={styles.select}
            required
            value={tipoUniforme}
            onChange={(e) => setTipoUniforme(e.target.value)}
          >
            <option value="">Seleccione una opción</option>
            <option value="Uniforme completo titular">
              Uniforme completo titular verde con dorado
            </option>
            <option value="Solo camiseta">Solo camiseta</option>
            <option value="Solo pantaloneta">Solo pantaloneta</option>
            <option value="Solo medias">Solo medias</option>
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>
            Descripción de la celebración del jugador *
          </label>
          <textarea
            className={styles.textarea}
            required
            placeholder="Describa el gesto o movimiento que desea para la celebración característica."
            value={celebracion}
            onChange={(e) => setCelebracion(e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>Nota o instrucción adicional</label>
          <textarea
            className={styles.textarea}
            placeholder="Opcional"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
        </div>

        {resultado && (
          <p
            className={
              resultado.tipo === "success" ? styles.successMessage : styles.errorMessage
            }
          >
            {resultado.mensaje}
          </p>
        )}

        <button className={styles.button} type="submit" disabled={!puedeEnviar}>
          {enviando ? "Enviando..." : "Enviar pedido de uniforme"}
        </button>
      </form>
    </section>
  );
}

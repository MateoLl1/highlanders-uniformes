"use client";

import styles from "./uniformeForm.module.css";

export default function UniformeForm() {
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
      </header>

      <form className={styles.form}>
        <div className={styles.notice}>
          <strong>Regla principal:</strong> la combinación número de camiseta +
          categoría + sede debe ser única.
        </div>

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
          />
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
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Número en la camiseta *</label>
            <span className={styles.help}>
              Se validará contra sede y categoría.
            </span>
            <input
              className={styles.input}
              type="number"
              required
              placeholder="Ej: 10"
            />
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>
            Contexto o significado del nombre en la camiseta *
          </label>
          <textarea
            className={styles.textarea}
            required
            placeholder="Explique brevemente el origen, significado o inspiración del nombre elegido."
          />
        </div>

        <div className={styles.gridThree}>
          <div className={styles.field}>
            <label className={styles.label}>Sede *</label>
            <select className={styles.select} required>
              <option value="">Seleccione sede</option>
              <option value="La Pampa">La Pampa</option>
              <option value="Carcelén">Carcelén</option>
              <option value="Pomasqui">Pomasqui</option>
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Categoría / Sub *</label>
            <select className={styles.select} required>
              <option value="">Seleccione categoría</option>
              <option value="Sub 5">Sub 5</option>
              <option value="Sub 6">Sub 6</option>
              <option value="Sub 7">Sub 7</option>
              <option value="Sub 8">Sub 8</option>
              <option value="Sub 9">Sub 9</option>
              <option value="Sub 10">Sub 10</option>
              <option value="Sub 11">Sub 11</option>
              <option value="Sub 12">Sub 12</option>
              <option value="Sub 13">Sub 13</option>
              <option value="Sub 14">Sub 14</option>
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Talla *</label>
            <input
              className={styles.input}
              type="text"
              required
              placeholder="Ej: 30, XS, S, M"
            />
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>Tipo de uniforme o prenda *</label>
          <select className={styles.select} required>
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
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>
            Nota o instrucción adicional
          </label>
          <textarea
            className={styles.textarea}
            placeholder="Opcional"
          />
        </div>

        <button className={styles.button} type="submit">
          Enviar pedido de uniforme
        </button>
      </form>
    </section>
  );
}
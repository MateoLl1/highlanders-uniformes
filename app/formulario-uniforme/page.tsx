import styles from "./uniformeForm.module.css";
import UniformeForm from "./UniformeForm";

export default function FormularioUniformePage() {
  return (
    <main className={styles.page}>
      <UniformeForm />
    </main>
  );
}
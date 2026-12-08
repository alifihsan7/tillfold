import styles from "./overview.module.css";

interface PaycheckProgressProps {
  completed: number;
  total: number;
  amount: string;
  onContinue: () => void;
}

export function PaycheckProgress({ completed, total, amount, onContinue }: PaycheckProgressProps) {
  return (
    <div className={`${styles.banner} motion-rise`} role="status">
      <p className={styles.bannerText}>
        <strong>Gaji sedang dibagi</strong>
        <span className={styles.badge}>{completed} dari {total} selesai</span>
        <span>{amount} · lanjutkan transfer</span>
      </p>
      <button type="button" className={`${styles.button} ${styles.bannerAction}`} onClick={onContinue}>Tandai transfer</button>
    </div>
  );
}

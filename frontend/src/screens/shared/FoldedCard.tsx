import type { ReactNode } from "react";
import styles from "./shared.module.css";

export function FoldedCard({ labelledBy, className, children }: { labelledBy: string; className?: string; children: ReactNode }) {
  return (
    <div className={styles.foldWrap}>
      <section aria-labelledby={labelledBy} className={[styles.folded, className].filter(Boolean).join(" ")}>{children}</section>
      <div className={styles.fold} aria-hidden="true" />
    </div>
  );
}

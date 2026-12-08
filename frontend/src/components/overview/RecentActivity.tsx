"use client";

import type { CSSProperties } from "react";
import type { Transaction } from "@/components/TransactionTable";
import { TransactionRows } from "@/components/transactions/TransactionRows";
import styles from "./overview.module.css";

interface RecentActivityProps {
  transactions: Transaction[];
  newIds?: ReadonlySet<number>;
  hidden: boolean;
  toneOf: (category: string) => string;
  formatRupiah: (value: number) => string;
  onOpenAll: () => void;
  onAdd: () => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
}

export function RecentActivity({
  transactions, newIds, hidden, toneOf, formatRupiah, onOpenAll, onAdd, onEdit, onDelete,
}: RecentActivityProps) {
  return (
    <section className={`${styles.panel} ${styles.activity} ${styles.wide} motion-rise`}
      style={{ "--order": 2 } as CSSProperties} aria-labelledby="activity-title">
      <div className={styles.panelHead}>
        <h2 id="activity-title" className={styles.panelTitle}>Transaksi terbaru</h2>
        <button type="button" className={styles.pill} onClick={onOpenAll}>Lihat semua</button>
      </div>
      {transactions.length === 0 ? (
        <div className={styles.empty}>
          <p>Belum ada transaksi pada periode ini.</p>
          <button type="button" className={`${styles.button} ${styles.soft}`} onClick={onAdd}>Catat transaksi</button>
        </div>
      ) : (
        <TransactionRows transactions={transactions} newIds={newIds} hidden={hidden} toneOf={toneOf}
          formatRupiah={formatRupiah} onEdit={onEdit} onDelete={onDelete} />
      )}
    </section>
  );
}

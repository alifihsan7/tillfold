"use client";

import type { CSSProperties } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Pencil, Trash2 } from "@/components/icons";
import type { Transaction } from "@/components/TransactionTable";
import { HiddenAmount } from "@/components/ui/HiddenAmount";
import { formatShortDate } from "@/lib/format";
import { findInstitution, initials } from "@/lib/institutions";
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

function flowOf(type: Transaction["type"]) {
  if (type === "income") return "in";
  if (type === "expense") return "out";
  return "move";
}

const flowIcon = { in: ArrowDownLeft, out: ArrowUpRight, move: ArrowLeftRight };
const flowSign = { in: "+", out: "−", move: "" };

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
        <ul className={styles.rows}>
          {transactions.map((transaction, index) => {
            const { id, type, description, date, category, account, amount, is_internal_loan_transfer } = transaction;
            const flow = flowOf(type);
            const Icon = flowIcon[flow];
            const institution = findInstitution(account);
            const editable = !type.startsWith("adjustment") && !is_internal_loan_transfer;
            const label = description || category;
            return (
              <li key={id} className={styles.row} data-new={newIds?.has(id) || undefined}
                style={{ "--order": index } as CSSProperties}>
                <span className={styles.tile} aria-hidden="true">
                  <span className={styles.tileFace} data-tone={flow === "move" ? undefined : toneOf(category)}>
                    <Icon size={18} />
                  </span>
                  <span className={styles.tileMark}>
                    {institution.mark ? <img src={institution.mark} alt="" /> : initials(account)}
                  </span>
                </span>
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>{label}</span>
                  <span className={styles.rowMeta}>{formatShortDate(date)} · {category} · {account}</span>
                </span>
                <span className={styles.amount} data-flow={flow}>
                  {hidden ? <HiddenAmount /> : `${flowSign[flow]}${formatRupiah(Math.abs(amount))}`}
                </span>
                {editable && (
                  <span className={styles.rowActions}>
                    <button type="button" className={styles.iconButton} onClick={() => onEdit(transaction)}
                      aria-label={`Ubah transaksi ${label}`} title="Ubah transaksi">
                      <Pencil size={14} aria-hidden="true" />
                    </button>
                    <button type="button" className={styles.iconButton} onClick={() => onDelete(transaction)}
                      aria-label={`Hapus transaksi ${label}`} title="Hapus transaksi">
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

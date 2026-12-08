"use client";

import type { Transaction } from "@/components/TransactionTable";
import type { CategoryItem } from "@/lib/categories";
import { formatShortDate } from "@/lib/format";
import { AccountMark, CategoryTile, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import styles from "./shared.module.css";

export type Flow = "in" | "out" | "move";

export function flowOf(type: Transaction["type"]): Flow {
  if (type === "income" || type === "adjustment_in") return "in";
  if (type === "expense" || type === "adjustment_out") return "out";
  return "move";
}

const sign: Record<Flow, string> = { in: "+", out: "−", move: "" };

export function TransactionRow({ tx, categories, accountType, hidden, fresh, formatRupiah, showDate = true, onEdit, onDelete }: {
  tx: Transaction;
  categories: CategoryItem[];
  accountType?: string;
  hidden?: boolean;
  fresh?: boolean;
  formatRupiah: (value: number) => string;
  showDate?: boolean;
  onEdit?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
}) {
  const flow = flowOf(tx.type);
  const meta = [showDate && formatShortDate(tx.date), tx.category, tx.pocket_name ? `${tx.account} › ${tx.pocket_name}` : tx.account]
    .filter(Boolean).join(" · ");
  return (
    <div className={styles.row} data-new={fresh}>
      <span className={styles.rowIcon}>
        <CategoryTile name={tx.category} categories={categories} size={40} glyph={flow === "move" ? "M7 7h13l-3-3M17 17H4l3 3" : undefined} />
        <span className={styles.badge}><AccountMark name={tx.account} type={accountType} size={18} /></span>
      </span>
      <span className={styles.rowText}>
        <strong>{tx.description || tx.category}</strong>
        <small>{meta}</small>
      </span>
      <span className={styles.amount} data-flow={flow}>{hidden ? "Rp ••••" : `${sign[flow]}${formatRupiah(tx.amount)}`}</span>
      {(onEdit || onDelete) && (
        <span className={styles.rowActions}>
          {onEdit && <RoundButton label={`Ubah ${tx.description}`} variant="soft" size="sm" onClick={() => onEdit(tx)}><Glyph name="pencil" size={14} weight={2.2} /></RoundButton>}
          {onDelete && <RoundButton label={`Hapus ${tx.description}`} variant="soft" size="sm" onClick={() => onDelete(tx)}><Glyph name="trash" size={14} weight={2.2} /></RoundButton>}
        </span>
      )}
    </div>
  );
}

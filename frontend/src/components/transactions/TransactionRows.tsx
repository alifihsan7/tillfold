"use client";

import { Fragment, type CSSProperties } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Pencil, Plus, Trash2 } from "@/components/icons";
import type { Transaction } from "@/components/TransactionTable";
import { HiddenAmount } from "@/components/ui/HiddenAmount";
import { formatShortDate } from "@/lib/format";
import { findInstitution, initials } from "@/lib/institutions";
import styles from "./rows.module.css";

export type Flow = "in" | "out" | "move" | "adjust";

export function flowOf(type: Transaction["type"]): Flow {
  if (type === "income") return "in";
  if (type === "expense") return "out";
  if (type.startsWith("adjustment")) return "adjust";
  return "move";
}

const flowIcon = { in: ArrowDownLeft, out: ArrowUpRight, move: ArrowLeftRight, adjust: Plus };

export function signedAmount(transaction: Transaction) {
  const incoming = transaction.type === "income" || transaction.type === "transfer_in" || transaction.type === "adjustment_in";
  return incoming ? transaction.amount : -transaction.amount;
}

const dayFormat = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });

function dayLabel(date: string, today: string) {
  const day = date.slice(0, 10);
  const label = dayFormat.format(new Date(`${day}T00:00:00Z`));
  const yesterday = new Date(`${today}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  if (day === today) return `Hari ini · ${label}`;
  if (day === yesterday.toISOString().slice(0, 10)) return `Kemarin · ${label}`;
  return label;
}

interface TransactionRowsProps {
  transactions: Transaction[];
  toneOf: (category: string) => string;
  formatRupiah: (value: number) => string;
  hidden?: boolean;
  grouped?: boolean;
  newIds?: ReadonlySet<number>;
  onEdit?: (transaction: Transaction) => void;
  onDelete?: (transaction: Transaction) => void;
}

export function TransactionRows({
  transactions, toneOf, formatRupiah, hidden, grouped, newIds, onEdit, onDelete,
}: TransactionRowsProps) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const money = (value: number) => {
    if (hidden) return <HiddenAmount />;
    return `${value > 0 ? "+" : value < 0 ? "−" : ""}${formatRupiah(Math.abs(value))}`;
  };
  const dayTotals = new Map<string, number>();
  if (grouped) {
    for (const transaction of transactions) {
      const day = transaction.date.slice(0, 10);
      const flow = flowOf(transaction.type);
      if (flow === "in" || flow === "out") dayTotals.set(day, (dayTotals.get(day) ?? 0) + signedAmount(transaction));
    }
  }

  return (
    <ul className={styles.list}>
      {transactions.map((transaction, index) => {
        const { id, type, description, date, category, account, is_internal_loan_transfer, pocket_name } = transaction;
        const flow = flowOf(type);
        const Icon = flowIcon[flow];
        const institution = findInstitution(account);
        const editable = flow !== "adjust" && !is_internal_loan_transfer;
        const label = description || category;
        const day = date.slice(0, 10);
        const firstOfDay = grouped && (index === 0 || transactions[index - 1].date.slice(0, 10) !== day);
        const value = signedAmount(transaction);
        return (
          <Fragment key={id}>
            {firstOfDay && (
              <li className={styles.day} aria-hidden="true">
                <span>{dayLabel(day, today)}</span>
                {dayTotals.has(day) && <span>{money(dayTotals.get(day) ?? 0)}</span>}
              </li>
            )}
            <li className={styles.row} data-new={newIds?.has(id) || undefined} style={{ "--order": index } as CSSProperties}>
              <span className={styles.tile} aria-hidden="true">
                <span className={styles.tileFace} data-tone={flow === "in" || flow === "out" ? toneOf(category) : undefined}>
                  <Icon size={18} />
                </span>
                <span className={styles.mark}>
                  {institution.mark ? <img src={institution.mark} alt="" /> : initials(account)}
                </span>
              </span>
              <span className={styles.text}>
                <span className={styles.title}>{label}</span>
                <span className={styles.meta}>
                  {grouped ? "" : `${formatShortDate(date)} · `}{category} · {account}{pocket_name ? ` › ${pocket_name}` : ""}
                  {is_internal_loan_transfer ? " · Dana talangan" : ""}
                </span>
              </span>
              <span className={styles.amount} data-flow={flow === "adjust" ? "move" : flow}>
                {flow === "move" && !hidden ? formatRupiah(transaction.amount) : money(value)}
              </span>
              {(onEdit || onDelete) && (
                <span className={styles.actions}>
                  {editable && onEdit && (
                    <button type="button" className={styles.iconButton} onClick={() => onEdit(transaction)}
                      aria-label={`Ubah transaksi ${label}`} title="Ubah transaksi">
                      <Pencil size={14} aria-hidden="true" />
                    </button>
                  )}
                  {editable && onDelete && (
                    <button type="button" className={styles.iconButton} onClick={() => onDelete(transaction)}
                      aria-label={`Hapus transaksi ${label}`} title="Hapus transaksi">
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  )}
                </span>
              )}
            </li>
          </Fragment>
        );
      })}
    </ul>
  );
}

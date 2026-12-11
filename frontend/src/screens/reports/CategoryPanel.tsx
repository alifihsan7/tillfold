"use client";

import { useState, type CSSProperties } from "react";
import type { MonthlySummary } from "@/app/dashboard/dashboardModel";
import type { CategoryItem } from "@/lib/categories";
import { formatPercent } from "@/lib/format";
import { AccountMark, CategoryTile, Chip } from "@/ui";
import styles from "./reports.module.css";

type Share = MonthlySummary["categories"][number];

// Colour follows rank, not category: several categories share the same icon tone.
const rankColors = ["#d9663f", "#4e3a99", "#1f7a4a", "#1f5a96", "#c79a1e", "#93305e", "#0e8a9a", "#6e4321", "#8c8f84", "#b9bbb1"];
const colorAt = (rank: number) => rankColors[Math.min(rank, rankColors.length - 1)];
const gapDegrees = 1.2;
const leadCount = 3;

function donutFill(rows: Share[], total: number): string {
  if (total <= 0) return "var(--color-control)";
  let used = 0;
  const stops = rows.flatMap((row, rank) => {
    const from = used / total * 360;
    used += row.total;
    const to = used / total * 360;
    const gap = rows.length > 1 ? gapDegrees : 0;
    return [`var(--color-surface) ${from.toFixed(2)}deg ${(from + gap).toFixed(2)}deg`, `${colorAt(rank)} ${(from + gap).toFixed(2)}deg ${to.toFixed(2)}deg`];
  });
  return `conic-gradient(${stops.join(", ")})`;
}

type AccountSpend = NonNullable<MonthlySummary["expense_by_account"]>[number];

export function CategoryPanel({ shares, byAccount, categories, total: allTotal, typeOf, show, onOpen }: {
  shares: Share[]; byAccount: AccountSpend[]; categories: CategoryItem[]; total: number;
  typeOf: (account: string) => string | undefined; show: (value: number) => string;
  onOpen: (category: string, account?: string) => void;
}) {
  const [picked, setPicked] = useState<string>();
  const spentBy = new Map<string, number>();
  byAccount.forEach((row) => spentBy.set(row.account, (spentBy.get(row.account) ?? 0) + row.total));
  const accounts = Array.from(spentBy).filter(([, spent]) => spent > 0).sort((a, b) => b[1] - a[1]).map(([name]) => name);
  // A period without spending in the picked account falls back to all accounts.
  const account = picked && accounts.includes(picked) ? picked : undefined;
  const source: Share[] = account
    ? byAccount.filter((row) => row.account === account).map((row) => ({ category: row.category, total: row.total, count: row.count, percentage: 0 }))
    : shares;
  const total = account ? spentBy.get(account) ?? 0 : allTotal;
  const rows = [...source].filter((row) => row.total > 0).sort((a, b) => b.total - a.total);
  const top = rows.slice(0, leadCount).reduce((sum, row) => sum + row.total, 0);
  const shareOf = (value: number) => formatPercent(total > 0 ? Math.round(value / total * 1000) / 10 : 0);
  const largest = rows[0]?.total || 1;

  return (
    <section className={styles.panel} aria-labelledby="category-title">
      <div className={styles.panelHead}>
        <div>
          <h2 id="category-title">Pengeluaran per kategori</h2>
          <p className={styles.extra}>{account ? `Dari ${account}, diurutkan dari yang paling besar.` : "Semua kategori, diurutkan dari yang paling besar."}</p>
        </div>
        <span className={`${styles.count} ${styles.extra}`}>{rows.length} kategori</span>
      </div>

      {accounts.length > 1 && (
        <div className={styles.accountFilter} role="group" aria-label="Filter rekening">
          <Chip selected={!account} onClick={() => setPicked(undefined)}>Semua rekening</Chip>
          {accounts.map((name) => (
            <Chip key={name} selected={account === name} lead={<AccountMark name={name} type={typeOf(name)} size={22} />}
              onClick={() => setPicked(name)}>{name}</Chip>
          ))}
        </div>
      )}

      {rows.length === 0 ? <p className={styles.muted}>Belum ada pengeluaran di periode ini.</p> : (
        <div className={styles.categoryBody}>
          <div className={styles.donutBlock}>
            <div className={styles.donut} role="img" style={{ background: donutFill(rows, total) }}
              aria-label={`Diagram lingkaran pengeluaran per kategori: ${rows.map((row) => `${row.category} ${shareOf(row.total)}`).join(", ")}`}>
              <div><span>Total</span><b>{show(total)}</b></div>
            </div>
            <p className={styles.extra}>{rows.length >= leadCount
              ? `${leadCount} kategori teratas memakai ${Math.round(top / Math.max(1, total) * 100)}% pengeluaran. Paling besar ${rows[0].category}.`
              : `Pengeluaran ${account ?? "periode ini"} per kategori.`}</p>
          </div>
          <ol className={styles.categoryList} style={{ "--rows": Math.ceil(rows.length / 2) } as CSSProperties}>
            {rows.map((row, rank) => (
              <li key={row.category}>
                <button type="button" onClick={() => onOpen(row.category, account)}
                  aria-label={`${row.category}, ${show(row.total)}, ${shareOf(row.total)} dari pengeluaran. Buka di Transaksi.`}>
                  <span className={styles.rank} aria-hidden="true">{String(rank + 1).padStart(2, "0")}</span>
                  <CategoryTile name={row.category} categories={categories} size={32} />
                  <span className={styles.categoryText}>
                    <span><strong>{row.category}</strong><b>{show(row.total)}</b></span>
                    <span>
                      <span className={styles.track}>
                        <span style={{ width: `${Math.round(row.total / largest * 100)}%`, background: colorAt(rank) }} />
                      </span>
                      <small>{shareOf(row.total)}</small>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

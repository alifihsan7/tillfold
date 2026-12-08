"use client";

import { Eye, EyeOff, Plus } from "@/components/icons";
import { HiddenAmount } from "@/components/ui/HiddenAmount";
import { useCountUp } from "@/lib/useCountUp";
import styles from "./overview.module.css";

interface BalanceHeroProps {
  total: number;
  income: number;
  expense: number;
  openingBalance: number;
  accountCount: number;
  hidden: boolean;
  formatRupiah: (value: number) => string;
  onToggleHidden: () => void;
  onAddTransaction: () => void;
  onRecordIncome: () => void;
}

export function BalanceHero({
  total, income, expense, openingBalance, accountCount, hidden, formatRupiah,
  onToggleHidden, onAddTransaction, onRecordIncome,
}: BalanceHeroProps) {
  const shownTotal = useCountUp(total);
  const amount = (value: number) => hidden ? <HiddenAmount /> : formatRupiah(value);
  const inflow = Math.max(0, income);
  const outflow = Math.max(0, expense);

  return (
    <div className={`${styles.heroWrap} ${styles.wide} motion-rise`}>
      <section className={styles.hero} aria-labelledby="balance-title">
        <div className={styles.heroHead}>
          <h2 id="balance-title" className={styles.heroLabel}>Total saldo kas</h2>
          <button type="button" className={styles.eye} onClick={onToggleHidden} aria-pressed={hidden}
            aria-label="Sembunyikan saldo" title={hidden ? "Tampilkan saldo" : "Sembunyikan saldo"}>
            {hidden ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
          </button>
        </div>
        <div>
          <p className={styles.total} aria-live="polite">{amount(shownTotal)}</p>
          <p className={styles.caption}>Di {accountCount} rekening</p>
        </div>
        {inflow + outflow > 0 && (
          <div className={styles.ratio} aria-hidden="true">
            {!hidden && <>
              {inflow > 0 && <span className={styles.ratioIn} style={{ flexGrow: inflow }} />}
              {outflow > 0 && <span className={styles.ratioOut} style={{ flexGrow: outflow }} />}
            </>}
          </div>
        )}
        <dl className={styles.flow}>
          <div><dt>Pemasukan</dt><dd>{amount(income)}</dd></div>
          <div><dt>Pengeluaran</dt><dd>{amount(expense)}</dd></div>
          <div><dt>Selisih</dt><dd>{amount(income - expense)}</dd></div>
        </dl>
        {openingBalance > 0 && (
          <p className={styles.note}>Saldo awal {amount(openingBalance)} dicatat terpisah, tidak termasuk pemasukan.</p>
        )}
        <div className={styles.heroActions}>
          <button type="button" className={`${styles.button} ${styles.heroPrimary}`} onClick={onAddTransaction}>
            <Plus size={16} aria-hidden="true" /> Catat transaksi
          </button>
          <button type="button" className={`${styles.button} ${styles.heroSecondary}`} onClick={onRecordIncome}>
            Catat gaji
          </button>
        </div>
      </section>
      <div className={styles.fold} aria-hidden="true" />
    </div>
  );
}

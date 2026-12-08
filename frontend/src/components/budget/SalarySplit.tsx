"use client";

import type { CSSProperties } from "react";
import { Check } from "@/components/icons";
import { findInstitution } from "@/lib/institutions";
import styles from "./budget.module.css";

export interface SplitShare {
  account: string;
  amount: number;
  pending: number;
  type?: string;
  role: string;
}

interface SalarySplitProps {
  shares: SplitShare[];
  periodLabel?: string;
  formatRupiah: (value: number) => string;
  onRecord: () => void;
}

const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 0 });

export function SalarySplit({ shares, periodLabel, formatRupiah, onRecord }: SalarySplitProps) {
  const total = shares.reduce((sum, share) => sum + share.amount, 0);
  const pending = shares.reduce((sum, share) => sum + share.pending, 0);
  const done = shares.filter((share) => share.pending === 0).length;
  const color = (share: SplitShare) => findInstitution(share.account, share.type).face[0];

  return (
    <div className={`${styles.splitWrap} motion-rise`} style={{ "--order": 1 } as CSSProperties}>
      <section className={styles.split} aria-labelledby="split-title">
        <div className={styles.splitHead}>
          <h2 id="split-title" className={styles.splitTitle}>Pembagian gaji{periodLabel ? ` · ${periodLabel}` : ""}</h2>
          {total > 0 && <span className={styles.splitBadge}>{done} dari {shares.length} transfer selesai</span>}
        </div>
        {total === 0 ? (
          <>
            <p className={styles.splitEmpty}>Belum ada gaji tercatat di periode ini. Pembagiannya muncul setelah gaji dicatat.</p>
            <button type="button" className={`${styles.mark} ${styles.markStart}`} onClick={onRecord}>Catat gaji</button>
          </>
        ) : (
          <>
            <div className={styles.splitTotal}>
              <strong>{formatRupiah(total)}</strong>
              {pending > 0 && <span>{formatRupiah(pending)} belum ditransfer</span>}
            </div>
            <div className={styles.segments} aria-hidden="true">
              {shares.map((share) => (
                <span key={share.account} style={{ flexGrow: share.amount, "--seg": color(share) } as CSSProperties} />
              ))}
            </div>
            <ul className={styles.splitList}>
              {shares.map((share) => (
                <li key={share.account} className={styles.splitItem} style={{ "--seg": color(share) } as CSSProperties}>
                  <span className={styles.swatch} aria-hidden="true" />
                  <span className={styles.splitName}>
                    <strong>{share.account} · {percent.format(share.amount / total)}</strong>
                    <small>{share.role}</small>
                  </span>
                  <span className={styles.splitAmount}>{formatRupiah(share.amount)}</span>
                  {share.pending === 0
                    ? <span className={styles.done} title="Sudah ditransfer"><Check size={14} aria-label="Sudah ditransfer" /></span>
                    : <button type="button" className={styles.mark} onClick={onRecord}
                        aria-label={`Tandai transfer ke ${share.account}`}>Tandai</button>}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <div className={styles.splitFold} aria-hidden="true" />
    </div>
  );
}

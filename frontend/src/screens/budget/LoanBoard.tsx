"use client";

import { Bone } from "@/ui/Skeleton";
import { useEffect, useState } from "react";
import type { AccountItem } from "@/lib/accounts";
import { LoanDialog, LoanSettleDialog } from "@/dialogs/LoanDialogs";
import { cancelInternalLoan, getInternalLoans, type InternalLoan } from "@/lib/api";
import { formatShortDate } from "@/lib/format";
import { AccountMark, Button, Toggle } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import styles from "./budget.module.css";

type Tab = "active" | "settled" | "all";

export function LoanBoard({ accounts, refreshSignal, formatRupiah, onToast, onChanged }: {
  accounts: AccountItem[]; refreshSignal: number; formatRupiah: (value: number) => string;
  onToast: (message: string) => void; onChanged: () => void;
}) {
  const [loans, setLoans] = useState<InternalLoan[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>("active");
  const [creating, setCreating] = useState(false);
  const [settling, setSettling] = useState<InternalLoan | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [reload, setReload] = useState(0);
  const owned = accounts.filter((account): account is AccountItem & { id: number } => typeof account.id === "number");
  const typeOf = (name: string) => accounts.find((account) => account.name === name)?.type;

  useEffect(() => {
    let live = true;
    getInternalLoans(undefined, 100).then((data) => { if (live) { setLoans(data.items); setLoaded(true); } }).catch(() => undefined);
    return () => { live = false; };
  }, [refreshSignal, reload]);

  const active = loans.filter((loan) => loan.status === "active");
  const owed = active.reduce((sum, loan) => sum + loan.remaining_amount, 0);
  const shown = loans.filter((loan) => tab === "all" || (tab === "active" ? loan.status === "active" : loan.status !== "active"));
  const changed = (message: string) => { setCreating(false); setSettling(null); onToast(message); setReload((value) => value + 1); onChanged(); };

  const cancel = async (loan: InternalLoan) => {
    setBusy(loan.id);
    try {
      await cancelInternalLoan(loan.id);
      changed(`Pinjaman ${loan.source_account_name} → ${loan.target_account_name} dibatalkan.`);
    } catch (cause) {
      onToast(cause instanceof Error ? cause.message : "Pinjaman belum bisa dibatalkan.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className={styles.board} aria-labelledby="loan-title">
      <div className={styles.loansHead}>
        <div>
          <div>
            <h2 id="loan-title">Pinjaman antarrekening</h2>
            {owed > 0 && <span className={styles.owed}>Belum kembali {formatRupiah(owed)}</span>}
          </div>
          <p>Talangan sementara antar-rekeningmu, dicatat sampai lunas.</p>
        </div>
        <div>
          <Toggle label="Status pinjaman" value={tab} onChange={setTab} options={[
            { value: "active", label: active.length ? `Aktif (${active.length})` : "Aktif" },
            { value: "settled", label: "Lunas" },
            { value: "all", label: "Semua" },
          ]} />
          <Button variant="ink" size="md" disabled={owned.length < 2} onClick={() => setCreating(true)}>
            <Glyph name="plus" size={15} weight={2.4} />Pinjam dana
          </Button>
        </div>
      </div>

      {!loaded ? <Bone h={96} r={22} /> : shown.length === 0 ? (
        <div className={styles.loanEmpty}>
          <p>{tab === "settled" ? "Belum ada pinjaman yang lunas" : "Tidak ada pinjaman berjalan"}</p>
          <p>{tab === "settled" ? "Pinjaman yang sudah dikembalikan muncul di sini." : "Kalau rekening harian kurang, pinjam dulu dari rekening simpanan."}</p>
        </div>
      ) : (
        <div className={styles.loans}>
          {shown.map((loan) => {
            const isActive = loan.status === "active";
            const paid = loan.amount - loan.remaining_amount;
            const status = isActive ? (paid > 0 ? "Dicicil" : "Aktif") : loan.status === "cancelled" ? "Dibatalkan" : "Lunas";
            return (
              <article key={loan.id} className={styles.loan} data-active={isActive} aria-label={`Pinjaman ${loan.source_account_name} ke ${loan.target_account_name}`}>
                <div className={styles.loanMeta}>
                  <span>#{loan.id} · {formatShortDate(loan.created_at.slice(0, 10))}</span>
                  <span className={styles.status} data-done={!isActive}>{status}</span>
                </div>
                <div className={styles.route}>
                  <AccountMark name={loan.source_account_name} type={typeOf(loan.source_account_name)} size={32} />
                  <AccountMark name={loan.target_account_name} type={typeOf(loan.target_account_name)} size={32} />
                  <span>{loan.source_account_name} → {loan.target_account_name}</span>
                </div>
                <div className={styles.loanFigures}>
                  <div><span>Sisa</span><strong>{formatRupiah(loan.remaining_amount)}</strong></div>
                  <div className={styles.meter} aria-hidden="true"><span data-met={!isActive} style={{ width: `${Math.round(paid / Math.max(1, loan.amount) * 100)}%` }} /></div>
                  <small>{isActive ? `Kembali ${formatRupiah(paid)} dari ${formatRupiah(loan.amount)}` : `Dipinjam ${formatRupiah(loan.amount)}`}</small>
                </div>
                {isActive && (
                  <div className={styles.loanActions}>
                    <Button variant="ink" size="sm" aria-label={`Lunasi pinjaman ${loan.source_account_name} ke ${loan.target_account_name}`}
                      onClick={() => setSettling(loan)}>Lunasi</Button>
                    {paid === 0 && (
                      <Button size="sm" disabled={busy === loan.id} onClick={() => void cancel(loan)}
                        aria-label={`Batalkan pinjaman ${loan.source_account_name} ke ${loan.target_account_name}`}>Batalkan</Button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {creating && <LoanDialog accounts={owned} onClose={() => setCreating(false)} onSaved={changed} />}
      {settling && <LoanSettleDialog loan={settling} formatRupiah={formatRupiah} onClose={() => setSettling(null)} onSaved={changed} />}
    </section>
  );
}

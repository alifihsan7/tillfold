"use client";

import { useEffect, useState } from "react";
import type { AccountItem } from "@/lib/accounts";
import { authFetch } from "@/lib/api";
import { TransferDialog } from "@/dialogs/TransferDialog";
import { Button } from "@/ui";
import styles from "./overview.module.css";

interface AccountOutlook {
  account: string; balance: number; end_expected: number; end_worst: number; minimum: number;
  status: "ok" | "tight" | "short"; short_on: string | null; bills: { name: string; amount: number; due: string }[];
}
interface CashOutlook { payday: string | null; accounts: AccountOutlook[]; save: { account: string; amount: number; cycle_start: string } | null }
interface Move { from?: string; to: string; amount: number; note: string }

const dismissedKey = "tillfold.dismissedOutlook";
const savingTypes = ["tabungan", "darurat", "dana darurat", "investasi"];
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" });

export function OutlookNotices({ accounts, balances, spendingAccount, refreshKey, show, formatRupiah, onMoved }: {
  accounts: AccountItem[];
  balances: { account: string; balance: number }[];
  spendingAccount?: string;
  refreshKey: string;
  show: (value: number) => string;
  formatRupiah: (value: number) => string;
  onMoved: () => void;
}) {
  const [outlook, setOutlook] = useState<CashOutlook | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [move, setMove] = useState<Move | null>(null);

  useEffect(() => {
    try { setDismissed(JSON.parse(localStorage.getItem(dismissedKey) ?? "[]")); } catch { setDismissed([]); }
  }, []);
  useEffect(() => {
    const request = new AbortController();
    authFetch("/api/v1/analytics/outlook", { signal: request.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: CashOutlook | null) => { if (!request.signal.aborted) setOutlook(data); })
      .catch(() => undefined);
    return () => request.abort();
  }, [refreshKey]);

  if (!outlook?.payday) return null;
  const payday = outlook.payday;
  const dismiss = (key: string) => {
    const next = [...dismissed, key].slice(-30);
    localStorage.setItem(dismissedKey, JSON.stringify(next));
    setDismissed(next);
  };
  const isSaving = (name: string) => savingTypes.includes((accounts.find((account) => account.name === name)?.type ?? "").toLowerCase());
  // Everyday accounts first; savings and investments only when nothing else has money.
  const richest = (except: string) => balances
    .map((entry) => ({ ...entry, balance: entry.balance - (accounts.find((account) => account.name === entry.account)?.minimum_balance ?? 0) }))
    .filter((entry) => entry.account !== except && entry.account !== spendingAccount && entry.balance > 0)
    .sort((a, b) => Number(isSaving(a.account)) - Number(isSaving(b.account)) || b.balance - a.balance)[0]?.account;
  const saveTo = accounts.find((account) => account.name !== spendingAccount && isSaving(account.name))?.name;

  const risky = outlook.accounts.filter((item) => item.status !== "ok" && !dismissed.includes(`${item.status}-${item.account}-${payday}`));
  const save = outlook.save && !dismissed.includes(`save-${outlook.save.account}-${payday}`) ? outlook.save : null;
  if (!risky.length && !save && !move) return null;

  const extra = risky.length + (save ? 1 : 0) - 1;

  return <>
    <div className={styles.notices} data-open={open || undefined}>
    {risky.map((item) => {
      const key = `${item.status}-${item.account}-${payday}`;
      const bills = item.bills;
      const gap = Math.ceil(-item.end_expected / 10_000) * 10_000;
      const from = richest(item.account);
      return (
        <div key={key} role="status" className={styles.banner} data-tone={item.status}>
          <div className={styles.bannerText}>
            <strong>{item.status === "short" ? `${item.account} bisa kurang sebelum gajian` : `${item.account} mepet sampai gajian`}</strong>
            <small>
              {item.status === "short"
                ? `Perkiraan kurang sekitar ${show(-item.end_expected)} mulai ${day(item.short_on!)}, gajian ${day(payday)}${item.minimum > 0 ? `, di luar saldo minimal ${show(item.minimum)}` : ""}.`
                : `Kalau belanja sedang boros, saldo bisa ${item.minimum > 0 ? "turun di bawah minimal" : "habis"} sekitar ${day(item.short_on!)}. Perkiraan sisa yang bisa dipakai ${show(item.end_expected)}.`}
              {bills.length > 0 && ` Termasuk tagihan ${bills.map((bill) => `${bill.name} ${day(bill.due)}`).join(", ")}.`}
            </small>
          </div>
          <div className={styles.bannerActions}>
            <Button variant="light" size="md" onClick={() => dismiss(key)}>Tutup</Button>
            {item.status === "short" && from && (
              <Button variant="ink" size="md" onClick={() => setMove({ from, to: item.account, amount: gap, note: `Tambah saldo ${item.account} sampai gajian` })}>
                Isi {item.account}
              </Button>
            )}
          </div>
        </div>
      );
    })}
    {save && (
      <div role="status" className={styles.banner}>
        <div className={styles.bannerText}>
          <strong>Sisa belanja bisa disimpan</strong>
          <small>Siklus ini kemungkinan tersisa sekitar {show(save.amount)} di {save.account}, sudah dihitung untuk belanja sampai gajian {day(payday)}.</small>
        </div>
        <div className={styles.bannerActions}>
          <Button variant="light" size="md" onClick={() => dismiss(`save-${save.account}-${payday}`)}>Tutup</Button>
          {saveTo && (
            <Button variant="ink" size="md" onClick={() => setMove({ from: save.account, to: saveTo, amount: save.amount, note: `Sisa belanja ke ${saveTo}` })}>
              Pindahkan ke {saveTo}
            </Button>
          )}
        </div>
      </div>
    )}
    {extra > 0 && (
      <button type="button" className={styles.noticeMore} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Ringkas" : `${extra} info lainnya`}
      </button>
    )}
    </div>
    {move && (
      <TransferDialog accounts={accounts} initialFrom={move.from} initialTo={move.to} initialAmount={move.amount} initialNote={move.note}
        spendingAccount={spendingAccount} formatRupiah={formatRupiah} onClose={() => setMove(null)}
        onSaved={() => { setMove(null); onMoved(); }} />
    )}
  </>;
}

"use client";

import { useEffect, useState } from "react";
import type { Transaction } from "@/components/TransactionTable";
import type { AccountItem } from "@/lib/accounts";
import { authFetch } from "@/lib/api";
import { formatSignedRupiah } from "@/lib/format";
import type { GoalItem } from "@/lib/goals";
import type { SubscriptionItem } from "@/lib/subscriptions";
import { Button, Dialog, Field } from "@/ui";
import styles from "./dialogs.module.css";

export type SearchResult = { id: number; title: string; subtitle: string; amount: number } & (
  { kind: "transaction"; data: Transaction } | { kind: "account"; data: AccountItem } |
  { kind: "bill"; data: SubscriptionItem } | { kind: "goal"; data: GoalItem }
);

interface SearchGroup { kind: string; label: string; has_more: boolean; items: SearchResult[] }

const incomingTypes = ["income", "transfer_in", "adjustment_in"];

export function SearchDialog({ query, formatRupiah, onQueryChange, onClose, onChoose }: {
  query: string;
  formatRupiah: (value: number) => string;
  onQueryChange: (query: string) => void;
  onClose: () => void;
  onChoose: (result: SearchResult) => void;
}) {
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const term = query.trim();

  useEffect(() => {
    setGroups([]);
    setError("");
    if (term.length < 2) { setLoading(false); return; }
    const request = new AbortController();
    setLoading(true);
    // Waits for a pause in typing so each keystroke doesn't fire a request.
    const timer = window.setTimeout(async () => {
      try {
        const response = await authFetch(`/api/v1/search?q=${encodeURIComponent(term)}`, { signal: request.signal, cache: "no-store" });
        if (!response.ok) throw new Error(response.status === 401 ? "Sesi berakhir. Masuk lagi untuk mencari." : "Pencarian gagal dimuat.");
        const data = await response.json();
        if (!request.signal.aborted) setGroups(data.groups ?? []);
      } catch (failure) {
        if (!request.signal.aborted) setError(failure instanceof Error ? failure.message : "Pencarian gagal dimuat.");
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [term, retry]);

  const amountOf = (result: SearchResult) => result.kind === "transaction"
    ? formatSignedRupiah(result.amount, incomingTypes.includes(result.data.type), formatRupiah)
    : result.kind === "goal" ? `Target ${formatRupiah(result.amount)}` : formatRupiah(result.amount);
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  const status = loading ? "Mencari…" : error ? "" : term.length < 2 ? "Ketik minimal 2 karakter. Semua periode ikut dicari."
    : total === 0 ? "Tidak ada hasil. Coba kata lain." : `${total} hasil`;

  return (
    <Dialog title="Cari" onClose={onClose}>
      <Field label="Nama, catatan, rekening, atau nominal" type="search" inputMode="search" autoComplete="off" maxLength={120}
        placeholder="Contoh: makan, internet, 25.000" value={query} onChange={(event) => onQueryChange(event.target.value)} />
      <p role="status" aria-live="polite" className={styles.hint}>{status}</p>
      {error && (
        <div role="alert" className={styles.linkHead}>
          <p className={styles.over}>{error}</p>
          <Button size="md" onClick={() => setRetry((value) => value + 1)}>Coba lagi</Button>
        </div>
      )}
      {!loading && !error && groups.map((group) => (
        <section key={group.kind} aria-label={group.label} className={styles.group}>
          <span className={styles.label}>{group.label}</span>
          <ul className={styles.results}>
            {group.items.map((result) => (
              <li key={`${result.kind}-${result.id}`}>
                <button type="button" onClick={() => onChoose(result)}>
                  <span><strong>{result.title}</strong><small>{result.subtitle}</small></span>
                  <b>{amountOf(result)}</b>
                </button>
              </li>
            ))}
          </ul>
          {group.has_more && <p className={styles.hint}>Masih ada hasil lain. Perjelas kata kuncinya.</p>}
        </section>
      ))}
    </Dialog>
  );
}

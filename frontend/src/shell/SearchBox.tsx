"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Transaction } from "@/lib/transactions";
import type { AccountItem } from "@/lib/accounts";
import { authFetch } from "@/lib/api";
import { formatSignedRupiah } from "@/lib/format";
import type { GoalItem } from "@/lib/goals";
import type { SubscriptionItem } from "@/lib/subscriptions";
import { Button } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { useDismiss } from "@/ui/useDismiss";
import styles from "./search.module.css";

export type SearchResult = { id: number; title: string; subtitle: string; amount: number } & (
  { kind: "transaction"; data: Transaction } | { kind: "account"; data: AccountItem } |
  { kind: "bill"; data: SubscriptionItem } | { kind: "goal"; data: GoalItem }
);

interface SearchGroup { kind: string; label: string; has_more: boolean; items: SearchResult[] }

const incomingTypes = ["income", "transfer_in", "adjustment_in"];

export function SearchBox({ formatRupiah, onChoose }: {
  formatRupiah: (value: number) => string;
  onChoose: (result: SearchResult) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const ref = useDismiss(open, () => setOpen(false));
  const listId = useId();
  const term = query.trim();

  useEffect(() => {
    setGroups([]);
    setError("");
    setActive(-1);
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

  useEffect(() => {
    const focus = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k" || event.repeat || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);

  const results = groups.flatMap((group) => group.items);
  const amountOf = (result: SearchResult) => result.kind === "transaction"
    ? formatSignedRupiah(result.amount, incomingTypes.includes(result.data.type), formatRupiah)
    : result.kind === "goal" ? `Target ${formatRupiah(result.amount)}` : formatRupiah(result.amount);
  const status = loading ? "Mencari…" : error ? "" : term.length < 2 ? "Ketik minimal 2 karakter. Semua periode ikut dicari."
    : results.length === 0 ? "Tidak ada hasil. Coba kata lain." : `${results.length} hasil`;
  const shown = open && term.length > 0;

  const choose = (result: SearchResult) => {
    setOpen(false);
    setQuery("");
    input.current?.blur();
    onChoose(result);
  };

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      if (query) setQuery(""); else input.current?.blur();
      return;
    }
    if (!results.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => (index + step + results.length) % results.length);
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      choose(results[active]);
    }
  };

  let index = -1;
  return (
    <div ref={ref} className={styles.box} data-open={shown || undefined}>
      <label className={styles.field}>
        <Glyph name="search" size={18} weight={2.2} />
        <span className="sr-only">Cari nama, catatan, rekening, atau nominal</span>
        <input ref={input} type="search" inputMode="search" autoComplete="off" maxLength={120} placeholder="Cari"
          role="combobox" aria-expanded={shown} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          value={query} onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)} onKeyDown={onKey} />
        {query && (
          <button type="button" className={styles.clear} aria-label="Hapus pencarian" onClick={() => { setQuery(""); input.current?.focus(); }}>
            <Glyph name="close" size={14} weight={2.4} />
          </button>
        )}
      </label>
      {shown && (
        <div className={styles.panel}>
          <p role="status" aria-live="polite" className={styles.status}>{status}</p>
          {error && (
            <div role="alert" className={styles.error}>
              <p>{error}</p>
              <Button size="sm" onClick={() => setRetry((value) => value + 1)}>Coba lagi</Button>
            </div>
          )}
          <div id={listId} role="listbox" aria-label="Hasil pencarian">
            {!loading && !error && groups.map((group) => (
              <div key={group.kind} role="group" aria-label={group.label} className={styles.group}>
                <span className={styles.label}>{group.label}</span>
                {group.items.map((result) => {
                  index += 1;
                  const position = index;
                  return (
                    <div key={`${result.kind}-${result.id}`} id={`${listId}-${position}`} role="option" aria-selected={position === active}
                      className={styles.result} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(result)}
                      onMouseEnter={() => setActive(position)}>
                      <span><strong>{result.title}</strong><small>{result.subtitle}</small></span>
                      <b>{amountOf(result)}</b>
                    </div>
                  );
                })}
                {group.has_more && <p className={styles.status}>Masih ada hasil lain. Perjelas kata kuncinya.</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

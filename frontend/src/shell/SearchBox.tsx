"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Transaction } from "@/lib/transactions";
import type { AccountItem } from "@/lib/accounts";
import { authFetch } from "@/lib/api";
import { todayWib } from "@/lib/transactionCalendar";
import { duplicateNote, errorText } from "@/dialogs/amount";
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

export interface TransactionDraft { type: "income" | "expense"; amount: number; account: string; category: string; description: string }

interface SearchGroup { kind: string; label: string; has_more: boolean; items: SearchResult[] }

const incomingTypes = ["income", "transfer_in", "adjustment_in"];

export function SearchBox({ tucked, formatRupiah, onChoose, onRecorded, onEdit }: {
  tucked?: boolean;
  formatRupiah: (value: number) => string;
  onChoose: (result: SearchResult) => void;
  onRecorded: (message: string) => void;
  onEdit: (draft: TransactionDraft) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [active, setActive] = useState(-1);
  const [drafts, setDrafts] = useState<TransactionDraft[]>([]);
  const [draftNote, setDraftNote] = useState("");
  const [usual, setUsual] = useState<TransactionDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ref = useDismiss(open, () => setOpen(false));
  const listId = useId();
  const term = query.trim();

  useEffect(() => {
    setGroups([]);
    setError("");
    setActive(-1);
    setDrafts([]);
    setDraftNote("");
    setUsual(null);
    setConfirmed(false);
    if (term.length < 2) { setLoading(false); return; }
    const request = new AbortController();
    setLoading(true);
    // Waits for a pause in typing so each keystroke doesn't fire a request.
    const timer = window.setTimeout(async () => {
      // A line with a number may be a new transaction, read the same way the Telegram bot reads it.
      if (/\d/.test(term)) {
        authFetch("/api/v1/transactions/parse", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: term }), signal: request.signal,
        }).then((response) => response.ok ? response.json() : null).then((data) => {
          if (request.signal.aborted || !data) return;
          setDrafts(data.items ?? []);
          setDraftNote(data.error ?? "");
          if (data.items?.length) setActive(0);
        }).catch(() => undefined);
      } else if (term.length >= 3) {
        // A name without a number may be a purchase the user repeats; offer it at the usual amount.
        authFetch("/api/v1/transactions/suggest", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ description: term, type: "expense" }), signal: request.signal,
        }).then((response) => response.ok ? response.json() : null).then((data) => {
          if (request.signal.aborted || !data?.amount || !data.account || !data.category) return;
          setUsual({ type: "expense", amount: data.amount, account: data.account, category: data.category,
            description: term.charAt(0).toUpperCase() + term.slice(1) });
        }).catch(() => undefined);
      }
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
  const record = drafts.length > 0;
  const usualAt = results.length + (record ? 1 : 0);
  const optionCount = usualAt + (usual ? 1 : 0);
  const amountOf = (result: SearchResult) => result.kind === "transaction"
    ? formatSignedRupiah(result.amount, incomingTypes.includes(result.data.type), formatRupiah)
    : result.kind === "goal" ? `Target ${formatRupiah(result.amount)}` : formatRupiah(result.amount);
  const status = loading ? "Mencari…" : error ? "" : term.length < 2 ? "Ketik minimal 2 karakter untuk mencari. Tambah nominal untuk mencatat."
    : results.length === 0 ? (record || usual ? "" : "Tidak ada hasil. Coba kata lain.") : `${results.length} hasil`;
  const draftAmount = (draft: TransactionDraft) => formatSignedRupiah(draft.amount, draft.type === "income", formatRupiah);
  const draftTotal = drafts.reduce((sum, draft) => sum + (draft.type === "income" ? draft.amount : -draft.amount), 0);
  const shown = open && term.length > 0;

  const reset = () => {
    setOpen(false);
    setQuery("");
    input.current?.blur();
  };

  const choose = (result: SearchResult) => {
    reset();
    onChoose(result);
  };

  const save = async (list: TransactionDraft[] = drafts) => {
    if (saving) return;
    setSaving(true);
    setDraftNote("");
    let saved = 0;
    try {
      for (const draft of list) {
        const response = await authFetch(`/api/v1/transactions${confirmed ? "" : "?check_duplicate=true"}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...draft, date: todayWib() }),
        });
        const note = await duplicateNote(response);
        if (note) {
          setConfirmed(true);
          if (list === drafts) setDrafts(list.slice(saved));
          setDraftNote(`${note} Pilih lagi untuk tetap mencatat.`);
          if (saved) onRecorded(`${saved} transaksi tercatat.`);
          return;
        }
        if (!response.ok) throw new Error(await errorText(response, "Transaksi belum tersimpan. Coba lagi."));
        saved += 1;
      }
      reset();
      onRecorded(list.length === 1 ? `Tercatat: ${list[0].description}.` : `${list.length} transaksi tercatat.`);
    } catch (failure) {
      const reason = failure instanceof Error ? failure.message : "Transaksi belum tersimpan. Coba lagi.";
      setDraftNote(saved ? `${saved} tersimpan, sisanya gagal. ${reason}` : reason);
      if (saved) { setDrafts(list.slice(saved)); onRecorded(`${saved} transaksi tercatat.`); }
    } finally {
      setSaving(false);
    }
  };

  const edit = (draft: TransactionDraft) => {
    reset();
    onEdit(draft);
  };

  const pick = (position: number) => {
    if (record && position === 0) void save();
    else if (usual && position === usualAt) void save([usual]);
    else choose(results[position - (record ? 1 : 0)]);
  };

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      if (query) setQuery(""); else input.current?.blur();
      return;
    }
    if (!optionCount) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => index < 0 && step < 0 ? optionCount - 1 : (index + step + optionCount) % optionCount);
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      pick(active);
    }
  };

  let index = record ? 0 : -1;
  return (
    <div ref={ref} className={styles.box} data-tucked={tucked || undefined} data-open={shown || undefined}>
      <label className={styles.field}>
        <Glyph name="search" size={18} weight={2.2} />
        <span className="sr-only">Cari transaksi, rekening, tagihan, atau catat transaksi baru</span>
        <input ref={input} type="search" inputMode="search" autoComplete="off" maxLength={120} placeholder="Cari atau catat, misal kopi 18rb"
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
            {(record || draftNote) && (
              <div role="group" aria-label="Catat transaksi" className={styles.group}>
                <span className={styles.label}>Catat transaksi</span>
                {record && (
                  <div id={`${listId}-0`} role="option" aria-selected={active === 0} className={styles.result} data-record
                    onMouseDown={(event) => event.preventDefault()} onClick={() => void save()} onMouseEnter={() => setActive(0)}>
                    <span>
                      <strong>{saving ? "Menyimpan…" : drafts.length === 1 ? drafts[0].description : `${drafts.length} transaksi`}</strong>
                      <small>{drafts.length === 1 ? `${drafts[0].category} · ${drafts[0].account}`
                        : drafts.map((draft) => `${draft.description} ${draftAmount(draft)}`).join(" · ")}</small>
                    </span>
                    <b>{drafts.length === 1 ? draftAmount(drafts[0]) : formatSignedRupiah(Math.abs(draftTotal), draftTotal > 0, formatRupiah)}</b>
                    {drafts.length === 1 && (
                      <button type="button" className={styles.edit} aria-label="Ubah dulu sebelum disimpan"
                        onClick={(event) => { event.stopPropagation(); edit(drafts[0]); }}>
                        <Glyph name="pencil" size={15} weight={2.2} />
                      </button>
                    )}
                  </div>
                )}
                {record && <p className={styles.status}>Enter untuk simpan, ikon pensil untuk cek dulu.</p>}
                {draftNote && <p className={styles.note}>{draftNote}</p>}
              </div>
            )}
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
            {usual && !loading && (
              <div role="group" aria-label="Catat seperti biasa" className={styles.group}>
                <span className={styles.label}>Catat seperti biasa</span>
                <div id={`${listId}-${usualAt}`} role="option" aria-selected={active === usualAt} className={styles.result} data-record
                  onMouseDown={(event) => event.preventDefault()} onClick={() => void save([usual])} onMouseEnter={() => setActive(usualAt)}>
                  <span>
                    <strong>{saving ? "Menyimpan…" : usual.description}</strong>
                    <small>{usual.category} · {usual.account}</small>
                  </span>
                  <b>{draftAmount(usual)}</b>
                  <button type="button" className={styles.edit} aria-label="Ubah dulu sebelum disimpan"
                    onClick={(event) => { event.stopPropagation(); edit(usual); }}>
                    <Glyph name="pencil" size={15} weight={2.2} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { apiErrorMessage, authFetch } from "@/lib/api";
import { Button, ConfirmDialog } from "@/ui";
import styles from "./settings.module.css";

interface Connection { id: number; name: string; can_write: boolean; last_used: number | null }

const usedAt = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export function AiConnections({ onNotice }: { onNotice: (message: string) => void }) {
  const [data, setData] = useState<{ url: string; items: Connection[] }>();
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [ending, setEnding] = useState<Connection | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = () => authFetch("/api/v1/ai/connections", { signal: controller.signal, cache: "no-store" }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(apiErrorMessage(body, "Koneksi AI gagal dimuat."));
      setData(body);
      setError("");
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Koneksi AI gagal dimuat."); });
    void load();
    // Connecting happens in another tab, so refresh when the user comes back.
    window.addEventListener("focus", load);
    return () => { controller.abort(); window.removeEventListener("focus", load); };
  }, []);

  const copy = async () => {
    if (!data) return;
    try { await navigator.clipboard.writeText(data.url); setCopied(true); }
    catch { setError("Alamat belum tersalin. Pilih alamatnya lalu salin manual."); }
  };
  const disconnect = async () => {
    if (!ending) return;
    setBusy(true);
    setError("");
    try {
      const response = await authFetch(`/api/v1/ai/connections/${ending.id}`, { method: "DELETE" });
      if (!response.ok && response.status !== 404) throw new Error(apiErrorMessage(await response.json(), "Koneksi gagal diputus."));
      setData((current) => current && { ...current, items: current.items.filter((item) => item.id !== ending.id) });
      onNotice(`${ending.name} sudah diputus.`);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Koneksi gagal diputus."); }
    finally { setBusy(false); setEnding(null); }
  };

  const active = Boolean(data?.items.length);
  return (
    <section aria-labelledby="ai-title" className={styles.panel}>
      <div className={styles.panelHead}>
        <div>
          <h2 id="ai-title">Koneksi AI</h2>
          <p>Cek dan catat keuangan lewat obrolan dengan Claude atau aplikasi AI lain yang mendukung MCP.</p>
        </div>
        {data && <span className={styles.status} data-on={active || undefined}>{active ? "Terhubung" : "Belum terhubung"}</span>}
      </div>
      {!data && !error && <p className={styles.muted} role="status">Memuat koneksi AI…</p>}
      {data?.items.map((item) => (
        <div key={item.id} className={styles.subBlock}>
          <div className={styles.inline}>
            <div>
              <h3>{item.name}</h3>
              <p>{item.can_write ? "Baca dan ubah" : "Baca saja"}{item.last_used ? ` · terakhir dipakai ${usedAt.format(item.last_used * 1000)} WIB` : ""}</p>
            </div>
            <div className={styles.buttons}>
              <Button variant="white" size="md" className={styles.dangerText} onClick={() => setEnding(item)}>Putuskan</Button>
            </div>
          </div>
        </div>
      ))}
      {data && (
        <div className={styles.shareBox}>
          <p>Di Claude, buka <b>Settings → Connectors → Add custom connector</b>, lalu tempel alamat ini.</p>
          <div className={styles.copyRow}>
            <code>{data.url}</code>
            <Button variant="white" size="sm" onClick={copy}>{copied ? "Tersalin" : "Salin"}</Button>
          </div>
        </div>
      )}
      {error && <p role="alert" className={styles.warn}>{error}</p>}
      {ending && <ConfirmDialog title={`Putuskan ${ending.name}?`} confirmLabel="Putuskan" busy={busy} onClose={() => setEnding(null)} onConfirm={disconnect}
        message="Aplikasi ini langsung kehilangan akses ke catatanmu. Catatan yang sudah dibuat tetap ada." />}
    </section>
  );
}

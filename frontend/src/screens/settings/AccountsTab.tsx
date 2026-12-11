"use client";

import { Bone, skeletonStyles } from "@/ui/Skeleton";
import { slidePressed } from "@/lib/motion";
import { useEffect, useState } from "react";
import type { Dashboard } from "@/app/dashboard/useFinanceDashboard";
import type { AccountItem } from "@/lib/accounts";
import { MainAccountsDialog, type MainAccounts } from "@/dialogs/AccountDialogs";
import { errorText } from "@/dialogs/amount";
import { accountRole } from "@/lib/accounts";
import { authFetch } from "@/lib/api";
import { AccountMark, Button, ConfirmDialog, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { FoldedCard } from "../shared/FoldedCard";
import type { AccountPockets } from "./usePocketList";
import styles from "./settings.module.css";

type Pending = { kind: "archive" | "delete"; account: AccountItem };

export function AccountsTab({ dash, pocketsOf, pocketsLoaded }: {
  dash: Dashboard; pocketsOf: (accountId?: number) => AccountPockets; pocketsLoaded: boolean;
}) {
  const { customAccounts, summary, setAccountToEdit, setWalletReconcileId, fetchData, showToast, formatRupiah } = dash;
  const [showArchived, setShowArchived] = useState(false);
  const [main, setMain] = useState<MainAccounts | null>(null);
  const [mainLoaded, setMainLoaded] = useState(false);
  const [editingMain, setEditingMain] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const request = new AbortController();
    authFetch("/api/v1/paycheck/config?include_buckets=false", { signal: request.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { if (data?.config) setMain({ source_account: data.config.source_account, pocket_account: data.config.pocket_account }); })
      .catch(() => undefined)
      .finally(() => { if (!request.signal.aborted) setMainLoaded(true); });
    return () => request.abort();
  }, []);

  const balanceOf = (account: AccountItem) =>
    account.current_balance ?? summary.accounts?.find((entry) => entry.account === account.name)?.balance ?? 0;
  const active = customAccounts.filter((account) => !account.is_archived);
  const archived = customAccounts.filter((account) => account.is_archived);
  const shown = showArchived ? archived : active;
  const payroll = main?.source_account;
  const spending = main?.pocket_account || summary.safe_to_spend?.pocket_account;
  const total = active.reduce((sum, account) => sum + balanceOf(account), 0);

  const confirm = async () => {
    if (!pending?.account.id) return;
    const { kind, account } = pending;
    setBusy(true);
    setError("");
    try {
      const response = kind === "delete"
        ? await authFetch(`/api/v1/accounts/${account.id}`, { method: "DELETE" })
        : await authFetch(`/api/v1/accounts/${account.id}/archive`, {
            method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_archived: !account.is_archived }),
          });
      if (!response.ok) throw new Error(await errorText(response, "Rekening gagal disimpan."));
      setPending(null);
      showToast(kind === "delete" ? `${account.name} dihapus.` : account.is_archived ? `${account.name} aktif lagi.` : `${account.name} diarsipkan.`);
      fetchData();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Rekening gagal disimpan.");
    } finally {
      setBusy(false);
    }
  };

  const mainRole = (name: string) => [name === payroll && "Penerima gaji", name === spending && "Rekening belanja harian"].filter(Boolean).join(" dan ");

  return (
    <>
      <FoldedCard labelledBy="accounts-total" className={styles.totalCard}>
        <div className={styles.totalMain}>
          <h2 id="accounts-total">Total saldo {active.length} rekening aktif</h2>
          <p>{formatRupiah(total)}</p>
        </div>
        <dl className={styles.totalStats}>
          <div><dt>Rekening penerima gaji</dt><dd>{mainLoaded ? payroll || "Belum diatur" : <Bone w={110} h={20} className={skeletonStyles.night} />}</dd></div>
          <div><dt>Rekening belanja harian</dt><dd>{mainLoaded || spending ? spending || "Belum diatur" : <Bone w={110} h={20} className={skeletonStyles.night} />}</dd></div>
        </dl>
        <Button variant="light" size="md" className={styles.totalAction} onClick={() => setEditingMain(true)}>Ubah rekening utama</Button>
      </FoldedCard>

      <div className={styles.sectionHead}>
        <div>
          <h2>Rekening dan dompet</h2>
          <p>Rekening bank, dompet digital, dan tempat simpan uang tunai.</p>
        </div>
        <div role="group" aria-label="Status rekening" className={styles.segments}>
          <button type="button" aria-pressed={!showArchived} onClick={(event) => slidePressed(event.currentTarget, () => setShowArchived(false))}>Aktif {active.length}</button>
          <button type="button" aria-pressed={showArchived} onClick={(event) => slidePressed(event.currentTarget, () => setShowArchived(true))}>Arsip {archived.length}</button>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className={styles.emptyLine}>{showArchived ? "Belum ada rekening yang diarsipkan." : "Belum ada rekening aktif."}</p>
      ) : (
        <div className={styles.accountGrid}>
          {shown.map((account) => {
            const balance = balanceOf(account);
            const minimum = account.is_archived ? 0 : account.minimum_balance ?? 0;
            const { pockets, freeBalance } = pocketsOf(account.id);
            const badges = [
              !account.is_archived && account.name === payroll && { label: "Penerima gaji", tone: "positive" },
              !account.is_archived && account.name === spending && { label: "Belanja harian", tone: "info" },
              balance === 0 && { label: "Saldo kosong", tone: "plain" },
              balance > 0 && balance < minimum && { label: "Di bawah saldo minimal", tone: "warning" },
              balance < 0 && { label: "Saldo negatif", tone: "warning" },
            ].filter((badge): badge is { label: string; tone: string } => Boolean(badge));
            return (
              <article key={account.id ?? account.name} className={styles.accountCard} data-archived={account.is_archived || undefined}
               >
                <div className={styles.accountHead}>
                  <AccountMark name={account.name} type={account.type} size={40} />
                  <div>
                    <h3>{account.name}</h3>
                    <p>{accountRole(account.type)}</p>
                  </div>
                  <span className={styles.rowActions}>
                    <RoundButton label={`Ubah rekening ${account.name}`} variant="soft" size="sm" onClick={() => setAccountToEdit(account)}>
                      <Glyph name="pencil" size={14} weight={2.2} />
                    </RoundButton>
                    <RoundButton label={`Hapus rekening ${account.name}`} variant="soft" size="sm" className={styles.danger}
                      onClick={() => { setError(""); setPending({ kind: "delete", account }); }}>
                      <Glyph name="trash" size={14} weight={2.2} />
                    </RoundButton>
                  </span>
                </div>
                <div>
                  <p className={styles.balance} data-negative={balance < 0 || undefined}>{formatRupiah(balance)}</p>
                  {minimum > 0 && <p className={styles.usable}>Bisa dipakai {formatRupiah(Math.max(0, balance - minimum))}</p>}
                  <p className={styles.pocketLine} data-empty={(pocketsLoaded && !pockets.length && !account.is_archived) || undefined}>
                    {account.is_archived ? "Diarsipkan · riwayat tetap tersimpan"
                      : !pocketsLoaded ? <Bone w={120} h={12} />
                      : pockets.length ? `${pockets.length} kantong · kas bebas ${formatRupiah(freeBalance)}` : "Tanpa kantong"}
                  </p>
                </div>
                {badges.length > 0 && (
                  <div className={styles.badges}>
                    {badges.map((badge) => <span key={badge.label} data-tone-badge={badge.tone}>{badge.label}</span>)}
                  </div>
                )}
                <div className={styles.cardActions}>
                  {!account.is_archived && account.id && (
                    <Button variant="ink" size="md" aria-label={`Cocokkan saldo ${account.name}`} onClick={() => setWalletReconcileId(account.id)}>
                      <span>Cocokkan<span className={styles.wide}> saldo</span></span>
                    </Button>
                  )}
                  <Button size="md" aria-label={`${account.is_archived ? "Aktifkan kembali" : "Arsipkan"} rekening ${account.name}`}
                    onClick={() => { setError(""); setPending({ kind: "archive", account }); }}>
                    {account.is_archived ? "Aktifkan kembali" : "Arsipkan"}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editingMain && (
        <MainAccountsDialog accounts={active.map((account) => account.name)} onClose={() => setEditingMain(false)}
          onSaved={(choice) => { setMain(choice); setEditingMain(false); showToast("Rekening utama disimpan."); fetchData(); }} />
      )}
      {pending && (
        <ConfirmDialog busy={busy} error={error} onClose={() => setPending(null)} onConfirm={confirm}
          title={pending.kind === "delete" ? `Hapus ${pending.account.name}?` : pending.account.is_archived ? `Aktifkan ${pending.account.name}?` : `Arsipkan ${pending.account.name}?`}
          confirmLabel={pending.kind === "delete" ? "Hapus" : pending.account.is_archived ? "Aktifkan kembali" : "Arsipkan"}
          message={pending.kind === "delete"
            ? "Rekening, kantongnya, dan riwayat transaksinya ikut terhapus. Kalau hanya ingin menyembunyikan, pakai Arsipkan."
            : pending.account.is_archived ? "Rekening akan tersedia lagi untuk transaksi baru."
              : `Rekening disembunyikan dari pilihan transaksi baru. Saldo dan riwayat tetap tersimpan.${mainRole(pending.account.name)
                ? ` Rekening ini dipakai sebagai ${mainRole(pending.account.name)}, jadi atur penggantinya di Ubah rekening utama.` : ""}`} />
      )}
    </>
  );
}

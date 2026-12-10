"use client";

import { Bone } from "@/ui/Skeleton";
import { useState } from "react";
import type { Dashboard } from "@/app/dashboard/useFinanceDashboard";
import { errorText } from "@/dialogs/amount";
import { PocketCreateDialog, PocketNameDialog } from "@/dialogs/PocketDialogs";
import { authFetch, type PocketItem } from "@/lib/api";
import { AccountMark, Button, ConfirmDialog, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { pocketBalance, type AccountPockets } from "./usePocketList";
import styles from "./settings.module.css";

type Pending = { pocket: PocketItem; accountName: string };

export function PocketsTab({ dash, pocketsOf, loaded, onChanged }: {
  dash: Dashboard; pocketsOf: (accountId?: number) => AccountPockets; loaded: boolean; onChanged: () => void;
}) {
  const { activeAccounts, categories, goals, navigateView, showToast, formatRupiah } = dash;
  const [adding, setAdding] = useState<{ id: number; name: string } | null>(null);
  const [renaming, setRenaming] = useState<Pending | null>(null);
  const [removing, setRemoving] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const groups = activeAccounts.map((account) => ({ account, ...pocketsOf(account.id) }));
  const withPockets = groups.filter((group) => group.pockets.length > 0);
  const without = groups.filter((group) => group.pockets.length === 0);

  const linkOf = (pocket: PocketItem) => {
    if (pocket.bills?.length) return `Tagihan · ${pocket.bills.map((bill) => bill.name).join(", ")}`;
    const goal = goals.find((item) => item.pocket_id === pocket.id);
    if (goal) return `Target · ${goal.name}`;
    const names = categories.filter((category) => category.pocket_id === pocket.id).map((category) => category.name);
    return names.length ? `Kategori: ${names.join(", ")}` : "Belum ditautkan";
  };

  const saved = (message: string) => { setAdding(null); setRenaming(null); showToast(message); onChanged(); };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    setError("");
    try {
      const response = await authFetch(`/api/v1/pockets/${removing.pocket.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await errorText(response, "Kantong gagal dihapus."));
      setRemoving(null);
      saved(`Kantong ${removing.pocket.name} dihapus.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Kantong gagal dihapus.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className={styles.infoStrip}>
        <p>Daftar semua kantong per rekening. Isi saldo, pindah saldo, dan tautan ke tagihan atau target diatur di Anggaran.</p>
        <Button variant="ink" size="md" onClick={() => navigateView("Anggaran")}>Buka Anggaran</Button>
      </div>

      {!loaded ? (
        <div className={styles.pocketGrid} aria-busy="true"><Bone h={260} r={28} canvas /><Bone h={260} r={28} canvas /></div>
      ) : withPockets.length === 0 ? <p className={styles.emptyLine}>Belum ada kantong. Buat kantong pertama dari tombol Tambah di Anggaran.</p> : (
        <div className={styles.pocketGrid}>
          {withPockets.map(({ account, pockets, freeBalance }) => {
            const total = pockets.reduce((sum, pocket) => sum + pocketBalance(pocket), freeBalance);
            return (
              <section key={account.id ?? account.name} aria-label={`Kantong ${account.name}`} className={styles.pocketGroup}
               >
                <div className={styles.pocketHead}>
                  <AccountMark name={account.name} type={account.type} size={36} />
                  <div>
                    <h2>{account.name}</h2>
                    <p>{pockets.length} kantong · {formatRupiah(total)}</p>
                  </div>
                  {account.id && (
                    <Button size="sm" aria-label={`Tambah kantong di ${account.name}`}
                      onClick={() => setAdding({ id: account.id as number, name: account.name })}>Tambah</Button>
                  )}
                </div>
                <ul className={styles.pocketRows}>
                  <li data-free="true">
                    <div><strong>Kas bebas</strong><small>Belum masuk kantong</small></div>
                    <b>{formatRupiah(freeBalance)}</b>
                  </li>
                  {pockets.map((pocket) => (
                    <li key={pocket.id}>
                      <div><strong>{pocket.name}</strong><small>{linkOf(pocket)}</small></div>
                      <b>{formatRupiah(pocketBalance(pocket))}</b>
                      <span className={styles.rowActions}>
                        <RoundButton label={`Ubah nama kantong ${pocket.name}`} variant="white" size="sm"
                          onClick={() => setRenaming({ pocket, accountName: account.name })}>
                          <Glyph name="pencil" size={13} weight={2.2} />
                        </RoundButton>
                        <RoundButton label={`Hapus kantong ${pocket.name}`} variant="white" size="sm" className={styles.danger}
                          onClick={() => { setError(""); setRemoving({ pocket, accountName: account.name }); }}>
                          <Glyph name="trash" size={13} weight={2.2} />
                        </RoundButton>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {loaded && without.length > 0 && withPockets.length > 0 && (
        <p className={styles.footNote}>
          {without.map((group) => group.account.name).join(", ")} belum punya kantong. Semua saldonya dihitung sebagai kas bebas.
        </p>
      )}

      {adding && <PocketCreateDialog accountId={adding.id} accountName={adding.name} onClose={() => setAdding(null)} onSaved={saved} />}
      {renaming && <PocketNameDialog pocket={renaming.pocket} accountName={renaming.accountName} onClose={() => setRenaming(null)} onSaved={saved} />}
      {removing && (
        <ConfirmDialog title="Hapus kantong?" busy={busy} error={error} onClose={() => setRemoving(null)} onConfirm={remove}
          message={`${removing.pocket.name} di ${removing.accountName} dihapus. ${pocketBalance(removing.pocket) > 0
            ? `Saldonya ${formatRupiah(pocketBalance(removing.pocket))} kembali ke kas bebas. ` : ""}Tautan ke tagihan atau target ikut dilepas.`} />
      )}
    </>
  );
}

"use client";

import { Button } from "@/ui";
import styles from "./shared.module.css";

const reasons: Record<string, string> = {
  Ringkasan: "Masuk untuk melihat saldo rekening, batas harian, dan transaksimu.",
  Transaksi: "Masuk untuk melihat dan mencatat transaksimu.",
  Anggaran: "Masuk untuk mengatur kantong dan pembagian gaji.",
  Rencana: "Masuk untuk memantau target tabungan dan tagihan.",
  Laporan: "Masuk untuk melihat arus kas dan pengeluaran per kategori.",
  Pengaturan: "Masuk untuk mengatur rekening, kantong, dan kategori.",
};

export function SignInPrompt({ page, loading, error, onSignIn, onRetry }: {
  page: string; loading?: boolean; error?: string; onSignIn?: () => void; onRetry?: () => void;
}) {
  if (loading) return <section className={styles.prompt} aria-busy="true"><p role="status">Memuat data…</p></section>;
  if (error) return (
    <section className={styles.prompt} role="alert">
      <h2>{page} belum bisa dimuat</h2>
      <p>{error}</p>
      <Button variant="ink" onClick={onRetry}>Coba lagi</Button>
    </section>
  );
  return (
    <section className={styles.prompt} aria-labelledby="sign-in-title">
      <h2 id="sign-in-title">Masuk dulu</h2>
      <p>{reasons[page] ?? reasons.Ringkasan}</p>
      <Button variant="ink" onClick={onSignIn}>Masuk ke akun</Button>
    </section>
  );
}

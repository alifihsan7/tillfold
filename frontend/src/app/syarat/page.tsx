import type { Metadata } from "next";
import { LegalPage } from "../legal/LegalPage";

export const metadata: Metadata = {
  title: "Syarat layanan · Tillfold",
  description: "Ketentuan pemakaian Tillfold sebagai catatan keuangan pribadi.",
  alternates: { canonical: "https://tillfold.alifihsan.my.id/syarat" },
};

export default function TermsPage() {
  return (
    <LegalPage title="Syarat layanan" updated="1 Desember 2026">
      <p>Dengan membuat akun atau memakai bot Tillfold, kamu menyetujui ketentuan berikut.</p>

      <h2>Apa itu Tillfold</h2>
      <p>
        Tillfold membantu kamu mencatat transaksi, membagi gaji, dan memantau anggaran. Tillfold bukan bank, bukan
        penyedia pembayaran, dan tidak memberi nasihat keuangan atau investasi. Angka di Tillfold berasal dari data yang
        kamu masukkan atau yang dibaca dari struk dan email, jadi bisa berbeda dengan saldo bank kamu yang sebenarnya.
      </p>

      <h2>Akun kamu</h2>
      <ul>
        <li>Jaga kerahasiaan password dan akses ke akun Telegram atau Google yang terhubung.</li>
        <li>Kamu bertanggung jawab atas data yang kamu catat dan atas pemeriksaan hasil baca otomatis sebelum disimpan.</li>
      </ul>

      <h2>Ketersediaan</h2>
      <p>
        Tillfold disediakan apa adanya. Layanan bisa berubah, terganggu, atau dihentikan. Unduh backup secara berkala dari
        menu Backup kalau datanya penting buat kamu.
      </p>

      <h2>Pemakaian yang tidak diizinkan</h2>
      <ul>
        <li>Mengakses data pengguna lain atau mencoba membobol sistem.</li>
        <li>Membebani bot atau API dengan permintaan otomatis dalam jumlah tidak wajar.</li>
      </ul>

      <h2>Perubahan</h2>
      <p>
        Ketentuan ini dan <a href="/privasi">kebijakan privasi</a> bisa diperbarui. Tanggal di atas menunjukkan versi terakhir.
      </p>
    </LegalPage>
  );
}

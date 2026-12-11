import type { Metadata } from "next";
import { LegalPage } from "../legal/LegalPage";

export const metadata: Metadata = {
  title: "Kebijakan privasi · Tillfold",
  description: "Data apa yang disimpan Tillfold, ke mana data itu dikirim, dan apa yang bisa kamu atur.",
  alternates: { canonical: "https://tillfold.alifihsan.my.id/privasi" },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Kebijakan privasi" updated="11 Desember 2026">
      <p>
        Tillfold adalah catatan keuangan pribadi. Halaman ini menjelaskan data yang disimpan,
        layanan pihak ketiga yang ikut memprosesnya, dan apa yang bisa kamu atur sendiri.
      </p>

      <h2>Data yang disimpan</h2>
      <ul>
        <li>Data akun: nama, username, email, dan password yang disimpan dalam bentuk hash (bcrypt), bukan teks asli.</li>
        <li>Kalau masuk dengan Google: nama dan email dari akun Google kamu. Tillfold tidak menerima password Google.</li>
        <li>Data keuangan yang kamu catat: rekening, saldo, kantong, transaksi, kategori, tagihan, target, dan pembagian gaji.</li>
      </ul>

      <h2>Fitur opsional dan pihak ketiga</h2>
      <ul>
        <li>
          <strong>Bot Telegram.</strong> Kalau kamu menghubungkan Telegram, Tillfold menyimpan ID chat kamu dan
          memproses pesan yang kamu kirim ke bot untuk dijadikan transaksi.
        </li>
        <li>
          <strong>Foto struk dan pesan suara.</strong> Media yang kamu kirim ke bot diteruskan ke layanan model AI pihak
          ketiga untuk dibaca nominal, rekening, dan kategorinya. Jangan kirim media yang berisi data yang tidak ingin kamu bagikan.
        </li>
        <li>
          <strong>Gmail.</strong> Kalau kamu mengaktifkannya, Tillfold meminta akses baca saja (read-only) dan hanya mencari
          email notifikasi transaksi dari bank yang didukung. Token aksesnya disimpan terenkripsi, dan kamu bisa memutus
          koneksinya dari pengaturan kapan saja.
        </li>
        <li>
          <strong>Google Sheets.</strong> Kalau kamu menautkan spreadsheet, laporan siklus dan transaksi dikirim ke spreadsheet
          yang kamu tentukan.
        </li>
        <li>
          <strong>Koneksi AI.</strong> Kalau kamu menghubungkan aplikasi AI seperti Claude, catatan yang diminta dikirim ke
          aplikasi itu dan diproses menurut kebijakan penyedianya. Kamu yang memilih izinnya: baca saja atau baca dan ubah.
        </li>
      </ul>

      <h2>Yang tidak dilakukan</h2>
      <ul>
        <li>Data keuangan kamu tidak dijual dan tidak dipakai untuk iklan.</li>
        <li>Tillfold tidak terhubung langsung ke rekening bank dan tidak bisa memindahkan uang.</li>
      </ul>

      <h2>Kendali kamu</h2>
      <ul>
        <li>Kamu bisa mengunduh backup seluruh data dalam format JSON dari menu Backup di dashboard.</li>
        <li>Koneksi Telegram, Gmail, Google Sheets, dan AI bisa diputus dari pengaturan akun.</li>
        <li>
          Kamu bisa menghapus akun dari Profil, lalu Hapus akun. Akun, rekening, transaksi, dan semua koneksi terhapus
          permanen. Data yang sudah terkirim ke Google Sheets milikmu tetap ada di spreadsheet itu.
        </li>
      </ul>
    </LegalPage>
  );
}

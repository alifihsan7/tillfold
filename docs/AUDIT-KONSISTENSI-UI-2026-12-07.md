# Audit konsistensi UI

Tanggal: 7 Desember 2026. Patokan: `DESIGN.md` (Fold 2) dan `components/ui/controls.tsx`.
Cakupan: `frontend/src/components` dan `frontend/src/app/dashboard`. Landing dan halaman legal tidak ikut, karena punya CSS module sendiri.

Audit ini hanya membaca kode (grep dan parser JSX kecil). Belum dicek di browser, jadi temuan yang bentuknya "markup X, tapi CSS menimpanya" ditandai, karena hasil di layar bisa saja sudah benar.

## Ringkasan

Masalah utamanya bukan banyaknya class yang salah, tapi **tiga sistem tombol yang hidup bersamaan**, ditambah lapisan CSS yang menambal markup supaya tampilannya mirip. Konsistensi saat ini tergantung override di `globals.css` dan `fold2.css`. Tombol yang tidak kena selector override itu langsung terlihat beda.

| Area | Angka | Catatan |
| --- | --- | --- |
| Tombol total (tanpa landing) | ±330 | |
| Pakai `luma-action-primary` / `-secondary` (lama) | 57 / 84 | Sistem yang dominan |
| Pakai komponen `<Button>` dari `controls.tsx` | 3 tombol, 3 file | Komponen resmi hampir tidak dipakai |
| Pakai `.fold-action` / `.fold-icon-button` / `.fold-link` | 5 / 3 / 6 | Hanya di overview |
| Tombol tanpa class sistem sama sekali (gaya Tailwind lepas) | 42 | Daftar di bawah |
| `<Chip>` | 1 | |
| `<Badge>` vs class `ui-badge` ditulis tangan | 3 vs 24 | |
| Token warna lama (`obsidian-*`, `slateText-*`, `mintRise`, `coralFall`) | 83 + 23 + 133 | Token baru (`luma-sage/coral`) 136: dua nama untuk satu peran |
| `text-white` / `bg-white/[..]` | 139 / 96 | Tidak ikut tema; light mode bergantung remap |
| `cyanHub` / `amberGold` di UI | 34 | **Tidak** di-remap ke Fold, jadi tampil biru/kuning |

## Temuan, urut dari dampak terbesar

### 1. Tiga sistem tombol, komponen resmi tidak dipakai

`controls.tsx` menulis "One look per role, so pages cannot drift apart again", tapi `<Button>` hanya dipakai di `AccountPockets`, `RecordPaycheckModal`, dan `InternalLoansWidget`. Sisanya memakai `luma-action-*` (class lama), `.fold-action` (overview), atau Tailwind lepas.

Akibatnya:

- Varian `danger` dan `ghost` di `<Button>` tidak pernah dipakai. Tombol hapus dibuat dengan `luma-action-secondary text-coralFall` (7 tempat), yang melanggar aturan DESIGN.md: kontrol destruktif diam di `--luma-smoke` dan baru coral saat hover. Contoh: [UserProfileModal.tsx:589](frontend/src/components/UserProfileModal.tsx:589), [UserProfileModal.tsx:612](frontend/src/components/UserProfileModal.tsx:612), [ReceiptGmailSettings.tsx:136](frontend/src/components/ReceiptGmailSettings.tsx:136), [ReceiptRadarSettings.tsx:120](frontend/src/components/ReceiptRadarSettings.tsx:120), [SubscriptionsView.tsx:209](frontend/src/components/SubscriptionsView.tsx:209).
- Pemakaian `luma-action-*` sering ditumpuk override (`!py-1`, `!px-2.5`, `!min-h-0`, `!bg-[var(--luma-coral)]`, `text-xs`), jadi ukuran tombol berbeda-beda per halaman.
- Aturan geometri ada di tiga tempat: `globals.css:340` (radius kontrol 14 px, weight 500), `globals.css:741` (`ui-btn`), dan `fold2.css:261-267` (memaksa pill dan weight 600 di dalam `.tillfold-fold`). Yang menang tergantung tombolnya ada di dalam wrapper mana.

### 2. 42 tombol tanpa class sistem

Tombol ini menentukan radius, padding, warna, dan ukuran sendiri. Pola yang paling sering: `rounded-xl` atau `rounded-2xl` (bukan pill), `border border-luma-smokeline` (DESIGN.md: tombol tidak punya border), `text-xs`, `bg-obsidian-card`.

File dengan tombol lepas terbanyak:

- **PaycheckModal**: [:617](frontend/src/components/PaycheckModal.tsx:617), [:814](frontend/src/components/PaycheckModal.tsx:814) (coral saat diam), [:827](frontend/src/components/PaycheckModal.tsx:827), [:878](frontend/src/components/PaycheckModal.tsx:878), [:971](frontend/src/components/PaycheckModal.tsx:971) (ikon hapus `p-1.5 rounded-lg`, target sekitar 28 px)
- **OnboardingWizardModal**: [:378](frontend/src/components/OnboardingWizardModal.tsx:378), [:459](frontend/src/components/OnboardingWizardModal.tsx:459) (kartu pilihan siklus pakai cyan + shadow untuk "terpilih"), [:706](frontend/src/components/OnboardingWizardModal.tsx:706)
- **TransactionLedgerView**: [:256](frontend/src/components/TransactionLedgerView.tsx:256) (tombol hapus pencarian `p-0.5`, target terlalu kecil), [:370](frontend/src/components/TransactionLedgerView.tsx:370), paginasi [:419](frontend/src/components/TransactionLedgerView.tsx:419) dan [:433](frontend/src/components/TransactionLedgerView.tsx:433) (kotak berborder, bukan pill)
- **CategoryGrid**: [:469](frontend/src/components/CategoryGrid.tsx:469), [:481](frontend/src/components/CategoryGrid.tsx:481): ikon ubah/hapus `p-1.5` tanpa radius, padahal di tempat lain ikon tombol pakai `.fold-icon-button` 36 px
- **SubscriptionsView**: [:190](frontend/src/components/SubscriptionsView.tsx:190), [:200](frontend/src/components/SubscriptionsView.tsx:200), [:209](frontend/src/components/SubscriptionsView.tsx:209): tiga aksi baris tanpa radius dan tanpa bentuk tombol
- **Lainnya**: [InternalLoansWidget.tsx:242](frontend/src/components/InternalLoansWidget.tsx:242), [AuthModal.tsx:294](frontend/src/components/AuthModal.tsx:294), [TransferPocketModal.tsx:224](frontend/src/components/TransferPocketModal.tsx:224), [LinkPocketBillModal.tsx:79](frontend/src/components/LinkPocketBillModal.tsx:79), [GlobalSearchModal.tsx:68](frontend/src/components/GlobalSearchModal.tsx:68)

Tombol ikon hanya punya satu class resmi (`.fold-icon-button`) dan itu dibatasi ke `.fold-page`. Di luar overview, setiap file membuat tombol ikonnya sendiri dengan ukuran `p-0.5`, `p-1.5`, `p-2`, `w-11 h-11`, `min-w-9`.

### 3. Tab halaman ditulis tangan, bukan `SegmentedControl`

[SettingsView.tsx:64-154](frontend/src/app/dashboard/SettingsView.tsx:64) dan [PlanView.tsx:42-89](frontend/src/app/dashboard/PlanView.tsx:42) membuat tab sendiri dengan `rounded-xl`, `bg-white/[0.1]`, border, dan `shadow-xs` untuk state terpilih. `UserProfileModal` memakai `ui-segmented`. Sementara itu sepuluh tempat lain memakai `<SegmentedControl>`.

Di layar hasilnya kemungkinan sudah mirip, karena `globals.css:782-795` dan `fold2.css:361-381` menimpa `.ai7-tab-group [role="tab"]` (menghapus shadow, memberi fill perak). Tapi markup dan CSS saling melawan: siapa pun yang menyalin tab ini ke luar `.luma-main` akan mendapat tab berbayang dan bersudut 14 px. Bedanya dengan `SegmentedControl` adalah semantik `role="tab"` dan navigasi panah. Itu alasan yang sah, tapi solusinya menambah mode tab di komponen bersama, bukan menulis ulang tiap halaman.

`shadow-xs` / `shadow-sm` juga muncul di 17 tempat lain (PaycheckModal 6, SettingsView 4, PlanView 2, dll.). DESIGN.md: "Nothing else casts a shadow" selain overlay dan wallet.

### 4. Warna aksen di luar palet

- `cyanHub` dan `amberGold` **tidak** di-remap di `fold2.css`, jadi tampil sebagai biru muda (#a6c1dc) dan kuning (#edd774). Dipakai sebagai warna "terpilih" atau dekorasi di OnboardingWizardModal (10), PaycheckModal (7), SubscriptionsView (6), DashboardModals (3), TransactionLedgerView (2), ThemeToggle (2). DESIGN.md: warna semantik hanya untuk arah uang dan status, dan state terpilih memakai perak.
- `purpleLock` di-remap ke `--luma-sage` (`fold2.css:109`). Class bernama ungu ternyata tampil hijau, jadi mudah disalahpakai.
- [CustomSelect.tsx:233](frontend/src/components/ui/CustomSelect.tsx:233) menulis opsi terpilih sebagai `bg-amberGold/10 text-amberGold`. `fold2.css:486` menimpanya jadi perak, jadi di layar benar, tapi markup di komponen dasar ini mengajarkan pola yang salah.
- Warna palet Tailwind mentah (`emerald-500`, `rose-*`, dsb.) ada di 9 file. Sebagian besar di pemilih warna akun/kategori/goal, dan itu memang dikecualikan DESIGN.md. Yang di AuthModal dan TransferModal perlu dicek satu per satu.

### 5. Dua nama untuk satu peran warna

Pemasukan/pengeluaran ditulis sebagai `mintRise` / `coralFall` di 133 tempat (23 file) dan `luma-sage` / `luma-coral` di 136 tempat (27 file). Keduanya di-remap ke nilai yang sama, jadi bukan bug visual, tapi pembaca kode tidak tahu mana yang benar. Hal yang sama berlaku untuk `obsidian-*` (83) dan `slateText-*` (23) versus token `fold-*` / `luma-*`.

`text-white` dan `hover:text-white` (139 tempat) melewati token teks. Di light mode hasilnya bergantung remap `bg-white/[..]`. Contoh: [TransactionLedgerView.tsx:419](frontend/src/components/TransactionLedgerView.tsx:419) memakai `text-white` di tombol paginasi.

### 6. Dialog yang keluar dari pola action row

DESIGN.md: semua dialog memakai `ui-dialog-actions` ("Batal" lalu primary, rata kanan, sticky). Dialog `CustomModal` tanpa `ui-dialog-actions`:

- [RecordPaycheckModal.tsx:231](frontend/src/components/RecordPaycheckModal.tsx:231): footer `flex justify-end` buatan sendiri, dengan dua tombol primary berdampingan ("Simpan" dan "Bagi gaji")
- OnboardingWizardModal: footer wizard sendiri, tombol "Kembali" berbentuk `rounded-2xl` berborder ([:706](frontend/src/components/OnboardingWizardModal.tsx:706)), bukan `luma-action-secondary`
- BackupModal, UserProfileModal, AuthModal, GlobalSearchModal, TransactionCalendar: perlu dicek apakah memang tanpa aksi penutup (wajar untuk search dan kalender) atau footer-nya dibuat manual

### 7. Badge ditulis tangan

`<Badge>` dipakai 3 kali, sedangkan class `ui-badge` diketik langsung 24 kali di 10 file. Selama class-nya sama, tampilannya sama, tapi tone (`ui-badge--positive` dll.) ditulis manual dan rawan salah ketik.

## Yang sudah konsisten

- Tidak ada teks di bawah 12 px, `uppercase`, atau tracking lebar di komponen app.
- `font-mono` tinggal 5 pemakaian, semuanya identifier.
- Hanya satu `backdrop-blur`.
- Semua `<select>` sudah memakai `CustomSelect` (46 pemakaian), tidak ada select native.
- `SegmentedControl` sudah dipakai di sebagian besar filter dan form (10 file).

## Rekomendasi urutan perbaikan

Status 2026-12-07: keenam langkah di bawah sudah dikerjakan di branch `refactor/ui-buttons`.

1. **Satu komponen tombol.** Pindahkan `luma-action-primary/secondary` ke `<Button variant>`, tambah varian `icon` (36 px desktop, 44 px di bawah 768 px, pill) dan pastikan `danger` mengikuti aturan "smoke saat diam, coral saat hover". Setelah itu, class `luma-action-*` bisa jadi alias saja lalu dihapus. Bisa bertahap per file, mulai dari 42 tombol lepas di atas.
2. **Tab dalam `SegmentedControl`.** Tambah prop `as="tabs"` (role tab, `aria-selected`, navigasi panah) lalu ganti SettingsView, PlanView, dan UserProfileModal.
3. **Hapus warna di luar palet.** `cyanHub` / `amberGold` sebagai state terpilih diganti `ui-selected` perak. Hapus `shadow-xs/sm` dari state terpilih.
4. **Rapikan nama token.** Codemod `mintRise→luma-sage`, `coralFall→luma-coral`, `text-white→text-luma-ivory`, `obsidian-card→` token Fold yang setara. Ini perubahan mekanis yang aman jika remap nilainya memang identik. Cek dulu di kedua tema.
5. **Footer dialog.** RecordPaycheckModal dan OnboardingWizardModal ke `ui-dialog-actions`, dengan satu primary per baris.
6. **Pagar.** Tambah lint rule (misalnya `no-restricted-syntax` untuk `<button className=` tanpa komponen, atau daftar class terlarang seperti `coralFall`, `cyanHub`, `shadow-xs`, `text-white`) supaya pola lama tidak masuk lagi.

File yang paling banyak memakai token lama/lepas (perkiraan beban perbaikan): OnboardingWizardModal (67), PaycheckModal (54), AuthModal (25), SettingsView (22), CategoryGrid (21), TransactionLedgerView (20), SubscriptionsView (17), UserProfileModal (16).

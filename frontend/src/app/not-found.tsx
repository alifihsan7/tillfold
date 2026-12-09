import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <main id="main-content" className={styles.page}>
      <p className={styles.code}>404</p>
      <h1>Halaman tidak ditemukan</h1>
      <p>Alamatnya mungkin salah ketik atau halamannya sudah dipindah.</p>
      <a className={styles.home} href="/dashboard">Buka Tillfold</a>
    </main>
  );
}

import Image from "next/image";
import type { ReactNode } from "react";
import styles from "./legal.module.css";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <a className={styles.brand} href="/">
          <Image src="/tillfold.svg" width={30} height={30} alt="" unoptimized />
          <span>Tillfold</span>
        </a>
        <nav aria-label="Dokumen">
          <a href="/privasi">Privasi</a>
          <a href="/syarat">Syarat</a>
        </nav>
      </header>
      <main id="main-content" className={styles.main}>
        <h1>{title}</h1>
        <p className={styles.updated}>Terakhir diperbarui {updated}</p>
        {children}
      </main>
    </div>
  );
}

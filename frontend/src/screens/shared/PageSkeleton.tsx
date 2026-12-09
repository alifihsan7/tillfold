"use client";

import type { CSSProperties } from "react";
import { Bone, SkeletonPage, SkeletonRows, skeletonStyles as sk } from "@/ui/Skeleton";
import { OverviewSkeleton } from "../overview/OverviewSkeleton";
import overview from "../overview/overview.module.css";
import styles from "./shared.module.css";

function NightBanner({ figures = 3, bar }: { figures?: number; bar?: boolean }) {
  return (
    <div className={`${overview.balance} ${sk.night} ${styles.skBanner}`}>
      <Bone w={150} h={13} />
      <div className={styles.skBannerRow}>
        <Bone w={240} h={40} r={12} />
        {Array.from({ length: figures }, (_, index) => (
          <span key={index} className={styles.skFigure}><Bone w={70} h={11} /><Bone w={100} h={16} /></span>
        ))}
      </div>
      {bar && <Bone h={8} round />}
    </div>
  );
}

function Tiles({ count, min, height }: { count: number; min: number; height: number }) {
  return (
    <div className={styles.skGrid} style={{ "--min": `${min}px` } as CSSProperties}>
      {Array.from({ length: count }, (_, index) => <Bone key={index} h={height} r={18} canvas />)}
    </div>
  );
}

function Cards({ count, min }: { count: number; min: number }) {
  return (
    <div className={styles.skGrid} style={{ "--min": `${min}px` } as CSSProperties}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={styles.skCard}>
          <span className={styles.skCardHead}><Bone w={36} h={36} r={12} /><span className={sk.rowText}><Bone w="60%" h={13} /><Bone w="40%" h={11} /></span></span>
          <Bone w="55%" h={24} r={8} />
          <Bone w="80%" h={11} />
          <Bone w={120} h={34} round />
        </div>
      ))}
    </div>
  );
}

function Panel({ children, title = 160 }: { children: React.ReactNode; title?: number }) {
  return <section className={styles.skeletonPanel}><Bone w={title} h={17} />{children}</section>;
}

function Chips({ count }: { count: number }) {
  return <div className={styles.skChips}>{Array.from({ length: count }, (_, index) => <Bone key={index} w={70 + (index % 3) * 18} h={34} round />)}</div>;
}

const pages: Record<string, () => JSX.Element> = {
  Transaksi: () => (
    <>
      <NightBanner />
      <Tiles count={14} min={150} height={58} />
      <section className={styles.skeletonPanel}><Bone h={44} round /><Chips count={7} /></section>
      <Panel title={140}><SkeletonRows count={6} /></Panel>
    </>
  ),
  Anggaran: () => (
    <>
      <div className={styles.skTwo}>
        <section className={styles.skeletonPanel}><Bone w={140} h={15} /><Bone h={150} r={18} /><Bone h={60} r={18} /></section>
        <div className={`${overview.balance} ${sk.night} ${styles.skBanner}`}><Bone w={220} h={13} /><Bone w={240} h={36} r={12} /><Bone h={8} round /><Bone h={40} r={12} /></div>
      </div>
      <Panel title={150}><Chips count={10} /><Bone h={72} r={22} /><Cards count={3} min={240} /></Panel>
    </>
  ),
  Rencana: () => (
    <>
      <NightBanner bar />
      <Panel title={150}><Cards count={6} min={300} /></Panel>
    </>
  ),
  Laporan: () => (
    <>
      <NightBanner />
      <Panel title={130}><div className={styles.skTwo} data-flip><Bone h={180} r={18} /><Bone h={180} r={18} /></div></Panel>
      <Panel title={190}><div className={styles.skTwo}><Bone w={150} h={150} round /><SkeletonRows count={3} /></div></Panel>
    </>
  ),
  Pengaturan: () => (
    <>
      <NightBanner figures={2} />
      <Bone w={200} h={18} canvas />
      <Cards count={8} min={230} />
    </>
  ),
};

// The first load of each page shows its own outline, so content lands where the skeleton already was.
export function PageSkeleton({ page }: { page: string }) {
  if (page === "Ringkasan") return <OverviewSkeleton />;
  const Body = pages[page];
  return (
    <SkeletonPage label={`Memuat ${page.toLowerCase()}`}>
      <div className={styles.skStack}>{Body ? <Body /> : <Panel><SkeletonRows count={6} /></Panel>}</div>
    </SkeletonPage>
  );
}

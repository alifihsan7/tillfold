"use client";

import type { ReactNode } from "react";
import { Bone, SkeletonPage, SkeletonRows, skeletonStyles as sk } from "@/ui/Skeleton";
import { OverviewSkeleton } from "../overview/OverviewSkeleton";
import budget from "../budget/budget.module.css";
import plan from "../plan/plan.module.css";
import reports from "../reports/reports.module.css";
import settings from "../settings/settings.module.css";
import transactions from "../transactions/transactions.module.css";
import folded from "./shared.module.css";
import { LimitBones } from "./LimitBones";

// Each outline reuses the page's own containers, so it takes the same size at every width and content lands where it was.

const times = (count: number) => Array.from({ length: count }, (_, index) => index);

function Night({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={folded.foldWrap}>
      <section className={[folded.folded, className, sk.night].filter(Boolean).join(" ")}>{children}</section>
      <div className={folded.fold} aria-hidden="true" />
    </div>
  );
}

function Heading({ title = 170, line = 260 }: { title?: number; line?: number }) {
  return <div style={{ display: "grid", gap: 8, alignContent: "center", minHeight: 49 }}><Bone w={title} h={18} /><Bone w={line} h={13} /></div>;
}

function Figures({ count, value = 110 }: { count: number; value?: number }) {
  return <>{times(count).map((item) => <span key={item} style={{ display: "grid", gap: 8 }}><Bone w={70} h={12} /><Bone w={value} h={20} /></span>)}</>;
}

function Card({ className, height, children }: { className: string; height: number; children?: ReactNode }) {
  return (
    <article className={className} style={{ minHeight: height }}>
      <span style={{ display: "flex", alignItems: "center", gap: 10 }}><Bone w={36} h={36} r={12} /><span className={sk.rowText}><Bone w="60%" h={14} /><Bone w="40%" h={11} /></span></span>
      <Bone w="55%" h={24} r={8} />
      <Bone w="80%" h={12} />
      {children ?? <span style={{ marginTop: "auto", display: "flex", gap: 6 }}><Bone w={120} h={40} round /><Bone w={84} h={40} round /></span>}
    </article>
  );
}

const pages: Record<string, () => JSX.Element> = {
  Transaksi: () => (
    <div className={transactions.page}>
      <div className={transactions.summaryWrap}>
        <section className={`${transactions.summary} ${sk.night}`} style={{ minHeight: 111 }}>
          <div className={transactions.net}><Bone w={150} h={13} /><Bone w={220} h={38} r={12} /></div>
          <div className={transactions.figures}><Figures count={3} value={90} /></div>
          <div className={transactions.barWrap}><Bone h={8} round /></div>
        </section>
        <div className={transactions.fold} aria-hidden="true" />
      </div>
      <div className={transactions.rail}>
        {times(14).map((item) => <Bone key={item} h="var(--tile-h, 104px)" r={18} canvas className={transactions.tileBone} />)}
        <Bone h={44} r={18} canvas className={transactions.railMoreBone} />
      </div>
      <section className={transactions.filters}>
        <div className={transactions.searchRow}><span className={transactions.searchBone}><Bone h={46} round /></span><Bone w={207} h={42} round /></div>
        <div className={transactions.filterPanel}><div className={transactions.filterRow} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{[84, 120, 110, 84, 112, 147, 145, 151].map((w, item) => <Bone key={item} w={w} h={40} round />)}</div></div>
      </section>
      <section className={transactions.list}>
        {times(4).map((group) => (
          <div key={group} className={transactions.group}>
            <div className={transactions.groupHead}><Bone w={120} h={14} /></div>
            <SkeletonRows count={2} />
          </div>
        ))}
      </section>
    </div>
  ),
  Anggaran: () => (
    <div className={budget.page}>
      <div className={budget.top}>
        <LimitBones wide />
        <Night className={budget.salary}>
          <Bone w={260} h={14} />
          <Bone w={280} h={44} r={12} />
          <Bone h={14} round />
          {times(3).map((item) => <Bone key={item} h={44} r={14} />)}
        </Night>
      </div>
      <section className={budget.board}>
        <div className={budget.boardHead}><Bone w={260} h={42} r={14} /><div className={budget.actions}><Bone w={130} h={40} round /><Bone w={110} h={40} round /><Bone w={150} h={40} round /></div></div>
        <div className={budget.actions}>{times(12).map((item) => <Bone key={item} w={130 + (item % 3) * 18} h={40} round />)}</div>
        <div className={budget.pockets}>
          <div className={`${budget.free} ${sk.night}`} style={{ minHeight: 80 }}><Bone w={180} h={16} /><Bone w={140} h={22} /></div>
          {times(2).map((item) => <Card key={item} className={budget.pocket} height={360} />)}
        </div>
      </section>
      <section className={budget.board}>
        <div className={budget.loansHead}><Heading title={150} line={300} /></div>
        <div className={budget.loans}>{times(2).map((item) => <Card key={item} className={budget.loan} height={225} />)}</div>
      </section>
      <div className={budget.strip}>
        {times(4).map((item) => (
          <section key={item} className={budget.stash} style={{ minHeight: 166 }}>
            <Bone w={120} h={18} /><Bone w={150} h={28} r={10} /><Bone w="70%" h={13} /><Bone w={110} h={32} round />
          </section>
        ))}
      </div>
    </div>
  ),
  Rencana: () => (
    <div className={plan.page}>
      <Night>
        <div className={plan.sumHead} style={{ minHeight: 91 }}>
          <span style={{ display: "grid", gap: 10 }}><Bone w={150} h={13} /><Bone w={230} h={44} r={12} /></span>
          <Figures count={3} />
        </div>
        <Bone h={12} round />
        <Bone w={320} h={14} />
      </Night>
      <section className={plan.panel}>
        <div className={plan.panelHead}><Bone w={150} h={20} /><Bone w={50} h={14} /></div>
        <div className={plan.grid}>{times(3).map((item) => <Card key={item} className={plan.card} height={325} />)}</div>
      </section>
    </div>
  ),
  Laporan: () => (
    <div className={reports.page}>
      <Night className={reports.result}>
        <div className={reports.resultMain}><Bone w={170} h={14} /><Bone w={260} h={44} r={12} /><Bone w={300} h={13} /></div>
        <div className={reports.resultStats}><Figures count={3} /></div>
        <Bone w={320} h={13} className={reports.resultNote} />
      </Night>
      <section className={reports.panel}>
        <div className={reports.panelHead}><Heading title={150} line={380} /><div className={reports.controls}><Bone w={116} h={40} round /><Bone w={124} h={40} round /><Bone w={160} h={44} round /></div></div>
        <div className={reports.flowBody}><Bone h={299} r={18} /><Bone h={299} r={20} /></div>
        <Bone w="50%" h={14} />
      </section>
      <section className={reports.panel}>
        <div className={reports.panelHead}><Heading title={200} line={280} /><Bone w={83} h={28} round /></div>
        <div className={reports.accountFilter}>{[131, 76, 78, 90].map((w, item) => <Bone key={item} w={w} h={40} round />)}</div>
        <div className={reports.categoryBody}>
          <div className={reports.donutBlock}><Bone w={180} h={180} round /><Bone w="80%" h={14} /><Bone w="60%" h={14} /></div>
          <ol className={reports.categoryList}>{times(8).map((item) => <li key={item}><Bone h={64} r={16} /></li>)}</ol>
        </div>
      </section>
      <section className={reports.panel}>
        <div className={reports.panelHead}><Heading title={230} line={220} /><Bone w={112} h={30} round /></div>
        <Bone w="60%" h={18} />
        <div className={reports.paceBody}><Bone h={208} r={20} /><Bone h={237} r={18} /></div>
      </section>
    </div>
  ),
  Pengaturan: () => (
    // Phones show the tabs above the page, spaced like the view does it.
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className={settings.tabs} data-placement="page" aria-hidden="true">
        {["Rekening", "Kantong", "Kategori", "Profil"].map((label, index) => (
          <button key={label} type="button" tabIndex={-1} aria-selected={index === 0}>{label}{index < 3 && <span data-pending />}</button>
        ))}
      </div>
      <div className={settings.page}>
        <Night className={settings.totalCard}>
          <div className={settings.totalMain}><Bone w={170} h={14} /><Bone w={250} h={44} r={12} /></div>
          <div className={settings.totalStats}><Figures count={2} value={150} /></div>
          <Bone w={176} h={40} round className={settings.totalAction} />
        </Night>
        <div className={settings.sectionHead}><Heading title={190} line={300} /><Bone w={156} h={44} round /></div>
        <div className={settings.accountGrid}>{times(8).map((item) => <Card key={item} className={settings.accountCard} height={232} />)}</div>
      </div>
    </div>
  ),
};

export function PageSkeleton({ page }: { page: string }) {
  if (page === "Ringkasan") return <OverviewSkeleton />;
  const Body = pages[page];
  return (
    <SkeletonPage label={`Memuat ${page.toLowerCase()}`}>
      {Body ? <Body /> : <section className={folded.skeletonPanel}><SkeletonRows count={6} /></section>}
    </SkeletonPage>
  );
}

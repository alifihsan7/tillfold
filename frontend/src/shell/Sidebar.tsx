"use client";

import { RoundButton } from "@/ui";
import { Glyph, type GlyphName } from "@/ui/glyphs";
import { withTransition } from "@/lib/motion";
import styles from "./shell.module.css";

export const destinations: { name: string; glyph: GlyphName }[] = [
  { name: "Ringkasan", glyph: "home" },
  { name: "Transaksi", glyph: "list" },
  { name: "Anggaran", glyph: "wallet" },
  { name: "Rencana", glyph: "target" },
  { name: "Laporan", glyph: "chart" },
  { name: "Pengaturan", glyph: "gear" },
];

export function Sidebar({ active, collapsed, onNavigate, onToggle }: {
  active: string; collapsed: boolean; onNavigate: (name: string) => void; onToggle: () => void;
}) {
  const toggleLabel = collapsed ? "Lebarkan menu" : "Kecilkan menu";
  return (
    <nav aria-label="Navigasi utama" className={styles.nav} data-collapsed={collapsed}>
      <div className={styles.brand}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static export, the svg needs no optimizing */}
        <img src="/tillfold.svg" width={30} height={30} alt="" className={styles.logo} />
        <span>tillfold</span>
        <RoundButton label={toggleLabel} variant="soft" className={styles.collapse} aria-expanded={!collapsed} onClick={onToggle}>
          <Glyph d={`M4 4h16v16H4zM9 4v16${collapsed ? "M13 10l2 2-2 2" : "M16 10l-2 2 2 2"}`} />
        </RoundButton>
      </div>
      {destinations.map((item) => (
        <button key={item.name} type="button" className={styles.link} aria-current={active === item.name ? "page" : undefined}
          style={active === item.name ? { viewTransitionName: "nav-active" } : undefined}
          title={item.name} onClick={() => withTransition(() => onNavigate(item.name))}>
          <Glyph name={item.glyph} />
          <span>{item.name}</span>
        </button>
      ))}
    </nav>
  );
}

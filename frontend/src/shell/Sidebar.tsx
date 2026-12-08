"use client";

import { RoundButton } from "@/ui";
import { Glyph, type GlyphName } from "@/ui/glyphs";
import styles from "./shell.module.css";

export const destinations: { name: string; glyph: GlyphName }[] = [
  { name: "Ringkasan", glyph: "home" },
  { name: "Transaksi", glyph: "list" },
  { name: "Anggaran", glyph: "wallet" },
  { name: "Rencana", glyph: "target" },
  { name: "Laporan", glyph: "chart" },
  { name: "Pengaturan", glyph: "gear" },
];

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <path d="M2 2h16l8 8v16H2z" fill="var(--color-ink)" />
      <path d="M18 2v8h8z" fill="#8cc3a2" />
    </svg>
  );
}

export function Sidebar({ active, collapsed, onNavigate, onToggle }: {
  active: string; collapsed: boolean; onNavigate: (name: string) => void; onToggle: () => void;
}) {
  const toggleLabel = collapsed ? "Lebarkan menu" : "Kecilkan menu";
  return (
    <nav aria-label="Navigasi utama" className={styles.nav} data-collapsed={collapsed}>
      <div className={styles.brand}>
        <BrandMark />
        <span>tillfold</span>
        <RoundButton label={toggleLabel} variant="soft" className={styles.collapse} aria-expanded={!collapsed} onClick={onToggle}>
          <Glyph d={`M4 4h16v16H4zM9 4v16${collapsed ? "M13 10l2 2-2 2" : "M16 10l-2 2 2 2"}`} />
        </RoundButton>
      </div>
      {destinations.map((item) => (
        <button key={item.name} type="button" className={styles.link} aria-current={active === item.name ? "page" : undefined}
          title={item.name} onClick={() => onNavigate(item.name)}>
          <Glyph name={item.glyph} />
          <span>{item.name}</span>
        </button>
      ))}
    </nav>
  );
}

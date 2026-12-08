"use client";

import {
  BarChart2, LayoutDashboard, PanelLeftClose, PanelLeftOpen, Receipt, Settings, Target, WalletCards,
} from "@/components/icons";
import { BrandMark } from "./BrandMark";
import styles from "./SideNav.module.css";

const destinations = [
  { name: "Ringkasan", icon: LayoutDashboard },
  { name: "Transaksi", icon: Receipt },
  { name: "Anggaran", icon: WalletCards },
  { name: "Rencana", icon: Target },
  { name: "Laporan", icon: BarChart2 },
  { name: "Pengaturan", icon: Settings },
];

interface SideNavProps {
  active: string;
  collapsed: boolean;
  onNavigate: (name: string) => void;
  onToggle: () => void;
}

export function SideNav({ active, collapsed, onNavigate, onToggle }: SideNavProps) {
  const toggleLabel = collapsed ? "Lebarkan menu" : "Kecilkan menu";
  return (
    <aside id="side-nav" className={styles.nav} data-collapsed={collapsed} aria-label="Navigasi utama">
      <div className={styles.brand}>
        <BrandMark />
        <span className={styles.wordmark}>tillfold</span>
        <button type="button" className={styles.toggle} onClick={onToggle} aria-label={toggleLabel}
          title={toggleLabel} aria-expanded={!collapsed} aria-controls="side-nav">
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>
      <nav className={styles.list}>
        {destinations.map(({ name, icon: Icon }) => (
          <button key={name} type="button" className={styles.link} onClick={() => onNavigate(name)}
            aria-current={active === name ? "page" : undefined} title={collapsed ? name : undefined}>
            <Icon size={18} aria-hidden="true" />
            <span className={styles.label}>{name}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
}

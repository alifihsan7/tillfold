"use client";

import type { ReactNode, RefObject } from "react";
import { Search } from "@/components/icons";
import styles from "./PageHeader.module.css";

export interface MenuEntry {
  label: string;
  hint?: string;
  href?: string;
  disabled?: boolean;
  onSelect?: () => void;
}

interface PageHeaderProps {
  title: string;
  period?: ReactNode;
  action?: ReactNode;
  initial?: string;
  accountLabel: string;
  menuOpen: boolean;
  menuRef: RefObject<HTMLDivElement>;
  menu: MenuEntry[];
  onSearch?: () => void;
  onAccount: () => void;
  onCloseMenu: () => void;
}

export function PageHeader({
  title, period, action, initial, accountLabel, menuOpen, menuRef, menu, onSearch, onAccount, onCloseMenu,
}: PageHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.lead}>
        <h1 key={title} className={styles.title}>{title}</h1>
        {period && <div className={styles.period}>{period}</div>}
      </div>
      <div className={styles.tools}>
        {action}
        {onSearch && (
          <button type="button" className={styles.round} onClick={onSearch} aria-label="Cari" aria-haspopup="dialog"
            title="Cari (Ctrl+K atau ⌘K)">
            <Search size={18} aria-hidden="true" />
          </button>
        )}
        <div className={styles.account} ref={menuRef}
          onKeyDown={(event) => { if (event.key === "Escape") onCloseMenu(); }}>
          <button type="button" className={styles.avatar} onClick={onAccount} aria-label={accountLabel}
            aria-haspopup={menu.length ? "menu" : undefined} aria-expanded={menu.length ? menuOpen : undefined}>
            {initial ?? "Masuk"}
          </button>
          {menuOpen && menu.length > 0 && (
            <div role="menu" className={styles.menu}>
              {menu.map((entry) => {
                const body = <><span>{entry.label}</span>{entry.hint && <small>{entry.hint}</small>}</>;
                return entry.href ? (
                  <a key={entry.label} role="menuitem" href={entry.href} target="_blank" rel="noopener noreferrer"
                    className={styles.item} onClick={onCloseMenu}>{body}</a>
                ) : (
                  <button key={entry.label} type="button" role="menuitem" className={styles.item} disabled={entry.disabled}
                    onClick={() => { onCloseMenu(); entry.onSelect?.(); }}>{body}</button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

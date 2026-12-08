"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PeriodOption } from "@/lib/period";
import { authFetch } from "@/lib/api";
import { Menu, MenuLink, MenuOption, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import styles from "./shell.module.css";

export interface AccountAction { label: string; hint?: string; href?: string; disabled?: boolean; onSelect?: () => void }

const recent = 3;

function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) close(); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open, close]);
  return ref;
}

export function PeriodMenu({ value, onChange }: { value: PeriodOption; onChange: (period: PeriodOption) => void }) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [lists, setLists] = useState<{ cycles: PeriodOption[]; months: PeriodOption[] }>({ cycles: [], months: [] });
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const ref = useDismiss(open, () => setOpen(false));

  useEffect(() => {
    const request = new AbortController();
    authFetch("/api/v1/analytics/periods", { signal: request.signal })
      .then((response) => response.json())
      .then((data) => {
        if (request.signal.aborted || !data) return;
        const cycles: PeriodOption[] = data.cycles ?? [];
        const current = cycles.find((cycle) => cycle.is_current);
        setLists({ cycles: current ? [current, ...cycles.filter((cycle) => cycle !== current)] : cycles, months: data.months ?? [] });
        if (current && latest.current.value.id === "cycle_current") latest.current.onChange(current);
      })
      .catch(() => undefined);
    return () => request.abort();
  }, []);

  const pick = (period: PeriodOption) => { onChange(period); setOpen(false); };
  const cycles = more ? lists.cycles : lists.cycles.slice(0, recent);
  const months = more ? lists.months : lists.months.slice(0, 2);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button type="button" className={styles.period} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        {value.label || "Pilih periode"}
        <Glyph name="chevron" size={14} weight={2.4} />
      </button>
      {open && (
        <Menu className={styles.periodMenu} role="listbox" aria-label="Periode" label="Siklus gajian">
          {cycles.map((period) => (
            <MenuOption key={period.id} selected={period.id === value.id} onClick={() => pick(period)}>{period.label}</MenuOption>
          ))}
          {months.length > 0 && <MenuOption disabled aria-hidden="true" style={{ minHeight: 28, fontSize: 12, color: "var(--color-muted)" }}>Bulan</MenuOption>}
          {months.map((period) => (
            <MenuOption key={period.id} selected={period.id === value.id} onClick={() => pick(period)}>{period.label}</MenuOption>
          ))}
          {(lists.cycles.length > recent || lists.months.length > 2) && (
            <MenuOption onClick={() => setMore(!more)}>{more ? "Tampilkan lebih sedikit" : "Periode sebelumnya"}</MenuOption>
          )}
        </Menu>
      )}
    </div>
  );
}

export function TopBar({ title, period, initial, accountLabel, actions, onSearch, onSignIn }: {
  title: string;
  period?: ReactNode;
  initial?: string;
  accountLabel: string;
  actions: AccountAction[];
  onSearch?: () => void;
  onSignIn: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <header className={styles.top}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{title}</h1>
        {period}
      </div>
      <div ref={ref} className={styles.tools}>
        {onSearch && <RoundButton label="Cari" onClick={onSearch}><Glyph name="search" weight={2.2} /></RoundButton>}
        <RoundButton label={accountLabel} variant="ink" aria-haspopup={initial ? "menu" : undefined} aria-expanded={initial ? open : undefined}
          onClick={() => initial ? setOpen(!open) : onSignIn()}>
          {initial ?? <Glyph name="user" />}
        </RoundButton>
        {open && (
          <Menu className={styles.accountMenu} role="menu" aria-label="Akun">
            {actions.map((action) => action.href ? (
              <MenuLink key={action.label} href={action.href} target="_blank" rel="noopener noreferrer" hint={action.hint} role="menuitem">{action.label}</MenuLink>
            ) : (
              <MenuOption key={action.label} role="menuitem" hint={action.hint} disabled={action.disabled}
                onClick={() => { setOpen(false); action.onSelect?.(); }}>{action.label}</MenuOption>
            ))}
          </Menu>
        )}
      </div>
    </header>
  );
}

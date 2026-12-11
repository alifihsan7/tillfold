"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useDismiss } from "@/ui/useDismiss";
import type { PeriodOption } from "@/lib/period";
import { authFetch } from "@/lib/api";
import { Button, Field, Menu, MenuLink, MenuOption, RoundButton, Toggle } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { SearchBox } from "./SearchBox";
import styles from "./shell.module.css";

export interface AccountAction { label: string; hint?: string; href?: string; disabled?: boolean; onSelect?: () => void }

const recent = 3;


type PeriodGroup = Exclude<PeriodOption["type"], "custom"> | "custom";
type PeriodLists = Record<Exclude<PeriodGroup, "custom">, PeriodOption[]>;

const groups: { value: PeriodGroup; label: string }[] = [
  { value: "cycle", label: "Siklus" },
  { value: "week", label: "Mingguan" },
  { value: "month", label: "Bulanan" },
  { value: "custom", label: "Kustom" },
];

const shortDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

function customPeriod(start: string, end: string): PeriodOption {
  const label = `${shortDate.format(new Date(`${start}T00:00:00`))} – ${shortDate.format(new Date(`${end}T00:00:00`))}`;
  return { id: `custom_${start}_${end}`, type: "custom", label, start, end };
}

export function PeriodMenu({ value, onChange }: { value: PeriodOption; onChange: (period: PeriodOption) => void }) {
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<PeriodGroup>(value.type);
  const [more, setMore] = useState(false);
  const [range, setRange] = useState({ start: value.type === "custom" ? value.start : "", end: value.type === "custom" ? value.end : "" });
  const [lists, setLists] = useState<PeriodLists>({ cycle: [], week: [], month: [] });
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
        setLists({
          cycle: current ? [current, ...cycles.filter((cycle) => cycle !== current)] : cycles,
          week: data.weeks ?? [],
          month: data.months ?? [],
        });
        if (current && latest.current.value.id === "cycle_current") latest.current.onChange(current);
      })
      .catch(() => undefined);
    return () => request.abort();
  }, []);

  const toggle = () => { if (!open) { setGroup(value.type); setMore(false); } setOpen(!open); };
  const pick = (period: PeriodOption) => { onChange(period); setOpen(false); };
  const options = group === "custom" ? [] : lists[group];
  const shown = more ? options : options.slice(0, recent);
  const rangeReady = Boolean(range.start && range.end && range.start <= range.end);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button type="button" className={styles.period} aria-haspopup="dialog" aria-expanded={open} onClick={toggle}>
        <span>{value.label || "Pilih periode"}</span>
        <Glyph name="chevron" size={14} weight={2.4} />
      </button>
      {open && (
        <Menu className={styles.periodMenu} aria-label="Periode">
          <div className={styles.periodGroups}>
            <Toggle label="Jenis periode" value={group} options={groups} onChange={(next) => { setGroup(next); setMore(false); }} />
          </div>
          {group === "custom" ? (
            <form className={styles.periodRange} onSubmit={(event) => { event.preventDefault(); if (rangeReady) pick(customPeriod(range.start, range.end)); }}>
              <div className={styles.periodDates}>
                <Field label="Dari" type="date" value={range.start} max={range.end || undefined}
                  onChange={(event) => setRange({ ...range, start: event.target.value })} />
                <Field label="Sampai" type="date" value={range.end} min={range.start || undefined}
                  onChange={(event) => setRange({ ...range, end: event.target.value })} />
              </div>
              <Button type="submit" variant="ink" disabled={!rangeReady}>Tampilkan</Button>
            </form>
          ) : (
            <div role="listbox" aria-label={groups.find((item) => item.value === group)?.label}>
              {shown.map((period) => (
                <MenuOption key={period.id} selected={period.id === value.id} onClick={() => pick(period)}>{period.label}</MenuOption>
              ))}
              {options.length === 0 && <p className={styles.periodEmpty}>Belum ada periode.</p>}
              {options.length > recent && (
                <MenuOption onClick={() => setMore(!more)}>{more ? "Tampilkan lebih sedikit" : "Periode sebelumnya"}</MenuOption>
              )}
            </div>
          )}
        </Menu>
      )}
    </div>
  );
}

export function TopBar({ title, period, action, initial, accountLabel, actions, search, onSignIn }: {
  title: string;
  period?: ReactNode;
  action?: ReactNode;
  initial?: string;
  accountLabel: string;
  actions: AccountAction[];
  search?: ComponentProps<typeof SearchBox>;
  onSignIn: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  // Phones keep the search bar on Ringkasan and tuck it behind a button elsewhere.
  const [searchOn, setSearchOn] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const searchShown = title === "Ringkasan" || searchOn === title;
  useEffect(() => { if (searchOn) header.current?.querySelector("input")?.focus(); }, [searchOn]);
  return (
    <header ref={header} className={styles.top} data-page={title}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{title}</h1>
        {period}
      </div>
      {search && <SearchBox {...search} tucked={!searchShown} />}
      <div ref={ref} className={styles.tools}>
        {search && title !== "Ringkasan" && (
          <RoundButton label="Cari atau catat" className={styles.searchToggle} aria-expanded={searchShown}
            onClick={() => setSearchOn(searchShown ? null : title)}><Glyph name="search" size={18} /></RoundButton>
        )}
        {action}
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

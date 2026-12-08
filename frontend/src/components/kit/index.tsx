"use client";

import {
  useEffect, useId, useRef, useState,
  type AnchorHTMLAttributes, type ButtonHTMLAttributes, type CSSProperties, type ReactNode,
} from "react";
import { Check, ChevronDown, Search } from "@/components/icons";
import styles from "./kit.module.css";

const join = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

export function Panel({ title, hint, action, className, children, order, ...rest }: {
  title?: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  className?: string;
  order?: number;
  children?: ReactNode;
  "aria-label"?: string;
}) {
  const titleId = useId();
  return (
    <section className={join(styles.panel, "motion-rise", className)} style={{ "--order": order ?? 0 } as CSSProperties}
      aria-labelledby={title ? titleId : undefined} {...rest}>
      {(title || action) && (
        <div className={styles.panelHead}>
          <div>
            {title && <h2 id={titleId} className={styles.panelTitle}>{title}</h2>}
            {hint && <p className={styles.panelHint}>{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Band({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={join(styles.bandWrap, "motion-rise", className)}>
      <section className={styles.band} aria-label={label}>{children}</section>
      <div className={styles.bandFold} aria-hidden="true" />
    </div>
  );
}

export function Figure({ label, value, tone, lead }: { label: ReactNode; value: ReactNode; tone?: "in" | "out"; lead?: boolean }) {
  return (
    <div className={join(styles.figure, lead && styles.figureLead)} data-tone={tone}>
      <div className={styles.figureLabel}>{label}</div>
      <div className={styles.figureValue}>{value}</div>
    </div>
  );
}

type ButtonVariant = "primary" | "soft" | "danger";

export function Button({ variant = "soft", size, className, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: "sm" }) {
  return <button type="button" className={join(styles.button, className)} data-variant={variant} data-size={size} {...props} />;
}

export function LinkButton({ variant = "soft", size, className, ...props }:
  AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ButtonVariant; size?: "sm" }) {
  return <a className={join(styles.button, className)} data-variant={variant} data-size={size} {...props} />;
}

export function IconButton({ label, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" className={join(styles.iconButton, className)} aria-label={label} title={label} {...props} />;
}

export function Chip({ selected, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return <button type="button" className={join(styles.chip, className)} aria-pressed={selected} {...props} />;
}

export function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return <div className={styles.chips} role="group" aria-label={label}>{children}</div>;
}

export interface Choice<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
}

export function Segmented<T extends string>({ label, value, options, onChange, tone }: {
  label: string;
  value: T;
  options: Choice<T>[];
  onChange: (value: T) => void;
  tone?: "ink";
}) {
  return (
    <div className={styles.segmented} role="radiogroup" aria-label={label} data-tone={tone}>
      {options.map((option) => (
        <button key={option.value} type="button" role="radio" aria-checked={option.value === value}
          className={styles.segment} onClick={() => onChange(option.value)}>
          {option.icon}{option.label}
        </button>
      ))}
    </div>
  );
}

export function Dropdown<T extends string>({ label, value, options, onChange, align, prefix }: {
  label: string;
  value: T;
  options: Choice<T>[];
  onChange: (value: T) => void;
  align?: "end";
  prefix?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    root.current?.querySelector<HTMLButtonElement>('[aria-selected="true"], [role="option"]')?.focus();
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const move = (step: number) => {
    const items = Array.from(root.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(index + step + items.length) % items.length]?.focus();
  };

  return (
    <div className={styles.dropdown} ref={root} onKeyDown={(event) => {
      if (event.key === "Escape" && open) { event.stopPropagation(); setOpen(false); root.current?.querySelector("button")?.focus(); }
      if (open && (event.key === "ArrowDown" || event.key === "ArrowUp")) { event.preventDefault(); move(event.key === "ArrowDown" ? 1 : -1); }
    }}>
      <button type="button" className={styles.trigger} aria-haspopup="listbox" aria-expanded={open}
        aria-controls={open ? listId : undefined} aria-label={`${label}: ${typeof current?.label === "string" ? current.label : value}`}
        onClick={() => setOpen((state) => !state)}>
        {prefix && <span>{prefix}</span>}{current?.label}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div id={listId} role="listbox" aria-label={label} className={styles.listbox} data-align={align}>
          {options.map((option) => (
            <button key={option.value} type="button" role="option" aria-selected={option.value === value}
              className={styles.option} onClick={() => { onChange(option.value); setOpen(false); }}>
              {option.icon}<span>{option.label}</span>
              {option.value === value && <Check size={15} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function SearchField({ value, onChange, placeholder, label }: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <label className={styles.search}>
      <Search size={17} aria-hidden="true" />
      <input type="search" value={value} placeholder={placeholder} aria-label={label} maxLength={120}
        onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

export function Meter({ value, color, label }: { value: number; color?: string; label?: string }) {
  const width = Math.min(100, Math.max(0, value));
  return (
    <div className={styles.meter} role={label ? "progressbar" : undefined} aria-label={label}
      aria-valuenow={label ? Math.round(width) : undefined} aria-valuemin={label ? 0 : undefined} aria-valuemax={label ? 100 : undefined}
      aria-hidden={label ? undefined : true}>
      <span style={{ width: `${width}%`, "--meter-color": color } as CSSProperties} />
    </div>
  );
}

export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return <div className={styles.empty}><p>{message}</p>{action}</div>;
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className={styles.empty}>
      <p className={styles.alert}>{message}</p>
      {onRetry && <Button size="sm" onClick={onRetry}>Coba lagi</Button>}
    </div>
  );
}

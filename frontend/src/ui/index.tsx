"use client";

import {
  useEffect, useId, useLayoutEffect, useRef, useState,
  type AnchorHTMLAttributes, type ButtonHTMLAttributes, type CSSProperties, type FormEvent, type MouseEvent, type ReactNode,
} from "react";
import { withTransition } from "@/lib/motion";
import type { CategoryItem } from "@/lib/categories";
import { categoryTone } from "@/lib/categoryTone";
import { faceVars, findInstitution, initials } from "@/lib/institutions";
import { Glyph, categoryPath } from "./glyphs";
import { useDismiss } from "./useDismiss";
import styles from "./ui.module.css";

const join = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

type Variant = "ink" | "soft" | "white" | "ghost" | "light" | "night" | "danger";
type Size = "sm" | "md" | "lg";

export function Button({ variant = "soft", size = "lg", className, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={join(styles.button, className)} data-variant={variant} data-size={size} {...props} />;
}

export function ButtonLink({ variant = "soft", size = "lg", className, ...props }:
  AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant; size?: Size }) {
  return <a className={join(styles.button, className)} data-variant={variant} data-size={size} {...props} />;
}

export function RoundButton({ label, variant = "white", size, className, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { label: string; variant?: "white" | "soft" | "ink" | "night"; size?: "sm" | "md" | "lg" }) {
  return <button type="button" className={join(styles.round, className)} data-variant={variant} data-size={size}
    aria-label={label} title={label} {...props} />;
}

export function Dialog({ title, subtitle, size, onClose, onSubmit, footer, error, children }: {
  title: string;
  subtitle?: ReactNode;
  // "wide" opens in two columns on desktop from the start, for long forms that would otherwise grow tall.
  size?: "sm" | "wide";
  onClose: () => void;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  footer?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  const ref = useRef<HTMLFormElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);

  // A form taller than the screen spreads into two columns instead of scrolling; the sum check keeps it from flipping back and forth.
  // A form with tabs stays wide once any tab needed it, so switching tabs never changes the dialog width.
  useLayoutEffect(() => {
    const form = ref.current, content = body.current;
    if (!form || !content) return;
    const measure = () => {
      const room = window.innerHeight - 80;
      if (window.innerWidth < 960) { setWide(false); return; }
      if (size === "wide") { setWide(true); return; }
      const tabbed = form.querySelector(`.${styles.toggle}`) !== null;
      setWide((current) => current ? tabbed || form.offsetHeight + content.offsetHeight > room * 0.9 : form.offsetHeight > room);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [size]);
  const dismiss = () => {
    // Named only while closing, so a confirm dialog stacked on top never shares the name.
    if (ref.current) ref.current.style.viewTransitionName = "dialog";
    if (backdrop.current) backdrop.current.style.viewTransitionName = "dialog-backdrop";
    withTransition(onClose);
  };
  const close = useRef(dismiss);
  close.current = dismiss;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input, textarea, [aria-pressed]")?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close.current(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previous?.focus();
    };
  }, []);

  return (
    <div ref={backdrop} className={styles.overlay} onMouseDown={(event) => { if (event.target === event.currentTarget) dismiss(); }}>
      <form ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className={styles.dialog} data-size={size === "sm" ? size : undefined} data-wide={wide}
        onSubmit={(event) => { event.preventDefault(); onSubmit?.(event); }}>
        <div className={styles.dialogHead}>
          <div>
            <h2 id={titleId} className={styles.dialogTitle}>{title}</h2>
            {subtitle && <p className={styles.dialogSub}>{subtitle}</p>}
          </div>
          <RoundButton label="Tutup" variant="soft" size="lg" onClick={dismiss}><Glyph name="close" size={16} weight={2.4} /></RoundButton>
        </div>
        <div ref={body} className={styles.dialogBody}>{children}</div>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {footer && <div className={styles.dialogFoot}>{footer}</div>}
      </form>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = "Hapus", busy, error, onConfirm, onClose }: {
  title: string; message: ReactNode; confirmLabel?: string; busy?: boolean; error?: string;
  onConfirm: () => void; onClose: () => void;
}) {
  return (
    <Dialog size="sm" title={title} onClose={onClose} onSubmit={onConfirm} error={error}
      footer={<><Button onClick={onClose}>Batal</Button><Button type="submit" variant="danger" disabled={busy}>{busy ? "Menghapus…" : confirmLabel}</Button></>}>
      <p className={styles.confirmText}>{message}</p>
    </Dialog>
  );
}

export function Field({ label, size, ...props }:
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> & { label: string; size?: "lg" }) {
  return (
    <label className={styles.label}>{label}
      <input className={styles.field} data-size={size} {...props} />
    </label>
  );
}

export function TextArea({ label, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return <label className={styles.label}>{label}<textarea className={styles.field} {...props} /></label>;
}

export function ChoiceGroup({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={styles.group}>
      <span id={id} className={styles.groupLabel}>{label}</span>
      <div className={styles.chips}>{children}</div>
    </div>
  );
}

// In a pick-one group the selected look slides from the old chip to the new one; multi-pick groups just switch.
function slideSelection(event: MouseEvent<HTMLButtonElement>, update: () => void) {
  const chip = event.currentTarget;
  const pressed = Array.from(chip.parentElement?.querySelectorAll<HTMLElement>(':scope > [aria-pressed="true"]') ?? []);
  if (chip.getAttribute("aria-pressed") === "true" || pressed.length !== 1) { update(); return; }
  const [old] = pressed;
  old.style.viewTransitionName = "chip-active";
  const transition = withTransition(() => {
    update();
    old.style.viewTransitionName = "";
    chip.style.viewTransitionName = "chip-active";
  });
  const clear = () => { old.style.viewTransitionName = ""; chip.style.viewTransitionName = ""; };
  if (transition) transition.finished.then(clear, clear); else clear();
}

export function Chip({ selected, lead, solid, children, onClick, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; lead?: ReactNode; solid?: boolean }) {
  return (
    <button type="button" className={styles.chip} aria-pressed={selected} data-plain={!lead} data-solid={solid} {...props}
      onClick={onClick && ((event) => slideSelection(event, () => onClick(event)))}>
      {lead}{children}
    </button>
  );
}

export function Toggle<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className={styles.toggle}
      style={{ "--count": options.length, "--index": Math.max(0, options.findIndex((option) => option.value === value)) } as CSSProperties}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function CategoryTile({ name, categories, size = 36, glyph }: {
  name: string; categories: CategoryItem[]; size?: number; glyph?: string;
}) {
  return (
    <span className={styles.tile} data-tone={categoryTone(name, categories)} aria-hidden="true"
      style={{ "--tile": `${size}px` } as CSSProperties}>
      <Glyph d={glyph ?? categoryPath(name)} size={Math.round(size * 0.45)} />
    </span>
  );
}

export function AccountMark({ name, type, size = 30 }: { name: string; type?: string; size?: number }) {
  const institution = findInstitution(name, type);
  const style = { "--mark": `${size}px`, ...faceVars(institution) } as CSSProperties;
  if (institution.mark) return <span className={styles.mark} style={style} aria-hidden="true"><img src={institution.mark} alt="" /></span>;
  return <span className={styles.mono} style={style} aria-hidden="true">{initials(name)}</span>;
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return <div role="status" className={styles.toast}>{message}</div>;
}

export function Menu({ label, className, style, children, ...rest }: {
  label?: string; className?: string; style?: CSSProperties; children: ReactNode; role?: string; "aria-label"?: string; id?: string;
}) {
  return (
    <div className={join(styles.menu, className)} style={style} {...rest}>
      {label && <span className={styles.menuLabel}>{label}</span>}
      {children}
    </div>
  );
}

export function MenuOption({ selected, hint, children, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; hint?: ReactNode }) {
  return (
    <button type="button" role="option" aria-selected={selected ?? false} className={styles.option} {...props}>
      <span>{children}{hint && <small>{hint}</small>}</span>
      <Glyph name="check" size={15} weight={2.6} className={styles.optionCheck} />
    </button>
  );
}

export function MenuLink({ hint, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { hint?: ReactNode }) {
  return <a className={styles.option} {...props}><span>{children}{hint && <small>{hint}</small>}</span></a>;
}

export interface DropdownOption<T extends string> { value: T; label: string; lead?: ReactNode }

export function Dropdown<T extends string>({ label, value, options, onChange, prefix, fallback, align }: {
  label: string;
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  prefix?: string;
  fallback?: T;
  align?: "end";
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const current = options.find((option) => option.value === value);
  return (
    <div ref={ref} className={styles.dropdown}>
      <button type="button" className={styles.dropdownButton} aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${current?.label ?? ""}`}
        data-changed={fallback !== undefined && value !== fallback} onClick={() => setOpen(!open)}>
        {prefix && `${prefix} `}{current?.label ?? label}
        <Glyph name="chevron" size={14} weight={2.4} />
      </button>
      {open && (
        <Menu role="listbox" aria-label={label} label={label} className={styles.dropdownMenu} style={align ? { left: "auto", right: 0 } : undefined}>
          {options.map((option) => (
            <MenuOption key={option.value} selected={option.value === value} onClick={() => { onChange(option.value); setOpen(false); }}>
              {option.lead}{option.label}
            </MenuOption>
          ))}
        </Menu>
      )}
    </div>
  );
}

export const uiStyles = styles;

"use client";

import React from "react";
import { SelectionRail } from "./SelectionRail";

/*
 * Shared controls. One look per role, so pages cannot drift apart again:
 * Button acts, Chip filters a list, SegmentedControl switches between views
 * of the same content, Badge labels a state. Styles live in globals.css under
 * "Shared controls"; every selected state uses the same silver treatment.
 */

function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/** `danger` is the solid confirm inside a delete dialog; `danger-quiet` rests neutral and turns coral on hover. */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-quiet";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** `icon` is a round icon-only button and needs an aria-label. */
  size?: "md" | "icon";
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", icon, className, children, type = "button", ...props },
  ref,
) {
  return (
    <button ref={ref} type={type} className={cx("ui-btn", `ui-btn--${variant}`, size === "icon" && "ui-btn--icon", className)} {...props}>
      {icon && <span className="ui-btn-icon" aria-hidden="true">{icon}</span>}
      {children}
    </button>
  );
});

export interface ChipProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "aria-pressed"> {
  selected: boolean;
}

export function Chip({ selected, className, children, type = "button", ...props }: ChipProps) {
  return (
    <button type={type} aria-pressed={selected} className={cx("ui-chip", className)} {...props}>
      {children}
    </button>
  );
}

/**
 * Horizontal row of chips. When the chips overflow, the row scrolls and the
 * clipped edge fades, so a cut-off chip reads as "more to the side".
 */
export function ChipRow({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [edges, setEdges] = React.useState({ start: false, end: false });

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdges({
      start: el.scrollLeft > 1,
      end: el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
    });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    observer?.observe(el);
    return () => { el.removeEventListener("scroll", update); observer?.disconnect(); };
  }, []);

  return (
    <div ref={ref} role="group" aria-label={label} className={cx("ui-chip-row", className)}
      data-fade-start={edges.start || undefined} data-fade-end={edges.end || undefined}>
      {children}
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  /** Money direction: the selected segment takes the expense or income color. */
  tone?: "expense" | "income";
  /** Item count shown after the label, as on page tabs. */
  count?: number;
}

/** Page tabs: each segment becomes a `tab` that controls the panel with this id. */
export interface SegmentedTabs<T extends string> {
  tabId: (value: T) => string;
  panelId: (value: T) => string;
}

export function SegmentedControl<T extends string>({ label, value, options, onChange, className, fill, tabs }: {
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  className?: string;
  /** Stretch segments to share the full width, as in dialog forms. */
  fill?: boolean;
  tabs?: SegmentedTabs<T>;
}) {
  const moveFocus = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!tabs || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const current = options.findIndex((option) => option.value === value);
    const last = options.length - 1;
    const next = event.key === "Home" ? 0 : event.key === "End" ? last
      : (current + (event.key === "ArrowRight" ? 1 : -1) + options.length) % options.length;
    event.preventDefault();
    onChange(options[next].value);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <SelectionRail selection={value} role={tabs ? "tablist" : "group"} aria-label={label} onKeyDown={moveFocus}
      className={cx("ui-segmented", fill && "ui-segmented--fill", className)}>
      {options.map((option) => {
        const selected = value === option.value;
        const state = tabs
          ? { role: "tab", id: tabs.tabId(option.value), "aria-selected": selected, "aria-controls": tabs.panelId(option.value), tabIndex: selected ? 0 : -1 }
          : { "aria-pressed": selected };
        return (
          <button key={option.value} type="button" className="ui-segment" data-tone={option.tone}
            onClick={() => onChange(option.value)} {...state}>
            {option.icon && <span className="ui-btn-icon" aria-hidden="true">{option.icon}</span>}
            {option.label}
            {option.count !== undefined && <span className="ui-segment-count">{option.count}</span>}
          </button>
        );
      })}
    </SelectionRail>
  );
}

export type BadgeTone = "neutral" | "positive" | "negative" | "warning" | "transfer";

export function Badge({ tone = "neutral", className, children }: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return <span className={cx("ui-badge", `ui-badge--${tone}`, className)}>{children}</span>;
}

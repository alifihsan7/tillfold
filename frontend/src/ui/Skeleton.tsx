"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import styles from "./skeleton.module.css";

// One placeholder block; size it like the text or figure it stands in for.
// "canvas" is for blocks that sit straight on the page background, where the panel grey would vanish.
export function Bone({ w = "100%", h = 14, r, round, canvas, className }: {
  w?: number | string; h?: number | string; r?: number; round?: boolean; canvas?: boolean; className?: string;
}) {
  const style: CSSProperties = { width: w, height: h, borderRadius: round ? 999 : r };
  return <span aria-hidden="true" className={[styles.bone, canvas && styles.canvas, className].filter(Boolean).join(" ")} style={style} />;
}

// Waits a moment before showing, so a quick load never flashes the skeleton at all.
export function SkeletonPage({ label, children, delay = 150 }: { label: string; children: ReactNode; delay?: number }) {
  const [shown, setShown] = useState(delay === 0);
  useEffect(() => {
    if (delay === 0) return;
    const timer = window.setTimeout(() => setShown(true), delay);
    return () => window.clearTimeout(timer);
  }, [delay]);
  return (
    <div aria-busy="true" className={styles.page} data-shown={shown}>
      <p className="sr-only" role="status">{label}</p>
      {children}
    </div>
  );
}

export function SkeletonRows({ count }: { count: number }) {
  return (
    <div className={styles.rows} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={styles.row}>
          <Bone w={40} h={40} round />
          <span className={styles.rowText}><Bone w={`${46 - (index % 3) * 8}%`} h={13} /><Bone w="30%" h={11} /></span>
          <Bone w={84} h={14} />
        </div>
      ))}
    </div>
  );
}

export const skeletonStyles = styles;

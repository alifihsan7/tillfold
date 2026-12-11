"use client";

import { Bone, skeletonStyles as sk } from "@/ui/Skeleton";
import limit from "./limit.module.css";

// Same parts and sizes as LimitCard; "wide" is the Anggaran layout with three figures and the source button.
export function LimitBones({ wide }: { wide?: boolean }) {
  return (
    <section className={limit.limit}>
      <div className={limit.cardHead}><Bone w={110} h={16} /><Bone w={84} h={32} round /></div>
      <div className={limit.gauge} style={{ height: 127, alignItems: "flex-end" }}>
        <span aria-hidden="true" className={sk.bone} style={{ width: 220, height: 110, boxSizing: "border-box", border: "16px solid var(--color-control)", borderBottom: 0, borderRadius: "110px 110px 0 0", background: "none" }} />
      </div>
      <Bone w={150} h={14} className={limit.todayLeft} />
      <div className={limit.status}><Bone w={80} h={14} /><Bone w={70} h={14} /></div>
      <Bone h={wide ? "var(--inset-wide-h, 67px)" : 78} r={18} />
      {wide && <Bone h={40} round />}
    </section>
  );
}

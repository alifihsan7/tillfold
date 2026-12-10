"use client";

import { Bone, SkeletonPage, SkeletonRows, skeletonStyles as sk } from "@/ui/Skeleton";
import { LimitBones } from "../shared/LimitBones";
import styles from "./overview.module.css";

export function OverviewSkeleton() {
  return (
    <SkeletonPage label="Memuat ringkasan">
      <div className={styles.page}>
        <div className={styles.bento}>
          <div className={`${styles.balanceWrap} ${styles.span2}`}>
            <div className={`${styles.balance} ${sk.night}`}>
              <Bone w={120} h={14} />
              <Bone w="55%" h={56} r={14} />
              <Bone w={90} h={13} />
              <Bone h={8} round />
              <div className={styles.figures}>
                {[0, 1, 2].map((item) => <span key={item}><Bone w={70} h={12} /><Bone w={110} h={18} className={styles.under} /></span>)}
              </div>
              <div className={styles.balanceActions}><Bone w={160} h={44} round /><Bone w={100} h={44} round /></div>
            </div>
          </div>
          <LimitBones />
          <section className={`${styles.recent} ${styles.span2}`}>
            <div className={styles.recentHead}><Bone w={150} h={17} /><Bone w={96} h={32} round /></div>
            <div className={styles.recentList}><SkeletonRows count={10} /></div>
          </section>
          <section className={styles.wallet}>
            <div className={styles.walletHead}><Bone w={130} h={17} /><Bone w={64} h={32} round /></div>
            <Bone h={420} r={22} />
            <span style={{ display: "flex", gap: 8 }}><Bone w="50%" h={40} round /><Bone w="50%" h={40} round /></span>
          </section>
        </div>
      </div>
    </SkeletonPage>
  );
}

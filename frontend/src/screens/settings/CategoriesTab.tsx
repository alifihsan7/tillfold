"use client";

import { slidePressed } from "@/lib/motion";
import { useState } from "react";
import type { Dashboard } from "@/app/dashboard/useFinanceDashboard";
import { CategoryDeleteDialog, CategoryDialog } from "@/dialogs/CategoryDialogs";
import type { PocketItem } from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import { CategoryTile, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import styles from "./settings.module.css";

type Filter = "all" | "expense" | "income";

const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "Semua" }, { value: "expense", label: "Pengeluaran" }, { value: "income", label: "Pemasukan" },
];

export function CategoriesTab({ dash, pockets }: { dash: Dashboard; pockets: PocketItem[] }) {
  const { categories, customAccounts, summary, transactions, isAddCategoryOpen, setIsAddCategoryOpen, fetchData, showToast, formatRupiah } = dash;
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [removing, setRemoving] = useState<CategoryItem | null>(null);

  const shown = categories.filter((category) => filter === "all" || category.type === filter);
  const range = summary.period_label || "periode ini";
  const totals = (category: CategoryItem) =>
    (category.type === "income" ? summary.income_categories ?? [] : summary.categories)
      .find((row) => row.category.toLowerCase() === category.name.toLowerCase());
  const usedCount = (category: CategoryItem) => transactions
    .filter((tx) => tx.category.toLowerCase() === category.name.toLowerCase() && (category.type === "income" ? tx.type === "income" : tx.type === "expense")).length;
  const sourceOf = (category: CategoryItem) => {
    if (category.type === "income") return "Masuk ke kas bebas rekening penerima";
    const pocket = pockets.find((item) => item.id === category.pocket_id);
    return pocket ? `Diambil dari ${customAccounts.find((account) => account.id === pocket.account_id)?.name ?? pocket.account_name ?? "rekening"} › ${pocket.name}` : "Diambil dari kas bebas";
  };
  const saved = (message: string) => { setEditing(null); setRemoving(null); setIsAddCategoryOpen(false); showToast(message); fetchData(); };

  return (
    <>
      <div className={styles.sectionHead}>
        <div>
          <h2>Kategori transaksi</h2>
          <p>Ganti nama kategori ikut memperbarui semua transaksinya. Angka dihitung dari {range}.</p>
        </div>
        <div role="group" aria-label="Jenis kategori" className={styles.segments}>
          {filters.map((option) => (
            <button key={option.value} type="button" aria-pressed={filter === option.value} onClick={(event) => slidePressed(event.currentTarget, () => setFilter(option.value))}>{option.label}</button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? <p className={styles.emptyLine}>Belum ada kategori di sini.</p> : (
        <div className={styles.categoryGrid}>
          {shown.map((category) => {
            const row = totals(category);
            return (
              <article key={category.id} className={styles.categoryCard}>
                <div className={styles.accountHead}>
                  <CategoryTile name={category.name} categories={categories} size={38} />
                  <div>
                    <h3>{category.name}</h3>
                    <p data-income={category.type === "income" || undefined}>{category.type === "income" ? "Pemasukan" : "Pengeluaran"}</p>
                  </div>
                  <span className={styles.rowActions}>
                    <RoundButton label={`Ubah kategori ${category.name}`} variant="soft" size="sm" onClick={() => setEditing(category)}>
                      <Glyph name="pencil" size={14} weight={2.2} />
                    </RoundButton>
                    <RoundButton label={`Hapus kategori ${category.name}`} variant="soft" size="sm" className={styles.danger}
                      onClick={() => setRemoving(category)}>
                      <Glyph name="trash" size={14} weight={2.2} />
                    </RoundButton>
                  </span>
                </div>
                <div className={styles.categoryStat}>
                  <span>{row?.count ? `${row.count} transaksi periode ini` : "Belum ada transaksi"}</span>
                  <b>{formatRupiah(row?.total ?? 0)}</b>
                </div>
                <p className={styles.source}>{sourceOf(category)}</p>
              </article>
            );
          })}
        </div>
      )}

      {(isAddCategoryOpen || editing) && (
        <CategoryDialog category={editing} initialType={filter === "income" ? "income" : "expense"}
          onClose={() => { setEditing(null); setIsAddCategoryOpen(false); }}
          onSaved={() => saved(editing ? "Kategori diperbarui." : "Kategori ditambahkan.")} />
      )}
      {removing && (
        <CategoryDeleteDialog category={removing} categories={categories} usedCount={usedCount(removing)}
          onClose={() => setRemoving(null)} onDeleted={() => saved(`Kategori ${removing.name} dihapus.`)} />
      )}
    </>
  );
}

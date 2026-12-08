"use client";

import { useState } from "react";
import { Button } from "@/components/kit";
import { CustomModal } from "@/components/ui/CustomModal";
import { authFetch, type PocketItem } from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import styles from "./budget.module.css";

interface PocketCategoriesModalProps {
  pocket: PocketItem;
  pockets: PocketItem[];
  categories: CategoryItem[];
  onClose: () => void;
  onSaved: () => void;
}

export function PocketCategoriesModal({ pocket, pockets, categories, onClose, onSaved }: PocketCategoriesModalProps) {
  const expenses = categories.filter((category) => category.type === "expense");
  const [picked, setPicked] = useState(() => new Set(expenses.filter((item) => item.pocket_id === pocket.id).map((item) => item.id)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const pocketName = (id?: number | null) => pockets.find((item) => item.id === id)?.name;

  const toggle = (id: number) => setPicked((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const save = async () => {
    const changes = expenses.filter((item) => picked.has(item.id) !== (item.pocket_id === pocket.id));
    setSaving(true);
    setError("");
    try {
      for (const item of changes) {
        const response = await authFetch(`/api/v1/categories/${item.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pocket_id: picked.has(item.id) ? pocket.id : null }),
        });
        if (!response.ok) throw new Error((await response.json().catch(() => null))?.detail ?? "Kategori gagal disimpan.");
      }
      onSaved();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Kategori gagal disimpan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <CustomModal isOpen onClose={onClose} title={`Kategori untuk ${pocket.name}`} maxWidth="md"
      subtitle="Pengeluaran baru dari kategori ini otomatis masuk ke kantong ini."
      footer={<>
        <Button onClick={onClose}>Batal</Button>
        <Button variant="primary" disabled={saving} onClick={save}>{saving ? "Menyimpan…" : "Simpan"}</Button>
      </>}>
      {expenses.length === 0 ? <p>Belum ada kategori pengeluaran.</p> : (
        <div className={styles.checks} role="group" aria-label="Kategori pengeluaran">
          {expenses.map((item) => {
            const elsewhere = item.pocket_id && item.pocket_id !== pocket.id ? pocketName(item.pocket_id) : undefined;
            return (
              <label key={item.id} className={styles.check}>
                <input type="checkbox" checked={picked.has(item.id)} onChange={() => toggle(item.id)} />
                {item.name}
                {elsewhere && <small>{picked.has(item.id) ? `pindah dari ${elsewhere}` : `di ${elsewhere}`}</small>}
              </label>
            );
          })}
        </div>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </CustomModal>
  );
}

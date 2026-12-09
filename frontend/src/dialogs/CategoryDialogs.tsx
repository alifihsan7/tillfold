"use client";

import { useState } from "react";
import { authFetch } from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import { Button, ChoiceGroup, Chip, Dialog, Field, Toggle } from "@/ui";
import { errorText } from "./amount";
import styles from "./dialogs.module.css";

type Kind = "expense" | "income";

export const categoryTones = [
  { value: "amberGold", label: "Oranye" },
  { value: "cyanHub", label: "Biru" },
  { value: "mintRise", label: "Hijau" },
  { value: "teal", label: "Toska" },
  { value: "pink", label: "Merah muda" },
  { value: "purpleLock", label: "Ungu" },
  { value: "coralFall", label: "Merah" },
];

export function CategoryDialog({ category, initialType = "expense", onClose, onSaved }: {
  category?: CategoryItem | null; initialType?: Kind; onClose: () => void; onSaved: () => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [type, setType] = useState<Kind>((category?.type as Kind) ?? initialType);
  const [color, setColor] = useState(category?.color || categoryTones[0].value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    if (!name.trim()) { setError("Nama kategori wajib diisi."); return; }
    setBusy(true);
    setError("");
    try {
      const response = await authFetch(category ? `/api/v1/categories/${category.id}` : "/api/v1/categories", {
        method: category ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), type, color }),
      });
      if (!response.ok) throw new Error(await errorText(response, "Kategori gagal disimpan."));
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Kategori gagal disimpan.");
      setBusy(false);
    }
  };

  return (
    <Dialog title={category ? "Ubah kategori" : "Tambah kategori"} onClose={onClose} onSubmit={save} error={error}
      footer={<>
        <Button variant="soft" size="lg" onClick={onClose}>Batal</Button>
        <Button variant="ink" size="lg" type="submit" disabled={busy}>{category ? "Simpan perubahan" : "Simpan kategori"}</Button>
      </>}>
      <Field label="Nama kategori" placeholder="Contoh: Langganan AI" value={name}
        onChange={(event) => { setName(event.target.value); setError(""); }} />
      <Toggle label="Jenis kategori" value={type} onChange={setType}
        options={[{ value: "expense", label: "Pengeluaran" }, { value: "income", label: "Pemasukan" }]} />
      <ChoiceGroup label="Warna aksen">
        {categoryTones.map((tone) => (
          <button key={tone.value} type="button" className={styles.swatch} data-tone={tone.value} aria-pressed={color === tone.value}
            aria-label={tone.label} title={tone.label} onClick={() => setColor(tone.value)} />
        ))}
      </ChoiceGroup>
      {category && <p className={styles.hint}>Nama baru ikut dipakai di semua transaksi kategori ini.</p>}
    </Dialog>
  );
}

export function CategoryDeleteDialog({ category, categories, usedCount, onClose, onDeleted }: {
  category: CategoryItem; categories: CategoryItem[]; usedCount: number; onClose: () => void; onDeleted: () => void;
}) {
  const others = categories.filter((item) => item.type === category.type && item.id !== category.id);
  const [target, setTarget] = useState(others.find((item) => item.name.toLowerCase() === "lainnya")?.name ?? others[0]?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      // The server only uses the fallback when transactions, bills, or goals still point at this category.
      const query = target ? `?fallback_to=${encodeURIComponent(target)}` : "";
      const response = await authFetch(`/api/v1/categories/${category.id}${query}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await errorText(response, "Kategori gagal dihapus."));
      onDeleted();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Kategori gagal dihapus.");
      setBusy(false);
    }
  };

  return (
    <Dialog title="Hapus kategori?" subtitle={category.name} size="sm" onClose={onClose} onSubmit={remove} error={error}
      footer={<>
        <Button variant="soft" size="lg" onClick={onClose}>Batal</Button>
        <Button variant="danger" size="lg" type="submit" disabled={busy}>Hapus kategori</Button>
      </>}>
      <p className={styles.note}>
        {usedCount ? `${usedCount} transaksi di periode ini memakai kategori ini.` : "Belum ada transaksi di periode ini yang memakai kategori ini."}{" "}
        Transaksi, tagihan, dan target lama yang memakainya dipindahkan ke kategori pilihanmu.
      </p>
      {others.length > 0 && (
        <ChoiceGroup label="Pindahkan transaksinya ke">
          {others.map((item) => <Chip key={item.id} selected={target === item.name} onClick={() => setTarget(item.name)}>{item.name}</Chip>)}
        </ChoiceGroup>
      )}
    </Dialog>
  );
}

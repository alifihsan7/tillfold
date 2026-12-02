
import React from "react";

export interface MonthlySummary {
  period_type?: string;
  period_label?: string;
  start_date?: string;
  end_date?: string;
  month: string;
  income: number;
  opening_balance?: number;
  expense: number;
  net: number;
  savings_rate: number;
  total_balance: number;
  accounts: { account: string; balance: number; expense?: number }[];
  categories: { category: string; total: number; count: number; percentage: number }[];
  income_categories?: { category: string; total: number; count: number; percentage: number }[];
  daily_trend?: { date: string; income: number; expense: number }[];
  salary_distribution?: { account: string; amount: number; pending: number }[];
  safe_to_spend?: {
    cycle_start: string;
    cycle_end: string;
    cycle_type?: string;
    cycle_days?: number;
    pocket_account?: string;
    day_of_cycle: number;
    days_remaining: number;
    pocket_budget: number;
    pocket_spent: number;
    pocket_remaining: number;
    unbudgeted_cash?: number;
    safe_daily: number;
    pace_status: "ahead" | "on_track" | "warning";
    ideal_pace_today: number;
    burn_chart: {
      day: number;
      date: string;
      spent: number;
      cumulative_spent: number;
      ideal_pace: number;
    }[];
  };
}

export const TX_ACCOUNT_OPTIONS = [
  { value: "Rekening Utama", label: "Rekening Utama (Operasional)", color: "bg-blue-500", description: "Pos belanja harian & saku" },
  { value: "Rekening Tagihan", label: "Rekening Tagihan (Subs & Bills)", color: "bg-purple-500", description: "Pos langganan rutin" },
  { value: "Investasi", label: "Investasi (Portofolio)", color: "bg-teal-500", description: "Portofolio tabungan investasi" },
  { value: "Dana Darurat", label: "Dana darurat (Cadangan Likuid)", color: "bg-cyan-500", description: "Pos cadangan dana darurat" },
  { value: "Cash", label: "Cash (Uang Tunai)", color: "bg-amber-500", description: "Uang tunai fisik" },
];

export const TX_CATEGORY_OPTIONS = [
  { value: "Makanan & Minuman", label: "Makanan & Minuman" },
  { value: "Jajan / Ngopi", label: "Jajan / Ngopi" },
  { value: "Laundry", label: "Laundry" },
  { value: "Galon / Air", label: "Galon / Air" },
  { value: "Pendidikan & Tools", label: "Pendidikan & Tools" },
  { value: "Perawatan Diri", label: "Perawatan Diri" },
  { value: "Social & Hiburan", label: "Social & Hiburan" },
  { value: "Kesehatan & Gym", label: "Kesehatan & Gym" },
  { value: "Langganan & Servis", label: "Langganan & Servis" },
  { value: "Keluarga & Sosial", label: "Keluarga & Sosial" },
  { value: "Dana Darurat", label: "Dana darurat" },
  { value: "Lainnya", label: "Lainnya" },
];

export const SUB_CATEGORY_OPTIONS = [
  { value: "Produktivitas & AI", label: "Produktivitas & AI" },
  { value: "Hiburan / Streaming", label: "Hiburan / Streaming" },
  { value: "Cloud Backup", label: "Cloud Backup" },
  { value: "Gym & Fitness", label: "Gym & Fitness" },
  { value: "Tagihan Utilitas", label: "Tagihan Utilitas" },
  { value: "Lainnya", label: "Lainnya" },
];

export const NAV_SLUGS: Record<string, string> = {
  "Ringkasan": "#/overview",
  "Transaksi": "#/transactions",
  "Anggaran": "#/budget",
  "Rencana": "#/plan",
  "Laporan": "#/reports",
  "Pengaturan": "#/settings",
};

export const SLUG_TO_NAV: Record<string, string> = {
  "#/overview": "Ringkasan",
  "/overview": "Ringkasan",
  "overview": "Ringkasan",
  "#/ringkasan": "Ringkasan",
  "/ringkasan": "Ringkasan",
  "ringkasan": "Ringkasan",

  "#/transactions": "Transaksi",
  "/transactions": "Transaksi",
  "transactions": "Transaksi",
  "#/transaksi": "Transaksi",
  "/transaksi": "Transaksi",
  "transaksi": "Transaksi",
  "#/ledger": "Transaksi",
  "/ledger": "Transaksi",
  "ledger": "Transaksi",
  "#/buku-transaksi": "Transaksi",
  "/buku-transaksi": "Transaksi",
  "buku-transaksi": "Transaksi",

  "#/budget": "Anggaran",
  "/budget": "Anggaran",
  "budget": "Anggaran",
  "#/anggaran": "Anggaran",
  "/anggaran": "Anggaran",
  "anggaran": "Anggaran",
  "#/envelopes": "Anggaran",
  "/envelopes": "Anggaran",
  "envelopes": "Anggaran",
  "#/alokasi-amplop": "Anggaran",
  "/alokasi-amplop": "Anggaran",
  "alokasi-amplop": "Anggaran",
  "#/amplop": "Anggaran",
  "/amplop": "Anggaran",
  "amplop": "Anggaran",

  "#/plan": "Rencana",
  "/plan": "Rencana",
  "plan": "Rencana",
  "#/rencana": "Rencana",
  "/rencana": "Rencana",
  "rencana": "Rencana",
  "#/goals": "Rencana",
  "/goals": "Rencana",
  "goals": "Rencana",
  "#/target-finansial": "Rencana",
  "/target-finansial": "Rencana",
  "target-finansial": "Rencana",
  "#/target-tabungan": "Rencana",
  "/target-tabungan": "Rencana",
  "target-tabungan": "Rencana",
  "#/target": "Rencana",
  "/target": "Rencana",
  "target": "Rencana",
  "#/subscriptions": "Rencana",
  "/subscriptions": "Rencana",
  "subscriptions": "Rencana",
  "#/langganan": "Rencana",
  "/langganan": "Rencana",
  "langganan": "Rencana",
  "#/tagihan": "Rencana",
  "/tagihan": "Rencana",
  "tagihan": "Rencana",
  "#/plan/target": "Rencana",
  "/plan/target": "Rencana",
  "plan/target": "Rencana",
  "#/plan/tagihan": "Rencana",
  "/plan/tagihan": "Rencana",
  "plan/tagihan": "Rencana",
  "#/rencana/target": "Rencana",
  "/rencana/target": "Rencana",
  "rencana/target": "Rencana",
  "#/rencana/tagihan": "Rencana",
  "/rencana/tagihan": "Rencana",
  "rencana/tagihan": "Rencana",

  "#/reports": "Laporan",
  "/reports": "Laporan",
  "reports": "Laporan",
  "#/laporan": "Laporan",
  "/laporan": "Laporan",
  "laporan": "Laporan",
  "#/analytics": "Laporan",
  "/analytics": "Laporan",
  "analytics": "Laporan",
  "#/analisis": "Laporan",
  "/analisis": "Laporan",
  "analisis": "Laporan",

  "#/settings": "Pengaturan",
  "/settings": "Pengaturan",
  "settings": "Pengaturan",
  "#/pengaturan": "Pengaturan",
  "/pengaturan": "Pengaturan",
  "pengaturan": "Pengaturan",
  "#/accounts": "Pengaturan",
  "/accounts": "Pengaturan",
  "accounts": "Pengaturan",
  "#/rekening": "Pengaturan",
  "/rekening": "Pengaturan",
  "rekening": "Pengaturan",
  "#/akun": "Pengaturan",
  "/akun": "Pengaturan",
  "akun": "Pengaturan",
  "#/categories": "Pengaturan",
  "/categories": "Pengaturan",
  "categories": "Pengaturan",
  "#/kategori": "Pengaturan",
  "/kategori": "Pengaturan",
  "kategori": "Pengaturan",
  "#/pockets": "Pengaturan",
  "/pockets": "Pengaturan",
  "pockets": "Pengaturan",
  "#/kantong": "Pengaturan",
  "/kantong": "Pengaturan",
  "kantong": "Pengaturan",
  "#/settings/pockets": "Pengaturan",
  "/settings/pockets": "Pengaturan",
  "settings/pockets": "Pengaturan",
  "#/pengaturan/kantong": "Pengaturan",
  "/pengaturan/kantong": "Pengaturan",
  "pengaturan/kantong": "Pengaturan",
  "#/settings/rekening": "Pengaturan",
  "/settings/rekening": "Pengaturan",
  "settings/rekening": "Pengaturan",
  "#/pengaturan/rekening": "Pengaturan",
  "/pengaturan/rekening": "Pengaturan",
  "pengaturan/rekening": "Pengaturan",
  "#/settings/kategori": "Pengaturan",
  "/settings/kategori": "Pengaturan",
  "settings/kategori": "Pengaturan",
  "#/pengaturan/kategori": "Pengaturan",
  "/pengaturan/kategori": "Pengaturan",
  "pengaturan/kategori": "Pengaturan",
  "#/settings/categories": "Pengaturan",
  "/settings/categories": "Pengaturan",
  "settings/categories": "Pengaturan",
  "#/settings/profile": "Pengaturan",
  "/settings/profile": "Pengaturan",
  "settings/profile": "Pengaturan",
  "#/pengaturan/profil": "Pengaturan",
  "/pengaturan/profil": "Pengaturan",
  "pengaturan/profil": "Pengaturan",
  "#/profile": "Pengaturan",
  "/profile": "Pengaturan",
  "profile": "Pengaturan",
  "#/profil": "Pengaturan",
  "/profil": "Pengaturan",
  "profil": "Pengaturan",
  "#/preferences": "Pengaturan",
  "/preferences": "Pengaturan",
  "preferences": "Pengaturan",
  "#/preferensi": "Pengaturan",
  "/preferensi": "Pengaturan",
  "preferensi": "Pengaturan",
};

export function handleTabArrowKeys(event: React.KeyboardEvent<HTMLDivElement>) {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="tab"]'));
  const current = tabs.findIndex((tab) => tab === event.target);
  if (current < 0) return;

  event.preventDefault();
  const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 :
    (current + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
  tabs[next].focus();
  tabs[next].click();
}


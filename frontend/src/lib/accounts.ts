const roles: Record<string, string> = {
  gajian: "Gajian",
  operasional: "Operasional",
  tagihan: "Tagihan & autodebet",
  darurat: "Dana darurat",
  tabungan: "Tabungan",
  investasi: "Investasi",
  ewallet: "E-wallet",
  cash: "Uang tunai",
  tunai: "Uang tunai",
};

export function accountRole(type?: string) {
  const key = (type ?? "").toLowerCase().trim();
  return roles[key] ?? (type || "Rekening");
}

export interface FundView {
  name: string;
  units: number;
  nav: number;
  nav_date: string;
  annual_yield: number;
  estimated_nav: number;
  value: number;
}

export interface AccountItem {
  id?: number;
  fund?: FundView | null;
  name: string;
  type?: string;
  tag?: string | null;
  color?: string;
  initial_balance?: number;
  current_balance?: number;
  is_archived?: boolean;
}

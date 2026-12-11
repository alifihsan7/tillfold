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

export interface AccountItem {
  id?: number;
  name: string;
  type?: string;
  tag?: string | null;
  color?: string;
  initial_balance?: number;
  current_balance?: number;
  minimum_balance?: number;
  is_archived?: boolean;
}

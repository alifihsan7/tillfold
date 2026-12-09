export interface Transaction {
  id: number;
  type: "income" | "expense" | "transfer_in" | "transfer_out" | "adjustment_in" | "adjustment_out";
  amount: number;
  account: string;
  category: string;
  description: string;
  raw_text?: string;
  is_internal_loan_transfer?: boolean;
  pocket_id?: number | null;
  pocket_name?: string | null;
  date: string;
}

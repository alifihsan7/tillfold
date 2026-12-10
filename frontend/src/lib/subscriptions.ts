export interface SubscriptionItem {
  id: number;
  name: string;
  amount: number;
  category: string;
  account: string;
  billing_cycle: string;
  billing_day: number;
  billing_type?: "fixed_day" | "exact_date";
  exact_due_date?: string;
  is_active: boolean;
  notes?: string;
  days_until_due?: number;
  next_billing_date?: string;
  payment_period?: string | null;
  payment_due_date?: string | null;
  is_paid?: boolean;
  paid_date?: string | null;
  payment_transaction_id?: number | null;
  paid_amount?: number | null;
  pocket_id?: number | null;
}

export interface SubscriptionsData {
  total_monthly_commitment: number;
  active_count: number;
  upcoming_this_week: number;
  items: SubscriptionItem[];
}

/** An expense that came back about monthly at a steady amount and is not a bill yet. */
export interface RecurringSuggestion {
  key: string;
  name: string;
  amount: number;
  account: string;
  category: string;
  billing_day: number;
  times: number;
  last_date: string;
  next_date: string;
}

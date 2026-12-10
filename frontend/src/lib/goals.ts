export interface GoalItem {
  id: number;
  name: string;
  target_amount: number;
  manual_current_amount: number;
  linked_account: string | null;
  pocket_id?: number | null;
  pocket_name?: string | null;
  target_date: string | null;
  category: string;
  icon: string;
  color: string;
  is_active: boolean;
  notes: string | null;
  current_amount: number;
  percentage: number;
  remaining_amount: number;
  estimated_cycles: number | null;
  estimated_months: number | null;
  estimated_finish_date: string | null;
  pace_per_month?: number | null;
  pace_days?: number | null;
  pace_finish_date?: string | null;
  is_behind_schedule?: boolean;
  required_per_cycle?: number | null;
  created_at: string;
  updated_at: string;
}

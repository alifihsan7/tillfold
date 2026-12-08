export interface CategoryItem {
  id: number;
  name: string;
  type: string; // "expense" | "income"
  color: string;
  icon?: string | null;
  pocket_id?: number | null;
  created_at?: string;
}

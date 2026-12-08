export interface CategoryItem {
  id: number;
  name: string;
  type: string; // "expense" | "income"
  color: string;
  icon?: string | null;
  created_at?: string;
}

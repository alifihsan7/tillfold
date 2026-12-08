export interface PeriodOption {
  id: string;
  type: "cycle" | "week" | "month" | "custom";
  label: string;
  start: string;
  end: string;
  month?: string;
  is_current?: boolean;
}

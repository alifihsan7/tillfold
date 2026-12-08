interface AmountSliderProps {
  amount: number;
  maximum: number;
  onChange: (amount: string) => void;
  disabled?: boolean;
  label?: string;
  formatRupiah: (amount: number) => string;
}

export function AmountSlider({ amount, maximum, onChange, disabled, label = "Geser nominal", formatRupiah }: AmountSliderProps) {
  if (maximum <= 0) return null;
  const step = maximum < 1_000 ? 1 : maximum < 10_000 ? 100 : 1_000;
  const maxTick = Math.ceil(maximum / step);
  const value = amount >= maximum ? maxTick : Math.min(maxTick - 1, Math.round(amount / step));

  return (
    <div>
      <input
        type="range"
        min={0}
        max={maxTick}
        value={value}
        onChange={(event) => onChange(String(Math.min(maximum, event.target.valueAsNumber * step)))}
        disabled={disabled}
        aria-label={label}
        aria-valuetext={formatRupiah(Math.min(amount, maximum))}
        className="tillfold-range block w-full cursor-pointer disabled:cursor-not-allowed"
      />
      <div className="flex justify-between text-xs tabular-nums text-luma-smoke" aria-hidden="true">
        <span>{formatRupiah(0)}</span>
        <span>{formatRupiah(maximum)}</span>
      </div>
    </div>
  );
}

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <path d="M2 2h16l8 8v16H2z" fill="var(--color-ink)" />
      <path d="M18 2v8h8z" fill="var(--color-night-income)" />
    </svg>
  );
}

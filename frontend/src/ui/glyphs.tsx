import type { SVGProps } from "react";

export const paths = {
  home: "M3 11 12 4l9 7v9h-6v-6H9v6H3z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  wallet: "M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H3zM3 7V5h13v2M16 13h2",
  target: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4",
  panel: "M4 4h16v16H4zM9 4v16",
  collapse: "m16 10-2 2 2 2",
  expand: "m13 10 2 2-2 2",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6 6 18",
  chevron: "m6 9 6 6 6-6",
  chevronLeft: "m15 6-6 6 6 6",
  chevronRight: "m9 6 6 6-6 6",
  check: "m5 12 5 5 9-10",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  pencil: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  eyeOff: "M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.7M6.6 6.6C3.9 8.3 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2",
  transfer: "M4 8h14l-3-3M20 16H6l3 3",
  outgoing: "M7 17 17 7M8 7h9v9",
  incoming: "M17 7 7 17M16 17H7V8",
  move: "M7 7h13l-3-3M17 17H4l3 3",
  chip: "",
  contactless: "M8.5 8.5a5 5 0 0 1 0 7M12 6a8.5 8.5 0 0 1 0 12M15.5 3.5a12 12 0 0 1 0 17",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  pause: "M8 5v14M16 5v14",
  play: "M7 5l12 7-12 7z",
  calendar: "M4 6h16v14H4zM4 10h16M9 3v4M15 3v4",
  telegram: "M21 4 3 11l6 2 2 6 3-4 5 4zM9 13l8-6",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  archive: "M3 5h18v4H3zM5 9v10h14V9M10 13h4",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  copy: "M8 8h12v12H8zM4 16V4h12",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
  upload: "M12 20V9M7 14l5-5 5 5M5 4h14",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  sheet: "M4 3h16v18H4zM4 9h16M4 15h16M10 3v18",
  receipt: "M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6",
} as const;

export type GlyphName = keyof typeof paths;

interface GlyphProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name?: GlyphName;
  d?: string;
  size?: number;
  weight?: number;
}

export function Glyph({ name, d, size = 18, weight = 2, ...rest }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={weight}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
      <path d={d ?? (name ? paths[name] : "")} />
    </svg>
  );
}

const categoryPaths: [RegExp, string][] = [
  [/bonus|hadiah|hibah|thr/, "M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7S10 3 8 4s0 3 4 3M12 7s2-4 4-3 0 3-4 3"],
  [/gaji|salary|upah/, "M3 7h18v10H3zM14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"],
  [/transfer|pindah/, "M7 7h13l-3-3M17 17H4l3 3"],
  [/jajan|kopi|ngopi|cafe|kafe/, "M5 8h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 4h-2M9 3v2M12 3v2"],
  [/makan|minum|kuliner|restoran|food/, "M4 11h16a8 8 0 0 1-16 0zM9 7c0-1.5 1.5-1.5 1.5-3M14 7c0-1.5 1.5-1.5 1.5-3"],
  [/laundry|cuci|pakaian|baju/, "M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3a4 4 0 0 1-8 0z"],
  [/galon|\bair\b|pdam/, "M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"],
  [/rawat|salon|cukur|kecantikan|diri/, "M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM8.5 7.5 20 19M8.5 16.5 20 5"],
  [/sosial|hiburan|nonton|game|keluarga/, "M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM15 6v12"],
  [/listrik|pln|token/, "M13 3 5 14h6l-1 7 8-11h-6z"],
  [/internet|pulsa|kuota|wifi|telepon/, "M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0M12 20h.01"],
  [/transport|bensin|bbm|ojek|taksi|kendaraan|parkir/, "M5 17h14v-5l-2-5H7l-2 5zM5 12h14M7 17v2M17 17v2"],
  [/kesehatan|obat|dokter|medis|gym|olahraga/, "M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"],
  [/pendidikan|sekolah|kuliah|kursus|buku|tools/, "M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"],
  [/rumah|sewa|kos\b|kontrakan/, "M3 11 12 4l9 7v9H3z"],
  [/langganan|servis|tagihan/, "M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6"],
  [/belanja|shopping/, "M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0"],
  [/tabungan|investasi|darurat/, "M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H3zM3 7V5h13v2M16 13h2"],
];

/** Icon by keyword in the category name, so any user category gets a fitting glyph. */
export function categoryPath(name: string) {
  const value = name.toLocaleLowerCase("id-ID");
  return categoryPaths.find(([pattern]) => pattern.test(value))?.[1] ?? paths.dots;
}

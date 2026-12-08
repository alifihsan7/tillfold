import { cardBackground, type ArtLayer } from "./cardArt";

export interface Institution {
  logo?: string;
  mark?: string;
  face: [start: string, end: string];
  ink: string;
  brand: string;
  background: string;
  kind: CardKind;
}

export type CardKind = "Debit" | "E-wallet" | "Uang tunai" | "Investasi" | "Rekening";

interface InstitutionEntry {
  pattern: RegExp;
  logo?: string;
  mark?: string;
  face: [string, string];
  ink: string;
  brand: string;
  art?: ArtLayer[];
  kind?: CardKind;
}

const white = "#FFFFFF";
const waves = (opacity: number, y: number, gap: number, count: number, amp: number, width?: number, color = white): ArtLayer =>
  ({ kind: "waves", color, opacity, y, gap, count, amp, width });
const rings = (opacity: number, cx: number, cy: number, r: number, step: number, count: number, width?: number, color = white): ArtLayer =>
  ({ kind: "rings", color, opacity, cx, cy, r, step, count, width });
const circle = (cx: number, cy: number, r: number, opacity: number): ArtLayer => ({ kind: "circle", cx, cy, r, opacity });
const briArt = [rings(0.1, 320, 200, 30, 22, 7, 14), { kind: "stripe", y: 196, h: 6, color: "#F37021" } as ArtLayer];

// Faces borrow each issuer's colors and a generated motif, not its official card artwork.
const registry: InstitutionEntry[] = [
  { pattern: /\bbca\b/i, logo: "bca", mark: "bca-mark", face: ["#0A6CC4", "#003B7A"], ink: white, brand: "#005EB8",
    art: [waves(0.14, 120, 9, 9, 26), circle(300, 20, 90, 0.06)] },
  { pattern: /seabank/i, logo: "seabank", mark: "seabank-mark", face: ["#E85A1F", "#B03C0B"], ink: white, brand: "#C2410C",
    art: [waves(0.3, 96, 14, 4, 14, 3), circle(290, 40, 70, 0.08)] },
  { pattern: /gopay/i, logo: "gopay", mark: "gopay-mark", kind: "E-wallet", face: ["#00A5CC", "#006F8C"], ink: white, brand: "#00809F",
    art: [{ kind: "block", x: 190, y: -40, w: 210, h: 160, radius: 48, opacity: 0.09 }, { kind: "block", x: 230, y: 10, w: 120, h: 90, radius: 30, opacity: 0.08 }] },
  { pattern: /mandiri/i, logo: "mandiri", face: ["#0E3F7E", "#05244D"], ink: white, brand: "#003D79",
    art: [waves(0.9, 92, 10, 2, 22, 4, "#FFC72C"), waves(0.35, 114, 10, 2, 22, 2, "#FFC72C")] },
  { pattern: /\bbri\b/i, logo: "bri", mark: "bri-mark", face: ["#0A63B8", "#003F7D"], ink: white, brand: "#00529C", art: briArt },
  { pattern: /\bblu\b/i, logo: "blu", face: ["#1FB6EA", "#0A6FA8"], ink: white, brand: "#0077A8",
    art: [circle(40, 200, 120, 0.1), circle(300, 10, 80, 0.1)] },
  { pattern: /\bovo\b/i, logo: "ovo", kind: "E-wallet", face: ["#5B3CA8", "#36207A"], ink: white, brand: "#4C3494", art: [waves(0.12, 40, 18, 9, 18, 1.2)] },
  { pattern: /\bdana\b/i, logo: "dana", mark: "dana-mark", kind: "E-wallet", face: ["#1C8CF0", "#0A5CBD"], ink: white, brand: "#0A66C2", art: [waves(0.22, 92, 16, 3, 18, 8)] },
  { pattern: /jenius/i, face: ["#00A9E0", "#00739E"], ink: white, brand: "#006E96", art: [circle(270, 107, 150, 0.08), circle(270, 107, 95, 0.08)] },
  { pattern: /bibit/i, kind: "Investasi", face: ["#13A56E", "#0A6A46"], ink: white, brand: "#0F7B5A", art: [rings(0.12, 330, 214, 40, 16, 10, 1.4)] },
];

const cash: Omit<InstitutionEntry, "pattern"> = {
  kind: "Uang tunai",
  face: ["#E6EED8", "#C7D9AE"], ink: "#1F3A1A", brand: "#F2C94C",
  art: [rings(0.22, 280, 107, 18, 9, 12, 1, "#2E5A27"), rings(0.12, 60, 180, 10, 8, 8, 1, "#2E5A27"), { kind: "dashed-frame", color: "#2E5A27", opacity: 0.3 }],
};
const byType: Record<string, Omit<InstitutionEntry, "pattern">> = {
  cash, tunai: cash,
  ewallet: { kind: "E-wallet", face: ["#0E8A9A", "#0B5F6B"], ink: white, brand: "#0E8A9A" },
  investasi: { kind: "Investasi", face: ["#13A56E", "#0A6A46"], ink: white, brand: "#0F7B5A", art: [rings(0.12, 330, 214, 40, 16, 10, 1.4)] },
};
const neutral: Omit<InstitutionEntry, "pattern"> = { kind: "Rekening", face: ["#4A4D44", "#2A2C26"], ink: white, brand: "#4A4D44" };

const asset = (file?: string) => file && `/institutions/${file}.svg`;

export function findInstitution(name: string, type?: string): Institution {
  const match = registry.find((entry) => entry.pattern.test(name));
  const base = match ?? byType[(type ?? "").toLowerCase()] ?? neutral;
  return {
    kind: base.kind ?? (match ? "Debit" : "Rekening"),
    logo: asset(base.logo), mark: asset(base.mark), face: base.face, ink: base.ink, brand: base.brand,
    background: cardBackground(base.face, base.art),
  };
}

export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
}

export function faceVars(institution: Institution): Record<string, string> {
  return {
    "--card-bg": institution.background,
    "--card-start": institution.face[0],
    "--card-end": institution.face[1],
    "--card-ink": institution.ink,
    "--card-brand": institution.brand,
    "--logo-filter": institution.ink === white ? "brightness(0) invert(1)" : "brightness(0)",
  };
}

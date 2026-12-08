export interface Institution {
  logo?: string;
  mark?: string;
  face: [start: string, end: string];
  ink: string;
}

interface InstitutionEntry extends Institution {
  pattern: RegExp;
}

// Card faces borrow each issuer's colors only, not its official card artwork.
const registry: InstitutionEntry[] = [
  { pattern: /\bbca\b/i, logo: "bca", mark: "bca-mark", face: ["#0a6cc4", "#003b7a"], ink: "#ffffff" },
  { pattern: /seabank/i, logo: "seabank", mark: "seabank-mark", face: ["#e85a1f", "#b03c0b"], ink: "#ffffff" },
  { pattern: /gopay/i, logo: "gopay", mark: "gopay-mark", face: ["#00a5cc", "#006f8c"], ink: "#ffffff" },
  { pattern: /mandiri/i, logo: "mandiri", face: ["#0e3f7e", "#05244d"], ink: "#ffffff" },
  { pattern: /\bbri\b/i, logo: "bri", mark: "bri-mark", face: ["#0a63b8", "#003f7d"], ink: "#ffffff" },
  { pattern: /\bblu\b/i, logo: "blu", face: ["#1fb6ea", "#0a6fa8"], ink: "#ffffff" },
  { pattern: /\bovo\b/i, logo: "ovo", face: ["#5b3ca8", "#36207a"], ink: "#ffffff" },
  { pattern: /\bdana\b/i, logo: "dana", mark: "dana-mark", face: ["#1c8cf0", "#0a5cbd"], ink: "#ffffff" },
  { pattern: /jenius/i, face: ["#00a9e0", "#00739e"], ink: "#ffffff" },
  { pattern: /bibit/i, face: ["#13a56e", "#0a6a46"], ink: "#ffffff" },
];

const byType: Record<string, Institution> = {
  cash: { face: ["#e6eed8", "#c7d9ae"], ink: "#1f3a1a" },
  tunai: { face: ["#e6eed8", "#c7d9ae"], ink: "#1f3a1a" },
  ewallet: { face: ["#0e8a9a", "#0b5f6b"], ink: "#ffffff" },
  investasi: { face: ["#1f7a4a", "#0f4f2f"], ink: "#ffffff" },
};

const neutral: Institution = { face: ["#4a4d44", "#2a2c26"], ink: "#ffffff" };

const asset = (file?: string) => file && `/institutions/${file}.svg`;

export function findInstitution(name: string, type?: string): Institution {
  const match = registry.find((entry) => entry.pattern.test(name));
  const base = match ?? byType[(type ?? "").toLowerCase()] ?? neutral;
  return { ...base, logo: asset(base.logo), mark: asset(base.mark) };
}

export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
}

export function faceVars(institution: Institution): Record<string, string> {
  return {
    "--card-start": institution.face[0],
    "--card-end": institution.face[1],
    "--card-ink": institution.ink,
    "--logo-filter": institution.ink === "#ffffff" ? "brightness(0) invert(1)" : "brightness(0)",
  };
}

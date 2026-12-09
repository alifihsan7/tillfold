// Brand looks for recurring bills, matched from the bill's own name the same way accounts match their bank.
export interface Service {
  logo?: string;
  mark?: string;
  face: [start: string, end: string];
  ink: string;
  // Coloured logos that read well on their face keep their colours; the rest are tinted to the ink.
  tint: boolean;
}

interface ServiceEntry extends Service { pattern: RegExp }

const white = "#FFFFFF";
const asset = (file: string) => `/services/${file}.svg`;

const registry: ServiceEntry[] = [
  { pattern: /s\s?pay\s?later|shopee\s?pay\s?later/i, mark: "/institutions/shopeepay-mark.svg",
    face: ["#F05A35", "#C63B1C"], ink: white, tint: true },
  { pattern: /spotify/i, logo: asset("spotify"), mark: asset("spotify-mark"), face: ["#1F1F1F", "#0B0B0B"], ink: white, tint: false },
  { pattern: /netflix/i, logo: asset("netflix"), mark: asset("netflix-mark"), face: ["#1A1A1A", "#050505"], ink: white, tint: false },
  { pattern: /claude|anthropic/i, logo: asset("claude"), mark: asset("claude-mark"), face: ["#F6F1E8", "#EADFCC"], ink: "#1F1E1D", tint: false },
  { pattern: /chat\s?gpt|openai/i, mark: asset("chatgpt-mark"), face: ["#10A37F", "#0B7259"], ink: white, tint: true },
  { pattern: /gemini/i, logo: asset("gemini"), mark: asset("gemini-mark"), face: ["#F2F5FE", "#E1E8FC"], ink: "#1F1F1F", tint: false },
  { pattern: /telkomsel|simpati|\btsel\b|kartu\s?as/i, logo: asset("telkomsel"), mark: asset("telkomsel-mark"), face: ["#E4002B", "#A3001F"], ink: white, tint: true },
  { pattern: /\btri\b|\bthree\b/i, mark: asset("tri"), face: ["#7A2BD9", "#45128F"], ink: white, tint: true },
  { pattern: /\bxl\b|axiata/i, logo: asset("xl"), face: ["#1453B8", "#0A2F73"], ink: white, tint: true },
  { pattern: /indosat|\bim3\b|ooredoo/i, logo: asset("indosat"), face: ["#FFD43B", "#F2B705"], ink: "#1F1A00", tint: true },
  { pattern: /smartfren/i, logo: asset("smartfren"), face: ["#E6007E", "#A10058"], ink: white, tint: true },
];

export function findService(name: string): Service | null {
  return registry.find((entry) => entry.pattern.test(name)) ?? null;
}

export function serviceVars(service: Service): Record<string, string> {
  return {
    "--service-bg": `linear-gradient(135deg, ${service.face[0]}, ${service.face[1]})`,
    "--service-ink": service.ink,
    "--service-logo-filter": !service.tint ? "none" : service.ink === white ? "brightness(0) invert(1)" : "brightness(0)",
  };
}

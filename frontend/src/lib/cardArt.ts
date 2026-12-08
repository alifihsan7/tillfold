export type ArtLayer =
  | { kind: "waves"; color: string; opacity: number; y: number; gap: number; count: number; amp: number; width?: number }
  | { kind: "rings"; color: string; opacity: number; cx: number; cy: number; r: number; step: number; count: number; width?: number }
  | { kind: "circle"; cx: number; cy: number; r: number; opacity: number }
  | { kind: "block"; x: number; y: number; w: number; h: number; radius: number; opacity: number }
  | { kind: "stripe"; y: number; h: number; color: string }
  | { kind: "dashed-frame"; color: string; opacity: number };

function layer(item: ArtLayer): string {
  switch (item.kind) {
    case "waves":
      return Array.from({ length: item.count }, (_, index) => {
        const y = item.y + index * item.gap;
        return `<path d="M-20 ${y} C 70 ${y - item.amp} 150 ${y + item.amp} 230 ${y} S 330 ${y - item.amp} 370 ${y - item.amp / 3}" fill="none" stroke="${item.color}" stroke-opacity="${item.opacity}" stroke-width="${item.width ?? 1.5}"/>`;
      }).join("");
    case "rings":
      return Array.from({ length: item.count }, (_, index) =>
        `<circle cx="${item.cx}" cy="${item.cy}" r="${item.r + index * item.step}" fill="none" stroke="${item.color}" stroke-opacity="${item.opacity}" stroke-width="${item.width ?? 1.2}"/>`).join("");
    case "circle":
      return `<circle cx="${item.cx}" cy="${item.cy}" r="${item.r}" fill="#FFFFFF" fill-opacity="${item.opacity}"/>`;
    case "block":
      return `<rect x="${item.x}" y="${item.y}" width="${item.w}" height="${item.h}" rx="${item.radius}" fill="#FFFFFF" fill-opacity="${item.opacity}"/>`;
    case "stripe":
      return `<rect x="0" y="${item.y}" width="340" height="${item.h}" fill="${item.color}"/>`;
    case "dashed-frame":
      return `<rect x="8" y="8" width="324" height="198" rx="14" fill="none" stroke="${item.color}" stroke-opacity="${item.opacity}" stroke-dasharray="2 3"/>`;
  }
}

/** Card background: generated motif over the issuer's two-color gradient. */
export function cardBackground(face: [string, string], art: ArtLayer[] = []) {
  const gradient = `linear-gradient(135deg, ${face[0]}, ${face[1]})`;
  if (art.length === 0) return gradient;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 214" preserveAspectRatio="xMidYMid slice">${art.map(layer).join("")}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / cover no-repeat, ${gradient}`;
}

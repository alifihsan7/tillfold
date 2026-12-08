import type { CategoryItem } from "./categories";

const tones = ["amberGold", "cyanHub", "teal", "purpleLock", "coralFall", "mintRise", "pink"];

function hashTone(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return tones[Math.abs(hash) % tones.length];
}

export function categoryTone(name: string, categories: CategoryItem[]) {
  const color = categories.find((category) => category.name.toLowerCase() === name.toLowerCase())?.color;
  return color && tones.includes(color) ? color : hashTone(name);
}

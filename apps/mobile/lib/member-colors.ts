import type { TowerMember } from '@tower-of-habit/shared';

const PALETTE = [
  '#F97066', // coral
  '#36B5A0', // teal
  '#8B7CF6', // violet
  '#F59E0B', // amber
  '#EC4899', // pink
  '#06B6D4', // cyan
] as const;

export function getMemberColor(members: Pick<TowerMember, 'joinedAt'>[], index: number): string {
  return PALETTE[index % PALETTE.length]!;
}

export function getMemberColorMap(
  members: Pick<TowerMember, 'membershipId' | 'joinedAt'>[]
): Map<string, string> {
  const sorted = [...members].sort(
    (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()
  );
  const map = new Map<string, string>();
  sorted.forEach((m, i) => map.set(m.membershipId, PALETTE[i % PALETTE.length]!));
  return map;
}

export function blendColors(hexColors: string[]): string {
  if (hexColors.length === 0) return PALETTE[0]!;
  if (hexColors.length === 1) return hexColors[0]!;

  let totalH = 0;
  let totalS = 0;
  let totalL = 0;

  for (const hex of hexColors) {
    const [h, s, l] = hexToHsl(hex);
    totalH += h;
    totalS += s;
    totalL += l;
  }

  const n = hexColors.length;
  return hslToHex(totalH / n, totalS / n, totalL / n);
}

function hexToHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) return [0, 0, l];

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h: number;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;

  return [h * 360, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hNorm = ((h % 360) + 360) % 360;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hNorm / 60) % 2) - 1));
  const m = l - c / 2;

  let r: number, g: number, b: number;
  if (hNorm < 60) [r, g, b] = [c, x, 0];
  else if (hNorm < 120) [r, g, b] = [x, c, 0];
  else if (hNorm < 180) [r, g, b] = [0, c, x];
  else if (hNorm < 240) [r, g, b] = [0, x, c];
  else if (hNorm < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

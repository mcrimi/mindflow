/**
 * Computes crisp high-contrast ink ('#09090B' or '#FFFFFF') for a given CSS hex color.
 * Keeps checkmarks, primary buttons, and pills legible on pure-white / silver monochrome accents.
 */
export function getContrastInk(color: string | undefined): '#09090B' | '#FFFFFF' {
  if (!color) return '#FFFFFF';
  const trimmed = color.trim();
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(trimmed);
  if (!hexMatch) return '#FFFFFF';
  let hex = hexMatch[1];
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  }
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.52 ? '#09090B' : '#FFFFFF';
}

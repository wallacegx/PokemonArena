export function isRainbowIv(ivPercent: number): boolean {
  return ivPercent >= 99.9;
}

export function getIvColorHex(ivPercent: number): string {
  if (ivPercent >= 99.9) return "#ff4757";
  if (ivPercent >= 80.0) return "#f5c221";
  if (ivPercent >= 70.0) return "#8a2be2";
  if (ivPercent >= 60.0) return "#4169e1";
  if (ivPercent >= 50.0) return "#2ebf6b";
  return "#6c7589";
}

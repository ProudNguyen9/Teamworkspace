import rawPoints from "./dntuLogoPoints.json";

export interface LogoPoint {
  x: number;
  y: number;
  color: string;
  /** Hệ số kích thước hạt: thân logo = 1, dải chữ mịn = 0.625 */
  sizeScale: number;
}

export const DNTU_LOGO_POINTS: LogoPoint[] = (
  rawPoints as [number, number, string, number?][]
).map(([x, y, color, sizeScale]) => ({
  x,
  y,
  color,
  sizeScale: sizeScale ?? 1,
}));

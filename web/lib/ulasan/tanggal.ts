// Semua tanggal di fitur pantau ulasan memakai WIB (UTC+7), apa pun zona waktu server atau browser.

export const WIB_OFFSET_MS = 7 * 3600 * 1000;
const DAY_MS = 86_400_000;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-08" menjadi milidetik UTC untuk pukul 00.00 WIB di tanggal itu. */
export function wibMidnight(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) - WIB_OFFSET_MS;
}

/** Rentang [start 00.00 WIB, end + 1 hari 00.00 WIB), jadi end date ikut dihitung penuh. */
export function dateRange(start: string, end: string): { startMs: number; endMs: number } {
  return { startMs: wibMidnight(start), endMs: wibMidnight(end) + DAY_MS };
}

/** Tanggal WIB (YYYY-MM-DD) dari waktu UTC dalam milidetik. */
export function wibDate(ms: number): string {
  return new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

export function todayWib(now = Date.now()): string {
  return wibDate(now);
}

export function addDays(date: string, days: number): string {
  return wibDate(wibMidnight(date) + days * DAY_MS);
}

export function isValidDate(date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** Senin pertama pekan itu (pekan Senin sampai Minggu, sama dengan W-SUN di pandas). */
export function weekStart(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Minggu
  return addDays(date, -((dow + 6) % 7));
}

/** "2026-12-08" menjadi "08/12/2026" (atau "08/12" dan "08/12/26" untuk label grafik). */
export function fmtDate(date: string, style: "full" | "short" | "dm" = "full"): string {
  const [y, m, d] = date.split("-");
  if (style === "dm") return `${d}/${m}`;
  return `${d}/${m}/${style === "short" ? y.slice(2) : y}`;
}

/** Waktu ulasan dalam WIB, format "2026-12-08 14:05" seperti kolom tanggal di CSV v5. */
export function wibDateTime(ms: number): string {
  return new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 16).replace("T", " ");
}

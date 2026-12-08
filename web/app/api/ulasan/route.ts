import { clientIp, limited, tooMany } from "@/lib/ratelimit";
import { isValidAppId } from "@/lib/ulasan/apps";
import { SentimentClassifier } from "@/lib/ulasan/classifier";
import { toReviewItem } from "@/lib/ulasan/items";
import { AppNotFound, MAX_FETCH, ReviewScraper } from "@/lib/ulasan/scraper";
import { dateRange, isValidDate, todayWib } from "@/lib/ulasan/tanggal";
import type { StepResponse } from "@/lib/ulasan/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_BODY_BYTES = 8_000;
const classifier = new SentimentClassifier();
const scraper = new ReviewScraper();

const bad = (error: string, status = 400) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

// Satu langkah pemantauan: ambil sampai 4 halaman ulasan terbaru dari Google Play, saring per rentang
// tanggal (WIB), baca nadanya, samarkan data pribadi, lalu kirim balik. Tidak ada yang disimpan di server.
export async function POST(request: Request) {
  if (limited("ulasan", clientIp(request), 40)) return tooMany();

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return bad("Permintaan terlalu besar.", 413);
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    body = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return bad("Format harus JSON.");
  }

  const { appId, start, end, token, fetched = 0 } = body;
  if (typeof appId !== "string" || !isValidAppId(appId)) return bad("Isi application ID yang valid, misalnya com.bpjstku.");
  if (typeof start !== "string" || typeof end !== "string" || !isValidDate(start) || !isValidDate(end)) {
    return bad("Tanggal harus berformat YYYY-MM-DD.");
  }
  if (start > end) return bad("Start date harus sama dengan atau sebelum end date.");
  if (end > todayWib()) return bad("End date tidak boleh melewati hari ini.");
  if (token != null && (typeof token !== "string" || token.length > 4000)) return bad("Token halaman tidak valid.");
  if (typeof fetched !== "number" || !Number.isInteger(fetched) || fetched < 0 || fetched >= MAX_FETCH) {
    return bad("Jumlah ulasan yang sudah diambil tidak valid.");
  }

  try {
    const app = token ? undefined : await ReviewScraper.appInfo(appId);
    const step = await scraper.step(appId, dateRange(start, end), (token as string | null | undefined) ?? null, fetched);
    const readings = classifier.readMany(step.reviews.map((r) => r.text ?? ""));
    const items = step.reviews.map((r, i) => toReviewItem(r, readings[i]));
    const res: StepResponse = { app, items, fetched: step.fetched, oldest: step.oldest, next: step.next, done: step.done, hitLimit: step.hitLimit };
    return Response.json(res, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof AppNotFound) return bad(`Application ID ${appId} tidak ditemukan di Google Play Indonesia. Cek lagi ejaannya.`, 404);
    return bad("Google Play tidak bisa dihubungi saat ini. Coba lagi beberapa menit lagi.", 502);
  }
}

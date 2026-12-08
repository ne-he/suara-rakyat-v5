// Ambil ulasan Google Play per rentang tanggal lewat library google-play-scraper (Node).
// Library ini tidak punya filter tanggal. Ulasan diambil dari yang terbaru, 150 per halaman,
// lalu berhenti begitu sudah melewati start date. Hanya dipakai di server.

import gplay from "google-play-scraper";
import type { AppInfo } from "./types";

export const MAX_FETCH = 10_000;

/** Bagian ulasan mentah yang dipakai. userName dan userImage sengaja tidak dibaca. */
export type RawReview = {
  id: string;
  date: string;
  score: number;
  text: string | null;
  version?: string | null;
  thumbsUp?: number;
  replyText?: string | null;
};

export type RawPage = { data: RawReview[]; next: string | null };
export type FetchPage = (appId: string, token: string | null) => Promise<RawPage>;
export type Range = { startMs: number; endMs: number };

export type ScrapeStep = {
  reviews: RawReview[];
  fetched: number;
  oldest: number | null;
  next: string | null;
  done: boolean;
  hitLimit: boolean;
};

export class AppNotFound extends Error {}
export class PlayUnavailable extends Error {}

// tipe bawaan library menulis gplay.sort sebagai satu nilai enum, padahal isinya objek { NEWEST, RATING, HELPFULNESS }
type SortValue = NonNullable<Parameters<typeof gplay.reviews>[0]["sort"]>;
const NEWEST = (gplay.sort as unknown as Record<"NEWEST", SortValue>).NEWEST;

const playPage: FetchPage = async (appId, token) => {
  const r = await gplay.reviews({
    appId,
    lang: "id",
    country: "id",
    sort: NEWEST,
    paginate: true,
    nextPaginationToken: token ?? undefined,
  });
  return { data: r.data, next: r.nextPaginationToken ?? null };
};

function isNotFound(e: unknown): boolean {
  const err = e as { status?: number; message?: string } | null;
  return err?.status === 404 || /not found|404/i.test(err?.message ?? "");
}

export class ReviewScraper {
  constructor(
    private readonly fetchPage: FetchPage = playPage,
    private readonly pagesPerStep = 4,
    readonly maxFetch = MAX_FETCH,
  ) {}

  static async appInfo(appId: string): Promise<AppInfo> {
    try {
      const d = await gplay.app({ appId, lang: "id", country: "id" });
      return { id: appId, title: d.title, developer: d.developer };
    } catch (e) {
      if (isNotFound(e)) throw new AppNotFound(appId);
      throw new PlayUnavailable(String(e));
    }
  }

  /**
   * Satu langkah pengambilan: paling banyak `pagesPerStep` halaman. Dashboard memanggil langkah demi langkah
   * supaya tiap permintaan ke server tetap singkat dan progresnya bisa ditampilkan.
   */
  async step(appId: string, range: Range, token: string | null = null, fetchedBefore = 0): Promise<ScrapeStep> {
    const reviews: RawReview[] = [];
    let fetched = 0;
    let oldest: number | null = null;
    let done = false;
    for (let i = 0; i < this.pagesPerStep && fetchedBefore + fetched < this.maxFetch; i++) {
      let page: RawPage;
      try {
        page = await this.fetchPage(appId, token);
      } catch (e) {
        if (isNotFound(e)) throw new AppNotFound(appId);
        throw new PlayUnavailable(String(e));
      }
      if (page.data.length === 0) {
        done = true; // tidak ada ulasan lagi
        break;
      }
      // halaman terakhir dipotong supaya total yang diperiksa pas di batas maxFetch
      const data = page.data.slice(0, this.maxFetch - fetchedBefore - fetched);
      fetched += data.length;
      for (const r of data) {
        const at = Date.parse(r.date);
        if (Number.isNaN(at)) continue;
        if (oldest === null || at < oldest) oldest = at;
        if (at >= range.startMs && at < range.endMs) reviews.push(r);
      }
      token = page.next;
      if (oldest !== null && oldest < range.startMs) {
        done = true; // sudah melewati start date
        break;
      }
      if (data.length < page.data.length) break; // kena batas di tengah halaman
      if (token === null) {
        done = true; // ulasan habis
        break;
      }
    }
    const hitLimit = !done && fetchedBefore + fetched >= this.maxFetch;
    return { reviews, fetched, oldest, next: done || hitLimit ? null : token, done, hitLimit };
  }

  /** Semua langkah sekaligus. Dipakai skrip evaluasi dan uji, bukan oleh dashboard. */
  async fetchAll(appId: string, range: Range, onProgress?: (fetched: number, oldest: number | null) => void) {
    const reviews = new Map<string, RawReview>();
    let token: string | null = null;
    let fetched = 0;
    let oldest: number | null = null;
    for (;;) {
      const s = await this.step(appId, range, token, fetched);
      fetched += s.fetched;
      if (s.oldest !== null && (oldest === null || s.oldest < oldest)) oldest = s.oldest;
      for (const r of s.reviews) reviews.set(r.id, r);
      onProgress?.(fetched, oldest);
      if (s.done || s.hitLimit) return { reviews: [...reviews.values()], fetched, oldest, hitLimit: s.hitLimit };
      token = s.next;
    }
  }
}

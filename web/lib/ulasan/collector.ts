// Pengumpul di sisi browser: memanggil /api/ulasan langkah demi langkah sampai start date terlewati,
// ulasan habis, atau batas 10.000 ulasan tercapai. Fungsi pemanggil API disuntikkan supaya bisa diuji.

import type { AppInfo, ReviewItem, StepRequest, StepResponse } from "./types";

export const MAX_FETCH = 10_000;

export type CallStep = (req: StepRequest, signal?: AbortSignal) => Promise<StepResponse>;
export type Progress = { fetched: number; kept: number; oldest: number | null };

export type CollectResult = {
  app: AppInfo | null;
  items: ReviewItem[];
  fetched: number;
  oldest: number | null;
  hitLimit: boolean;
  cancelled: boolean;
};

export class ReviewCollector {
  constructor(private readonly call: CallStep) {}

  async collect(appId: string, start: string, end: string, onProgress?: (p: Progress) => void, signal?: AbortSignal): Promise<CollectResult> {
    const items = new Map<string, ReviewItem>();
    let app: AppInfo | null = null;
    let token: string | null = null;
    let fetched = 0;
    let oldest: number | null = null;
    for (;;) {
      if (signal?.aborted) return { app, items: [...items.values()], fetched, oldest, hitLimit: false, cancelled: true };
      let res: StepResponse;
      try {
        res = await this.call({ appId, start, end, token, fetched }, signal);
      } catch (e) {
        if (signal?.aborted) return { app, items: [...items.values()], fetched, oldest, hitLimit: false, cancelled: true };
        throw e;
      }
      app = res.app ?? app;
      fetched += res.fetched;
      if (res.oldest !== null && (oldest === null || res.oldest < oldest)) oldest = res.oldest;
      for (const i of res.items) items.set(i.id, i);
      onProgress?.({ fetched, kept: items.size, oldest });
      if (res.done || res.hitLimit || res.next === null) {
        return { app, items: [...items.values()], fetched, oldest, hitLimit: res.hitLimit, cancelled: false };
      }
      token = res.next;
    }
  }
}

/** Pemanggil API sungguhan untuk dipakai dashboard. Pesan galat dari server diteruskan apa adanya. */
export const callApi: CallStep = async (req, signal) => {
  const r = await fetch("/api/ulasan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
    signal,
  });
  const data = (await r.json().catch(() => ({}))) as StepResponse & { error?: string };
  if (!r.ok) throw new Error(data.error ?? `Server membalas ${r.status}.`);
  return data;
};

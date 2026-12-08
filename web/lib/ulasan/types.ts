// Bentuk data yang lewat antara API /api/ulasan dan dashboard. Tanpa modul Node, aman dipakai di browser.

import type { Label } from "@/lib/fmt";

export type AppInfo = { id: string; title: string; developer: string };

/** Satu ulasan yang sudah dibaca model. Nama dan foto pengulas tidak pernah ikut. */
export type ReviewItem = {
  id: string;
  at: number; // waktu ulasan, milidetik UTC
  score: number; // bintang 1 sampai 5
  text: string; // sudah disamarkan (lib/ulasan/privasi.ts)
  version: string | null;
  thumbsUp: number;
  replied: boolean;
  label: Label | null; // null kalau tidak ada satu pun kata yang dikenali model
  confidence: number | null;
  words: [string, number][]; // kata yang mendorong ulasan ke nadanya, beserta bobot dorongannya
};

export type StepRequest = { appId: string; start: string; end: string; token?: string | null; fetched?: number };

export type StepResponse = {
  app?: AppInfo; // hanya di langkah pertama
  items: ReviewItem[]; // ulasan di dalam rentang tanggal
  fetched: number; // semua ulasan yang diambil di langkah ini, termasuk yang di luar rentang
  oldest: number | null;
  next: string | null;
  done: boolean; // sudah melewati start date atau ulasan habis
  hitLimit: boolean; // berhenti karena batas MAX_FETCH
};

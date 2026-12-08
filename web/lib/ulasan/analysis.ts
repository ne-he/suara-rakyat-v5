// Ringkasan hasil baca ulasan untuk dashboard: komposisi nada, tren, kata penentu, daftar, dan CSV.
// Murni hitungan tanpa modul Node, jadi jalan di browser.

import { LABEL_ID, type Label } from "@/lib/fmt";
import { fmtDate, wibDate, wibDateTime, wibMidnight, weekStart, addDays } from "./tanggal";
import type { ReviewItem } from "./types";

export type TrendRow = { period: string; label: string } & Record<Label, number>;
export type TopWord = { word: string; score: number; docs: number };
export type SortKey = "terbaru" | "disukai" | "keyakinan";

/** Aturan label yang sama dengan dataset IGAR: 1-2 negatif, 3 netral, 4-5 positif. */
export function starLabel(score: number): Label {
  return score <= 2 ? "negative" : score === 3 ? "neutral" : "positive";
}

export const CSV_HEADER = ["tanggal", "bintang", "nada", "keyakinan", "disukai", "dibalas", "ulasan"];

export class ReviewAnalysis {
  readonly readable: ReviewItem[];

  constructor(readonly items: ReviewItem[]) {
    this.readable = items.filter((i) => i.label !== null);
  }

  counts(): Record<Label, number> {
    const c: Record<Label, number> = { negative: 0, neutral: 0, positive: 0 };
    for (const i of this.readable) c[i.label as Label] += 1;
    return c;
  }

  unreadable(): number {
    return this.items.length - this.readable.length;
  }

  /** Porsi ulasan yang nada hasil model sama dengan nada dari bintangnya. */
  starAgreement(): number | null {
    if (this.readable.length === 0) return null;
    return this.readable.filter((i) => starLabel(i.score) === i.label).length / this.readable.length;
  }

  /** Porsi ulasan yang sudah dibalas pengembang aplikasi. */
  repliedShare(): number | null {
    if (this.items.length === 0) return null;
    return this.items.filter((i) => i.replied).length / this.items.length;
  }

  /** Tren dihitung per minggu kalau rentang ulasannya lebih dari 62 hari, supaya batangnya tetap terbaca. */
  isWeekly(): boolean {
    if (this.readable.length === 0) return false;
    let min = Infinity;
    let max = -Infinity;
    for (const i of this.readable) {
      min = Math.min(min, i.at);
      max = Math.max(max, i.at);
    }
    return Math.floor((max - min) / 86_400_000) > 62;
  }

  /**
   * Jumlah ulasan per nada per hari atau per minggu. Periode tanpa ulasan tetap muncul dengan angka nol,
   * dan sumbu bisa direntangkan sampai tanggal `from` dan `to` (YYYY-MM-DD) supaya hari kosong di ujung ikut terlihat.
   */
  trend(from?: string, to?: string): TrendRow[] {
    if (this.readable.length === 0) return [];
    const weekly = this.isWeekly();
    const periodOf = (at: number) => (weekly ? weekStart(wibDate(at)) : wibDate(at));
    const byPeriod = new Map<string, Record<Label, number>>();
    for (const i of this.readable) {
      const p = periodOf(i.at);
      const row = byPeriod.get(p) ?? { negative: 0, neutral: 0, positive: 0 };
      row[i.label as Label] += 1;
      byPeriod.set(p, row);
    }
    const keys = [...byPeriod.keys()].sort();
    const align = (d: string) => (weekly ? weekStart(d) : d);
    const first = from && align(from) < keys[0] ? align(from) : keys[0];
    const last = to && align(to) > keys[keys.length - 1] ? align(to) : keys[keys.length - 1];
    const out: TrendRow[] = [];
    for (let p = first; wibMidnight(p) <= wibMidnight(last); p = addDays(p, weekly ? 7 : 1)) {
      const c = byPeriod.get(p) ?? { negative: 0, neutral: 0, positive: 0 };
      out.push({ period: p, label: fmtDate(p, weekly ? "short" : "dm"), ...c });
    }
    return out;
  }

  /** Kata yang paling mendorong ulasan ke nada ini, beserta berapa ulasan yang memuatnya. */
  topWords(label: Label, n = 10): TopWord[] {
    const score = new Map<string, number>();
    const docs = new Map<string, number>();
    let nLabel = 0;
    for (const i of this.readable) {
      if (i.label !== label) continue;
      nLabel += 1;
      for (const [w, s] of i.words) {
        score.set(w, (score.get(w) ?? 0) + s);
        docs.set(w, (docs.get(w) ?? 0) + 1);
      }
    }
    return [...score.entries()]
      .map(([word, s]) => ({ word, score: s, docs: docs.get(word) ?? 0 }))
      .filter((w) => w.docs >= 2 || nLabel < 20)
      .sort((a, b) => b.score - a.score)
      .slice(0, n);
  }

  /** Daftar ulasan untuk ditampilkan: saring per nada dan kata, lalu urutkan. */
  list(label: Label | null = null, sort: SortKey = "terbaru", query = ""): ReviewItem[] {
    const q = query.trim().toLowerCase();
    const rows = this.items.filter((i) => (label === null || i.label === label) && (!q || i.text.toLowerCase().includes(q)));
    const key: Record<SortKey, (i: ReviewItem) => number> = {
      terbaru: (i) => i.at,
      disukai: (i) => i.thumbsUp,
      keyakinan: (i) => i.confidence ?? -1,
    };
    return rows.sort((a, b) => key[sort](b) - key[sort](a) || b.at - a.at);
  }

  /** Baris CSV dengan kolom yang sama dengan unduhan v5. */
  csvRows(): (string | number)[][] {
    const rows = [...this.items].sort((a, b) => b.at - a.at);
    return [
      CSV_HEADER,
      ...rows.map((i) => [
        wibDateTime(i.at),
        i.score,
        i.label ? LABEL_ID[i.label] : "Tidak terbaca",
        i.confidence ?? "",
        i.thumbsUp,
        i.replied ? "sudah" : "belum",
        i.text,
      ]),
    ];
  }
}


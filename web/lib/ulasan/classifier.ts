// Pembungkus model Linear SVM (lib/model.ts) untuk membaca nada banyak ulasan sekaligus. Hanya di server.

import type { Label } from "@/lib/fmt";
import { predict } from "@/lib/model";

export type Reading = { label: Label | null; confidence: number | null; words: [string, number][] };

// kata umum yang ikut mendorong nada tapi tidak menunjukkan topik keluhan atau pujian (sama dengan v5)
export const GENERIC = new Set([
  "tidak", "aplikasi", "aplikasinya", "sangat", "yang", "dan", "ini", "itu", "saya", "nya",
  "aja", "juga", "untuk", "dengan", "sudah", "lagi", "jadi", "kok", "sih",
]);
const MAX_WORDS = 12;
const MAX_CHARS = 2000;
const EMPTY: Reading = { label: null, confidence: null, words: [] };

export class SentimentClassifier {
  read(text: string): Reading {
    const t = text.slice(0, MAX_CHARS);
    if (!t.trim()) return EMPTY;
    const p = predict(t);
    // tidak ada satu pun kata yang dikenali: jangan dipaksa diberi nada dari bias model
    if (p.empty) return EMPTY;
    const push = new Map<string, number>();
    for (const { token, weight } of p.tokens) {
      if (weight <= 0 || token.length < 3 || /^\d+$/.test(token) || GENERIC.has(token)) continue;
      push.set(token, (push.get(token) ?? 0) + weight);
    }
    const words = [...push.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, MAX_WORDS)
      .map(([w, s]) => [w, Math.round(s * 10_000) / 10_000] as [string, number]);
    return { label: p.label, confidence: Math.round(p.probs[p.label] * 1000) / 1000, words };
  }

  readMany(texts: string[]): Reading[] {
    return texts.map((t) => this.read(t));
  }
}

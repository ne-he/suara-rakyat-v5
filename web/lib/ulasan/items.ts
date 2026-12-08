// Ubah ulasan mentah Google Play menjadi ReviewItem yang dikirim ke browser.
// Hanya field yang tercantum di sini yang ikut. Nama dan foto pengulas tidak pernah disalin,
// dan teks ulasan disamarkan dulu (deret angka panjang dan email).

import type { Reading } from "./classifier";
import { maskPersonal } from "./privasi";
import type { RawReview } from "./scraper";
import type { ReviewItem } from "./types";

export function toReviewItem(r: RawReview, reading: Reading): ReviewItem {
  return {
    id: r.id,
    at: Date.parse(r.date),
    score: r.score,
    text: maskPersonal(r.text ?? ""),
    version: r.version ?? null,
    thumbsUp: r.thumbsUp ?? 0,
    replied: Boolean(r.replyText),
    label: reading.label,
    confidence: reading.confidence,
    words: reading.words,
  };
}

// Uji unit fitur pantau ulasan (v6) tanpa internet: halaman Google Play palsu, model asli dari folder model.
// Jalankan: npm test

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ReviewAnalysis, starLabel } from "../lib/ulasan/analysis";
import { isValidAppId, parseAppId } from "../lib/ulasan/apps";
import { GENERIC, SentimentClassifier } from "../lib/ulasan/classifier";
import { ReviewCollector, type CallStep } from "../lib/ulasan/collector";
import { toReviewItem } from "../lib/ulasan/items";
import { maskPersonal } from "../lib/ulasan/privasi";
import { ReviewScraper, type FetchPage, type RawReview } from "../lib/ulasan/scraper";
import { dateRange, weekStart, wibDate } from "../lib/ulasan/tanggal";
import type { ReviewItem } from "../lib/ulasan/types";

const HOUR = 3_600_000;
const NEWEST = Date.parse("2026-10-16T12:00:00+07:00");

/** n ulasan palsu, satu tiap stepHours mundur dari NEWEST, dipecah per halaman seperti Google Play (150). */
function fakeSource(n: number, stepHours = 6, page = 150) {
  const items = Array.from({ length: n }, (_, i) => ({
    id: `r${i}`,
    userName: "Nama Asli",
    userImage: "https://foto",
    date: new Date(NEWEST - stepHours * HOUR * i).toISOString(),
    score: 1 + (i % 5),
    text: `ulasan ${i}`,
    version: "1.0",
    thumbsUp: i % 7,
    replyText: i % 3 === 0 ? "terima kasih" : null,
  }));
  const calls: number[] = [];
  const fetch: FetchPage = async (_appId, token) => {
    const start = token ? Number(token) : 0;
    calls.push(start);
    const next = start + page < n ? String(start + page) : null;
    return { data: items.slice(start, start + page), next };
  };
  return { fetch, calls };
}

describe("ReviewScraper", () => {
  test("hanya ulasan di dalam rentang tanggal (WIB) yang disimpan", async () => {
    const { fetch } = fakeSource(1000);
    const range = dateRange("2026-10-10", "2026-10-12");
    const res = await new ReviewScraper(fetch).fetchAll("x", range);
    assert.equal(res.reviews.length, 12); // 3 hari x 4 ulasan per hari
    for (const r of res.reviews) {
      const t = Date.parse(r.date);
      assert.ok(t >= range.startMs && t < range.endMs);
    }
  });

  test("berhenti begitu sudah melewati start date", async () => {
    const { fetch, calls } = fakeSource(5000, 1);
    await new ReviewScraper(fetch).fetchAll("x", dateRange("2026-10-15", "2026-10-16"));
    assert.equal(calls.length, 1); // 150 ulasan satu per jam sudah mundur lebih dari 6 hari
  });

  test("batas jumlah ulasan dilaporkan", async () => {
    const { fetch } = fakeSource(5000, 0.1);
    const res = await new ReviewScraper(fetch, 4, 400).fetchAll("x", dateRange("2026-01-01", "2026-10-16"));
    assert.equal(res.hitLimit, true);
    assert.equal(res.fetched, 400); // halaman ketiga dipotong, bukan 450
  });

  test("ulasan habis bukan berarti kena batas", async () => {
    const { fetch } = fakeSource(300);
    const res = await new ReviewScraper(fetch).fetchAll("x", dateRange("2020-01-01", "2026-10-16"));
    assert.equal(res.hitLimit, false);
    assert.equal(res.reviews.length, 300);
  });
});

describe("toReviewItem dan privasi", () => {
  test("nama dan foto pengulas tidak ikut, teks disamarkan", () => {
    const raw = { id: "a", userName: "Nama Asli", userImage: "https://foto", date: "2026-10-16T05:00:00Z", score: 1, text: "NIK 3171234567890001 email budi.s@mail.co.id", replyText: "ok" };
    const item = toReviewItem(raw as RawReview, { label: "negative", confidence: 0.9, words: [] });
    assert.ok(!("userName" in item) && !("userImage" in item));
    assert.equal(item.text, "NIK [angka] email [email]");
    assert.equal(item.replied, true);
  });

  test("maskPersonal tidak menyentuh angka pendek", () => {
    assert.equal(maskPersonal("antre 2 jam, kode 12345"), "antre 2 jam, kode 12345");
    assert.equal(maskPersonal("hp 081234567890"), "hp [angka]");
  });
});

describe("ReviewCollector", () => {
  const viaScraper = (fetch: FetchPage): CallStep => {
    const scraper = new ReviewScraper(fetch, 2);
    return async (req) => {
      const s = await scraper.step(req.appId, dateRange(req.start, req.end), req.token ?? null, req.fetched ?? 0);
      const items = s.reviews.map((r) => toReviewItem(r, { label: null, confidence: null, words: [] }));
      return { app: req.token ? undefined : { id: req.appId, title: "Contoh", developer: "Dev" }, items, fetched: s.fetched, oldest: s.oldest, next: s.next, done: s.done, hitLimit: s.hitLimit };
    };
  };

  test("hasil langkah demi langkah sama dengan fetchAll", async () => {
    const range = { start: "2026-03-01", end: "2026-10-16" }; // sekitar 900 ulasan, butuh beberapa langkah
    const a = await new ReviewScraper(fakeSource(2000).fetch).fetchAll("x", dateRange(range.start, range.end));
    const progress: number[] = [];
    const b = await new ReviewCollector(viaScraper(fakeSource(2000).fetch)).collect("x", range.start, range.end, (p) => progress.push(p.fetched));
    assert.equal(b.items.length, a.reviews.length);
    assert.equal(b.app?.title, "Contoh");
    assert.ok(progress.length > 1 && progress.every((v, i) => i === 0 || v > progress[i - 1]));
  });

  test("bisa dibatalkan di tengah jalan", async () => {
    const ctrl = new AbortController();
    const res = await new ReviewCollector(viaScraper(fakeSource(5000, 0.5).fetch)).collect("x", "2026-01-01", "2026-10-16", () => ctrl.abort(), ctrl.signal);
    assert.equal(res.cancelled, true);
    assert.ok(res.fetched > 0 && res.fetched < 5000);
  });
});

describe("SentimentClassifier", () => {
  const clf = new SentimentClassifier();

  test("teks tanpa kata yang dikenali tidak diberi nada", () => {
    for (const t of ["", "   ", "!!! ???", "⭐⭐⭐"]) {
      const r = clf.read(t);
      assert.equal(r.label, null);
      assert.equal(r.confidence, null);
    }
  });

  test("contoh yang jelas", () => {
    assert.equal(clf.read("aplikasi error terus, gak bisa login, otp tidak masuk").label, "negative");
    assert.equal(clf.read("mantap sangat membantu, terima kasih").label, "positive");
  });

  test("kata penentu tanpa kata umum, angka, atau kata pendek", () => {
    const r = clf.read("aplikasi error terus 123 gak bisa login otp tidak masuk");
    assert.ok(r.words.length > 0);
    for (const [w, s] of r.words) assert.ok(w.length >= 3 && !/^\d+$/.test(w) && !GENERIC.has(w) && s > 0);
  });
});

describe("ReviewAnalysis", () => {
  const clf = new SentimentClassifier();
  const TEXTS = [
    "aplikasi error terus gak bisa login",
    "otp tidak masuk, error terus",
    "mantap sangat membantu",
    "mantap terima kasih",
    "⭐⭐⭐",
    "nik saya 3171234567890001 tidak terdaftar",
  ];
  const t0 = Date.parse("2026-10-16T09:00:00+07:00");
  const items: ReviewItem[] = TEXTS.map((text, i) =>
    toReviewItem(
      { id: `r${i}`, date: new Date(t0 - i * 24 * HOUR).toISOString(), score: [1, 1, 5, 5, 3, 1][i], text, thumbsUp: i, replyText: i === 0 ? "maaf" : null },
      clf.read(text),
    ),
  );
  const a = new ReviewAnalysis(items);

  test("hitungan nada tanpa ulasan yang tidak terbaca", () => {
    const c = a.counts();
    assert.equal(c.negative + c.neutral + c.positive, 5);
    assert.equal(a.unreadable(), 1);
    assert.equal(c.positive, 2);
  });

  test("kecocokan dengan bintang dan porsi dibalas", () => {
    const s = a.starAgreement();
    assert.ok(s !== null && s >= 0 && s <= 1);
    assert.equal(a.repliedShare(), 1 / 6);
    assert.equal(starLabel(2), "negative");
    assert.equal(starLabel(3), "neutral");
  });

  test("tren harian berjumlah sama dan hari kosong tetap muncul", () => {
    const rows = a.trend();
    assert.equal(rows.reduce((s, r) => s + r.negative + r.neutral + r.positive, 0), 5);
    assert.equal(rows.length, 6); // 11 sampai 16 Okt, termasuk 12 Okt yang isinya hanya ulasan tak terbaca
    assert.equal(a.isWeekly(), false);
    const wide = a.trend("2026-10-09", "2026-10-18");
    assert.equal(wide.length, 10);
    assert.equal(wide[0].period, "2026-10-09");
    assert.equal(wide[9].negative + wide[9].neutral + wide[9].positive, 0);
  });

  test("tren mingguan kalau rentang lebih dari 62 hari", () => {
    const far = [...items, { ...items[0], id: "lama", at: t0 - 70 * 24 * HOUR }];
    const w = new ReviewAnalysis(far);
    assert.equal(w.isWeekly(), true);
    assert.equal(weekStart("2026-10-16"), "2026-10-12"); // Jumat ke Senin
    for (const r of w.trend()) assert.equal(weekStart(r.period), r.period);
  });

  test("daftar bisa disaring per nada dan kata, lalu diurutkan", () => {
    assert.ok(a.list("negative").every((i) => i.label === "negative"));
    assert.deepEqual(
      a.list(null, "terbaru", "MANTAP").map((i) => i.id),
      ["r2", "r3"],
    );
    const byLikes = a.list(null, "disukai").map((i) => i.thumbsUp);
    assert.deepEqual(byLikes, [...byLikes].sort((x, y) => y - x));
  });

  test("CSV punya kolom v5 dan teks tersamarkan", () => {
    const rows = a.csvRows();
    assert.deepEqual(rows[0], ["tanggal", "bintang", "nada", "keyakinan", "disukai", "dibalas", "ulasan"]);
    const flat = rows.flat().join("|");
    assert.ok(flat.includes("Tidak terbaca"));
    assert.ok(!flat.includes("3171234567890001"));
    assert.equal(rows[1][0], "2026-10-16 09:00");
  });

  test("kata penentu negatif tidak kosong dan lolos saringan", () => {
    const w = a.topWords("negative");
    assert.ok(w.length > 0);
    assert.ok(w.every((x) => x.word.length >= 3 && !/^\d+$/.test(x.word)));
  });
});

describe("tanggal dan application ID", () => {
  test("rentang tanggal memakai WIB", () => {
    const r = dateRange("2026-10-11", "2026-10-11");
    const t = Date.parse("2026-10-10T17:30:00Z"); // 11 Okt 00.30 WIB
    assert.ok(t >= r.startMs && t < r.endMs);
    assert.equal(wibDate(t), "2026-10-11");
  });

  test("tautan Google Play diterima, ID ngawur ditolak", () => {
    assert.equal(parseAppId("https://play.google.com/store/apps/details?id=com.bpjstku&hl=id"), "com.bpjstku");
    assert.ok(isValidAppId("com.Info_BMKG"));
    assert.ok(!isValidAppId("bpjs"));
    assert.ok(!isValidAppId("com.bpjstku; rm -rf"));
  });
});

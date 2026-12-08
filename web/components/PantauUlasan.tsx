"use client";

import { useMemo, useRef, useState } from "react";
import { StackBar, Stat } from "@/components/Ringkas";
import UlasanTrend from "@/components/UlasanTrend";
import { downloadCsv } from "@/lib/download";
import { CLASS_HEX, LABEL_ID, LABELS, nf, pct, type Label } from "@/lib/fmt";
import { ReviewAnalysis, type SortKey } from "@/lib/ulasan/analysis";
import { APPS, isValidAppId, parseAppId } from "@/lib/ulasan/apps";
import { MAX_FETCH, ReviewCollector, callApi, type CollectResult, type Progress } from "@/lib/ulasan/collector";
import { addDays, dateRange, fmtDate, wibDate, wibDateTime } from "@/lib/ulasan/tanggal";

const LAIN = "lain";
const PAGE = 50;
const RENTANG = [
  { label: "7 hari", days: 7 },
  { label: "30 hari", days: 30 },
  { label: "90 hari", days: 90 },
];

type Hasil = CollectResult & { appId: string; start: string; end: string; takenAt: number };
export type ModelRingkas = { name: string; macroF1: string; accuracy: string; datasetRows: string };

const chip = (on: boolean) =>
  `rounded-full border-2 px-3 py-1.5 text-sm transition duration-200 hover:-translate-y-0.5 ${on ? "border-aspal bg-aspal text-putih" : "border-aspal/25 bg-white hover:border-aspal"}`;

export default function PantauUlasan({ today, model }: { today: string; model: ModelRingkas }) {
  const [pilihan, setPilihan] = useState(APPS[0].id);
  const [rawId, setRawId] = useState("");
  const [start, setStart] = useState(addDays(today, -6));
  const [end, setEnd] = useState(today);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [filter, setFilter] = useState<Label | null>("negative");
  const [urut, setUrut] = useState<SortKey>("terbaru");
  const [cari, setCari] = useState("");
  const [tampil, setTampil] = useState(PAGE);
  const abortRef = useRef<AbortController | null>(null);

  const analysis = useMemo(() => (hasil ? new ReviewAnalysis(hasil.items) : null), [hasil]);
  const daftar = useMemo(() => (analysis ? analysis.list(filter, urut, cari) : []), [analysis, filter, urut, cari]);

  async function ambil() {
    const appId = pilihan === LAIN ? parseAppId(rawId) : pilihan;
    if (start > end) return setError("Start date harus sama dengan atau sebelum end date.");
    if (end > today) return setError("End date tidak boleh melewati hari ini.");
    if (!isValidAppId(appId)) return setError("Isi application ID yang valid, misalnya com.bpjstku.");
    setError(null);
    setLoading(true);
    setProgress(null);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await new ReviewCollector(callApi).collect(appId, start, end, setProgress, ctrl.signal);
      if (!res.app && res.cancelled) return;
      setHasil({ ...res, appId, start, end, takenAt: Date.now() });
      setFilter("negative");
      setUrut("terbaru");
      setCari("");
      setTampil(PAGE);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Google Play tidak bisa dihubungi saat ini. Coba lagi beberapa menit lagi.");
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  const range = dateRange(start, end);
  const frac = progress
    ? Math.min(1, Math.max(progress.oldest ? (range.endMs - progress.oldest) / (range.endMs - range.startMs) : 0, progress.fetched / MAX_FETCH))
    : 0;

  return (
    <div className="space-y-6">
      <div className="poster rounded-xl border-2 border-aspal bg-white p-5 sm:p-6">
        <p className="kicker kicker-garis text-abu">1. Pilih aplikasi</p>
        <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Aplikasi">
          {[...APPS, { id: LAIN, name: "Aplikasi lain", owner: "isi application ID" }].map((a) => (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={pilihan === a.id}
              data-testid={`app-${a.id}`}
              onClick={() => setPilihan(a.id)}
              className={chip(pilihan === a.id)}
            >
              <span className="font-semibold">{a.name}</span> <span className="opacity-70">· {a.owner}</span>
            </button>
          ))}
        </div>
        {pilihan === LAIN && (
          <label className="mt-4 block max-w-xl text-sm">
            <span className="font-semibold">Application ID</span>
            <input
              data-testid="input-app-id"
              value={rawId}
              onChange={(e) => setRawId(e.target.value)}
              placeholder="contoh: com.bpjstku"
              className="mt-1 w-full rounded-sm border-2 border-aspal/40 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-aspal"
            />
            <span className="mt-1 block text-xs text-abu">Bagian setelah id= di alamat Google Play aplikasinya. Boleh juga tempel alamat lengkapnya.</span>
          </label>
        )}

        <p className="kicker kicker-garis mt-7 text-abu">2. Rentang tanggal (WIB)</p>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <label className="text-sm">
            <span className="font-semibold">Start date</span>
            <input
              type="date"
              data-testid="input-start"
              value={start}
              max={today}
              onChange={(e) => setStart(e.target.value)}
              className="mt-1 block rounded-sm border-2 border-aspal/40 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-aspal"
            />
          </label>
          <label className="text-sm">
            <span className="font-semibold">End date</span>
            <input
              type="date"
              data-testid="input-end"
              value={end}
              max={today}
              onChange={(e) => setEnd(e.target.value)}
              className="mt-1 block rounded-sm border-2 border-aspal/40 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-aspal"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {RENTANG.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => {
                  setEnd(today);
                  setStart(addDays(today, -(r.days - 1)));
                }}
                className={chip(end === today && start === addDays(today, -(r.days - 1)))}
              >
                {r.label} terakhir
              </button>
            ))}
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-testid="tombol-ambil"
            onClick={ambil}
            disabled={loading}
            className="display rounded-sm bg-merah px-8 py-3 text-3xl text-putih shadow-[4px_4px_0_var(--aspal)] transition hover:bg-merah-tua active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_var(--aspal)] disabled:opacity-60"
          >
            {loading ? "Mengambil..." : "Ambil dan baca ulasan"}
          </button>
          {loading && (
            <button
              type="button"
              data-testid="tombol-batal"
              onClick={() => abortRef.current?.abort()}
              className="rounded-full border-2 border-aspal/40 bg-white px-4 py-2 text-sm hover:border-aspal"
            >
              Batalkan
            </button>
          )}
        </div>
        {error && (
          <p role="alert" data-testid="pesan-galat" className="mt-4 rounded-sm border-l-4 border-neg bg-neg/5 px-3 py-2 text-sm font-semibold text-neg">
            {error}
          </p>
        )}
        {loading && (
          <div className="mt-5" data-testid="progres" aria-live="polite">
            <div className="h-3 overflow-hidden rounded-full border border-aspal/30 bg-kertas">
              <div className="h-full bg-merah transition-[width] duration-300" style={{ width: `${(frac * 100).toFixed(1)}%` }} />
            </div>
            <p className="mt-2 text-sm text-aspal-2">
              {progress
                ? `${nf.format(progress.fetched)} ulasan diambil, sudah sampai tanggal ${progress.oldest ? fmtDate(wibDate(progress.oldest)) : "-"}`
                : "Menghubungi Google Play dan mengambil halaman pertama..."}
            </p>
          </div>
        )}
      </div>

      {hasil && analysis && <HasilPantau hasil={hasil} analysis={analysis} daftar={daftar} state={{ filter, urut, cari, tampil }} set={{ setFilter, setUrut, setCari, setTampil }} />}

      <details className="rounded-xl border-2 border-aspal/20 bg-white/60 p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Cara kerja dan batasan</summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-aspal-2">
          <li>
            Ulasan diambil dari Google Play Indonesia lewat library <code>google-play-scraper</code>, dari yang terbaru, paling banyak {nf.format(MAX_FETCH)} ulasan per
            pencarian.
          </li>
          <li>
            Nada dibaca oleh model <b>{model.name}</b> yang dilatih dari dataset IGAR ({model.datasetRows} ulasan Google Play, 2012 sampai 2023). Di data uji, macro-F1 {model.macroF1} dan
            akurasi {model.accuracy}.
          </li>
          <li>Model membaca pola kata, bukan maksud. Sarkasme dan kalimat yang mencampur pujian dan keluhan bisa terbaca salah. Kelas netral paling sulit dibaca.</li>
          <li>Ulasan yang baru ditulis bisa tertunda sekitar sehari sebelum muncul di Google Play, jadi tanggal hari ini sering masih kosong.</li>
          <li>Model dilatih dari ulasan sampai 2023, jadi istilah atau fitur aplikasi yang baru muncul sesudahnya bisa belum dikenali.</li>
          <li>
            Nama dan foto pengulas tidak diambil. Deret angka panjang (misalnya NIK atau nomor HP) dan email disamarkan. Hasil tidak disimpan di server dan hilang saat
            halaman ditutup.
          </li>
        </ul>
      </details>
    </div>
  );
}

type ListState = { filter: Label | null; urut: SortKey; cari: string; tampil: number };
type ListSet = {
  setFilter: (v: Label | null) => void;
  setUrut: (v: SortKey) => void;
  setCari: (v: string) => void;
  setTampil: (v: number) => void;
};

function HasilPantau({ hasil, analysis, daftar, state, set }: { hasil: Hasil; analysis: ReviewAnalysis; daftar: ReturnType<ReviewAnalysis["list"]>; state: ListState; set: ListSet }) {
  const counts = analysis.counts();
  const total = LABELS.reduce((s, l) => s + counts[l], 0);
  const agree = analysis.starAgreement();
  const replied = analysis.repliedShare();
  const appName = hasil.app?.title ?? hasil.appId;
  const file = `suara-rakyat_${hasil.appId}_${hasil.start.replaceAll("-", "")}-${hasil.end.replaceAll("-", "")}`;

  return (
    <div className="rise space-y-6" data-testid="hasil" aria-live="polite">
      <div>
        <p className="kicker text-merah">Hasil</p>
        <h2 className="display mt-2 text-5xl sm:text-6xl" data-testid="judul-aplikasi">
          {appName}
        </h2>
        <p className="mt-2 text-sm text-abu">
          {hasil.app?.developer} · <code>{hasil.appId}</code> · ulasan {fmtDate(hasil.start)} sampai {fmtDate(hasil.end)} · diambil {wibDateTime(hasil.takenAt).slice(11)} WIB,{" "}
          {nf.format(hasil.fetched)} ulasan terbaru diperiksa
        </p>
      </div>

      {hasil.hitLimit && hasil.oldest && (
        <p data-testid="peringatan-batas" className="karton rounded-sm p-4 text-sm text-aspal">
          Pencarian dibatasi {nf.format(hasil.fetched)} ulasan terbaru. Ulasan tertua yang terambil bertanggal {fmtDate(wibDate(hasil.oldest))}, jadi ulasan sebelum tanggal itu
          belum terbaca. Persempit rentang tanggal supaya semua ulasan masuk.
        </p>
      )}
      {hasil.cancelled && (
        <p className="karton rounded-sm p-4 text-sm text-aspal">Pengambilan dibatalkan. Yang tampil hanya ulasan yang sempat terambil sebelum dibatalkan.</p>
      )}

      {hasil.items.length === 0 ? (
        <p data-testid="info-kosong" className="rounded-xl border-2 border-aspal/20 bg-white p-5 text-sm text-aspal-2">
          Tidak ada ulasan di rentang tanggal ini. Kalau rentangnya baru saja dan aplikasinya ramai, bisa jadi Google Play sedang menolak permintaan. Coba lagi beberapa menit
          lagi.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div data-testid="stat-total">
              <Stat
                k="Ulasan dibaca"
                v={nf.format(total)}
                s={analysis.unreadable() ? `${nf.format(analysis.unreadable())} tidak terbaca (tanpa kata yang dikenali)` : "semua ulasan terbaca"}
              />
            </div>
            {LABELS.map((l) => (
              <div key={l} data-testid={`stat-${l}`}>
                <Stat k={LABEL_ID[l]} v={total ? pct(counts[l] / total) : "0%"} s={`${nf.format(counts[l])} ulasan`} dot={CLASS_HEX[l]} />
              </div>
            ))}
          </div>

          <div className="poster rounded-xl border-2 border-aspal bg-white p-5 sm:p-6">
            <p className="kicker kicker-garis text-abu">Komposisi nada</p>
            <StackBar counts={counts} />
            <div className="mt-3 space-y-1 text-sm text-aspal-2">
              {agree !== null && (
                <p data-testid="kecocokan-bintang">
                  Nada hasil model sama dengan nada dari bintang pada <b className="text-aspal">{pct(agree)}</b> ulasan. Bintang hanya pembanding, karena isi tulisan
                  tidak selalu sejalan dengan bintangnya.
                </p>
              )}
              {replied !== null && (
                <p>
                  Sudah dibalas pengembang aplikasi: <b className="text-aspal">{pct(replied)}</b> dari {nf.format(hasil.items.length)} ulasan.
                </p>
              )}
            </div>
          </div>

          <div className="poster rounded-xl border-2 border-aspal bg-white p-5 sm:p-6">
            <p className="kicker kicker-garis text-abu">Tren nada ulasan</p>
            <div className="mt-4">
              <UlasanTrend
                rows={analysis.trend(hasil.hitLimit && hasil.oldest ? wibDate(hasil.oldest) : hasil.start, hasil.end)}
                weekly={analysis.isWeekly()}
                filename={`${file}_tren`}
              />
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {(["negative", "positive"] as Label[]).map((l) => {
              const words = analysis.topWords(l);
              return (
                <div key={l} className="poster rounded-xl border-2 border-aspal bg-white p-5" data-testid={`kata-${l}`}>
                  <p className="kicker kicker-garis text-abu">Kata paling mendorong ke {LABEL_ID[l].toLowerCase()}</p>
                  {words.length === 0 ? (
                    <p className="mt-3 text-sm text-abu">Belum ada ulasan dengan nada ini.</p>
                  ) : (
                    <ol className="mt-4 space-y-2">
                      {words.map((w, i) => (
                        <li key={w.word} className="group grid grid-cols-[1.5rem_1fr_auto] items-center gap-2 text-sm">
                          <span className="font-mono text-xs text-abu">{i + 1}</span>
                          <button type="button" className="relative text-left" title="Cari ulasan yang memuat kata ini" onClick={() => {
                            set.setFilter(l);
                            set.setCari(w.word);
                            set.setTampil(PAGE);
                            document.getElementById("daftar-ulasan")?.scrollIntoView({ behavior: "smooth", block: "start" });
                          }}>
                            <span
                              className="absolute inset-y-0 left-0 rounded-sm opacity-15 transition-opacity duration-300 group-hover:opacity-30"
                              style={{ width: `${((w.score / words[0].score) * 100).toFixed(1)}%`, background: CLASS_HEX[l] }}
                              aria-hidden
                            />
                            <span className="relative px-1.5 font-semibold">{w.word}</span>
                          </button>
                          <span className="font-mono text-xs text-abu">{nf.format(w.docs)} ulasan</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              );
            })}
          </div>

          <div id="daftar-ulasan" className="scroll-mt-20 rounded-xl border-2 border-aspal bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-aspal p-4">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Saring nada">
                {([...LABELS, null] as (Label | null)[]).map((f) => (
                  <button
                    key={f ?? "semua"}
                    type="button"
                    role="radio"
                    aria-checked={state.filter === f}
                    data-testid={`filter-${f ?? "semua"}`}
                    onClick={() => {
                      set.setFilter(f);
                      set.setTampil(PAGE);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs transition ${state.filter === f ? "border-aspal bg-aspal text-putih" : "border-aspal/30 hover:border-aspal"}`}
                  >
                    {f === null ? `Semua (${nf.format(hasil.items.length)})` : `${LABEL_ID[f]} (${nf.format(counts[f])})`}
                  </button>
                ))}
              </div>
              <button
                type="button"
                data-testid="tombol-unduh"
                onClick={() => downloadCsv(analysis.csvRows(), `${file}.csv`)}
                className="rounded-sm bg-aspal px-4 py-2 text-sm text-putih shadow-[3px_3px_0_var(--merah)] transition hover:-translate-y-0.5"
              >
                Unduh semua hasil (CSV)
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-b border-garis px-4 py-3 text-sm">
              <label className="flex items-center gap-2">
                <span className="text-abu">Urutkan</span>
                <select
                  data-testid="urutan"
                  value={state.urut}
                  onChange={(e) => set.setUrut(e.target.value as SortKey)}
                  className="rounded-sm border border-aspal/40 bg-white px-2 py-1"
                >
                  <option value="terbaru">Terbaru</option>
                  <option value="disukai">Paling banyak disukai</option>
                  <option value="keyakinan">Keyakinan tertinggi</option>
                </select>
              </label>
              <label className="flex min-w-[12rem] flex-1 items-center gap-2">
                <span className="text-abu">Cari kata</span>
                <input
                  data-testid="cari"
                  value={state.cari}
                  onChange={(e) => {
                    set.setCari(e.target.value);
                    set.setTampil(PAGE);
                  }}
                  placeholder="misalnya: login, otp, saldo"
                  className="w-full rounded-sm border border-aspal/40 bg-white px-2 py-1"
                />
              </label>
              <span className="font-mono text-xs text-abu" data-testid="jumlah-daftar">
                {nf.format(daftar.length)} ulasan
              </span>
            </div>
            <ul data-testid="daftar-ulasan">
              {daftar.slice(0, state.tampil).map((r) => (
                <li key={r.id} data-testid="ulasan" className="baris border-b border-garis px-4 py-3 last:border-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-abu">
                    <span className="font-mono">{wibDateTime(r.at)}</span>
                    <span aria-label={`${r.score} bintang`} className="tracking-tight text-kardus">
                      {"★".repeat(r.score)}
                      <span className="text-garis">{"★".repeat(5 - r.score)}</span>
                    </span>
                    {r.label ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-aspal">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: CLASS_HEX[r.label] }} aria-hidden />
                        {LABEL_ID[r.label]}
                        <span className="font-mono font-normal text-abu">{pct(r.confidence ?? 0, 0)}</span>
                      </span>
                    ) : (
                      <span>tidak terbaca</span>
                    )}
                    {r.thumbsUp > 0 && <span>{nf.format(r.thumbsUp)} orang setuju</span>}
                    <span>{r.replied ? "sudah dibalas" : "belum dibalas"}</span>
                    {r.version && <span className="font-mono">v{r.version}</span>}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed">{r.text || <span className="text-abu">(tanpa teks)</span>}</p>
                </li>
              ))}
            </ul>
            {daftar.length === 0 && <p className="p-4 text-sm text-abu">Tidak ada ulasan yang cocok.</p>}
            {daftar.length > state.tampil && (
              <div className="border-t border-garis p-4">
                <button
                  type="button"
                  data-testid="tombol-lagi"
                  onClick={() => set.setTampil(state.tampil + PAGE)}
                  className="rounded-full border-2 border-aspal/40 bg-white px-4 py-2 text-sm hover:border-aspal"
                >
                  Tampilkan {nf.format(Math.min(PAGE, daftar.length - state.tampil))} lagi
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

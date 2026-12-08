import fs from "node:fs";
import path from "node:path";
import { connection } from "next/server";
import PantauUlasan, { type ModelRingkas } from "@/components/PantauUlasan";
import SiteHeader, { SiteFooter } from "@/components/SiteHeader";
import { dec, nf, pct } from "@/lib/fmt";
import type { ModelMeta } from "@/lib/model";
import { todayWib } from "@/lib/ulasan/tanggal";

const LANGKAH = [
  "Pilih aplikasi layanan publik, atau isi application ID aplikasi lain dari Google Play.",
  "Tentukan start date dan end date, lalu tekan Ambil dan baca ulasan.",
  "Baca dashboard-nya: porsi nada, tren harian, kata keluhan utama, dan daftar ulasan. Unduh CSV kalau perlu diolah lagi.",
];

export default async function Pantau() {
  // tanggal default dihitung per kunjungan (WIB), bukan dibekukan saat build
  await connection();
  const today = todayWib();
  // path ditulis lengkap (bukan dari variabel) supaya Turbopack tidak ikut menyertakan seluruh proyek
  const meta = JSON.parse(fs.readFileSync(path.join(process.cwd(), "model", "meta.json"), "utf8")) as ModelMeta;
  const site = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "site.json"), "utf8")) as { dataset: { raw_rows: number } };
  const info = meta.models.find((m) => m.id === meta.default_model) ?? meta.models[0];
  const model: ModelRingkas = {
    name: info.name,
    macroF1: dec(info.metrics.test.macro_f1),
    accuracy: pct(info.metrics.test.accuracy),
    datasetRows: nf.format(site.dataset.raw_rows),
  };

  return (
    <>
      <SiteHeader active="/" />
      <main className="px-5 py-12 sm:px-10 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <p className="kicker text-merah">Dashboard pemantauan ulasan</p>
          <h1 className="display mt-3 text-6xl sm:text-8xl">
            Apa kata warga
            <br />
            <span className="text-merah">minggu ini?</span>
          </h1>
          <p className="mt-5 max-w-3xl text-lg text-aspal-2">
            Untuk pengelola layanan publik. Pilih aplikasi dan rentang tanggal, web mengambil ulasannya langsung dari Google Play lalu membaca nadanya: negatif, netral,
            atau positif. Tanpa unggah file, tanpa akun.
          </p>
          <ol className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
            {LANGKAH.map((t, i) => (
              <li key={t} className="flex gap-3 rounded-xl border-2 border-aspal/20 bg-white/60 p-3">
                <span className="display text-3xl text-merah">{i + 1}</span>
                <span className="text-aspal-2">{t}</span>
              </li>
            ))}
          </ol>
          <div className="mt-10">
            <PantauUlasan today={today} model={model} />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

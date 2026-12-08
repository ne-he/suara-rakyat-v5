"""Pengujian skenario (black box) Suara Rakyat v6 (web app Next.js) lewat browser sungguhan.

Skenario sama dengan v5 (Streamlit) supaya hasilnya bisa dibandingkan, ditambah dua skenario fitur
baru v6 (cari kata dan batalkan). Kode kebutuhan merujuk ke docs/kebutuhan-pengguna-v5.md, karena
kebutuhannya tidak berubah, hanya platformnya. Google Play yang dipakai asli, jadi jumlah ulasan
berubah tiap hari. Hasil disimpan apa adanya, lulus atau gagal, ke tests/skenario-v6/.

Pakai:
  python tests/skenario-v6/jalankan.py http://localhost:3130 lokal
  python tests/skenario-v6/jalankan.py https://<alamat-vercel> live
"""

from __future__ import annotations

import csv
import io
import json
import platform
import sys
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

HERE = Path(__file__).resolve().parent
URL = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3130").rstrip("/")
NAMA = sys.argv[2] if len(sys.argv) > 2 else "lokal"
DESKTOP = {"width": 1366, "height": 900}
TUNGGU = 180_000  # pengambilan ulasan dari Google Play bisa makan puluhan detik
HARI_INI = datetime.now(timezone(timedelta(hours=7))).date()

SKENARIO: list[dict] = [
    dict(id="SW-01", kebutuhan="FR5-01, FR5-02", skenario="Membuka halaman", data="-", harapan="Judul tampil, pilihan berisi 6 aplikasi dan Aplikasi lain, rentang bawaan 7 hari sampai hari ini"),
    dict(id="SW-02", kebutuhan="FR5-02", skenario="Start date setelah end date", data="start hari ini, end 3 hari lalu", harapan="Pesan galat tentang start date muncul dan tidak ada ulasan yang diambil"),
    dict(id="SW-03", kebutuhan="FR5-01", skenario="Application ID tidak valid", data="bukan id", harapan="Pesan galat meminta application ID yang valid"),
    dict(id="SW-04", kebutuhan="FR5-01, NFR5-06", skenario="Application ID yang tidak ada di Google Play", data="com.suararakyat.tidakada", harapan="Pesan aplikasi tidak ditemukan"),
    dict(id="SW-05", kebutuhan="FR5-01", skenario="Menempel link Google Play utuh", data="https://play.google.com/store/apps/details?id=com.kai.kaiticketing&hl=id", harapan="Dashboard Access by KAI tampil"),
    dict(id="SW-06", kebutuhan="FR5-03, FR5-04, FR5-05", skenario="Pantau Mobile JKN 7 hari terakhir", data="app.bpjs.mobile, 7 hari", harapan="Empat angka tampil, persen tiga nada berjumlah sekitar 100%, kecocokan dengan bintang ditampilkan"),
    dict(id="SW-07", kebutuhan="FR5-06, FR5-07", skenario="Grafik tren dan kata penentu", data="hasil SW-06", harapan="Satu grafik tren dan dua daftar kata penentu tampil"),
    dict(id="SW-08", kebutuhan="FR5-08", skenario="Saring daftar per nada", data="hasil SW-06", harapan="Jumlah baris daftar sama dengan jumlah ulasan nada itu di ringkasan"),
    dict(id="SW-09", kebutuhan="FR5-08", skenario="Urutkan daftar", data="hasil SW-06", harapan="Daftar terurut dari yang paling banyak disukai dan jumlah baris tidak berubah"),
    dict(id="SW-10", kebutuhan="FR5-09, NFR5-04", skenario="Unduh hasil CSV", data="hasil SW-06", harapan="CSV terunduh, kolomnya tanggal, bintang, nada, keyakinan, disukai, dibalas, ulasan, tanpa nama pengulas, jumlah baris sama dengan ulasan yang diambil"),
    dict(id="SW-11", kebutuhan="FR5-06", skenario="Rentang panjang memakai tren mingguan", data="com.Info_BMKG, 1 Jan 2026 sampai hari ini", harapan="Dashboard tampil dengan grafik tren per minggu"),
    dict(id="SW-12", kebutuhan="FR5-03", skenario="Aplikasi ramai melewati batas 10.000 ulasan", data="com.bpjstku, 90 hari", harapan="Peringatan batas 10.000 ulasan muncul dan dashboard tetap tampil"),
    dict(id="SW-13", kebutuhan="NFR5-01", skenario="Dibuka di layar HP sampai dashboard tampil", data="lebar 390 px, Mobile JKN 7 hari", harapan="Tidak ada bagian yang perlu digeser ke samping"),
    dict(id="SW-14", kebutuhan="NFR5-02", skenario="Waktu tunggu pantau 7 hari", data="app.bpjs.mobile, 7 hari", harapan="Di bawah 30 detik"),
    dict(id="SW-15", kebutuhan="tambahan v6", skenario="Cari kata di daftar ulasan", data="hasil SW-06, kata login", harapan="Semua ulasan yang tampil memuat kata yang dicari"),
    dict(id="SW-16", kebutuhan="tambahan v6", skenario="Batalkan pengambilan yang lama", data="com.bpjstku, 90 hari, batal setelah 4 detik", harapan="Pengambilan berhenti, tombol Ambil bisa dipakai lagi"),
]


def buka(page: Page) -> None:
    page.goto(URL + "/", wait_until="domcontentloaded")
    page.get_by_test_id("tombol-ambil").wait_for(timeout=TUNGGU)


def ambil(page: Page) -> float:
    t0 = time.perf_counter()
    page.get_by_test_id("tombol-ambil").click()
    page.wait_for_function(
        "() => !document.querySelector('[data-testid=tombol-batal]') && (document.querySelector('[data-testid=hasil]') || document.querySelector('[data-testid=pesan-galat]'))",
        timeout=TUNGGU,
    )
    page.wait_for_timeout(500)
    return time.perf_counter() - t0


def galat(page: Page) -> str:
    return " | ".join(page.get_by_test_id("pesan-galat").all_inner_texts())


def stat(page: Page) -> dict[str, str]:
    out = {}
    for kode in ("total", "negative", "neutral", "positive"):
        loc = page.get_by_test_id(f"stat-{kode}")
        if loc.count():
            bagian = [b.strip() for b in loc.inner_text().split("\n") if b.strip()]
            out[kode] = bagian[1]
    return out


def angka(s: str) -> float:
    return float(s.replace(".", "").replace(",", ".").replace("%", ""))


def jumlah_daftar(page: Page) -> int:
    return int(page.get_by_test_id("jumlah-daftar").inner_text().split()[0].replace(".", ""))


def jumlah_filter(page: Page, kode: str) -> int:
    teks = page.get_by_test_id(f"filter-{kode}").inner_text()
    return int(teks.split("(")[1].rstrip(")").replace(".", ""))


def jalankan() -> list[dict]:
    hasil = {s["id"]: dict(s, hasil="", status="") for s in SKENARIO}

    def catat(kode: str, lulus: bool, teks: str) -> None:
        hasil[kode].update(status="LULUS" if lulus else "GAGAL", hasil=teks)
        print(f"{kode} {'LULUS' if lulus else 'GAGAL'}: {teks}")

    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context(viewport=DESKTOP, accept_downloads=True)
        page = ctx.new_page()

        buka(page)
        opsi = page.locator('[role=radiogroup][aria-label=Aplikasi] [role=radio]').all_inner_texts()
        tgl = [page.get_by_test_id("input-start").input_value(), page.get_by_test_id("input-end").input_value()]
        judul = page.get_by_role("heading", level=1).inner_text()
        harap = [(HARI_INI - timedelta(days=6)).isoformat(), HARI_INI.isoformat()]
        catat("SW-01", bool(judul) and len(opsi) == 7 and tgl == harap, f"judul: {judul.replace(chr(10), ' ')}, {len(opsi)} pilihan, rentang {tgl[0]} sampai {tgl[1]}")

        buka(page)
        page.get_by_test_id("input-start").fill(HARI_INI.isoformat())
        page.get_by_test_id("input-end").fill((HARI_INI - timedelta(days=3)).isoformat())
        ambil(page)
        g = galat(page)
        catat("SW-02", "Start date" in g and page.get_by_test_id("hasil").count() == 0, f"pesan: {g or '(tidak ada)'}")

        for kode, isian, kunci in (("SW-03", "bukan id", "application ID yang valid"), ("SW-04", "com.suararakyat.tidakada", "tidak ditemukan")):
            buka(page)
            page.get_by_test_id("app-lain").click()
            page.get_by_test_id("input-app-id").fill(isian)
            ambil(page)
            g = galat(page)
            catat(kode, kunci in g, f"pesan: {g or '(tidak ada)'}")

        buka(page)
        page.get_by_test_id("app-lain").click()
        page.get_by_test_id("input-app-id").fill("https://play.google.com/store/apps/details?id=com.kai.kaiticketing&hl=id")
        ambil(page)
        j = page.get_by_test_id("judul-aplikasi").inner_text() if page.get_by_test_id("judul-aplikasi").count() else ""
        catat("SW-05", "KAI" in j and not galat(page), f"judul dashboard: {j or '(tidak tampil)'}, galat: {galat(page) or '-'}")

        buka(page)
        page.get_by_test_id("app-app.bpjs.mobile").click()
        detik = ambil(page)
        m = stat(page)
        persen = sum(angka(m.get(k, "0")) for k in ("negative", "neutral", "positive"))
        cocok = page.get_by_test_id("kecocokan-bintang").inner_text() if page.get_by_test_id("kecocokan-bintang").count() else ""
        kalimat = cocok.split(". ")[0].rstrip(".") + "." if cocok else "kecocokan dengan bintang tidak tampil"
        catat(
            "SW-06",
            len(m) == 4 and abs(persen - 100) < 0.5 and bool(cocok),
            f"{m.get('total', '?')} ulasan, negatif {m.get('negative', '?')}, netral {m.get('neutral', '?')}, positif {m.get('positive', '?')} "
            f"(jumlah {f'{persen:.1f}'.replace('.', ',')}%). {kalimat}",
        )
        catat("SW-14", detik < 30, f"{f'{detik:.1f}'.replace('.', ',')} detik untuk {m.get('total', '?')} ulasan")

        tren = page.get_by_test_id("grafik-tren").count()
        kata = [page.get_by_test_id(f"kata-{l}").locator("li").count() for l in ("negative", "positive")]
        catat("SW-07", tren == 1 and all(k > 0 for k in kata), f"{tren} grafik tren, kata penentu negatif {kata[0]} baris, positif {kata[1]} baris")

        cek = []
        for kode, stat_kode in (("positive", "positive"), ("negative", "negative")):
            page.get_by_test_id(f"filter-{kode}").click()
            page.wait_for_timeout(300)
            ringkas = int(page.get_by_test_id(f"stat-{stat_kode}").inner_text().split("\n")[-1].split()[0].replace(".", ""))
            cek.append((kode, jumlah_daftar(page), ringkas))
        catat("SW-08", all(a == b for _, a, b in cek), ", ".join(f"{k}: daftar {a}, ringkasan {b}" for k, a, b in cek))

        sebelum = jumlah_daftar(page)
        page.get_by_test_id("urutan").select_option("disukai")
        page.wait_for_timeout(300)
        suka = []
        for teks in page.get_by_test_id("ulasan").all_inner_texts()[:50]:
            n = [s for s in teks.split("\n") if "orang setuju" in s]
            suka.append(int(n[0].split()[0].replace(".", "")) if n else 0)
        urut = suka == sorted(suka, reverse=True)
        catat("SW-09", jumlah_daftar(page) == sebelum and urut, f"baris sebelum {sebelum}, sesudah {jumlah_daftar(page)}, 50 teratas terurut menurun: {urut}")

        semua = jumlah_filter(page, "semua")
        with page.expect_download() as unduh:
            page.get_by_test_id("tombol-unduh").click()
        isi = Path(unduh.value.path()).read_text(encoding="utf-8-sig")
        baris = list(csv.reader(io.StringIO(isi)))
        kepala = baris[0]
        ok = kepala == ["tanggal", "bintang", "nada", "keyakinan", "disukai", "dibalas", "ulasan"] and len(baris) - 1 == semua and "userName" not in isi
        catat("SW-10", ok, f"{unduh.value.suggested_filename}, kolom {kepala}, {len(baris) - 1} baris data, ulasan diambil {semua}")

        page.get_by_test_id("filter-semua").click()
        page.get_by_test_id("cari").fill("login")
        page.wait_for_timeout(300)
        teks = page.get_by_test_id("ulasan").all_inner_texts()
        semua_cocok = all("login" in t.lower() for t in teks)
        catat("SW-15", semua_cocok and jumlah_daftar(page) <= semua, f"{jumlah_daftar(page)} dari {semua} ulasan memuat kata login, semua yang tampil cocok: {semua_cocok}")

        buka(page)
        page.get_by_test_id("app-com.Info_BMKG").click()
        page.get_by_test_id("input-start").fill(date(2026, 1, 1).isoformat())
        detik_bmkg = ambil(page)
        m = stat(page)
        judul_tren = (page.get_by_test_id("grafik-tren").text_content() or "") if page.get_by_test_id("grafik-tren").count() else ""
        catat("SW-11", "total" in m and "minggu" in judul_tren, f"{m.get('total', '?')} ulasan dibaca dalam {f'{detik_bmkg:.1f}'.replace('.', ',')} detik, grafik: {'per minggu' if 'minggu' in judul_tren else ('per hari' if judul_tren else 'tidak tampil')}")

        buka(page)
        page.get_by_test_id("app-com.bpjstku").click()
        page.get_by_role("button", name="90 hari terakhir").click()
        detik_batas = ambil(page)
        w = page.get_by_test_id("peringatan-batas").inner_text() if page.get_by_test_id("peringatan-batas").count() else ""
        m = stat(page)
        w_ringkas = ". ".join(w.split(". ")[:2]).split(", jadi")[0] if w else "(tidak ada)"
        catat("SW-12", "dibatasi" in w and "total" in m, f"peringatan: {w_ringkas}. Dashboard tampil dengan {m.get('total', '?')} ulasan dibaca dalam {f'{detik_batas:.1f}'.replace('.', ',')} detik")

        buka(page)
        page.get_by_test_id("app-com.bpjstku").click()
        page.get_by_role("button", name="90 hari terakhir").click()
        page.get_by_test_id("tombol-ambil").click()
        page.wait_for_timeout(4000)
        sempat = page.get_by_test_id("tombol-batal").count() > 0
        if sempat:
            page.get_by_test_id("tombol-batal").click()
        page.wait_for_function("() => !document.querySelector('[data-testid=tombol-batal]')", timeout=60_000)
        aktif = page.get_by_test_id("tombol-ambil").is_enabled()
        pesan = "dibatalkan" in (page.get_by_test_id("hasil").inner_text() if page.get_by_test_id("hasil").count() else "")
        catat("SW-16", sempat and aktif, f"tombol batal sempat muncul: {sempat}, tombol Ambil aktif lagi: {aktif}, pesan dibatalkan tampil: {pesan}")

        hp = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True)
        ph = hp.new_page()
        buka(ph)
        ph.get_by_test_id("app-app.bpjs.mobile").click()
        ambil(ph)
        lebar = ph.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
        tampil = ph.get_by_test_id("hasil").count() > 0
        catat("SW-13", tampil and lebar[0] <= lebar[1], f"dashboard tampil: {tampil}, lebar isi {lebar[0]} px, lebar layar {lebar[1]} px")
        ph.screenshot(path=str(HERE / f"hp-{NAMA}.png"), full_page=False)
        b.close()
    return list(hasil.values())


def simpan(hasil: list[dict]) -> None:
    lulus = sum(h["status"] == "LULUS" for h in hasil)
    meta = {"url": URL, "waktu": datetime.now(timezone.utc).isoformat(timespec="seconds"), "python": platform.python_version(), "lulus": lulus, "total": len(hasil)}
    (HERE / f"hasil-{NAMA}.json").write_text(json.dumps({"meta": meta, "skenario": hasil}, ensure_ascii=False, indent=2), encoding="utf-8")
    md = [f"# Hasil pengujian skenario v6 ({NAMA})", "", f"URL: {URL}. Waktu: {meta['waktu']} UTC. Lulus {lulus} dari {len(hasil)}.", "",
          "| Kode | Kebutuhan | Skenario | Data uji | Hasil yang diharapkan | Hasil sebenarnya | Status |", "|---|---|---|---|---|---|---|"]
    for h in hasil:
        sel = [h["id"], h["kebutuhan"], h["skenario"], h["data"], h["harapan"], h["hasil"], h["status"]]
        md.append("| " + " | ".join(str(x).replace("|", "/").replace("\n", " ") for x in sel) + " |")
    (HERE / f"HASIL-{NAMA}.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(f"\n{lulus} dari {len(hasil)} lulus, disimpan ke {HERE}")


if __name__ == "__main__":
    simpan(jalankan())

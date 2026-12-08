# Hasil pengujian skenario v6 (lokal)

URL: http://localhost:3131. Waktu: 2026-12-08T15:04:49+00:00 UTC. Lulus 16 dari 16.

| Kode | Kebutuhan | Skenario | Data uji | Hasil yang diharapkan | Hasil sebenarnya | Status |
|---|---|---|---|---|---|---|
| SW-01 | FR5-01, FR5-02 | Membuka halaman | - | Judul tampil, pilihan berisi 6 aplikasi dan Aplikasi lain, rentang bawaan 7 hari sampai hari ini | judul: APA KATA WARGA MINGGU INI?, 7 pilihan, rentang 2026-12-02 sampai 2026-12-08 | LULUS |
| SW-02 | FR5-02 | Start date setelah end date | start hari ini, end 3 hari lalu | Pesan galat tentang start date muncul dan tidak ada ulasan yang diambil | pesan: Start date harus sama dengan atau sebelum end date. | LULUS |
| SW-03 | FR5-01 | Application ID tidak valid | bukan id | Pesan galat meminta application ID yang valid | pesan: Isi application ID yang valid, misalnya com.bpjstku. | LULUS |
| SW-04 | FR5-01, NFR5-06 | Application ID yang tidak ada di Google Play | com.suararakyat.tidakada | Pesan aplikasi tidak ditemukan | pesan: Application ID com.suararakyat.tidakada tidak ditemukan di Google Play Indonesia. Cek lagi ejaannya. | LULUS |
| SW-05 | FR5-01 | Menempel link Google Play utuh | https://play.google.com/store/apps/details?id=com.kai.kaiticketing&hl=id | Dashboard Access by KAI tampil | judul dashboard: ACCESS BY KAI, galat: - | LULUS |
| SW-06 | FR5-03, FR5-04, FR5-05 | Pantau Mobile JKN 7 hari terakhir | app.bpjs.mobile, 7 hari | Empat angka tampil, persen tiga nada berjumlah sekitar 100%, kecocokan dengan bintang ditampilkan | 388 ulasan, negatif 56,7%, netral 3,9%, positif 39,4% (jumlah 100,0%). Nada hasil model sama dengan nada dari bintang pada 86,9% ulasan. | LULUS |
| SW-07 | FR5-06, FR5-07 | Grafik tren dan kata penentu | hasil SW-06 | Satu grafik tren dan dua daftar kata penentu tampil | 1 grafik tren, kata penentu negatif 10 baris, positif 10 baris | LULUS |
| SW-08 | FR5-08 | Saring daftar per nada | hasil SW-06 | Jumlah baris daftar sama dengan jumlah ulasan nada itu di ringkasan | positive: daftar 153, ringkasan 153, negative: daftar 220, ringkasan 220 | LULUS |
| SW-09 | FR5-08 | Urutkan daftar | hasil SW-06 | Daftar terurut dari yang paling banyak disukai dan jumlah baris tidak berubah | baris sebelum 220, sesudah 220, 50 teratas terurut menurun: True | LULUS |
| SW-10 | FR5-09, NFR5-04 | Unduh hasil CSV | hasil SW-06 | CSV terunduh, kolomnya tanggal, bintang, nada, keyakinan, disukai, dibalas, ulasan, tanpa nama pengulas, jumlah baris sama dengan ulasan yang diambil | suara-rakyat_app.bpjs.mobile_20261202-20261208.csv, kolom ['tanggal', 'bintang', 'nada', 'keyakinan', 'disukai', 'dibalas', 'ulasan'], 388 baris data, ulasan diambil 388 | LULUS |
| SW-11 | FR5-06 | Rentang panjang memakai tren mingguan | com.Info_BMKG, 1 Jan 2026 sampai hari ini | Dashboard tampil dengan grafik tren per minggu | 578 ulasan dibaca dalam 3,3 detik, grafik: per minggu | LULUS |
| SW-12 | FR5-03 | Aplikasi ramai melewati batas 10.000 ulasan | com.bpjstku, 90 hari | Peringatan batas 10.000 ulasan muncul dan dashboard tetap tampil | peringatan: Pencarian dibatasi 10.000 ulasan terbaru. Ulasan tertua yang terambil bertanggal 30/10/2026. Dashboard tampil dengan 9.999 ulasan dibaca dalam 28,0 detik | LULUS |
| SW-13 | NFR5-01 | Dibuka di layar HP sampai dashboard tampil | lebar 390 px, Mobile JKN 7 hari | Tidak ada bagian yang perlu digeser ke samping | dashboard tampil: True, lebar isi 390 px, lebar layar 390 px | LULUS |
| SW-14 | NFR5-02 | Waktu tunggu pantau 7 hari | app.bpjs.mobile, 7 hari | Di bawah 30 detik | 2,0 detik untuk 388 ulasan | LULUS |
| SW-15 | tambahan v6 | Cari kata di daftar ulasan | hasil SW-06, kata login | Semua ulasan yang tampil memuat kata yang dicari | 25 dari 388 ulasan memuat kata login, semua yang tampil cocok: True | LULUS |
| SW-16 | tambahan v6 | Batalkan pengambilan yang lama | com.bpjstku, 90 hari, batal setelah 4 detik | Pengambilan berhenti, tombol Ambil bisa dipakai lagi | tombol batal sempat muncul: True, tombol Ambil aktif lagi: True, pesan dibatalkan tampil: True | LULUS |

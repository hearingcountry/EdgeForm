# Riset produk dan strategi EdgeForm

25 Desember 2026 · [Ringkasan audit](README.md) · [Rencana instalasi dan hosted](delivery.md)

## Siapa yang paling terbantu?

Mulai dengan pengelola acara, komunitas, dan agensi yang sering menyerahkan form kepada klien. Mereka perlu menerbitkan cepat, membagikan tautan lewat ponsel, mengolah daftar peserta di spreadsheet dan kadang memindahkan pengelolaan data ke akun klien. Ini hipotesis awal untuk wawancara. Belum ada data pengguna yang membuktikan permintaannya.

**Janji produk yang layak diuji** — Buat form sekarang, pilih siapa yang menyimpan hasilnya. Uji juga apakah pembuat memahami perbedaan antara memindahkan desain saja dan memindahkan data responden.

## Pembanding dan implikasinya

| Produk dan bukti langsung | Kekuatan yang relevan | Keputusan untuk EdgeForm |
|---|---|---|
| Google Forms — [Sheets](https://support.google.com/docs/answer/2917686), [berbagi dan satu respons](https://support.google.com/docs/answer/2839588) | Hasil langsung masuk ke kebiasaan kerja spreadsheet. Pembatasan satu respons memakai login Google. | Jadikan sinkronisasi Sheets integrasi pertama. Jelaskan konsekuensi login dan pengumpulan email secara terpisah. |
| Typeform — [insight per pertanyaan](https://help.typeform.com/hc/en-us/articles/360050449632-Understand-your-question-by-question-insights) | Drop-off menunjukkan bagian alur yang perlu ditinjau. | Tampilkan jumlah yang benar-benar melihat pertanyaan, melewati karena logika, dan mengirim. Tautkan masalah ke field di builder. |
| Tally — [paket dan fair use](https://tally.so/help/plans-and-pricing), [deduplikasi](https://tally.so/help/prevent-duplicate-submissions) | Banyak fitur inti tersedia gratis, dengan beberapa cara membatasi duplikasi. | Hindari bersaing hanya melalui harga. Jelaskan perbedaan satu akun, satu browser dan satu jaringan. IP bersama dapat mewakili banyak orang. |
| Fillout — [update record](https://www.fillout.com/help/airtable-update-form) | Tautan terisi sebelumnya dapat memperbarui record yang ada. | Setelah submit andal, uji tautan koreksi pendaftaran yang kedaluwarsa, dapat dicabut dan menyimpan riwayat perubahan. |
| OpnForm — [dokumentasi](https://docs.opnform.com/introduction) | Inti form dapat dijalankan sendiri dan ada kemampuan berlisensi tambahan. | Jelaskan fitur inti, kebutuhan provider dan fitur operasional hosted dalam satu matriks. Pertahankan lisensi proyek saat ini. |
| Formbricks — [edisi dan paket](https://formbricks.com/pricing) | Ada edisi komunitas dan penawaran berbayar untuk kebutuhan organisasi. | Tunda SSO organisasi, izin granular dan pengadaan enterprise sampai ada permintaan nyata. |
| Formweh — [panduan instalasi](https://formweh.com/docs), [repositori](https://github.com/duskresearch/formweh) | Pesaing langsung yang sudah menawarkan Worker + D1, tombol deploy dan endpoint untuk form HTML. | Satu Worker saja mudah disamai. Uji pembeda berupa perpindahan hosted ke instalasi sendiri, desain dua mode dan analitik cabang yang bisa dijelaskan. |

Sumber merupakan dokumentasi produk masing-masing. Fitur belum dibandingkan secara langsung melalui akun berbayar. Harga dan batas paket dapat berubah.

## Tiga alur yang sebaiknya didemokan

### 1. Pendaftaran acara dari ponsel

Pilih template → ganti nama dan tanggal → cek tampilan ponsel → terbitkan → bagikan QR atau tautan → terima peserta → buka daftar di Sheets. Bila kapasitas habis, tawarkan daftar tunggu dengan persetujuan. Gunakan pembaruan kapasitas atomik untuk dua pendaftar terakhir yang bersamaan.

Ukur waktu sampai tautan siap, jumlah kegagalan publish, persentase form dengan respons pertama dari orang lain dan berapa kali pembuat mengunduh ulang CSV. Jangan menghitung preview sebagai aktivasi.

### 2. Survei singkat dengan logika

Pembuat memilih template feedback, mengubah pertanyaan lanjutan untuk skor rendah dan mencoba kedua cabang sebelum publish. Setelah data masuk, tampilkan ringkasan berdasarkan versi form. Contoh sintetis — 100 orang membuka, 80 memulai, 20 memenuhi syarat melihat pertanyaan lanjutan, 15 menjawabnya. Angka jawab untuk pertanyaan itu 15/20. Selisih lima orang belum tentu keluar, terutama jika pertanyaan opsional.

### 3. Serah terima ke klien

Agensi membuat form di hosted, mengekspor definisi, lalu klien mengimpornya sebagai draft di Worker sendiri. Perlihatkan pratinjau perbedaan, field yang tidak didukung dan integrasi yang perlu disambungkan ulang. Hasil impor wajib bisa diuji tanpa menyalin jawaban, kredensial, URL webhook privat, identitas akun atau lampiran. Pemindahan riwayat respons membutuhkan alur terpisah, otorisasi, verifikasi jumlah, kebijakan retensi dan rencana pemulihan.

## Prioritas fitur

| Urutan | Eksperimen dan cakupan minimum | Bukti untuk melanjutkan |
|---|---|---|
| 1 | Simulasi tanpa akun menggunakan data lokal, tanpa upload atau API berbayar. Login ketika ingin menyimpan ke layanan. | Pengguna baru bisa memilih mode dan memperoleh tautan tanpa bantuan operator. |
| 2 | Pemeriksaan sebelum publish untuk cabang buntu, field wajib tersembunyi, provider belum siap, batas file dan izin responden. | Kesalahan terdeteksi sebelum form dibagikan. Peringatan menunjuk langsung ke field. |
| 3 | Paket definisi versi 1 dan proses impor ulang. Petakan ulang ID, kondisi, piping dan pilihan. | Tiga template dapat berpindah dua arah dengan hasil logika identik dan tanpa rahasia. |
| 4 | Google Sheets satu arah. Sertakan ID respons, waktu, kolom stabil dan status sinkronisasi. | Setelah timeout atau retry, satu respons memiliki satu baris yang dapat direkonsiliasi. |
| 5 | Impor Google Forms dari akun pemilik. Mulai dari teks, pilihan tunggal, banyak pilihan dan bagian. | Pengguna melihat laporan konversi sebelum menyimpan. Tipe yang tidak didukung tidak dibuang diam-diam. |
| 6 | QR, kuota kursi, jadwal penutupan yang jelas dalam zona lokal, koreksi jawaban dan tanda terima. | Uji satu acara nyata dengan persetujuan penyelenggara dan kumpulkan masalah operasional. |
| 7 | Analitik versi dan cabang, filter sumber kampanye, rekomendasi untuk meninjau pertanyaan. | Pembuat dapat menjelaskan denominator dan menemukan field yang tepat. |
| 8 | Domain kustom, branding, kolaborator dan riwayat tindakan. | Tawarkan saat pengelola atau agensi benar-benar perlu menyerahkan akses. |

[Forms API forms.get](https://developers.google.com/workspace/forms/api/reference/rest/v1/forms/get) menyediakan struktur form yang diizinkan. Mulai dengan izin baca yang paling sempit untuk kebutuhan import. [Sheets values.append](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/append) menambah data. Simpan status pekerjaan dan lakukan rekonsiliasi berdasarkan ID sebelum mengulang append dengan hasil tidak pasti. Pisahkan persetujuan integrasi dari login dasar.

**Tunda dulu** pembayaran, marketplace template, tanda tangan elektronik, bank soal, AI yang mengubah form publik otomatis dan pengumpulan jawaban parsial tanpa pemberitahuan jelas. Masing-masing menambah tanggung jawab operasional sebelum manfaat inti terbukti.

## Model layanan yang diuji

| Jalur | Nilai untuk pengguna | Batas dan biaya |
|---|---|---|
| Self-host MIT | Builder, kedua player, logika, ekspor dan analitik dasar. Dapat dijalankan tanpa layanan EdgeForm. | Pemilik mengendalikan akun Cloudflare dan provider opsional. Tampilkan prasyarat dan pemakaian. |
| Hosted beta | Mulai tanpa mengurus Cloudflare. Onboarding dan pemulihan dikelola operator. | Batasi pembuat baru, respons, byte file, pengiriman email dan AI. Beri peringatan sebelum batas. |
| Hosted berbayar, usulan | Domain, branding, retensi khusus, team access, retry terkelola dan dukungan. | Tetapkan harga setelah mengetahui biaya per pembuat aktif dan kesediaan membayar. Ekspor data tetap tersedia. |

Saat kuota habis, pertahankan akses ke respons lama dan ekspor. Beri status yang jelas kepada pengisi sebelum mereka menghabiskan waktu mengisi. Hindari penghapusan otomatis sebagai cara menegakkan batas paket.

## Riset pengguna berikutnya

Rekrut lima penyelenggara dan lima pengembang atau agensi sebagai pilot eksploratif. Minta mereka menunjukkan form terakhir yang benar-benar dipakai. Catat langkah manual setelah respons masuk, kebutuhan kepemilikan data dan titik ketika mereka berhenti memakai alat lama.

- Beri tugas membuat pendaftaran dari template tanpa pengarahan. Catat waktu, salah pilih jalur dan kebutuhan bantuan.
- Minta peserta menjelaskan lokasi penyimpanan jawaban, cara mengambilnya kembali dan apa yang terjadi jika layanan berhenti.
- Untuk peserta teknis, bandingkan setup CLI dan template dari akun Cloudflare kosong. Catat langkah login, persetujuan, biaya tambahan dan waktu hingga respons pertama.
- Target pilot sementara adalah 4 dari 5 orang per kelompok berhasil tanpa bantuan. Ukur median waktu hosted sampai publish dan self-host sampai login pemilik secara terpisah. Angka ini merupakan kriteria evaluasi internal, belum layak menjadi klaim pemasaran.

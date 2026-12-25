# Audit EdgeForm — dari prototipe ke dua jalur penggunaan

25 Desember 2026 · Basis aplikasi `aee3305` · [Riset produk](market.md) · [Rancangan deploy dan hosted](delivery.md) · [Roadmap](../../ROADMAP.md)

> Laporan ini merekam kondisi sebelum perubahan. Pada `c72075b`, simulasi ulang F01 menghasilkan C dan metaDirty true, F09 menghasilkan 1 selesai dan 0 keluar, serta F08 menghasilkan 1, 2, 1 parameter pada semua ukuran yang diuji. Lihat [dashboard terbaru](../../PROGRESS.md) untuk cakupan dan hal yang belum diuji.

**Rekomendasi utama** — Amankan alur simpan → terbitkan → terima respons → ekspor. Setelah itu uji template Cloudflare dengan akun bersih dan pilot hosted tertutup. Fitur pembeda yang paling layak diuji adalah membuat form di layanan EdgeForm lalu memindahkan desain ke Worker milik sendiri tanpa merakit ulang logika.

| Jalur | Keadaan sekarang | Batas rilis |
|---|---|---|
| Demo lokal | Builder, player, logika, respons dan integrasi dasar sudah tersedia. | Gunakan data sintetis. Dua masalah perilaku berhasil direproduksi. |
| Self-host | Ada CLI interaktif, OAuth Google dan allowlist. GitHub sudah public. | Belum ada bukti deploy bersih, upgrade dan login pemilik melalui tombol. |
| Hosted undangan | Model pemilik per form dan akses admin tersedia. | Tinjau pencabutan akses, lampiran dan integritas penyimpanan sebelum menerima data nyata. |
| Hosted publik | Belum ada pendaftaran pembuat mandiri yang terpisah dari admin. | Tahan pendaftaran terbuka hingga isolasi, kuota, penghapusan dan penanganan penyalahgunaan teruji. |

## Apa yang sudah baik

- [Skema](../../src/server/database/schema.ts) memiliki ownerId, indeks per pemilik dan constraint unik untuk deduplikasi. [Layanan respons](../../src/server/modules/submissions/submissions.service.ts) memeriksa pemilik dan membatasi halaman daftar sampai 100 baris. Pertahankan fondasi ini.
- [Logika bersama](../../src/shared/schemas/logic-engine.ts), dua mode player, [template acara dan feedback](../../src/server/modules/forms/forms.templates.ts) serta [tes duplikasi](../../tests/integration/duplicate-form-api.test.ts) sudah memberi bahan untuk demo pengguna tanpa menambah jenis field.
- [Repository form](../../src/server/modules/forms/forms.repository.ts) memakai batch untuk perubahan field dan mengarsipkan field yang dihapus saat sudah ada respons. [Ekspor](../../src/server/modules/submissions/submissions.service.ts) memperhitungkan field arsip. Keduanya berguna untuk menambahkan versi publik yang stabil.
- API menyediakan limit untuk beberapa operasi publik. Jalur AI opsional, webhook dan email sudah dipisahkan dari respons utama. Prioritas berikutnya adalah mengukur keandalan jalur yang ada.

## Temuan berurutan menurut dampak

Skor mengikuti [pedoman evaluasi](../../.agents/rules/heuristic-evaluation.md). Skor 4 menghambat rilis terkait. Temuan inspeksi menunjukkan perilaku kode atau risiko yang belum diuji secara menyeluruh. Tidak ada klaim insiden atau kehilangan data produksi.

| ID | Bukti | Dampak dan perbaikan | Uji penerimaan |
|---|---|---|---|
| F01 · 4 | **Simulasi** [store builder](../../src/client/features/builder/store/useBuilderStore.ts#L407), [pemanggil](../../src/client/routes/builder.$formId.tsx#L93) | Hasil simpan B mengganti edit C dan menghapus status perubahan. Simpan nomor revisi, antrekan simpan per form dan terapkan hasil hanya pada revisi yang sesuai. | B datang sesudah C diketik. C bertahan, tersimpan berikutnya dan tetap ada setelah refresh. |
| F02 · 4 | **Inspeksi** [builder](../../src/client/routes/builder.$formId.tsx#L101), [service](../../src/server/modules/forms/forms.service.ts#L195) | Status published dan metadata dapat ditulis sebelum field selesai. Kegagalan langkah kedua berpotensi menampilkan versi campuran. Publikasikan snapshot konsisten dengan pemeriksaan revisi. | Gagalkan penulisan field pada data uji. Form baru tetap draft dan form lama tetap menyajikan versi sebelumnya. Uji dua tab. |
| F03 · 4 | **Inspeksi** [controller file](../../src/server/modules/uploads/uploads.controller.ts#L47), [service](../../src/server/modules/uploads/uploads.service.ts#L134) | Unduhan menggunakan identitas file tanpa pemeriksaan pemilik pada jalur yang dibaca. Validasi upload memeriksa field tetapi belum menyamakan seluruh syarat akses player. Prioritaskan file privat, izin pemilik dan izin sementara terbatas bila diperlukan. | Uji matriks akses A/B, draft, closed, login wajib, kedaluwarsa dan file lama di kedua penyimpanan. Nonaktifkan file di pilot sebelum lolos. |
| F04 · 4 | **Inspeksi** [guard sesi](../../src/server/common/guards/optional-auth.guard.ts#L77), [role saat login](../../src/server/modules/auth/auth.service.ts#L139) | Role admin tersimpan atau email dalam allowlist sudah cukup. Menghapus email dari daftar belum menjamin pencabutan pada sesi lama. Tentukan sumber hak akses tunggal per mode dan cabut sesi yang terdampak. | Setelah pencabutan, sesi lama tidak bisa melakukan operasi pembuat. Verifikasi login ulang dan pemilik lain tetap berfungsi. |
| U01 · 4 | **Inspeksi** [landing](../../src/client/routes/index.tsx#L250), [dialog](../../src/client/features/landing/components/sign-in-dialog.tsx#L53), [dashboard](../../src/client/routes/dashboard.tsx#L196) | Pengunjung yang memilih Start building free melihat dialog khusus admin undangan. Akun biasa tidak punya lintasan membuat form. Pisahkan demo, hosted dan deploy mandiri. | Pengunjung baru mengetahui syarat sebelum login. Setelah hosted tersedia, pembuat pertama dapat terbit tanpa menghubungi operator. |
| F05 · 4 | **Inspeksi** [setup](../../scripts/setup.ts#L139), [script](../../package.json), [health](../../src/server/modules/health/health.module.ts) | Setup interaktif menulis secret setelah deploy dan membuat APP_SECRET baru saat diulang. Deploy biasa tidak menerapkan migrasi. SELECT 1 bisa sukses meski skema belum siap. | Uji akun kosong, DB bernama lain, setup terputus dan upgrade tanpa rotasi secret. Lihat [rancangan deploy](delivery.md). |
| F06 · 3 | **Inspeksi** [submit](../../src/server/modules/player/player.service.ts#L253), [pengaitan](../../src/server/modules/submissions/submissions.repository.ts#L104) | Respons disimpan sebelum file ditautkan. Kegagalan parsial berisiko menghasilkan retry yang membingungkan. Gunakan operasi konsisten, verifikasi jumlah file terkait dan ID stabil untuk retry. | Kegagalan saat mengaitkan dua file tidak menghasilkan respons sukses setengah lengkap. Retry yang sama tidak membuat kiriman baru. |
| F07 · 3 | **Inspeksi** [skema file](../../src/server/database/schema.ts#L203), [hapus respons](../../src/server/modules/submissions/submissions.service.ts#L386) | Hapus respons mengosongkan referensi submission pada file. Pembersihan saat menghapus form tidak sama dengan retensi per respons. Tentukan kebijakan file sementara, file terikat, ringkasan AI dan data yang sudah diekspor. | Setelah hapus, akses ditutup, pekerjaan penghapusan tercatat dan dapat diulang. Periksa D1 dan objek R2 secara terpisah. |
| F08 · 3 | **Pengukuran lokal** [listByOwner](../../src/server/modules/forms/forms.repository.ts#L15) | Pada 100 form, query agregasi field memakai 101 parameter. [Batas D1 adalah 100](https://developers.cloudflare.com/d1/platform/limits/). Paginasikan sebelum agregasi dan pisahkan total seluruh dashboard dari total halaman. | Uji 99, 100 dan 101 form dengan dua pemilik. Periksa total dan batas setiap pernyataan di D1. |
| F09 · 3 | **Simulasi** [player](../../src/client/features/player/components/form-player.tsx#L173), [agregator](../../src/server/modules/funnel/funnel.service.ts#L70) | Menyembunyikan tab memberi sinyal abandoned. Sesi yang kembali dan selesai masuk kedua hitungan. Simpan sinyal sementara, beri prioritas pada submit sah dan gunakan jendela inaktivitas terdefinisi. | Satu sesi selesai menghasilkan completed 1, abandoned akhir 0. Bedakan jeda, langkah opsional dan drop-off. |
| F10 · 3 | **Inspeksi** [client](../../src/client/lib/api.ts#L173), [controller](../../src/server/modules/player/player.controller.ts#L121), [player](../../src/client/features/player/components/form-player.tsx#L136) | Server hanya mencatat submit funnel bila mendapat vid. Client utama tidak mengirim vid pada submit dan mengandalkan event terpisah. Embed dikecualikan dari telemetry. Rekonsiliasi dengan submission sah dan jelaskan cakupan laporan. | Kiriman sukses tetap terhitung ketika event client hilang. Preview tetap dikecualikan. Laporan membedakan jumlah kiriman dan jumlah sesi terukur. |
| F11 · 3 | **Inspeksi** [analitik dan ekspor](../../src/server/modules/submissions/submissions.service.ts#L123), [event funnel](../../src/server/modules/funnel/funnel.repository.ts#L40) | Analitik, CSV, JSON dan funnel mengambil seluruh histori. Batasi rentang waktu, agregasi di SQL dan proses ekspor per batch. | Ukur CPU, memori, baris yang dibaca dan kelengkapan ekspor pada 0, 100 dan 10.000 respons. |
| F12 · 3 | **Inspeksi** [dispatch](../../src/server/modules/player/player.controller.ts#L106), [retry](../../src/server/modules/automation/webhook.service.ts#L110) | Retry di pekerjaan latar terikat masa hidup Worker. Tambahkan pencatatan pekerjaan tahan gagal, ID per tujuan, timeout dan rekonsiliasi. | Submit berhasil walau provider mati. Operator dapat melihat kegagalan, mengulang dan mencegah efek ganda. |
| F13 · 3 | **Inspeksi** [AI](../../src/server/modules/ai/ai.service.ts#L424) | Jalur ringkas semua membatasi 100 kiriman terbaru lalu 200 jawaban. Satu responden panjang dapat mendominasi. Jelaskan cakupan, beri pilihan field, minimalkan data pribadi dan tandai hasil usang. | Uji 150 kiriman, bahasa campuran, jawaban panjang, penghapusan dan provider tidak aktif. Periksa jumlah responden yang benar-benar terwakili. |
| U02 · 2 | **Inspeksi** [draf](../../src/client/features/player/store/usePlayerStore.ts#L30) | Draf sessionStorage terikat slug. Perubahan versi atau pergantian pengguna dalam tab yang sama perlu kebijakan pemulihan. | Versi baru tidak otomatis memuat jawaban yang tidak kompatibel. Pengguna dapat menolak pemulihan dan menghapus draf. |
| C01 · 3 | **Inspeksi** [landing](../../src/client/routes/index.tsx#L257), [analitik contoh](../../src/client/features/landing/components/analytics-bento.tsx#L20), [README](../../README.md) | Klaim dua menit dan tanpa batas respons belum didukung pengukuran. Tambahkan prasyarat dan label data contoh. Pertahankan data sintetis pada halaman publik. | Orang baru dapat menjelaskan akun yang diperlukan, siapa yang menyimpan jawaban dan batas penggunaan sebelum memilih jalur. |

## Bukti yang bisa diulang

Jalankan dari root repositori dengan dependensi terpasang. Skrip ini mengamati perilaku dan tidak menetapkan hasil yang salah sebagai syarat tes lulus.

```sh
pnpm verify
pnpm run build
pnpm exec tsx --tsconfig tsconfig.app.json docs/audit/reproduce.mjs
```

Pada 25 Desember 2026 validasi roadmap, 12 tes parser, typecheck, 98 tes aplikasi dan build berhasil. [Skrip observasi](reproduce.mjs) memakai store asli, agregator asli serta repository dengan [shim SQLite sementara](../../tests/integration/d1-shim.ts). Data aplikasi pengguna tidak dipakai. Hasil berikut diperoleh sebelum perbaikan.

| Kasus | Hasil aktual | Hasil yang dituju |
|---|---|---|
| Edit A → B, simpan B, ketik C, terima B | B, metaDirty false | C, metaDirty true hingga C tersimpan |
| opened → started → abandoned → submitted | completed 1, abandoned 1 | completed 1, abandoned akhir 0 |
| 1 / 25 / 99 / 100 / 101 form | Query field mengikat 2 / 26 / 100 / 101 / 102 nilai | Setiap pernyataan maksimal 100 |

SQLite lokal menerima seluruh ukuran. Jumlah parameter diukur dari bind yang dibuat Drizzle. Kegagalan di D1 remote merupakan prediksi berdasarkan batas platform. Hasil store menguji urutan penyelesaian secara deterministik, belum mengukur frekuensinya di browser.

## Urutan kerja

1. **Kepercayaan data** — F01–F04, F06 dan F07. Dahulukan perubahan yang mencegah kehilangan edit atau akses yang tidak sesuai. Tambahkan tes regresi sebelum menambah fitur.
2. **Kesiapan rilis** — F05, F08, U01 dan C01. Buktikan instalasi bersih dan upgrade. Perbaiki penjelasan undangan dan kuota sejak awal.
3. **Pilot hosted** — Verifikasi dua pemilik, penutupan akun, anggaran, dukungan dan laporan penyalahgunaan. Batasi fitur yang belum aman. Selesaikan F09–F13 sebelum menjual keandalan analitik atau otomasi.
4. **Pembeda** — Uji portabilitas desain, integrasi Sheets dan template acara. Lihat [daftar eksperimen](market.md).

## Batas audit

Inspeksi kode dan riset dokumentasi dilakukan pada sesi ini. Belum dilakukan pengujian browser baru, pembaca layar, instalasi di akun Cloudflare bersih, pengukuran D1 produksi, Google OAuth nyata, pengiriman email/webhook eksternal, provider AI nyata atau wawancara pengguna. Audit visual P02 tetap terbuka. Laporan ini tidak menyatakan keamanan produksi atau kepatuhan hukum. Tidak ada deploy, migrasi remote atau perubahan akses GitHub.

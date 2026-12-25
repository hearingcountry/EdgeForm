# Rancangan instalasi dan layanan hosted

25 Desember 2026 · [Audit](README.md) · [Riset pasar](market.md)

## Keputusan arsitektur yang disarankan

Pertahankan satu basis kode dan dua konfigurasi instalasi. Gunakan satu Worker dan D1 sebagai jalur dasar. Instalasi pribadi tidak perlu menghubungi layanan EdgeForm untuk membuat, menampilkan atau mengekspor form. Layanan hosted mempunyai akun Cloudflare dan data sendiri. Jangan pernah menyertakan kredensial operator di template publik.

| Aspek | Self-host | Hosted |
|---|---|---|
| Pengguna awal | Operator yang menguasai konfigurasi instalasi | Pembuat yang masuk lewat layanan |
| Otorisasi | Admin undangan tetap berlaku | Hak pembuat untuk data sendiri. Pengelola platform terpisah. |
| Penyimpanan | D1 milik pengguna, R2 opsional | D1 dikelola operator, lampiran privat dengan anggaran per pemilik |
| Integrasi | Kunci milik instalasi | Kredensial dan kuota per pemilik atau provider terkelola |
| Peningkatan versi | Pemilik meninjau perubahan dan migrasi | Operator menguji upgrade dan pemulihan |
| Jalan keluar | Ekspor definisi dan data | Ekspor yang dapat dibuka di instalasi mandiri |

Mode ditentukan lewat konfigurasi server tepercaya. Instalasi lama tetap memakai model undangan. Jangan memilih mode dari parameter URL atau nilai yang dikirim browser. Jangan membuka layanan hosted dengan memberi semua akun peran admin.

## Jalur A — tombol Deploy to Cloudflare

**Kondisi saat audit.** Metadata GitHub untuk [hearingcountry/EdgeForm](https://github.com/hearingcountry/EdgeForm) menunjukkan public. Nilai private pada package.json mencegah publikasi paket npm. Arsip lama yang menyebut GitHub private bersifat historis.

[Tombol resmi Cloudflare](https://developers.cloudflare.com/workers/platform/deploy-buttons/) memulai penyalinan repo publik, konfigurasi resource dan build. Pengguna masih harus masuk, menyetujui akses Git, memilih resource dan mengonfirmasi deploy. Ukur “satu klik” sebagai satu pintu masuk. Bedakan Worker terbit, pemilik berhasil masuk, dan respons pertama berhasil diterima.

**Kandidat URL setelah uji penerimaan** — `https://deploy.workers.cloudflare.com/?url=https://github.com/hearingcountry/EdgeForm`. Jangan pasang sebagai tombol aktif pada landing atau README sebelum pengujian instalasi bersih.

| Tahap | Perubahan dari kondisi sekarang | Bukti lulus |
|---|---|---|
| 1. Template | Uji template pada branch atau repo publik yang terisolasi. Pastikan nama Worker dan binding DB dapat disesuaikan. Jangan menyalin ID produksi. | Akun uji berhasil membuat D1 dengan nama berbeda dari edgeform-db. |
| 2. Konfigurasi | Cloudflare membaca wrangler.jsonc dan contoh secret. Pisahkan contoh lokal yang memuat ENVIRONMENT dan DEV_AUTH_BYPASS dari input template produksi. Tulis deskripsi untuk nilai wajib. | Tidak ada bypass pengembangan. Secret unik tersedia sebelum permintaan produksi diterima. |
| 3. Migrasi | Build dan deploy otomatis hanya memakai perintah noninteraktif. Pada template yang disetujui, jalankan migrasi terhadap binding DB sebelum aktivasi Worker. Skrip saat ini menyebut nama fisik dan deploy biasa tidak menjalankan migrasi. | Instalasi kosong mencapai migrasi terbaru. Ulangi dengan database berisi data. Kegagalan migrasi menghentikan rilis. |
| 4. Login | Tampilkan status konfigurasi dan callback aktual. Jangan menyuruh pengunjung umum menjalankan CLI. | Pemilik dapat masuk. Pengunjung lain hanya mendapat akses sesuai perannya. |
| 5. Uji fungsi | Buat form, publish, buka dari sesi lain, kirim, periksa hasil dan CSV. Ulangi setelah redeploy. | Respons lama tetap terbaca, login dan deduplikasi tetap sesuai, secret tidak berganti tanpa tindakan pemilik. |
| 6. Tambahan | Aktifkan R2, email dan AI satu per satu setelah jalur dasar lulus. | Tanpa provider, pengguna tetap dapat membuat form teks. Setiap integrasi menampilkan cara pemulihan yang tepat. |

Rujukan [Deploy Buttons untuk Wrangler](https://developers.cloudflare.com/workers/platform/deploy-buttons/) menjelaskan migrasi melalui script deploy dengan nama binding dan prompt dari file contoh. Pisahkan perintah template dari alur deploy manual yang sudah digunakan. Jangan menambahkan efek migrasi remote diam-diam ke semua deploy. Periksa perintah yang dideteksi agar Vite tidak dibangun dua kali.

### Pilihan login pemilik

1. **Rilis pertama dengan perubahan terbatas** — Pertahankan Google OAuth dan allowlist. Setelah deploy, tampilkan URI `https://<host>/api/auth/google/callback` yang dapat disalin pemilik. [Google mengharuskan URI redirect cocok persis](https://developers.google.com/identity/protocols/oauth2/web-server). Bila URL baru diketahui sesudah deploy, konfigurasi Google tetap merupakan langkah manual. Gunakan label “Deploy ke Cloudflare” dan tunjukkan langkah tersisa.
2. **Eksperimen untuk instalasi tanpa Google** — Evaluasi aktivasi satu kali yang membuktikan kepemilikan melalui secret khusus instalasi yang dimasukkan di Cloudflare. Setelah verifikasi, daftarkan identitas pemilik memakai mekanisme autentikasi teruji. Batasi masa berlaku, konsumsi sekali secara atomik, sediakan pemulihan oleh operator dan tutup pendaftaran awal. Hindari pola pengunjung pertama otomatis menjadi admin. Buat keputusan tersendiri sebelum mengubah auth.
3. **Organisasi yang sudah memakai Access** — Pertimbangkan [Cloudflare Access dengan validasi token di origin](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) untuk permukaan admin. Pastikan form dan API responden publik tetap dapat diakses. Konfigurasi ini opsional.

Login pembuat dan syarat responden adalah dua pilihan berbeda. Form anonim harus tetap berfungsi saat login responden Google dinonaktifkan. Opsi satu akun satu respons memerlukan konfigurasi Google yang benar.

### Operasi yang aman

- [setup.ts](../../scripts/setup.ts) dapat membuat D1, mengubah konfigurasi, bermigrasi dan deploy sebelum menulis secret. Sediakan tahap pemeriksaan prasyarat, ringkasan target dan jalur melanjutkan proses gagal. Pisahkan instalasi pertama, upgrade dan rotasi secret. Jangan mengganti APP_SECRET saat mengulang setup. Nilai ini memengaruhi identitas berbasis IP dan funnel.
- [Health saat ini](../../src/server/modules/health/health.module.ts) menjalankan SELECT 1. Tambahkan pemeriksaan kesiapan skema dan konfigurasi wajib. Endpoint publik hanya perlu status umum. Diagnostik terperinci hanya untuk pemilik. Rahasia tidak boleh masuk hasil.
- Catat versi Worker, versi migrasi dan bookmark [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) sebelum operasi yang disetujui. Uji pemulihan pada data sintetis. Rollback Worker tidak membatalkan perubahan D1 dan pemulihan D1 tidak mengembalikan objek R2. Cocokkan manifest file bila melakukan pemulihan.
- [R2 memerlukan aktivasi subscription](https://developers.cloudflare.com/r2/get-started/). Pertahankan konfigurasi dasar tanpa R2. Jelaskan batas file sebelum pengguna memilih file. Pisahkan objek sementara dan permanen bila memakai [aturan lifecycle](https://developers.cloudflare.com/r2/buckets/object-lifecycles/). Jangan menghapus file sah hanya karena umur upload.

## Jalur B — layanan hosted

### Tahapan yang paling kecil

**Pilot undangan** — Pakai instalasi terpisah dari akun pengembangan dan data contoh. Jalankan pilot kecil dengan pembuat terpilih setelah masalah akses dan file ditutup. Gunakan label “Minta akses beta” hanya jika alur permintaan tersedia. Sebelum itu, tampilkan “Masuk untuk pengguna undangan” dan demo lokal.

**Beta mandiri** — Setelah login, buat ruang pribadi atau gunakan ownerId yang sudah ada sebagai batas kepemilikan awal. Terapkan kebijakan yang sama pada setiap modul. Anggota tim dapat menyusul. Jika tim diperlukan sejak awal, tentukan workspace dan membership eksplisit sebelum migrasi. Persetujuan migrasi tetap diperlukan.

**Pendaftaran terbuka** — Tambahkan penanganan laporan form palsu, penangguhan, kebijakan konten dan retensi, penanganan akun dihapus, ekspor, kontak dukungan serta pemantauan kuota. Sediakan cara menghentikan pendaftaran atau fitur mahal tanpa memutus form publik yang sehat.

| Operasi | Pengunjung | Responden login | Pembuat A | Pembuat B |
|---|---|---|---|---|
| Mengisi form A terbit | Sesuai aturan form | Sesuai aturan form | Sesuai aturan form | Sesuai aturan form |
| Membaca draf, mengedit, ekspor, analitik, AI dan koneksi A | Tidak | Tidak | Ya | Tidak |
| Mengambil lampiran respons A | Tidak secara umum | Hanya jika kebijakan khusus mengizinkan | Ya | Tidak |
| Mengubah kuota platform | Tidak | Tidak | Tidak | Tidak |

Uji dua pemilik melalui API dan UI, termasuk daftar, duplikasi, file, job latar dan cache. Tinjau pencabutan izin saat sesi masih aktif. Prinsip dasar mengikuti [OWASP Multi-Tenant Security](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html) dan [File Upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

### Anggaran dan pemantauan

Batas yang perlu diuji ulang sebelum rilis mengacu pada [Workers](https://developers.cloudflare.com/workers/platform/limits/), [aset statis](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) dan [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

| Resource Free | Batas rujukan | Dampak |
|---|---|---|
| Permintaan Worker dinamis | 100.000 per hari per akun | Satu responden dapat memicu banyak request. Aset statis yang dilayani langsung dihitung terpisah. |
| D1 rows read | 5 juta per hari | Filter tanpa indeks dan analitik semua waktu dapat mendominasi biaya. |
| D1 rows written | 100.000 per hari | Hitung rate limit, telemetry, indeks, lampiran dan log selain submission. |
| Ukuran D1 | 500 MB per database Free | File inline dapat menghabiskan ruang lebih dahulu. |
| Parameter SQL | 100 per pernyataan | Pagination perlu mendahului agregasi per form. |

**Contoh perencanaan, bukan kapasitas terukur.** Misalkan satu kunjungan lengkap menghasilkan 1 GET form, 1 opened, 10 started per field, 1 submit dan 1 submitted. Itu 14 request dinamis. Pada 5.000 kunjungan lengkap menjadi 70.000 request sebelum trafik dashboard, login, pengulangan dan upload. Jika pengukuran nanti menunjukkan 25 baris ditulis per kunjungan, anggaran 100.000 baris hanya cukup untuk 4.000 kunjungan dalam asumsi itu. Angka 25 adalah skenario simulasi. Ukur meta D1, jumlah request dan byte aktual per alur sebelum menetapkan kuota.

Pantau p95 waktu publish dan submit, rasio error per versi, biaya per 1.000 respons, byte file, keterlambatan webhook, jumlah retry, jumlah job mati dan laporan penyalahgunaan. Pisahkan telemetri operasional dari isi jawaban. Beri batas per pengguna, pemilik dan akun layanan. Untuk trafik berisiko, pertimbangkan [Turnstile dengan verifikasi server](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).

### Pemrosesan setelah submit

Simpan respons dan catatan pekerjaan yang harus dikirim secara konsisten. Gunakan ID stabil per respons, jenis event dan tujuan. Tampilkan status tertunda, berhasil, perlu retry atau gagal permanen. Untuk self-host ringan, evaluasi tabel pekerjaan D1 dan pemrosesan berkala. Untuk hosted, evaluasi Queue dan penanganan job gagal. [waitUntil](https://developers.cloudflare.com/workers/runtime-apis/context/) punya batas waktu setelah respons HTTP, sedangkan [Queues](https://developers.cloudflare.com/queues/reference/delivery-guarantees/) dapat mengirim lebih dari sekali. Uji retry yang aman dan rekonsiliasi. Hindari janji pengiriman tepat satu kali ke layanan eksternal.

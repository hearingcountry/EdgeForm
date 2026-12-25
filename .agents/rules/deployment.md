# Instalasi mandiri dan layanan hosted

Dua jalur ini merupakan arah produk. Periksa kemampuan yang benar-benar tersedia sebelum mengubah teks pemasaran.

| Area | Self-host | Hosted |
|---|---|---|
| Identitas | Pemilik instalasi menetapkan admin. Verifikasi pencabutan akses pada sesi berjalan. | Pisahkan pengelola platform, pembuat form dan responden. Uji isolasi dua pemilik. |
| Konfigurasi | Worker dan D1 sebagai dasar. Jelaskan prasyarat OAuth serta integrasi opsional. | Sembunyikan konfigurasi infrastruktur dari pembuat. Tampilkan pemakaian dan batas layanan. |
| Data | Uji upgrade, ekspor dan pemulihan di instalasi yang sama. | Batasi akses form, ekspor, lampiran, analitik dan job berdasarkan pemilik. Uji penghapusan. |
| Operasi | Instalasi ulang tidak boleh mengganti secret atau database tanpa keputusan pemilik. | Batasi penggunaan per pemilik dan global. Pantau kegagalan, biaya dan laporan penyalahgunaan. |

## Sebelum merilis

- Baca [aturan operasi](../../AGENTS.md#data-migrasi-dan-produksi). Setup, deploy dan migrasi remote mengubah akun Cloudflare. Pengujian lokal tidak memerlukan ketiganya.
- Periksa konfigurasi contoh untuk template. Pastikan semua opsi pengembangan mati di produksi dan rahasia tidak masuk repositori, bundel client, URL atau log.
- Uji instalasi kosong dan upgrade dengan data sintetis. Periksa skema, login, buat, terbitkan, kirim, tampilkan di Responses dan ekspor. Ulangi tanpa R2, AI dan Resend.
- Catat versi, target, migrasi, titik pemulihan dan hasil tes tiap jalur. Jangan menyatakan tombol deploy berhasil hanya karena build lokal lulus.
- Gunakan [panduan Deploy to Cloudflare](https://developers.cloudflare.com/workers/platform/deploy-buttons/) dan [panduan isolasi tenant OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html).

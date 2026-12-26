# Riset dashboard pemilik EdgeForm

26 Desember 2026 · Basis `f269467` · [P08](../roadmap/P08-scale.md) · [P11](../roadmap/P11-deliveries.md)

Tujuan setelah masuk adalah menemukan respons terbaru, membuka form yang tepat dan menangani kegagalan pengiriman. Usulan ini berasal dari pembacaan kode dan dokumentasi produk. Belum ada pengujian browser atau wawancara pengguna. Contoh angka memakai data sintetis.

## Urutan yang disarankan

1. **Respons tujuh hari terakhir.** Ganti Workspace Pulse dengan jumlah per hari berdasarkan waktu respons tersimpan. Tampilkan hari ini dan enam hari sebelumnya dengan label zona waktu yang konsisten dengan analitik UTC. Pisahkan total sepanjang waktu. [Panel saat ini](../../src/client/features/forms/components/workspace-activity-panel.tsx) menjumlahkan seluruh respons pada hari pembuatan atau perubahan form. [Batang mini](../../src/client/routes/dashboard.tsx) membandingkan hingga enam form dan memiliki nilai bawaan saat kosong. Hilangkan batang dekoratif saat belum ada respons. [Tally Insights](https://tally.so/help/form-insights) memisahkan analisis kunjungan, jawaban dan titik keluar.
2. **Urutkan menurut respons terakhir.** Tambahkan waktu terakhir dan jumlah tujuh hari pada tiap form. Klik jumlah untuk membuka hasil dengan periode yang sama. Pertahankan pilihan urut berdasarkan edit terakhir agar draf mudah ditemukan. [Tabel respons](../../src/client/features/responses/components/responses-table.tsx) mencari hanya pada halaman aktif. Terapkan filter periode dan pencarian di server sebelum paginasi. [Typeform](https://help.typeform.com/hc/en-us/articles/360029253732-Working-with-your-responses) mendukung filter pada hasil respons.
3. **Perlu perhatian.** Bila ada kegagalan, tampilkan nama form, kanal, jumlah gagal yang belum pulih dan tautan ke [log pengiriman](../../src/client/features/automation/components/delivery-log.tsx). Pisahkan pengujian webhook dan status menunggu. Gunakan aksi coba lagi yang tersedia di log. [Fillout](https://support.fillout.com/help/email-notifications) memberi tahu pemilik tentang kegagalan integrasi dan menautkan respons terkait.
4. **Akses dashboard.** Setelah login responden dari beranda, tampilkan peran dan tombol Ganti akun. Pertahankan tujuan form untuk login dari player. Untuk pemilik baru, tampilkan Buat form dan Impor desain sebelum statistik kosong.

## Skenario verifikasi usulan

- Di /dashboard, buat form dengan 20 respons lama lalu edit judul hari ini. Grafik hari ini harus tetap nol. Kirim satu respons tanpa mengedit form dan pastikan grafik serta daftar menunjukkan satu.
- Di halaman hasil, cari respons pada halaman ketiga dari halaman pertama. Jumlah hasil dan halaman harus mengikuti filter. Pastikan dua pemilik tidak saling melihat hasil. Ukur jumlah query pada 1 dan 101 form, gunakan agregasi per pemilik tanpa query per form.
- Simulasikan webhook gagal setelah respons disimpan. Pastikan pesan membedakan keberhasilan penyimpanan dari kegagalan pengiriman. Setelah coba lagi berhasil, peringatan harus hilang.
- Uji rute beranda dan dashboard dengan admin, creator dan responden pada 390, 768 dan 1440 px, terang dan gelap. Ukur waktu untuk menemukan respons terbaru dan jumlah salah klik saat berganti akun.

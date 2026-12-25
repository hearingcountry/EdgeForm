# Integritas form dan respons

- **Builder** — Uji edit B, mulai simpan, edit C, lalu terima hasil B. C harus tetap ada dan belum dianggap tersimpan. Uji respons datang terbalik, dua tab dan gagal jaringan.
- **Publikasi** — Jika metadata atau field gagal, versi publik terakhir harus tetap konsisten. Periksa hasil pada tautan publik. Pastikan jawaban lama masih dapat ditafsirkan setelah label dan pilihan berubah.
- **Logika** — Uji Classic dan Conversational, termasuk kembali ke pertanyaan sebelumnya, mengubah cabang, required bersyarat, nilai URL, duplikasi dan preview. Validasi final dilakukan di server. Nilai tersembunyi dari URL tidak memberi hak akses.
- **Submit** — Bedakan retry permintaan yang sama dari dua respons sah. Uji dua klik, jaringan terputus setelah simpan, satu akun Google satu respons, serta dua responden berbeda di jaringan yang sama.
- **File** — Uji hak unggah saat form tertutup, pemilik versus pengguna lain, upload dibatalkan, respons dihapus, file lama D1 dan objek R2. Catat masa retensi, penanganan file tanpa respons dan pemulihan saat penghapusan gagal.
- **Funnel** — Hitung kiriman sah dari data server. Uji tab tersembunyi lalu kembali dan selesai, cabang terlewati, embed dan preview. Definisikan sesi, denominator dan jendela waktu sebelum membandingkan angka.
- **Otomasi** — Bedakan respons tersimpan dari webhook atau email terkirim. Uji timeout, pengiriman ulang dan status akhir. Hindari duplikasi efek saat retry.

Gunakan data sintetis. Catat hasil uji unit, API, Worker lokal dan browser secara terpisah.

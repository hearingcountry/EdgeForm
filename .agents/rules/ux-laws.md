# Hukum UX untuk form

Gunakan prinsip berikut sebagai hipotesis desain. Ukur waktu, salah klik dan keberhasilan tugas sebelum menyimpulkan perbaikan.

| Prinsip | Penerapan di EdgeForm | Tanda masalah |
|---|---|---|
| Hick | Pisahkan pilihan menggunakan layanan dan memasang sendiri. Kelompokkan tipe pertanyaan. | Pengguna hosted diminta mengatur Cloudflare. |
| Miller dan pengelompokan | Kelompokkan konten, logika, desain dan pengaturan. | Semua kontrol tampil sekaligus pada layar kecil. |
| Jakob | Pertahankan pola duplikat, undo, preview, publish dan salin tautan. | Simpan dan terbit menghasilkan efek yang sulit dibedakan. |
| Fitts | Dekatkan aksi lanjut dengan jawaban. Target sentuh utama diupayakan 44 px. | Keyboard layar menutupi tombol atau tombol hapus mudah tersentuh. |
| Doherty | Beri umpan balik saat menunggu simpan, unggah dan kirim. | Pengguna mengklik berulang karena tidak melihat status. |
| Goal gradient | Hitung progres dari cabang yang terlihat. | Pertanyaan tersembunyi membuat progres tidak selesai. |
| Zeigarnik | Tawarkan pemulihan draf yang tepat dengan opsi hapus. | Draf lama muncul untuk akun atau versi lain. |
| Peak-end | Konfirmasi keberhasilan setelah server menyimpan, lalu tunjukkan langkah berikutnya. | Layar sukses muncul sebelum submit diterima. |
| Von Restorff | Beri penekanan pada satu aksi utama per tahap. | Tombol hapus bersaing dengan simpan. |
| Tesler | Sediakan default sederhana, tampilkan konfigurasi lanjutan sesuai kebutuhan. | Instalasi dasar meminta provider AI dan email sekaligus. |
| Kedekatan | Tempatkan alasan validasi di dekat input dan tautkan ringkasan error ke field. | Toast hilang sebelum pengguna menemukan masalah. |

Rujukan untuk alur bertahap dan penyampaian progres ada di [W3C WAI](https://www.w3.org/WAI/tutorials/forms/multi-page/). Gunakan [format audit](heuristic-evaluation.md) untuk bukti.

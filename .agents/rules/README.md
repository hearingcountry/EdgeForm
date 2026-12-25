# Aturan kerja agen EdgeForm

Mulai dari [AGENTS.md](../../AGENTS.md). Baca aturan sesuai area perubahan. Jika satu perubahan menyentuh beberapa area, gabungkan pemeriksaan yang relevan.

| Aturan | Kapan dipakai | Bukti yang dicatat |
|---|---|---|
| [Query D1 dan N+1](n-plus-one.md) | Repository, API, analitik, ekspor | Volume data, jumlah query, batas parameter |
| [Evaluasi heuristik](heuristic-evaluation.md) | Halaman dan komponen | Rute, keadaan, dampak, reproduksi |
| [Hukum UX](ux-laws.md) | Onboarding, builder, player, respons | Tugas yang berhasil diselesaikan dan hambatan |
| [AI untuk form](ai-forms.md) | Draf, ringkasan, provider | Sampel, model, cakupan dan kegagalan |
| [Form dan respons](form-integrity.md) | Simpan, publikasi, logika, unggah, funnel | Tes regresi dan hasil lintas mode |
| [Instalasi dan layanan hosted](deployment.md) | Auth, akses pemilik, konfigurasi, deploy | Mode yang diuji, dampak remote dan batas verifikasi |

Catat hasil di paket terkait. Untuk audit lintas paket, simpan laporan di [docs/audit](../../docs/audit/README.md). Aturan pengujian di sini juga mencakup perilaku yang masih perlu dibangun.

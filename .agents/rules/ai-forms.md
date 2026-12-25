# AI untuk draf dan ringkasan

1. Uji jalur tanpa provider. Builder manual, publikasi, submit dan ekspor harus tetap berfungsi. Jelaskan konfigurasi yang kurang hanya kepada pemilik.
2. Tampilkan hasil sebagai draf atau ringkasan AI. Beri kesempatan meninjau, membatalkan dan mengembalikan perubahan. Jangan menerbitkan hasil secara otomatis.
3. Validasi keluaran terhadap skema bersama. Uji JSON rusak, tipe pertanyaan tak didukung, opsi kosong, bahasa Indonesia dan Inggris, serta timeout.
4. Perlakukan jawaban sebagai data. Minimalkan informasi yang dikirim ke provider. Jelaskan tujuan, provider, cakupan dan pilihan untuk mengecualikan field sensitif. Jangan menyalin isi respons ke log.
5. Catat model, versi prompt, waktu, jumlah respons dan jawaban yang benar-benar dipakai. Bedakan jumlah jawaban dari jumlah responden. Tandai ringkasan kedaluwarsa setelah perubahan atau penghapusan data.
6. Gunakan sampel sintetis yang sama sebelum dan sesudah perubahan. Periksa klaim tanpa bukti, tema minoritas yang hilang, pengulangan, biaya dan latensi. Pisahkan hasil provider tiruan dan provider nyata.

Jalankan `pnpm exec vitest run tests/ai-prompt.test.ts tests/integration/ai-api.test.ts`. Sertakan bukti pemeriksaan manual mutu bila prompt atau model berubah.

# Query D1 dan N+1

Untuk satu halaman dengan ukuran tetap, jumlah perjalanan ke database tidak boleh bertambah per form, field, respons atau file.

1. Periksa pemilik sekali pada batas operasi. Teruskan identitas terverifikasi dan batasi query lanjutan ke form yang sah.
2. Gunakan join, agregasi SQL atau batch lookup lalu petakan dengan Map. Jangan mengganti loop serial dengan satu Promise.all berisi query per baris.
3. Batasi daftar sebelum menghitung statistik. Pada dashboard, hitung field dan respons secara terpisah atau praagregasi agar perkalian baris join tidak menggandakan angka.
4. Hitung semua parameter terikat, termasuk filter tambahan. [D1 membatasi 100 parameter per pernyataan](https://developers.cloudflare.com/d1/platform/limits/). Pecah daftar ID dengan memperhitungkan parameter tetap. Untuk penulisan terkait, jaga atomisitas.
5. Batch mengurangi perjalanan jaringan. Ukur pula jumlah pernyataan, baris dibaca/ditulis, ukuran hasil dan waktu CPU. Ekspor besar perlu pembacaan bertahap dengan urutan stabil.

## Verifikasi

- Bandingkan 1, 25, 99, 100 dan 101 form milik satu pengguna dengan data pemilik lain. Hitungan, pagination dan total harus konsisten.
- Untuk analitik, bandingkan 0, 100 dan 10.000 respons sintetis dengan hasil agregasi acuan. Periksa rencana query dan indeks untuk filter serta urutan yang dipakai.
- Jalankan tes integrasi lalu uji batas platform pada runtime yang relevan. Shim SQLite di Node tidak membuktikan batas D1. Catat apa yang diukur dan apa yang masih berupa estimasi.

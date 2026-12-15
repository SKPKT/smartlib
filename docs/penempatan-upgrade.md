# SMARTLIB — Penempatan buku (draf untuk semakan)

Perubahan ini menambah Tempat Utama dan Rak / Lokasi Khusus pada Rekod Perolehan. Tempat utama menggunakan dropdown dengan pilihan permulaan Pusat Sumber, Kelas dan Bilik Guru. Butang Tambah tempat menerima nama sebenar lokasi sekolah; nama tersimpan tersedia semula selepas data dimuatkan. Rak ialah teks pilihan dengan cadangan daripada rekod pada tempat yang sama.

## Perubahan antaramuka

- Borang Daftar Bahan dan Edit Rekod menyimpan `penempatan` dan `rak`.
- Lokasi dipaparkan di bawah judul supaya tiada kolum jadual tambahan.
- Penapis Semua Penempatan / Belum ditetapkan / lokasi tertentu digunakan sebelum pagination. Penapis dikekalkan apabila bertukar halaman atau menyunting rekod.
- Carian, indeks buku, OPAC awam/dalaman, hasil imbasan, import dan eksport CSV membawa kedua-dua medan.
- Rekod tanpa lokasi kekal kosong dan ditunjukkan sebagai Belum ditetapkan. Tiada pengisian PSS secara automatik.
- Penempatan ialah lokasi simpanan biasa buku; ia tidak bertukar mengikut peminjam. Status pinjaman dan pelupusan sedia ada diteruskan.

## Asas kod dan status pemasangan

Antaramuka disesuaikan dengan SKPKT/smartlib pada commit `25baa05fea5b41807eb98600fccbe3b716aedb31`, blob index `e3072a89ba52dddb338251c6e2f3abf6151e1cc9`. Semua fungsi pendaftaran pantas, cover, ISBN, log masuk dan modul lain dikekalkan. Perubahan belum dipasang pada sistem sebenar.

**Halangan:** repositori mengandungi fail integrasi Libra, tetapi bukan Code.gs teras terkini. Sandaran projek lebih lama dan tidak melaksanakan endpoint pantas yang digunakan oleh antaramuka sekarang. Jangan menggantikan backend semasa dengan sandaran lama. Dapatkan Code.gs yang sedang dideploy sebelum meneruskan integrasi pelayan.

## Integrasi pelayan yang perlu dipadankan

1. Tambah `penempatan` dan `rak` dalam skema buku, senarai medan yang dibenarkan dan sanitasi. Jangan menggunakan `catatan` untuk menyimpan lokasi.
2. Migrasi secara append-only; tambah dua header yang belum ada di hujung sheet, simpan data/baris/ID/formula lama, dan elakkan header pendua. Migrasi mesti selamat diulang.
3. `add_book_fast`, tambah/import dan kemaskini mesti menulis mengikut nama header sebenar. Partial update cover tidak boleh memadam lokasi sedia ada. Nilai kosong mesti boleh digunakan untuk mengosongkan rak.
4. `baca_semua`, `baca_buku_public`, indeks dan butiran buku mesti memulangkan kedua-dua medan. Jangan dedahkan maklumat peminjam melalui OPAC.
5. Import ke rekod pelupusan perlu menyimpan penempatan sebagai maklumat sejarah. Penempatan tidak menentukan bahawa buku masih tersedia untuk dipinjam.
6. Bersihkan cache selepas migrasi/tulisan. Uji dengan salinan Sheets dan deployment ujian: daftar → muat semula → edit → muat semula → OPAC → import/eksport → pelupusan. Padankan Google Apps Script dahulu, kemudian antaramuka.

## Pengesahan yang sudah dijalankan

`node tests/penempatan.frontend.test.cjs` menjalankan 11 semakan fungsi dengan DOM/API simulasi sambil menilai semua JavaScript inline sebenar. Ia meliputi borang aktif, payload daftar pantas, edit, carian, penapis sebelum pagination, pengekalan penapis antara halaman, OPAC awam, hasil imbasan, import lama/baharu, CSV, nilai kosong dan escaping HTML.

Semakan visual pelayar belum dijalankan: executable Chromium tidak tersedia dan muat turun disekat. Ujian DOM simulasi tidak membuktikan susun atur telefon. Tiada akses langsung ke Sheets, ujian auth produksi atau deployment dijalankan. Pengesahan simpan/muat semula pada backend terkini masih diperlukan.

## Pratonton

Pratonton HTML menggunakan data contoh dan simpanan sementara dalam tab. Ia tidak menghubungi sistem sebenar. Gunakan untuk menilai pengisian tempat dan rak, bukan untuk mengesahkan bahawa rekod produksi sudah berubah.

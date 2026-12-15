# SMARTLIB — Penempatan buku v2

Penempatan wajib diisi semasa Daftar Bahan. Medan ini menerima teks bebas dengan cadangan daripada lokasi buku yang sudah disimpan. Tiada senarai kelas tetap: nama seperti “Tahun 2 Cempaka”, “Tahun 3 Melur 2027” atau lokasi baharu boleh ditaip terus. Rak / Lokasi Khusus ialah pilihan.

## Sunting terus dalam Rekod Perolehan

Setiap baris buku mempunyai butang Edit penempatan di bawah judul. Butang ini membuka penempatan dan rak pada baris yang sama. Simpan menghantar dua medan lokasi sahaja; Batal tidak mengubah data. Jika simpan gagal, nilai asal dikekalkan dan input boleh dicuba semula. Klik Simpan berulang tidak menghantar permintaan serentak untuk buku yang sama.

Nama kelas yang berubah pada tahun baharu boleh disunting untuk buku berkenaan. Tiada pertukaran nama automatik pada semua buku. Cadangan lokasi dan penapis diperoleh daripada data tersimpan, dengan perbezaan huruf besar/kecil dan ruang berlebihan diseragamkan dalam borang.

## Rekod dan carian

- Lokasi dipaparkan di bawah judul tanpa menambah kolum jadual.
- Penapis penempatan digunakan sebelum pagination dan dikekalkan antara halaman serta selepas edit.
- Carian, OPAC awam/dalaman, indeks buku, hasil imbasan, import dan CSV menyertakan `penempatan` serta `rak`.
- Rekod lama dikekalkan kosong dan dipaparkan Belum ditetapkan. Import fail lama masih diterima; pendaftaran baharu melalui kedua-dua API daftar mewajibkan penempatan.
- Penempatan ialah tempat simpanan biasa. Pinjaman dan status pelupusan kekal berasingan. Sejarah pelupusan menerima salinan penempatan semasa pelupusan disahkan.

## Code.gs yang dibekalkan

Backend telah dipadankan dengan fail Code.gs yang dibekalkan pengguna, termasuk `add_book_fast`, sanitasi, indeks, carian pelayan, OPAC dan kemaskini separa. Kod backend disampaikan sebagai fail berasingan dalam chat, bukan diterbitkan ke repositori awam. Ujian backend boleh menggunakan salinan fail itu melalui pemboleh ubah `SMARTLIB_CODE_GS_PATH`.

Login/sesi, konfigurasi spreadsheet, cover, ISBN, tempahan dan modul sedia ada dikekalkan. Perubahan belum dideploy ke sistem sebenar.

## Urutan pemasangan dan penerimaan

1. Simpan sandaran Code.gs dan spreadsheet semasa. Gunakan salinan spreadsheet untuk ujian dahulu.
2. Padankan fail Code.gs baharu dengan projek Apps Script sedia ada; kekalkan fail integrasi Libra yang berasingan.
3. Jalankan `migrasiPenempatan()` pada salinan ujian. Fungsi ini hanya menambah header yang belum ada, mengekalkan baris buku lama dan boleh diulang. Ia berhenti jika header id tiada atau nama header berulang/kosong.
4. Uji backend dengan antaramuka branch draf: cuba daftar tanpa penempatan (mesti ditolak), daftar nama kelas baharu dengan rak kosong, muat semula, edit penempatan terus pada senarai, muat semula, cari/tapis, OPAC, CSV dan aliran pelupusan.
5. Sahkan layout telefon dan hasil simpan/muat semula sebelum mengemas kini deployment sebenar. Deployment backend perlu menyokong medan baharu sebelum antaramuka produksi dikemas kini. Jangan jalankan `setupAwal()` untuk naik taraf ini.

## Pengesahan

- `node tests/penempatan.frontend.test.cjs`: 14 semakan menggunakan semua JavaScript inline sebenar dengan DOM/API simulasi. Meliputi medan wajib, nama kelas bebas, edit terus/cancel/gagal/klik berulang, carian, pagination, OPAC, scan, import, CSV dan escaping HTML.
- `SMARTLIB_CODE_GS_PATH=/path/to/Code.gs node tests/penempatan.backend.test.cjs`: 11 semakan menggunakan Code.gs sebenar dengan Spreadsheet/Cache/Lock simulasi. Meliputi migrasi berulang tanpa ubah data lama, susunan header, daftar wajib, simpan/baca/edit separa, OPAC/indeks/carian, pagination, import, cache, sejarah pelupusan dan kawalan sesi.
- Pratonton kendiri telah diperiksa sintaks, permulaan dan pendaftaran simulasinya. Datanya ialah contoh dan simpanan sementara dalam tab.

Ujian ini tidak menggantikan pengesahan pada Apps Script/Sheets sebenar. Semakan visual browser belum dijalankan kerana executable Chromium tiada dan muat turun disekat. Tiada deployment atau penghantaran email dilakukan dalam ujian.

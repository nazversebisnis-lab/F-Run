F-RUN — PROYEK AWAL APLIKASI LARI

ISI:
- index.html: halaman aplikasi
- style.css: desain dark premium biru-ungu-merah
- app.js: navigasi, GPS tracking, penghitungan jarak/waktu/pace, simpan riwayat lokal
- OpenStreetMap + Leaflet: peta jalan asli
- manifest.json + sw.js: dukungan instalasi PWA dan cache dasar

CARA MENJALANKAN:
1. Upload seluruh isi folder ini ke hosting HTTPS (misalnya Netlify).
2. Buka URL situs dari Chrome Android.
3. Izinkan lokasi saat menggunakan fitur Lari.
4. Pilih menu Chrome > Tambahkan ke layar utama / Install app.

CATATAN PENTING:
- Ini adalah build awal PWA yang dapat dipasang dari browser, BUKAN file APK native.
- GPS memerlukan izin lokasi dan koneksi HTTPS. Pelacakan saat layar mati/background belum dijamin oleh browser.
- Riwayat saat ini disimpan di localStorage perangkat. Jangan hapus data browser sebelum backend cloud dihubungkan.
- Login, sinkronisasi cloud, feed, komentar, pengikut/mengikuti, leaderboard online, dan notifikasi pengguna sekitar belum aktif. Itu memerlukan proyek Supabase dan konfigurasi kredensial.
- Peta dasar menggunakan OpenStreetMap; informasi elevasi/kemiringan belum ditambahkan.
- Untuk penggunaan publik, siapkan kebijakan privasi, aturan penggunaan tile peta, dan konfigurasi keamanan database.

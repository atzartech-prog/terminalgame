# Hacker Terminal Adventure

Game petualangan bertema peretas (*hacker cyberpunk*) berbasis grid di atas jaringan digital. Dibuat menggunakan HTML5 Canvas, Vanilla CSS, dan JavaScript Murni (tanpa framework, tanpa pustaka eksternal).

## 📂 Struktur File
Proyek diletakkan pada folder unduhan internal ponsel Anda agar mudah diakses:
* **[index.html](file:///data/data/com.termux/files/home/storage/downloads/gameterminal/index.html)**: Struktur GUI, layout HUD (Heads-Up Display) bergaya neon, konsol log terminal waktu nyata, dan overlay status.
* **[style.css](file:///data/data/com.termux/files/home/storage/downloads/gameterminal/style.css)**: Gaya styling cyberpunk, efek monitor CRT tabung (scanline & flicker), animasi glitch teks, serta bar status responsif.
* **[game.js](file:///data/data/com.termux/files/home/storage/downloads/gameterminal/game.js)**: Logika game loop (`requestAnimationFrame`), generator jaringan grid, bot Antivirus (AI mengejar), patroli scanner IDS, sintesis audio beeps (`Web Audio API`), efek partikel neon, dan penyimpanan skor tertinggi (`localStorage`).

## 🎮 Cara Bermain & Navigasi

### Kontrol Keyboard:
* **Bergerak (Navigasi Grid)**: Gunakan tombol **W / A / S / D** atau **Tombol Arah Panah** (Atas, Bawah, Kiri, Kanan).
* **Memulai Bypass (Retas Server)**: Berdiri di sel dekat/samping Target Server (kotak Cyan), lalu tekan tombol **Space** (Spasi).
* **Interaksi Loading Screen**: Tekan **Enter** pada menu utama untuk meluncurkan payload grid.
* **Pause / Menu**: Tekan **Esc** (Escape) untuk menghentikan sementara permainan atau melanjutkan.

### Elemen Permainan:
1. **Hacker Node (Segitiga Hijau)**: Karakter Anda di dalam sistem.
2. **Target Server (Kotak Cyan dengan Rak)**: Meretas server ini akan memberikan 100 poin. Retas semua server untuk naik ke level berikutnya.
3. **Data Packet (Wajik Cyan Berputar)**: Ambil ini untuk memulihkan **Energy (NRG)** sebesar 25% dan menambah skor 15 poin.
4. **Firewall (Kotak Merah Garis Silang)**: Tembok statis yang menghalangi pergerakan peretas.
5. **Antivirus Bot (Lingkaran Merah dengan Tanduk)**: Bot patroli yang mencari Anda. Jika Anda berada di dekatnya atau membunyikan alarm, bot ini akan langsung mengejar posisi Anda. Menyentuhnya akan mengurangi HP sebesar 25% dan membatalkan proses peretasan.
6. **IDS Scanner Node (Sensor Radar Jingga)**: Sensor diam yang terus memindai garis horizontal (row) atau vertikal (col). Blinking kuning menunjukkan pengisian daya, merah tebal menunjukkan laser aktif. Jika Anda melintasi laser merah aktif, **Alarm IDS akan berbunyi selama 6 detik**, melipatgandakan kecepatan gerak Antivirus untuk memburu Anda!

## 🚀 Cara Menjalankan Game

### Metode A: Membuka Langsung via File Manager
1. Buka aplikasi **File Manager** di ponsel Anda.
2. Buka folder **Download** -> **gameterminal**.
3. Klik file `index.html` dan buka dengan browser favorit Anda (Chrome, Firefox, dll.).

### Metode B: Menjalankan Server Lokal dari Termux (Rekomendasi)
Agar fitur Web Audio API berjalan optimal dan aman dari batasan keamanan browser:
1. Jalankan perintah di bawah pada aplikasi Termux:
   ```bash
   cd /data/data/com.termux/files/home/storage/downloads/gameterminal
   python -m http.server 8000
   ```
2. Buka browser HP Anda dan akses alamat:
   ```
   http://localhost:8000
   ```
3. Tekan tombol **BOOT UP GRID** (atau tekan **Enter**) untuk mulai bermain!

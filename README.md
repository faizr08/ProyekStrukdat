# Navigasi Multi-Tujuan

Aplikasi web peta untuk merencanakan perjalanan dengan satu titik awal dan
banyak tujuan. Aplikasi ini dibuat sebagai Final Project II mata kuliah
Struktur Data.

Selain perencanaan rute, aplikasi menyediakan fitur **titik temu berimbang**
untuk tiga orang. Fitur tersebut membandingkan jarak jalan dari setiap rumah ke
sejumlah kandidat lokasi, lalu memilih kandidat yang membatasi jarak perjalanan
terjauh.

## Fitur

- Peta interaktif MapLibre GL JS dengan gaya Liberty OpenFreeMap yang berwarna.
- Tampilan peta 2D dan mode 3D.
- Sorotan jalan utama yang dapat dinyalakan atau dimatikan.
- Patokan bernama dari OpenStreetMap, seperti SPBU, rumah sakit, kantor
  pemerintahan, universitas, museum, dan situs bersejarah.
- Pencarian lokasi menggunakan Nominatim.
- Penambahan titik dengan klik peta atau memilih hasil pencarian.
- Satu titik awal dan banyak titik tujuan; titik dapat dihapus dan tujuan dapat
  diurutkan ulang.
- Perhitungan rute jalan, jarak, estimasi waktu, dan jarak/waktu setiap ruas
  menggunakan OSRM.
- Pengurutan tujuan otomatis dengan greedy nearest-neighbor.
- Pencarian titik temu berimbang untuk tiga rumah berdasarkan jarak jalan.
- Animasi garis rute dan marker yang bergerak mengikuti rute.
- Analisis graph BFS, DFS, dan Dijkstra.

## Menjalankan Aplikasi

Aplikasi ini tidak memerlukan proses build atau instalasi package. Jalankan
server HTTP lokal dari direktori proyek:

```bash
python3 -m http.server 8000
```

Kemudian buka `http://localhost:8000` di browser. Jangan membuka `index.html`
langsung sebagai file lokal karena aplikasi menggunakan JavaScript modules.
Akses internet diperlukan untuk memuat peta, mencari lokasi, dan menghitung
rute.

Untuk menjalankan pengujian graph dan helper routing, buka
`http://localhost:8000/tests.html`. Halaman tersebut menampilkan hasil pengujian
langsung di browser.

## Menggunakan Rute Multi-Tujuan

1. Pilih **Titik Awal**, lalu klik lokasinya di peta atau cari dan pilih lokasi.
2. Pilih **Tujuan**, kemudian tambahkan satu atau beberapa tujuan dengan cara
   yang sama.
3. Jika perlu, gunakan tombol naik/turun pada daftar untuk mengubah urutan
   tujuan atau tombol hapus untuk menghapus titik.
4. Tekan **Jalankan**. Garis rute ditampilkan pada peta dan panel menampilkan
   jarak, estimasi waktu, jumlah tujuan, serta rincian tiap ruas.
5. Gunakan **Putar Rute** untuk melihat animasi perjalanan. Tombol **Bandingkan**
   membandingkan urutan saat ini dengan urutan greedy dan menerapkan urutan
   greedy tersebut.

Sorotan jalan utama, patokan OpenStreetMap, dan tampilan 3D diatur dari bagian
**Tampilan Peta**. Patokan peta dapat diklik untuk membuka tautan lokasinya di
OpenStreetMap.

## Mencari Titik Temu Berimbang

1. Tekan **Tandai rumah**.
2. Tandai rumah orang pertama, kedua, dan ketiga dengan mengeklik peta. Saat
   mode pemilihan aktif, lokasi juga dapat dicari dan dipilih dari hasil
   pencarian.
3. Setelah tiga rumah ditandai, tekan **Hitung titik temu**.
4. Peta menampilkan ketiga rumah dan kandidat titik temu. Panel menampilkan
   jarak jalan dari setiap rumah, jarak terjauh, serta rentang jarak.
5. Hapus rumah dari daftar atau gunakan **Reset rumah** untuk memulai ulang.

### Cara menentukan titik yang adil

Aplikasi membuat kisi kandidat koordinat di dalam area yang dibatasi oleh
ketiga rumah, lalu menambahkan titik pusat geografis. OSRM menghitung jarak
jalan dari setiap rumah ke setiap kandidat. Kandidat dipilih dengan urutan
kriteria berikut:

1. Meminimalkan jarak jalan **terjauh** di antara ketiga orang (minimax).
2. Jika jarak terjauh sama, memilih kandidat dengan rentang jarak
   terpendek.
3. Jika masih sama, memilih kandidat dengan jumlah jarak total terpendek.

Dengan demikian, prioritasnya adalah agar tidak ada satu orang yang harus
menempuh perjalanan jauh secara tidak seimbang. Jarak tiap orang tetap
ditampilkan agar hasilnya dapat dibandingkan.

**Catatan:** hasil merupakan kandidat koordinat terbaik dari kisi yang diuji,
bukan jaminan optimum matematis untuk semua titik yang mungkin dan bukan
rekomendasi tempat umum tertentu. Ketersediaan jalan serta hasil snapping ke
jaringan jalan bergantung pada data dan layanan OSRM.

## Algoritma dan Perhitungan

- **Graph adjacency matrix** menyimpan hubungan antar titik perjalanan.
- **Haversine** menghitung jarak garis lurus antar koordinat sebagai bobot graph
  untuk fitur analisis.
- **BFS** menelusuri graph secara melebar; **DFS** menelusuri secara mendalam.
- **Dijkstra** menghitung jarak terpendek pada graph yang digunakan oleh
  analisis. Hasil analisis ini berbasis jarak garis lurus, bukan kondisi jalan.
- **Greedy nearest-neighbor** menggunakan matriks jarak jalan OSRM. Dari titik
  saat ini algoritma memilih tujuan tersisa dengan jarak jalan paling dekat,
  lalu mengulangi proses sampai semua tujuan terurut. Ini heuristik dan tidak
  menjamin urutan global paling pendek.
- **Titik temu minimax** menguji kandidat lokasi menggunakan jarak jalan OSRM
  dan memilih kandidat dengan biaya perjalanan terburuk paling kecil.

## Sumber Data dan Batasan

- **Peta dan jalan:** gaya Liberty dan tile OpenFreeMap/OpenMapTiles.
- **Data peta dan patokan:** OpenStreetMap. Atribusi peta ditampilkan pada
  kontrol atribusi di peta.
- **Rute, waktu, dan matriks jarak jalan:** OSRM publik.
- **Pencarian nama lokasi:** Nominatim.

Patokan yang ditampilkan mengikuti data POI yang tersedia pada tile peta. Tidak
semua tempat memiliki nama atau tercatat di OpenStreetMap, sehingga daftar
patokan tidak selalu lengkap. Waktu tempuh OSRM merupakan estimasi dan tidak
mencakup kondisi lalu lintas langsung.

Layanan publik dapat membatasi permintaan atau sewaktu-waktu tidak tersedia.
Aplikasi ini ditujukan untuk demonstrasi akademik, bukan untuk penggunaan
produksi dengan trafik tinggi.

## Struktur Proyek

```text
.
├── index.html
├── tests.html
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   ├── config.js
│   ├── graph.js
│   ├── meeting.js
│   ├── map.js
│   ├── routing.js
│   └── ui.js
└── assets/
    ├── demo.mp4
    └── image.png
```

- `js/app.js` mengatur state titik, interaksi, pengurutan tujuan, dan alur rute.
- `js/graph.js` berisi graph, Haversine, BFS, DFS, Dijkstra, dan greedy.
- `js/meeting.js` membuat kandidat titik temu dan memilih kandidat minimax.
- `js/routing.js` membangun permintaan OSRM dan memformat jarak/waktu.
- `js/map.js` mengatur peta, layer jalan/POI, marker, rute, dan animasi.
- `js/ui.js` mengatur panel, daftar titik, hasil rute, dan kontrol fitur.

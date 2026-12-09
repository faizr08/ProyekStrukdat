# Navigasi Multi-Tujuan

Aplikasi web navigasi dengan satu titik awal dan banyak titik tujuan, dibuat untuk
Final Project II mata kuliah Struktur Data.

Pengguna dapat mencari lokasi, menaruh titik awal dan tujuan di peta, mengurutkan
tujuan secara manual atau otomatis dengan greedy nearest-neighbor, lalu menghitung
rute jalan menggunakan OSRM. Hasil rute ditampilkan sebagai garis di peta beserta
jarak dan estimasi waktu per ruas.


## Fitur

- Peta MapLibre GL JS dengan gaya terang OpenFreeMap, default 2D dan bisa diubah ke 3D.
- Pencarian lokasi melalui Nominatim.
- Satu titik awal dan banyak titik tujuan.
- Tambah titik lewat klik peta atau hasil pencarian.
- Hapus titik dan ubah urutan tujuan secara manual.
- Perhitungan rute jalan OSRM dengan garis rute dan auto-zoom.
- Total jarak, estimasi waktu, serta jarak/waktu tiap ruas.
- Tombol urutkan tujuan otomatis dengan greedy nearest-neighbor.
- Animasi panel, marker, dan garis rute.
- Animasi marker mengikuti rute.
- Analisis graph BFS, DFS, dan Dijkstra.

## Algoritma

- **Graph adjacency matrix** dibangun dari titik perjalanan.
- **Haversine** dipakai sebagai bobot jarak garis lurus untuk analisis graph.
- **BFS** menelusuri graph secara melebar dari titik awal.
- **DFS** menelusuri graph secara mendalam dari titik awal.
- **Dijkstra** menghitung jarak terpendek dari titik awal.
- **Greedy nearest-neighbor** memakai matriks jarak jalan OSRM untuk memilih
  tujuan terdekat berikutnya sampai semua tujuan terurut.

Urutan manual tetap tersedia. Tombol urutkan otomatis menghitung ulang urutan
tujuan saat ditekan, lalu rute dapat dijalankan dengan tombol **Jalankan**.

## Sumber Data

- Peta dan gaya: OpenFreeMap (`https://tiles.openfreemap.org`)
- Rute, jarak, dan matriks jarak: OSRM (`https://router.project-osrm.org`)
- Pencarian lokasi: Nominatim (`https://nominatim.openstreetmap.org`)

Layanan publik tersebut memiliki batas pemakaian wajar. Aplikasi ini ditujukan
untuk demonstrasi akademik, bukan untuk produksi dengan trafik tinggi.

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
│   ├── map.js
│   ├── routing.js
│   └── ui.js
└── assets/
    └── image.png
```

- `js/app.js` mengatur state titik, urutan greedy, dan alur perhitungan rute.
- `js/graph.js` berisi graph, BFS, DFS, Dijkstra, dan greedy nearest-neighbor.
- `js/routing.js` berisi pemanggilan OSRM serta format jarak dan waktu.
- `js/map.js` mengatur peta, marker, layer graph, layer rute, dan animasi.
- `js/ui.js` mengatur panel, daftar titik, hasil analisis, dan ringkasan rute.

## Catatan

- Analisis BFS/DFS/Dijkstra memakai jarak garis lurus.
- Rute dan greedy memakai jarak jalan dari OSRM.
- Animasi mengikuti geometri rute yang sedang ditampilkan.
- Jika titik diubah, rute lama otomatis dihapus agar tidak menampilkan data basi.

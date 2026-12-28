---
sessionId: session-261226-222540-1kg3
---

# Ruang Lingkup

### Tujuan
Buat menu **Utility Map** VALORANT sesuai BRD terlampir: filter tim, map, side, agent, pemain, skill, dan patch; heatmap posisi cast dengan slider detik ronde; bukti ronde saat titik dipilih; serta **Add to plan** sementara. Semua UI berbahasa Inggris dan jelas berlabel **Sample data**.

Data sepenuhnya sintetis dari backend, bukan data GRID atau turunannya. Titik dan arah menunjukkan pemain saat cast, bukan lokasi jatuh skill. Tidak membuat menu lain, integrasi GRID, ETL, penyimpanan database, atau Game Plan lengkap.

# Desain Teknis

### Pendekatan
- `frontend/app/page.tsx` saat ini hanya halaman pembuka; tambahkan tautan ke `/utility-map`. Pertahankan jalur internal Next.js → FastAPI seperti `frontend/app/api/health/route.ts`; backend melakukan filter dan perhitungan.
- Karena belum ada aset minimap atau kalibrasi, gunakan latar peta skematis sintetis yang diberi label **Illustrative map — not calibrated**. Koordinat dan arah contoh tidak diklaim sebagai posisi sebenarnya di map VALORANT.
- Gunakan `react-konva` dan `konva` dengan komponen client-only tanpa SSR. Heatmap menggunakan intensitas jumlah cast per sel, titik dapat diklik, dan arah cast per kejadian ditampilkan tanpa menggambarkan lintasan atau titik jatuh. Sediakan juga daftar titik yang dapat diakses dengan keyboard.
- **Add to plan** menyimpan snapshot filter, titik, hitungan, dan ID ronde bukti dalam `sessionStorage`; tampilkan daftar ringkas dan opsi hapus. Simpan hanya sampai tab ditutup, bukan Game Plan permanen.

### Data dan kontrak
- Fixture Python di backend meniru tabel konseptual BRD `games` (series, tim, map, patch, pemenang), `rounds` (nomor, side tiap tim, pemenang, plant, waktu), `positions` (ronde, detik, pemain, x, y), dan `ability_casts` (ronde, detik, pemain, skill, posisi, arah). Tambahkan ID relasi dan atribut tim/agent seperlunya; ini adalah contoh struktur, bukan skema resmi GRID. Koordinat dinormalisasi ke bidang contoh; fixture mencakup ronde tanpa cast dan beberapa cast dalam satu ronde.
- `GET /utility-map/filters` menyediakan pilihan filter; `GET /utility-map` menerima `team`, `map`, `side`, `agent`, `player`, `skill`, `patch`, dan `second`, lalu mengembalikan total ronde, sel/titik heatmap, cast dengan arah, serta daftar bukti berisi ID match, nomor ronde, pemain, skill dan detik. Tim dan map wajib; filter lainnya mendukung semua nilai. Next.js meneruskan query dan status respons melalui `/api/utility-map` dan `/api/utility-map/filters`.
- Penyebut `y` adalah jumlah ronde unik sesuai tim, map, side, patch dan partisipasi pemain/agent terpilih, termasuk ronde tanpa cast. Pembilang `x` adalah ronde unik yang memenuhi penyebut dan memiliki cast oleh pemain/agent terpilih, dengan skill terpilih di titik/sel tersebut dari detik 0 sampai nilai slider inklusif; beberapa cast dalam ronde yang sama dihitung sekali. Tampilkan `x of y rounds` dan jelaskan cakupannya; `0 of 0 rounds` tidak menghasilkan persentase.
- Saat filter atau waktu berubah, bersihkan pilihan titik yang tidak lagi berlaku; tangani hasil kosong dan backend tidak tersedia tanpa menampilkan bukti lama sebagai hasil baru.

### Berkas utama
- `backend/app/main.py`, `backend/app/utility_map.py`, `backend/app/sample_utility.py`: route, logika dan fixture sintetis.
- `frontend/app/page.tsx`, `frontend/app/utility-map/`, `frontend/app/api/utility-map/`, `frontend/package.json`, `frontend/package-lock.json`: navigasi, UI, proxy dan dependensi peta.
- `backend/tests/` dan `README.md`: pengujian hitungan serta petunjuk penggunaan dan batasan data/peta contoh.

```mermaid
graph LR
Browser --> NextJS --> FastAPI --> FixtureSintetis
```

# Validasi

- Uji filter, batas slider inklusif, partisipasi, ronde tanpa cast, beberapa cast dalam ronde yang sama, filter tanpa hasil, dan konsistensi jumlah terhadap bukti unik.
- Build dan jalankan Compose; periksa navigasi, label, filter, heatmap dan arah, pemilihan titik, respons error serta penyimpanan dan penghapusan rencana sementara, termasuk setelah refresh tab. Pastikan `/api/health` tetap berfungsi dan tidak ada data GRID atau rahasia yang ditambahkan.

# Delivery Steps

### ✓ Step 1: Sediakan data contoh dan API Utility Map
FastAPI menyediakan filter, heatmap, dan bukti dari fixture sintetis.

- Tambahkan struktur contoh mengikuti tabel BRD dan relasi yang dibutuhkan di `backend/app/sample_utility.py`.
- Implementasikan endpoint dan hitungan ronde unik di `backend/app/main.py` dan `backend/app/utility_map.py`.
- Uji kombinasi filter, slider, ronde tanpa cast, duplikasi ronde, dan hasil kosong.

### ✓ Step 2: Bangun navigasi dan heatmap Utility Map
Pengguna dapat membuka menu, memfilter, dan memilih titik pada peta contoh.

- Tambahkan route Next.js, proxy API, dependensi `react-konva`/`konva`, dan tautan dari halaman awal.
- Buat filter, slider, latar skematis berlabel, heatmap posisi dan arah cast, serta daftar titik yang dapat diakses keyboard.
- Verifikasi label, perubahan filter, hasil kosong, error backend, dan build Compose.

### ✓ Step 3: Tampilkan bukti dan simpan temuan sementara
Titik terpilih menampilkan bukti ronde dan dapat ditambahkan ke rencana sementara.

- Tampilkan `x of y rounds`, cakupan hitungan, dan daftar match/ronde beserta detik bukti untuk titik terpilih.
- Simpan snapshot temuan di `sessionStorage`; tampilkan daftar ringkas dan opsi hapus.
- Uji pemilihan, refresh tab, penghapusan, dan tidak adanya bukti kedaluwarsa setelah filter berubah; dokumentasikan batasan di `README.md`.
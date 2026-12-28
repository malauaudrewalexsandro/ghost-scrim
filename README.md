# Ghost Scrim — VALORANT

Aplikasi Ghost Scrim untuk VALORANT menggunakan frontend Next.js, backend FastAPI, dan PostgreSQL melalui Docker Compose. Saat ini tersedia prototipe Utility Map dengan data contoh sintetis; belum ada menu lain, integrasi GRID/AI, ETL, atau skema bisnis.

Dokumen acuan yang dimaksud adalah `BRD Ghost Scrim Scouting & Draft LoL – BRD Valorant (1).pdf`. PDF tersebut tidak disalin ke repositori; `docs/BRD.pdf` belum tersedia.

## Prasyarat

- Docker Desktop dengan Docker Compose v2.

## Menjalankan aplikasi

Salin konfigurasi contoh ke file environment lokal:

```powershell
Copy-Item .env.example .env
```

Nilai dalam `.env.example` hanya untuk pengembangan lokal. Ganti password lokal sebelum digunakan pada lingkungan bersama dan jangan pernah menaruh API key atau kredensial sungguhan pada file contoh.

Bangun dan mulai semua layanan:

```text
docker compose up --build -d
```

Alamat dan pemeriksaan layanan:

| Layanan | Alamat / pemeriksaan |
| --- | --- |
| Frontend | `http://localhost:3000` |
| Utility Map | `http://localhost:3000/utility-map` |
| Health melalui frontend | `http://localhost:3000/api/health` |
| Backend FastAPI (jaringan internal Compose) | `GET /health` |
| PostgreSQL | Hanya tersedia pada jaringan internal Compose; port tidak dipublikasikan ke host |

Route Next.js `/api/health` meneruskan permintaan ke FastAPI. Endpoint backend menjalankan `SELECT 1` untuk memastikan koneksi PostgreSQL berfungsi. API Utility Map juga diteruskan melalui `/api/utility-map/filters` dan `/api/utility-map`; browser tidak mengakses FastAPI secara langsung.

## AI coach (Coach Ghost)

Asisten mengambang di semua menu. Penjelasan menu memakai teks tetap (tanpa token); **Analisis**, **Saran**, **What if**, dan chat mengirim request ke OpenRouter.

1. Buat file `.env.openrouter` di folder utama (diabaikan Git, jangan dibagikan), lalu isi `OPENROUTER_API_KEY=`. `OPENROUTER_MODEL=` opsional. Tanpa file ini aplikasi tetap jalan, hanya jawaban AI yang mati.
2. Jalankan `docker compose up -d --build`.

API key hanya dibaca backend. Yang dikirim ke model adalah ringkasan hitungan tim/map dan isi layar, bukan `grid.json`, dan hanya ke penyedia zero-data-retention. Endpoint coach belum memakai login, jadi pasang batas kredit pada key dan jangan buka aplikasi ke publik.

## Utility Map dan batasan data contoh

- Semua pertandingan, tim, pemain, posisi, arah, dan cast dibuat sintetis di backend. Data ini bukan data GRID, ekspor GRID, atau turunan data GRID.
- `x of y rounds` menghitung ronde unik: `y` mencakup ronde yang sesuai tim, map, side, patch, dan partisipasi agent/pemain yang dipilih, termasuk ronde tanpa cast. `x` adalah ronde unik dengan cast yang cocok pada sel terpilih sampai detik slider secara inklusif; beberapa cast di ronde yang sama tetap dihitung sebagai satu ronde.
- Gambar minimap, callout, kalibrasi koordinat, dan ikon agent/ability diambil saat runtime dari [valorant-api.com](https://valorant-api.com) (API komunitas, tidak resmi, tanpa API key). Backend mengambil metadata, browser memuat gambar dari `media.valorant-api.com`. Posisi cast contoh ditempatkan pada callout map. Jika layanan tidak bisa diakses, peta tampil skematis.
- Penempatan data contoh **bukan** uji kalibrasi GRID. Koordinat GRID tetap harus diuji terhadap minimap sebelum dipakai.
- Titik menandai posisi pemain saat cast dan panah hanya menunjukkan arah cast; keduanya tidak menunjukkan lintasan atau lokasi jatuh ability.
- **Add to plan** menyimpan snapshot temuan di `sessionStorage` untuk tab browser saat ini. Snapshot bertahan saat halaman di-refresh dalam tab yang sama, tetapi bukan Game Plan permanen atau penyimpanan database dan berakhir saat sesi tab ditutup.

Periksa status container dan backend:

```text
docker compose ps
docker compose exec backend python -c "import urllib.request; print(urllib.request.urlopen('http://127.0.0.1:8000/health').read().decode())"
docker compose exec postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Hentikan layanan tanpa menghapus data database:

```text
docker compose down
```

PostgreSQL menggunakan volume bernama `postgres_data`, sehingga datanya bertahan saat container dibuat ulang. Perintah `docker compose down -v` juga menghapus volume tersebut secara permanen.

## Aturan data dan commit

- Jangan masukkan data GRID, ekspor, arsip, dataset, atau data turunannya ke Git. Simpan data tersebut di luar direktori repositori; aturan `.gitignore` adalah perlindungan tambahan, bukan pengganti pemeriksaan sebelum commit.
- API key dan kredensial sungguhan tidak boleh berada di source code, file contoh, image, maupun commit. Simpan konfigurasi lokal pada `.env` yang diabaikan Git dan gunakan penyimpanan secret khusus untuk deployment.
- Direktori `.idea/` dan `.junie/` tidak diabaikan secara keseluruhan agar konfigurasi proyek bersama dapat ditinjau sebagai bukti penggunaan JetBrains. Workspace IDE dan beberapa file pengaturan lokal umum diabaikan; periksa isi setiap file konfigurasi yang akan di-commit karena aturan nama file tidak dapat mendeteksi semua rahasia.
- Sebelum commit, periksa `git status --short` dan `git diff --cached --name-only`; pastikan tidak ada data, secret, atau file environment lokal yang ikut terpilih.

## Lisensi

Proyek ini didistribusikan di bawah lisensi MIT; lihat [LICENSE](LICENSE).
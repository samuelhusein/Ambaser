# Desain Ambaser

Catatan ini menjelaskan logo dan tema, supaya perubahan berikutnya tidak mulai dari nol.

## Logo

Satu garis yang membentuk huruf A. Garisnya berangkat, berbalik, lalu pulang ke kaki pertama. Browser juga begitu: buka halaman, lalu tekan Back.

- Ikon app: putih di atas hijau `#047651`, seperti rambu petunjuk arah di jalan Indonesia. Bagian atas sedikit lebih terang daripada bagian bawah.
- Di halaman pilih profil dan di situs, garisnya memakai warna profil atau tema yang aktif.
- Garisnya selalu satu warna. Dua warna atau tambahan titik membuatnya terlihat seperti beberapa benda yang disatukan.
- Sumber gambar: `assets/icon.svg`.

## Tema

Setiap tema punya tiga warna gradien dan satu aksen, ditulis dalam OKLCH. Terang-gelapnya sama di semua tema. Yang berbeda hanya rona dan kepekatannya.

| | Warna 1 | Warna 2 (tengah) | Warna 3 |
|---|---|---|---|
| Mode terang | 92,5% | 89,5% | 94,5% |
| Mode gelap | 31,5% | 22,5% | 27,5% |

| Tema | Rona gradien | Aksen |
|---|---|---|
| Graphite (bawaan) | abu-abu dengan sedikit hijau logo | hijau logo |
| Midnight | biru | biru |
| Titanium | abu-abu hangat | pasir |
| Aurora | hijau, biru, ungu | toska |
| Rose Gold | merah muda | merah muda |
| Champagne | kuning ke jingga | emas |
| Emerald | hijau | hijau mint |

Jendela incognito selalu ungu. Tidak ada tema yang memakai ungu sebagai warna utama, jadi incognito tidak tertukar dengan jendela biasa.

### Mengubah atau menambah tema

1. Pakai angka terang-gelap di tabel. Pilih ronanya saja.
2. Tulis baris yang sama di `src/renderer/style.css`, `src/home/home.css`, dan `src/mini-player/mini-player.css`. `npm test` gagal kalau ketiganya berbeda.
3. Salin versi gelapnya ke `docs/style.css`.
4. Pastikan kontras teks dan aksen minimal 4,5:1 di ketiga warna gradien. Sekarang yang terendah 4,6:1.

## Keputusan

- [001. Logo satu garis, dan semua tema dari satu rumus](keputusan/001-logo-satu-garis-dan-tema.md)

# MAENG Overlay Studio — Supabase Login

## Isi folder
- `index.html`: project MAENG Overlay Studio yang sudah ditambahkan pemanggil auth.js.
- `auth.js`: login, register, cek sesi, dan logout memakai Supabase Auth.
- `supabase-config.js`: tempat memasukkan Project URL dan Publishable Key.

## Konfigurasi
1. Buka `supabase-config.js`.
2. Ganti `PASTE_PROJECT_URL_HERE` dengan Project URL dari Supabase.
3. Ganti `PASTE_PUBLISHABLE_KEY_HERE` dengan Publishable Key dari Supabase.
4. Jangan pernah menaruh `service_role` atau secret key di file frontend.

## Supabase Dashboard
1. Authentication → Sign In / Providers → aktifkan Email.
2. Authentication → URL Configuration: masukkan URL website yang di-host ke Site URL dan Redirect URLs.
3. Untuk uji lokal, jalankan melalui local server (contoh VS Code Live Server), jangan mengandalkan membuka file langsung dengan `file://`.

## Catatan
- Jika Confirm email aktif, pengguna perlu mengklik tautan konfirmasi sebelum login.
- Ini menambahkan gerbang login pada halaman studio. Data konfigurasi overlay belum disimpan ke database.
- Parameter `?overlay=...` tetap melewati gerbang login agar Browser Source OBS yang dibuat oleh prototipe ini dapat ditampilkan. Jangan menganggap parameter URL sebagai akses privat.
- Login tidak otomatis menjadikan pengguna admin. Hak admin dan pembayaran harus ditentukan serta diverifikasi di backend dengan kebijakan RLS dan fungsi server.

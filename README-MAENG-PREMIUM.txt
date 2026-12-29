# MAENG Overlay Studio — Premium Overlay Vault

## Fitur yang ditambahkan
- 5 desain Premium yang berbeda: Aurora Flow, Monolith, Turbo Shift, Wild Garden, dan Holo Wave.
- Editor Premium untuk nama channel, warna aksen, scene, teks tambahan, dan logo.
- Link Browser Source disimpan per akun di Supabase dan bisa dibuka/disalin kembali dari daftar link.
- Link overlay Premium melakukan pemeriksaan entitlement di Supabase setiap kali dibuka. Link akan berhenti bekerja saat entitlement kedaluwarsa.
- 4 scene Free dan 5 tema Free yang sudah ada tetap dipertahankan.
- Admin dengan `app_metadata.role = 'admin'` tetap mendapat Premium Lifetime.

## File deploy
Upload semua file berikut ke direktori hosting yang sama:
- `index.html`
- `auth.js`
- `premium-overlays.js` (file baru)
- `payments.js`
- `supabase-config.js`

## Instalasi database
1. Backup database terlebih dahulu.
2. Jalankan seluruh `maeng-payments-setup.sql` di Supabase SQL Editor (termasuk bagian Premium Overlay Vault di akhir file).
3. Pastikan `maeng_entitlements` sudah memiliki entitlement Premium untuk akun uji. Admin perlu memiliki `app_metadata.role = 'admin'` yang ditetapkan dari lingkungan tepercaya.
4. Deploy seluruh file di atas ke folder hosting yang sama.

## Uji coba
1. Login dengan akun Free: empat scene Free tetap dapat dipakai, sedangkan editor Premium terkunci.
2. Login dengan akun Premium aktif: pilih salah satu dari lima desain, ubah detail, lalu klik **Simpan & buat link**.
3. Pastikan link tersimpan muncul di **Link overlay tersimpan**. Gunakan tombol **Buka** atau **Salin** untuk mengaksesnya lagi.
4. Buka link di browser/OBS tanpa login. RPC akan memeriksa apakah entitlement pemilik link masih aktif.
5. Uji akun yang entitlement-nya kedaluwarsa: link Premium harus menampilkan pesan akses tidak aktif.
6. Uji semua lima desain dan empat scene.

## Catatan keamanan dan batasan
- Akses UI di browser bukan batas keamanan. RLS pada `maeng_overlay_configs` membatasi penyimpanan dan daftar link ke pemilik akun yang memiliki entitlement aktif.
- Public overlay route tidak membaca tabel secara langsung. Ia hanya memanggil `maeng_get_premium_overlay`, yang memeriksa entitlement lagi di server database.
- UUID token adalah URL rahasia yang dapat dibagikan; siapa pun yang memiliki link dapat melihat overlay selama entitlement pemiliknya aktif. Jangan memuat data privat ke konfigurasi overlay.
- Data logo disimpan sebagai data URL di kolom JSONB. Untuk file besar atau banyak overlay, pindahkan logo ke Supabase Storage private bucket dan simpan path-nya saja.
- Pembayaran transfer manual tetap memerlukan pemeriksaan mutasi BCA oleh admin sebelum entitlement diberikan.
- Jangan pernah menaruh Supabase `service_role` key di file frontend.
- `supabase-config.js` yang disertakan berisi publishable key yang sudah ada di file sumber. Bila key tersebut pernah dibagikan ke publik dan ingin diganti, rotasi publishable key melalui Supabase sesuai prosedur proyek.

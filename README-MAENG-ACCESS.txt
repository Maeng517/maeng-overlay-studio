MAENG OVERLAY STUDIO — FREE / PREMIUM / ADMIN ACCESS

Isi paket:
- index.html: desain overlay asli tetap dipertahankan; tema Gold Lux, Neon, Horror dikunci untuk Free.
- auth.js: membaca entitlement aktif dari public.maeng_entitlements, menampilkan badge Free/Premium/Admin, dan memberi Premium Lifetime kepada role admin.
- payments.js: pembayaran transfer BCA, unggah bukti, riwayat, dan verifikasi admin (dipertahankan).
- supabase-config.js: konfigurasi project Supabase (publishable key saja).
- maeng-payments-setup.sql: tabel, RLS, RPC verifikasi, dan grants browser-client.

PEMASANGAN
1. Backup file website dan database terlebih dahulu.
2. Upload/replace index.html, auth.js, payments.js, dan supabase-config.js pada folder GitHub Pages yang sama.
3. Buka Supabase SQL Editor dan jalankan maeng-payments-setup.sql. Script memakai CREATE/ALTER IF NOT EXISTS dan DROP POLICY IF EXISTS untuk kebijakan yang dikelolanya. Tetap periksa kebijakan lama sebelum menjalankan pada database produksi.
4. Pastikan akun pemilik diberi app_metadata.role = 'admin' melalui Supabase Dashboard / lingkungan admin terpercaya. Jangan mengatur role admin dari browser.
5. Setelah menetapkan role admin, jalankan ulang blok SQL paling akhir yang mengisi maeng_entitlements untuk semua user admin, atau jalankan ulang seluruh setup SQL.
6. Logout/login ulang dan tes satu akun Free serta akun admin.

PEMBAGIAN AKSES SAAT INI
- Free: Red Cyber dan Clean.
- Premium aktif: Red Cyber, Clean, Gold Lux, Neon, Horror.
- Admin: Premium Lifetime, dashboard admin, tautan Overlay Pribadi MAENGFT (muncul bila overlay.html tersedia di folder hosting).
- Premium member diaktifkan setelah admin menyetujui transaksi melalui RPC maeng_review_payment.
- Akses bulanan/3 bulanan kembali Free setelah active_until lewat.

CATATAN KEAMANAN
- Kunci tema pada UI adalah pembatasan tampilan client-side. Jangan menganggap ini proteksi aset rahasia; file HTML statis dan link Browser Source dapat dibagikan. Data sensitif dan aksi pembayaran tetap wajib dilindungi RLS/RPC.
- Tidak ada service_role key dalam file frontend.
- Verifikasi transfer hanya setelah dana benar-benar terlihat di mutasi BCA.
- Jika ada policy RLS lama dengan nama berbeda, script ini tidak menghapusnya. Audit policy lama agar tidak ada policy permissive yang membuka transaksi.

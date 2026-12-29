MAENG Overlay Studio - update dashboard admin

File yang diperbarui:
- index.html
- auth.js

Cara pasang di GitHub:
1. Buka repository maeng-overlay-studio.
2. Ganti file index.html dengan file index.html dari paket ini.
3. Ganti file auth.js dengan file auth.js dari paket ini.
4. Jangan ubah atau hapus supabase-config.js yang sudah berisi URL dan publishable key Supabase.
5. Commit perubahan, lalu tunggu GitHub Pages selesai deploy.
6. Buka website, logout, lalu login kembali dengan akun admin.

Catatan:
- Dashboard membaca catatan transaksi dari tabel public.transactions.
- Total pendapatan hanya menjumlahkan baris berstatus paid; ini belum menjadi bukti pembayaran gateway sampai webhook backend dipasang.
- Saldo tersedia dan pencairan tetap belum diaktifkan.
- RLS harus tetap aktif di Supabase.

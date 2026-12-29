MAENG — MANUAL BCA PAYMENT PATCH

Files:
- index.html (updated package buttons and payment notice)
- auth.js (initializes payment module after Supabase login)
- payments.js (checkout, proof upload, customer history, admin review)
- maeng-payments-setup.sql (database, RLS, private storage bucket, admin review RPC)

INSTALLATION
1. Run maeng-payments-setup.sql in Supabase SQL Editor.
2. Set the admin role securely in Supabase SQL Editor using the example at the bottom of the SQL file. Replace ADMIN-USER-UUID with the real admin auth.users.id. Never let users set their own app_metadata role.
3. BCA destination is configured as account 4310813562, account holder HERMAWAN. Verify these details in your bank app before publishing.
4. Upload index.html, auth.js, payments.js, and supabase-config.js to the same GitHub Pages directory.
5. Test using a non-admin account: create each plan's pending transaction and upload a test proof. Test admin review using the admin account. Approve only after checking actual BCA account mutation.

ADMIN PREMIUM LIFETIME
- Assign the trusted admin account app_metadata.role=admin first, using the Supabase dashboard or a secure admin environment.
- The SQL script grants every role=admin account a permanent premium_lifetime entitlement (active_until=NULL).
- The auth UI marks admins as Premium Lifetime. Actual overlay feature restrictions must check the entitlement or admin role server-side; never trust only a browser flag.

IMPORTANT SECURITY NOTES
- The BCA account details are configured as provided; verify the account number and holder name before going live.
- Supabase RLS and the maeng_review_payment RPC protect approval; browser UI role checks are not the security boundary.
- Existing transactions table: if it already exists with incompatible constraints or columns, inspect/migrate it before running the SQL. Back up the database first.
- This patch stores a Premium entitlement in public.maeng_entitlements. Existing MAENG feature gating must be wired to this table separately; this patch does not silently assume how premium features are currently enforced.
- Never place a Supabase service_role key in frontend files.

/*
# Lock down quote requests (admin-only access)

## Plain-English summary
Quote requests had access rules written for them, but the lock that enforces those rules was switched off,
so anyone holding the website's public key could read, change or delete every quote. This migration turns
the lock on. Visitors can still submit new quote requests from the website, but only admins who are signed
in can view, edit, delete or restore quotes.

## 1. Modified tables
- `quote_requests`: row level security ENABLED.

## 2. Security changes
- Removed leftover open policies:
  - `allow_all_insert_no_check` and `allow_all_insert_v2` (let anyone insert any values)
  - `allow_auth_select_own` (customer self-view; customers do not sign in to this site)
- New policies:
  - "Anyone can submit a pending quote request" (INSERT, anon + authenticated): new rows must be a fresh
    pending request with no discount, no admin-added items and no deletion data.
  - "Admins can view quote requests" (SELECT, authenticated admins only).
- Kept existing admin-only `allow_admin_update` and `allow_admin_delete` policies.
- Privileges: `anon` keeps INSERT only (SELECT, UPDATE, DELETE revoked). `authenticated` keeps full
  privileges (still filtered by the admin-only policies). `service_role` keeps SELECT for the email and
  PDF server functions.

## 3. Notes
1. The website quote forms no longer read the quote back after saving, so they keep working with the lock on.
2. The automatic "new quote" email trigger is unaffected.
*/

ALTER TABLE quote_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_all_insert_no_check" ON quote_requests;
DROP POLICY IF EXISTS "allow_all_insert_v2" ON quote_requests;
DROP POLICY IF EXISTS "allow_auth_select_own" ON quote_requests;

DROP POLICY IF EXISTS "Anyone can submit a pending quote request" ON quote_requests;
CREATE POLICY "Anyone can submit a pending quote request"
ON quote_requests FOR INSERT
TO anon, authenticated
WITH CHECK (
  status = 'pending'
  AND COALESCE(discount_amount, 0) = 0
  AND is_deleted = false
  AND deleted_at IS NULL
  AND deleted_by IS NULL
  AND deletion_reason IS NULL
  AND additional_items = '[]'::jsonb
);

DROP POLICY IF EXISTS "Admins can view quote requests" ON quote_requests;
CREATE POLICY "Admins can view quote requests"
ON quote_requests FOR SELECT
TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));

REVOKE SELECT, UPDATE, DELETE ON quote_requests FROM anon;
GRANT INSERT ON quote_requests TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON quote_requests TO authenticated;
GRANT SELECT ON quote_requests TO service_role;

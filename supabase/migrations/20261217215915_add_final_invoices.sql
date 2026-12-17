/*
# Final invoices for returned / completed orders

1. Modified Tables
- `quote_requests`
  - `invoice_number` (text, unique, nullable) - permanent invoice number like INV-1001, assigned the first time an invoice is generated.
  - `invoice_sent_at` (timestamptz, nullable) - when the final invoice was last emailed.
- `quote_request_audit_log`
  - action_type check now also allows `invoice_sent`.

2. New Objects
- Sequence `invoice_number_seq` starting at 1001.
- Function `assign_invoice_number(quote_id uuid)` - returns the quote's invoice number, creating it if missing. Safe to call repeatedly; an existing number never changes.

3. Security
- `assign_invoice_number` is SECURITY DEFINER and executable by `service_role` only (called by the invoice server function after an admin check).
- `service_role` gets UPDATE on quote_requests (invoice_sent_at) and INSERT on the audit log so the server function can record sends.

4. Notes
1. Existing quotes are untouched; they receive a number only when an invoice is first generated.
*/

ALTER TABLE quote_requests ADD COLUMN IF NOT EXISTS invoice_number text;
ALTER TABLE quote_requests ADD COLUMN IF NOT EXISTS invoice_sent_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'quote_requests_invoice_number_key') THEN
    ALTER TABLE quote_requests ADD CONSTRAINT quote_requests_invoice_number_key UNIQUE (invoice_number);
  END IF;
END $$;

CREATE SEQUENCE IF NOT EXISTS invoice_number_seq START WITH 1001;

ALTER TABLE quote_request_audit_log DROP CONSTRAINT IF EXISTS quote_request_audit_log_action_type_check;
ALTER TABLE quote_request_audit_log ADD CONSTRAINT quote_request_audit_log_action_type_check
  CHECK (action_type = ANY (ARRAY['deleted','restored','permanently_deleted','return_saved','return_completed','return_reopened','invoice_sent']));

CREATE OR REPLACE FUNCTION assign_invoice_number(quote_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result text;
BEGIN
  SELECT invoice_number INTO result FROM quote_requests WHERE id = quote_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  IF result IS NULL THEN
    result := 'INV-' || nextval('invoice_number_seq');
    UPDATE quote_requests SET invoice_number = result WHERE id = quote_id;
  END IF;
  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION assign_invoice_number(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION assign_invoice_number(uuid) TO service_role;

GRANT SELECT, UPDATE ON quote_requests TO service_role;
GRANT INSERT ON quote_request_audit_log TO service_role;
GRANT SELECT ON profiles TO service_role;

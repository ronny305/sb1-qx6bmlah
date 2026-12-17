/*
# Add "Returned" quote status and let server functions read return check-ins

## Plain-English summary
Adds a new "Returned" status for quote requests (between "In Progress" and "Completed").
Also lets the quote PDF and email server functions read the return check-in records, so loss and damage
charges can appear on customer quotes once an order is returned.

## 1. Modified tables
- `quote_requests`: status check now allows 'pending', 'approved', 'rejected', 'in_progress', 'returned', 'completed'.
  Existing rows are unaffected.

## 2. Security
- GRANT SELECT on `quote_returns` and `quote_return_items` to `service_role` (server functions only).
  No changes for website visitors or signed-in users; existing admin-only policies stay in place.
*/

ALTER TABLE quote_requests DROP CONSTRAINT IF EXISTS quote_requests_status_check;
ALTER TABLE quote_requests ADD CONSTRAINT quote_requests_status_check
  CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'in_progress'::text, 'returned'::text, 'completed'::text]));

GRANT SELECT ON quote_returns TO service_role;
GRANT SELECT ON quote_return_items TO service_role;

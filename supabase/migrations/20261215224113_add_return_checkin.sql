/*
# Return Check-In for loss and damage tracking

## Plain-English summary
Adds an admin-only "Return Check-In" record to every quote request so staff can record what came back
in good condition, what came back damaged, and what is missing, together with manually-entered charges.
These records will feed invoicing in a later release. Original quote totals, tax and PDFs are untouched.
Also (re)creates the Activity History log table that the admin quote page already reads from but which
was missing in this database, and allows it to record check-in actions.

## 1. New tables
- `quote_returns` (one row per quote request)
  - `quote_request_id` (uuid, primary key, references quote_requests)
  - `status` (text) - 'in_progress' or 'completed'
  - `charges_taxable` (boolean, default true) - loss/damage charges get 7% FL sales tax on future invoices
  - `completed_at`, `completed_by` - when / who marked the check-in complete
  - `updated_by` (defaults to the signed-in admin), `created_at`, `updated_at`
- `quote_return_items` (one row per rented equipment item on the quote)
  - `id` (uuid, primary key)
  - `quote_request_id` (uuid, references quote_returns)
  - `equipment_id` (integer), `equipment_name` (text)
  - `quantity_out`, `quantity_ok`, `quantity_damaged`, `quantity_missing` (integers, never negative,
    and ok + damaged + missing can never exceed quantity_out)
  - `issue_description` (text), `severity` ('minor' | 'major' | 'unusable')
  - `charge_amount` (numeric, manual, never negative)
  - `updated_by`, `created_at`, `updated_at`
- `quote_request_audit_log` (created only if missing) - Activity History entries

## 2. Security
- RLS enabled on all three tables.
- Only admins (profiles.role = 'admin') can select / insert / update / delete return data.
- Audit log: admins can read and insert entries only.
- Grants to `authenticated` only; no `anon` access (customers never see this data).

## 3. Notes
1. No existing data is changed or removed.
2. Charge amounts are always typed by staff; nothing is auto-calculated.
*/

CREATE TABLE IF NOT EXISTS quote_request_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_request_id uuid NOT NULL,
  action_type text NOT NULL,
  performed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  performed_at timestamptz NOT NULL DEFAULT now(),
  details jsonb DEFAULT '{}'::jsonb,
  customer_snapshot jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE quote_request_audit_log DROP CONSTRAINT IF EXISTS quote_request_audit_log_action_type_check;
ALTER TABLE quote_request_audit_log ADD CONSTRAINT quote_request_audit_log_action_type_check
  CHECK (action_type IN ('deleted', 'restored', 'permanently_deleted', 'return_saved', 'return_completed', 'return_reopened'));

CREATE INDEX IF NOT EXISTS quote_request_audit_log_quote_id_idx ON quote_request_audit_log (quote_request_id);
CREATE INDEX IF NOT EXISTS quote_request_audit_log_performed_at_idx ON quote_request_audit_log (performed_at DESC);

ALTER TABLE quote_request_audit_log ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON quote_request_audit_log TO authenticated;

DROP POLICY IF EXISTS "Admins can read all audit logs" ON quote_request_audit_log;
CREATE POLICY "Admins can read all audit logs" ON quote_request_audit_log FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));

DROP POLICY IF EXISTS "Admins can insert audit logs" ON quote_request_audit_log;
CREATE POLICY "Admins can insert audit logs" ON quote_request_audit_log FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));

CREATE TABLE IF NOT EXISTS quote_returns (
  quote_request_id uuid PRIMARY KEY REFERENCES quote_requests(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  charges_taxable boolean NOT NULL DEFAULT true,
  completed_at timestamptz,
  completed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_by uuid DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quote_return_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_request_id uuid NOT NULL REFERENCES quote_returns(quote_request_id) ON DELETE CASCADE,
  equipment_id integer NOT NULL,
  equipment_name text NOT NULL,
  quantity_out integer NOT NULL CHECK (quantity_out >= 0),
  quantity_ok integer NOT NULL DEFAULT 0 CHECK (quantity_ok >= 0),
  quantity_damaged integer NOT NULL DEFAULT 0 CHECK (quantity_damaged >= 0),
  quantity_missing integer NOT NULL DEFAULT 0 CHECK (quantity_missing >= 0),
  issue_description text,
  severity text CHECK (severity IN ('minor', 'major', 'unusable')),
  charge_amount numeric(10,2) NOT NULL DEFAULT 0 CHECK (charge_amount >= 0),
  updated_by uuid DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT quote_return_items_quantities_check CHECK (quantity_ok + quantity_damaged + quantity_missing <= quantity_out),
  CONSTRAINT quote_return_items_unique_equipment UNIQUE (quote_request_id, equipment_id)
);

CREATE INDEX IF NOT EXISTS quote_return_items_quote_idx ON quote_return_items (quote_request_id);

ALTER TABLE quote_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_return_items ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON quote_returns TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON quote_return_items TO authenticated;

DROP POLICY IF EXISTS "Admins can view returns" ON quote_returns;
CREATE POLICY "Admins can view returns" ON quote_returns FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));
DROP POLICY IF EXISTS "Admins can create returns" ON quote_returns;
CREATE POLICY "Admins can create returns" ON quote_returns FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));
DROP POLICY IF EXISTS "Admins can update returns" ON quote_returns;
CREATE POLICY "Admins can update returns" ON quote_returns FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));
DROP POLICY IF EXISTS "Admins can delete returns" ON quote_returns;
CREATE POLICY "Admins can delete returns" ON quote_returns FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));

DROP POLICY IF EXISTS "Admins can view return items" ON quote_return_items;
CREATE POLICY "Admins can view return items" ON quote_return_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));
DROP POLICY IF EXISTS "Admins can create return items" ON quote_return_items;
CREATE POLICY "Admins can create return items" ON quote_return_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));
DROP POLICY IF EXISTS "Admins can update return items" ON quote_return_items;
CREATE POLICY "Admins can update return items" ON quote_return_items FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));
DROP POLICY IF EXISTS "Admins can delete return items" ON quote_return_items;
CREATE POLICY "Admins can delete return items" ON quote_return_items FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));

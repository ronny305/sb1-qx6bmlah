/*
# Additional (one-off) items on quote requests

## Plain-English summary
Lets admins add one-off items that are not part of the inventory to a specific quote. These items are
stored on the quote itself, never added to the equipment inventory, and never shown on shop pages.

## 1. Modified tables
- `quote_requests`
  - New column `additional_items` (jsonb, NOT NULL, default empty list). Each entry has:
    - `id` (negative integer, unique within the quote, so it never collides with inventory ids)
    - `name`, `description`, `quantity`, `pricePerUnit` (per unit per day), `unitsPerItem`

## 2. Security
- No policy changes. The column follows the existing access rules of `quote_requests`
  (only admins can update quotes).

## 3. Notes
1. Existing quotes get an empty list; nothing else changes.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'quote_requests' AND column_name = 'additional_items'
  ) THEN
    ALTER TABLE quote_requests ADD COLUMN additional_items jsonb NOT NULL DEFAULT '[]'::jsonb;
  END IF;
END $$;

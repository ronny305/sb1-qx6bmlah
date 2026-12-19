/*
# Event catering grouping for inventory items

1. Modified Tables
- `equipment`
  - `catering_group` (text, nullable) - when set, the item also appears on the hidden Event Catering Equipment page under this event-style group. NULL means the item is not shown there. Items keep their existing Production / Home Ec placement.
  - Allowed values: tents-seating, cooking, cold-storage, prep-tables, smallwares-serving, cleanup-safety.

2. Data
- Pre-tick event-friendly items by their existing category or name (tents/tables/chairs, cooking appliances, fridges/freezers/coolers, work tables, smallwares, trash/sinks/fire extinguisher). Only items that are not yet grouped are touched, so re-running never overrides admin choices.

3. Security
- No policy changes: equipment stays publicly readable and admin-managed via existing policies.
*/

ALTER TABLE equipment ADD COLUMN IF NOT EXISTS catering_group text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'equipment_catering_group_check') THEN
    ALTER TABLE equipment ADD CONSTRAINT equipment_catering_group_check
      CHECK (catering_group IS NULL OR catering_group IN ('tents-seating','cooking','cold-storage','prep-tables','smallwares-serving','cleanup-safety'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS equipment_catering_group_idx ON equipment (catering_group) WHERE catering_group IS NOT NULL;

UPDATE equipment SET catering_group = 'tents-seating'
WHERE catering_group IS NULL AND trim(category) = 'Catering / Holding';

UPDATE equipment SET catering_group = 'cooking'
WHERE catering_group IS NULL AND (trim(category) = 'Cooking Appliances' OR name = 'Propane Tanks');

UPDATE equipment SET catering_group = 'cold-storage'
WHERE catering_group IS NULL AND (
  trim(category) = 'Refrigeration'
  OR (trim(category) = 'Crafty' AND (name ILIKE 'Cooler%' OR name ILIKE 'Directors Cooler%' OR name ILIKE '%Water Jug%' OR name ILIKE 'Water cooler%'))
);

UPDATE equipment SET catering_group = 'prep-tables'
WHERE catering_group IS NULL AND trim(category) = 'Work Tables';

UPDATE equipment SET catering_group = 'smallwares-serving'
WHERE catering_group IS NULL AND trim(category) = 'Smallwares';

UPDATE equipment SET catering_group = 'cleanup-safety'
WHERE catering_group IS NULL AND (
  (trim(category) = 'Crafty' AND (name ILIKE 'Trash Can%' OR name = 'Liners'))
  OR name ILIKE 'Thin 23 gallon trash cans%'
  OR name ILIKE '%Utility sink%'
  OR name = 'Class K Fire Extinguisher'
);

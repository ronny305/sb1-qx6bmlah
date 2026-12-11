# Project memory

## Product intent & audience

- Production rental/equipment rental shop (film gear like Sony FX6, RED Komodo; kitchen/Home Ec equipment like KitchenAid mixers) with customer-facing shop pages ("Production" and "Home Ec") plus an admin area.
- Features: equipment listings, quote requests, admin login for managing inventory.
- Data lives in Supabase. App is currently connected to a new Bolt database seeded with ~30 sample items; the user's original Supabase database still exists and is confirmed intact and accessible.

## Brand personality & voice

- Practical, trustworthy business tool; user is a non-technical owner relying on plain-language explanations and step-by-step recovery plans.

## Visual design & UX direction

- Admin area for inventory management; customer-facing pages organized by category (Production, Home Ec).
- Equipment items display photos, categories, descriptions, and prices (pricing schema added later; new DB may lack it).

## Decisions, constraints & rationale

- Two recovery paths identified: (a) reconnect to the original Supabase DB via Bolt's "Change database" — recommended as simplest, preserves logins/quotes/photos; (b) migrate data into the Bolt database.
- Migration constraints: user accounts and passwords cannot be copied (security); all users including admin must re-register. Photos stored in Supabase file storage would need re-uploading and break if the old DB is deleted.
- Migration plan (if chosen): export equipment (CSV) and quotes from Supabase → remove ~30 sample items from Bolt DB → add missing pricing schema → import equipment → re-create admin account and grant admin access → verify pages/quote form/admin → keep original DB as backup.
- If the original DB lacks the pricing setup, apply only the pricing schema without touching existing items.

## Open questions & assumptions

- Unresolved: user must choose between reconnecting to original Supabase DB vs. migrating into the Bolt database.
- Unresolved (if migrating): whether past quote requests are needed or just the equipment list.
- Unresolved: number of customer accounts besides the admin login.
- Unresolved (earlier): whether the DB connection switch was intentional or via remix/duplicate.
- Assumption: original inventory data is intact in the old Supabase database (user confirmed it exists).
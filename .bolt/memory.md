# Project memory

## Product intent & audience

- Production rental/equipment rental shop (e.g., film gear like Sony FX6, RED Komodo; kitchen/Home Ec equipment like KitchenAid mixers) with customer-facing shop pages ("Production" and "Home Ec" pages) plus an admin area.
- Features: equipment listings, quote requests (customers submit quotes), admin login for managing inventory.
- Original data lives in Supabase; the app was recently connected to a brand-new database seeded with sample starter data (~30 items created in one automated batch, no real users/quotes), disconnecting the user's real inventory. Reconnection to the original DB is the pending fix.

## Brand personality & voice

- Practical, trustworthy business tool; user is a non-technical owner relying on guided explanations (plain-language diagnosis of infra issues, step-by-step recovery plans).

## Visual design & UX direction

- Admin area for inventory management; customer-facing pages organized by equipment category (Production, Home Ec).
- Equipment items display photos, categories, and prices (pricing schema was added later; new DB may lack it).

## Decisions, constraints & rationale

- Uses Supabase as backend; DB connection was switched at some point (via Bolt database settings, remix/duplicate, or project move), which re-ran seed steps and created sample inventory with fresh timestamps.
- No user accounts or quote records exist in the currently connected DB — confirming it is not the original database.
- Recovery preference: reconnect to original database via Bolt's "Change database" rather than rebuilding data; Version History restore is a fallback; manual re-entry is last resort.
- If the original DB lacks the newer pricing setup, apply only the pricing schema without touching existing items.

## Open questions & assumptions

- Unresolved: whether anyone intentionally changed DB settings or remixed/duplicated the project.
- Unresolved: whether the original database still exists and is accessible via the user's Supabase account.
- Unresolved: whether the admin login works against the current (new) DB — failure would confirm the connection switch.
- Assumption: original inventory data is intact in the old database.